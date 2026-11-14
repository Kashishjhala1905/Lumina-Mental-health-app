// Gmail relay: the Apps Script (scripts/gmail-relay.gs) and the server-side provider.
// The real .gs file runs in a sandbox with stand-ins for Google's services (MailApp, CacheService, …) behind a
// local HTTP server that behaves like script.google.com (POST → 302 → JSON). The real Lumina server then
// sends password-reset emails through it. Nothing leaves the machine.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');
const http = require('http');
const net = require('net');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const mongoose = require('mongoose');

const SCRIPT = path.join(__dirname, '..', 'scripts', 'gmail-relay.gs');
const SECRET = crypto.randomBytes(32).toString('base64url'); // 43 characters
const STAMP = Date.now();
const MONGO_URI = `${process.env.TEST_MONGO_URL || 'mongodb://localhost:27017'}/lumina_test_${STAMP}_relay`;
const CLIENT_URL = 'https://lumina-test.example.org';
const PASSWORD = 'Str0ngPassw0rd';
const NEW_PASSWORD = 'Brand9NewSecret';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });

// ---------------------------------------------------------------- Apps Script sandbox
function newRelayState() {
    return { props: { RELAY_SECRET: SECRET }, account: 'lumina.sender@gmail.com', quota: 100, sent: [], cache: new Map(), throwOnSend: null };
}
function loadRelay(state) {
    const sandbox = {
        PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => state.props[k] ?? null }) },
        Session: { getEffectiveUser: () => ({ getEmail: () => state.account }) },
        MailApp: {
            getRemainingDailyQuota: () => state.quota,
            sendEmail: (options) => { if (state.throwOnSend) throw new Error(state.throwOnSend); state.quota -= 1; state.sent.push(options); },
        },
        CacheService: { getScriptCache: () => ({ get: (k) => state.cache.get(k) ?? null, put: (k, v) => { state.cache.set(k, v); } }) },
        LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
        Utilities: {
            getUuid: () => crypto.randomUUID(),
            base64Decode: (s) => [...Buffer.from(s, 'base64')],
            newBlob: (bytes, type, name) => ({ bytes, type, name }),
        },
        ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput: (text) => ({ text, setMimeType() { return this; } }) },
    };
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(SCRIPT, 'utf8'), sandbox, { filename: 'gmail-relay.gs' });
    return sandbox;
}
const call = (relay, body) => JSON.parse(relay.doPost({ postData: { contents: JSON.stringify(body) } }).text);

// Local stand-in for script.google.com: POST /macros/s/<id>/exec → 302 → GET /macros/echo → JSON
async function startGoogle(state) {
    const relay = loadRelay(state);
    const echoes = new Map();
    const google = { state, posts: 0, mode: 'ok' };
    google.server = http.createServer((req, res) => {
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => {
            const url = new URL(req.url, 'http://x');
            if (req.method === 'POST' && url.pathname === '/macros/s/TEST/exec') {
                google.posts += 1;
                if (google.mode === 'login-page') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<html><title>Sign in – Google Accounts</title></html>'); }
                if (google.mode === 'down') { res.writeHead(500, { 'Content-Type': 'text/html' }); return res.end('<html>Error</html>'); }
                const out = relay.doPost({ postData: { contents: body } }).text;
                if (google.mode === 'drop-once') { google.mode = 'ok'; return req.socket.destroy(); } // sent, but the answer is lost
                const id = crypto.randomUUID();
                echoes.set(id, out);
                res.writeHead(302, { Location: `/macros/echo?id=${id}` });
                return res.end();
            }
            if (req.method === 'GET' && url.pathname === '/macros/echo' && echoes.has(url.searchParams.get('id'))) {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                return res.end(echoes.get(url.searchParams.get('id')));
            }
            res.writeHead(404); return res.end();
        });
    });
    const port = await freePort();
    await new Promise((r) => google.server.listen(port, '127.0.0.1', r));
    google.url = `http://127.0.0.1:${port}/macros/s/TEST/exec`;
    return google;
}

// ---------------------------------------------------------------- env helper for in-process tests
const KEYS = ['EMAIL_PROVIDER', 'GMAIL_RELAY_URL', 'GMAIL_RELAY_SECRET', 'EMAIL_HOST', 'SMTP_HOST', 'RESEND_API_KEY', 'EMAIL_FROM', 'NODE_ENV', 'RENDER', 'EMAIL_TIMEOUT_MS'];
async function withEnv(env, fn) {
    const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
    for (const k of KEYS) delete process.env[k];
    Object.assign(process.env, env);
    try { return await fn(); } finally {
        for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
    }
}
const { getProvider, PROVIDERS, relayError, displayName, classifySmtpError } = require('../services/email/providers');

// ================================================================ Apps Script logic

test('R1. script: refuses requests without the right secret, or before RELAY_SECRET is set', () => {
    const state = newRelayState();
    const relay = loadRelay(state);
    assert.equal(call(relay, { secret: 'wrong', action: 'ping' }).error, 'unauthorized');
    assert.equal(call(relay, { action: 'send', to: 'a@example.test', subject: 's', text: 't' }).error, 'unauthorized');
    state.props.RELAY_SECRET = 'too-short';
    assert.equal(call(relay, { secret: 'too-short', action: 'ping' }).error, 'relay_not_configured');
    assert.equal(state.sent.length, 0, 'nothing was sent');
    assert.equal(JSON.parse(relay.doPost({ postData: { contents: 'not json' } }).text).error, 'invalid_request');
    assert.deepEqual(JSON.parse(relay.doGet().text), { ok: true, service: 'lumina-gmail-relay' }, 'GET only says it is deployed');
});

test('R2. script: one valid recipient, subject and size limits', () => {
    const state = newRelayState();
    const relay = loadRelay(state);
    const base = { secret: SECRET, action: 'send', subject: 'Hi', text: 'Hello' };
    for (const to of ['', 'not-an-email', 'a@example.test,b@example.test', 'a@example.test; b@example.test', 'Name <a@example.test>']) {
        assert.equal(call(relay, { ...base, to }).error, 'invalid_recipient', JSON.stringify(to));
    }
    assert.equal(call(relay, { ...base, to: 'a@example.test', subject: '' }).error, 'invalid_request');
    assert.equal(call(relay, { ...base, to: 'a@example.test', subject: 'x'.repeat(201) }).error, 'invalid_request');
    assert.equal(call(relay, { ...base, to: 'a@example.test', text: '', html: '' }).error, 'invalid_request');
    assert.equal(call(relay, { ...base, to: 'a@example.test', html: 'x'.repeat(200001) }).error, 'invalid_request');
    assert.equal(state.sent.length, 0);
});

test('R3. script: sends HTML with the inline logo and display name; ping reports account and quota', () => {
    const state = newRelayState();
    const relay = loadRelay(state);
    const png = fs.readFileSync(path.join(__dirname, '..', 'assets', 'email', 'lumina-logo.png')).toString('base64');
    const r = call(relay, { secret: SECRET, action: 'send', to: 'user@example.test', subject: 'Reset your Lumina password', html: '<img src="cid:lumina-logo">', text: 'plain', fromName: 'Lumina', inlineImages: [{ cid: 'lumina-logo', filename: 'lumina-logo.png', contentType: 'image/png', base64: png }, { cid: 'bad cid!', base64: png }] });
    assert.equal(r.ok, true);
    assert.equal(state.sent.length, 1);
    const sent = state.sent[0];
    assert.equal(sent.to, 'user@example.test');
    assert.equal(sent.name, 'Lumina');
    assert.equal(sent.htmlBody, '<img src="cid:lumina-logo">');
    assert.equal(sent.body, 'plain');
    assert.deepEqual(Object.keys(sent.inlineImages), ['lumina-logo'], 'only well-formed inline images are attached');
    assert.equal(sent.inlineImages['lumina-logo'].type, 'image/png');
    const ping = call(relay, { secret: SECRET, action: 'ping' });
    assert.deepEqual(ping, { ok: true, account: 'lumina.sender@gmail.com', remainingQuota: 99 });
});

test('R4. script: the same idempotency key never sends twice; quota and Gmail errors are reported', () => {
    const state = newRelayState();
    const relay = loadRelay(state);
    const msg = { secret: SECRET, action: 'send', to: 'user@example.test', subject: 'S', text: 'T', idempotencyKey: 'password_reset:abc' };
    const first = call(relay, msg);
    const second = call(relay, msg);
    assert.equal(first.ok, true);
    assert.deepEqual(second, { ok: true, id: first.id, duplicate: true });
    assert.equal(state.sent.length, 1, 'a retried request is not sent again');

    state.quota = 0;
    assert.equal(call(relay, { ...msg, idempotencyKey: 'k2' }).error, 'quota_exceeded');
    state.quota = 10;
    state.throwOnSend = 'Service invoked too many times for one day: email.';
    assert.equal(call(relay, { ...msg, idempotencyKey: 'k3' }).error, 'quota_exceeded');
    state.throwOnSend = 'Invalid email: user@example.test';
    assert.equal(call(relay, { ...msg, idempotencyKey: 'k4' }).error, 'invalid_recipient');
    state.throwOnSend = 'Something else broke';
    const failed = call(relay, { ...msg, idempotencyKey: 'k5' });
    assert.equal(failed.error, 'send_failed');
    assert.equal(state.cache.has('lumina:k5'), false, 'a failed send is not marked as sent, so a retry can still deliver it');
});

// ================================================================ provider selection and errors

test('R5. provider: the relay wins over leftover SMTP settings; explicit EMAIL_PROVIDER still rules', async () => {
    const relayEnv = { GMAIL_RELAY_URL: 'https://script.google.com/macros/s/X/exec', GMAIL_RELAY_SECRET: SECRET };
    await withEnv({ ...relayEnv, EMAIL_HOST: 'smtp.gmail.com', EMAIL_FROM: 'Lumina <x@gmail.com>' }, () => {
        assert.equal(getProvider().name, 'gmail-relay', 'relay preferred, e.g. on Render where SMTP is blocked');
        assert.equal(getProvider().isConfigured(), true);
    });
    await withEnv({ ...relayEnv, EMAIL_PROVIDER: 'smtp', EMAIL_HOST: 'smtp.gmail.com' }, () => assert.equal(getProvider().name, 'smtp'));
    await withEnv({ ...relayEnv, NODE_ENV: 'test', EMAIL_HOST: 'smtp.example.org' }, () => {
        assert.equal(getProvider().name, 'smtp', 'tests never pick up a developer relay from server/.env');
    });
    await withEnv({ ...relayEnv, NODE_ENV: 'test', EMAIL_PROVIDER: 'gmail-relay' }, () => assert.equal(getProvider().name, 'gmail-relay'));
    await withEnv({}, () => assert.match(getProvider().configIssues()[0], /GMAIL_RELAY_URL/));
});

test('R6. provider: configuration problems are explained', async () => {
    const issues = () => PROVIDERS['gmail-relay'].configIssues().join(' | ');
    await withEnv({ GMAIL_RELAY_SECRET: SECRET }, () => assert.match(issues(), /GMAIL_RELAY_URL is not set/));
    await withEnv({ GMAIL_RELAY_URL: 'http://script.google.com/x/exec', GMAIL_RELAY_SECRET: SECRET }, () => assert.match(issues(), /must start with https/));
    await withEnv({ GMAIL_RELAY_URL: 'https://script.google.com/x/exec', GMAIL_RELAY_SECRET: 'short' }, () => assert.match(issues(), /at least 32/));
    await withEnv({ GMAIL_RELAY_URL: 'https://script.google.com/x/exec' }, () => assert.match(issues(), /GMAIL_RELAY_SECRET is not set/));
    assert.equal(displayName('Lumina <lumina@gmail.com>'), 'Lumina');
    assert.equal(displayName('"Lumina Support" <x@y.org>'), 'Lumina Support');
    assert.equal(displayName('x@y.org'), 'Lumina');
    assert.equal(relayError({ error: 'unauthorized' }).code, 'auth');
    assert.equal(relayError({ error: 'quota_exceeded' }).retryable, false);
    assert.equal(relayError({ error: 'send_failed', message: 'boom' }).retryable, true);
    assert.equal(relayError({ error: 'something new' }).uncertain, true);
    await withEnv({ RENDER: 'true' }, () => assert.match(classifySmtpError({ code: 'ETIMEDOUT', command: 'CONN' }).message, /Render free instances block SMTP/));
});

test('R7. provider: verify() reaches the relay through Google\'s redirect and reports the sending account', async () => {
    const google = await startGoogle(newRelayState());
    try {
        await withEnv({ GMAIL_RELAY_URL: google.url, GMAIL_RELAY_SECRET: SECRET }, async () => {
            const ok = await PROVIDERS['gmail-relay'].verify();
            assert.equal(ok.ok, true, ok.message);
            assert.match(ok.message, /sending as l\*\*\*@gmail\.com, 100 emails left today/);
        });
        await withEnv({ GMAIL_RELAY_URL: google.url, GMAIL_RELAY_SECRET: 'x'.repeat(40) }, async () => {
            const bad = await PROVIDERS['gmail-relay'].verify();
            assert.equal(bad.ok, false);
            assert.equal(bad.code, 'auth');
        });
        google.mode = 'login-page';
        await withEnv({ GMAIL_RELAY_URL: google.url, GMAIL_RELAY_SECRET: SECRET }, async () => {
            const page = await PROVIDERS['gmail-relay'].verify();
            assert.equal(page.code, 'relay_misconfigured');
            assert.match(page.message, /Who has access: Anyone/);
        });
    } finally {
        google.server.close();
    }
});

// ================================================================ end to end through the real server

const servers = [];
function startServer(env) {
    const entry = { log: '' };
    entry.ready = (async () => {
        entry.port = await freePort();
        entry.base = `http://127.0.0.1:${entry.port}`;
        entry.proc = spawn(process.execPath, ['server.js'], {
            cwd: path.join(__dirname, '..'),
            env: {
                ...process.env,
                NODE_ENV: 'test', PORT: String(entry.port), MONGO_URI,
                JWT_SECRET: `relay-secret-${STAMP}`, DATA_ENCRYPTION_KEY: 'relay-encryption-key', REMINDERS_ENABLED: 'false', GROQ_API_KEY: '',
                CLIENT_URL, APP_BASE_URL: '', COOKIE_SAMESITE: '',
                EMAIL_PROVIDER: '', GMAIL_RELAY_URL: '', GMAIL_RELAY_SECRET: '', RESEND_API_KEY: '',
                EMAIL_HOST: '', EMAIL_PORT: '', EMAIL_USER: '', EMAIL_PASSWORD: '', SMTP_HOST: '', SMTP_PORT: '', SMTP_USER: '', SMTP_PASS: '',
                EMAIL_FROM: 'Lumina <lumina.sender@gmail.com>',
                REGISTER_RATE_LIMIT: '1000', API_RATE_LIMIT: '100000', LOGIN_RATE_LIMIT: '1000', FORGOT_PASSWORD_RATE_LIMIT: '1000', RESET_PASSWORD_RATE_LIMIT: '1000',
                ...env,
            },
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        entry.proc.stdout.on('data', (d) => { entry.log += d; });
        entry.proc.stderr.on('data', (d) => { entry.log += d; });
        for (let i = 0; i < 150; i++) {
            try { const r = await fetch(`${entry.base}/api/health`); if ((await r.json()).db === 'connected') return entry; } catch { /* starting */ }
            await sleep(200);
        }
        throw new Error(`server did not start\n${entry.log}`);
    })();
    servers.push(entry);
    return entry;
}
const post = async (entry, url, body) => {
    const r = await fetch(entry.base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    let data = null; try { data = await r.json(); } catch { /* */ }
    return { status: r.status, data };
};
const register = (entry, n) => post(entry, '/api/auth/register', { name: `Relay ${n}`, username: `relay_${n}`, email: `relay.${n}@example.test`, password: PASSWORD, confirmPassword: PASSWORD });
async function delivery(userEmail, wanted, ms = 15000) {
    const user = await mongoose.connection.collection('users').findOne({ email: userEmail });
    let d;
    for (let i = 0; i < ms / 100; i++) {
        d = await mongoose.connection.collection('emaildeliveries').findOne({ userId: user._id, type: 'password_reset' });
        if (d && wanted.includes(d.status)) return d;
        await sleep(100);
    }
    return d;
}

let google;
let main;
test.before(async () => {
    google = await startGoogle(newRelayState());
    // Leftover SMTP settings pointing at an unreachable host prove that the relay is what sends.
    main = await startServer({ EMAIL_PROVIDER: 'gmail-relay', GMAIL_RELAY_URL: google.url, GMAIL_RELAY_SECRET: SECRET, EMAIL_HOST: '10.255.255.1', EMAIL_PORT: '587', EMAIL_TIMEOUT_MS: '3000' }).ready;
    await mongoose.connect(MONGO_URI);
});

test.after(async () => {
    for (const s of servers) s.proc?.kill();
    google?.server.close();
    if (mongoose.connection.readyState === 1) {
        if (/^lumina_test_\d+_relay$/.test(mongoose.connection.db.databaseName)) await mongoose.connection.db.dropDatabase();
        await mongoose.disconnect();
    }
});

test('R8. end to end: forgot password → email through the Gmail relay → link → new password works, old does not', async () => {
    assert.equal((await register(main, 'one')).status, 201);
    const r = await post(main, '/api/auth/forgot-password', { email: '  Relay.One@Example.TEST ' });
    assert.equal(r.status, 200);
    const d = await delivery('relay.one@example.test', ['accepted', 'failed']);
    assert.equal(d?.status, 'accepted', JSON.stringify(d));
    assert.equal(d.provider, 'gmail-relay');
    assert.match(d.providerMessageId, /^gmail-relay:/);

    const mail = google.state.sent.find((m) => m.to === 'relay.one@example.test');
    assert.ok(mail, 'Gmail (MailApp) was asked to send the email');
    assert.equal(mail.subject, 'Reset your Lumina password');
    assert.equal(mail.name, 'Lumina', 'display name from EMAIL_FROM');
    assert.ok(mail.inlineImages?.['lumina-logo'], 'Lumina logo embedded inline');
    assert.match(mail.htmlBody, /src="cid:lumina-logo"/);
    const link = (mail.htmlBody.match(/https:\/\/lumina-test\.example\.org\/#\/reset-password\?token=([A-Za-z0-9_-]{43})/) || []);
    assert.ok(link[1], 'reset link built from CLIENT_URL');
    assert.match(mail.body, /expires in 15 minutes/);
    const token = link[1];

    assert.equal((await post(main, '/api/auth/reset-password/verify', { token })).status, 200, 'link opens');
    assert.equal((await post(main, '/api/auth/reset-password', { token, password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD })).status, 200);
    assert.equal((await post(main, '/api/auth/login', { identifier: 'relay.one@example.test', password: NEW_PASSWORD })).status, 200, 'new password works');
    assert.equal((await post(main, '/api/auth/login', { identifier: 'relay.one@example.test', password: PASSWORD })).status, 401, 'old password rejected');
    for (let i = 0; i < 50 && !google.state.sent.some((m) => m.subject === 'Your Lumina password was changed'); i++) await sleep(100);
    assert.ok(google.state.sent.some((m) => m.to === 'relay.one@example.test' && m.subject === 'Your Lumina password was changed'), 'security notice sent too');

    assert.match(main.log, /📧 Email password_reset → r\*\*\*@example\.test: accepted by gmail-relay/);
    assert.ok(!main.log.includes(SECRET), 'relay secret never logged');
    assert.ok(!main.log.includes(token), 'reset token never logged');
});

test('R9. a lost answer is retried safely: Gmail sends exactly once', async () => {
    assert.equal((await register(main, 'two')).status, 201);
    const before = google.state.sent.length;
    google.mode = 'drop-once';
    await post(main, '/api/auth/forgot-password', { email: 'relay.two@example.test' });
    const d = await delivery('relay.two@example.test', ['accepted', 'failed']);
    assert.equal(d?.status, 'accepted', JSON.stringify(d));
    assert.equal(d.attempts, 2, 'first answer lost, second attempt confirmed');
    assert.equal(google.state.sent.length - before, 1, 'the email was not sent twice');
});

test('R10. relay problems are recorded with a clear reason (wrong secret, not public, Google down)', async () => {
    const cases = [
        ['three', () => { google.state.props.RELAY_SECRET = 'y'.repeat(40); }, 'auth', 1],
        ['four', () => { google.state.props.RELAY_SECRET = SECRET; google.mode = 'login-page'; }, 'relay_misconfigured', 1],
        ['five', () => { google.mode = 'down'; }, 'provider_error', 3],
    ];
    for (const [n, arrange, code, attempts] of cases) {
        assert.equal((await register(main, n)).status, 201);
        arrange();
        await post(main, '/api/auth/forgot-password', { email: `relay.${n}@example.test` });
        const d = await delivery(`relay.${n}@example.test`, ['failed', 'accepted']);
        assert.equal(d?.status, 'failed', `${n}: ${JSON.stringify(d)}`);
        assert.equal(d.lastErrorCode, code, n);
        assert.equal(d.attempts, attempts, `${n}: attempts`);
    }
    google.mode = 'ok';
    google.state.props.RELAY_SECRET = SECRET;
    assert.match(main.log, /failed via gmail-relay \(relay_misconfigured\)/);
});

test('R11. with no email provider at all the server says so in its log (never silent)', async () => {
    const bare = await startServer({}).ready;
    await post(bare, '/api/auth/forgot-password', { email: 'relay.one@example.test' }); // account exists (same database)
    for (let i = 0; i < 50 && !/NOT sent/.test(bare.log); i++) await sleep(100);
    assert.match(bare.log, /📧 Email password_reset → r\*\*\*@example\.test: NOT sent – email is not configured \(No email provider configured/);
});
