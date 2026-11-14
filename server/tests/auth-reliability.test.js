// Authentication reliability: "my correct password stopped working after a few days".
// Boots the real server (three instances) against throwaway databases (lumina_test_<ts>_rely*) and a
// local SMTP server, and drives them over HTTP like a browser. Nothing leaves the machine.
//   main    – normal configuration (database + SMTP)
//   down    – database unreachable: must answer 503 quickly, keep retrying, never log credentials
//   recover – database unreachable at start-up, reachable later: must connect without a restart
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const net = require('net');
const crypto = require('crypto');
const { spawn } = require('child_process');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createSmtpSink } = require('./helpers/testMailServers');

const PORT = 7500 + Math.floor(Math.random() * 250) * 3;
const STAMP = Date.now();
const MONGO_BASE = process.env.TEST_MONGO_URL || 'mongodb://localhost:27017';
const DB_NAME = `lumina_test_${STAMP}_rely`;
const RECOVER_DB = `lumina_test_${STAMP}_rely_recover`;
const MONGO_URI = `${MONGO_BASE}/${DB_NAME}`;
const JWT_SECRET = `reliability-secret-${STAMP}`;
const CLIENT_URL = 'https://lumina-test.example.org';
const PASSWORD = 'Str0ngPassw0rd';
const NEW_PASSWORD = 'Brand9NewSecret';
const DB_PASSWORD = 'S3cretDbPassw0rd';
const INVALID = 'Invalid username/email or password';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const servers = {};
let smtp;
let proxy;

function startServer(name, port, env) {
    const entry = { port, base: `http://127.0.0.1:${port}`, log: '' };
    entry.proc = spawn(process.execPath, ['server.js'], {
        cwd: path.join(__dirname, '..'),
        env: {
            ...process.env,
            NODE_ENV: 'test',
            PORT: String(port),
            JWT_SECRET,
            DATA_ENCRYPTION_KEY: 'reliability-encryption-key',
            REMINDERS_ENABLED: 'false',
            GROQ_API_KEY: '',
            EMAIL_PROVIDER: '', SMTP_HOST: '', SMTP_PORT: '', SMTP_USER: '', SMTP_PASS: '', SMTP_SECURE: '',
            EMAIL_HOST: '', RESEND_API_KEY: '', APP_BASE_URL: '',
            CLIENT_URL,
            COOKIE_SAMESITE: '',
            REGISTER_RATE_LIMIT: '1000', API_RATE_LIMIT: '100000', LOGIN_RATE_LIMIT: '1000',
            FORGOT_PASSWORD_RATE_LIMIT: '1000', RESET_PASSWORD_RATE_LIMIT: '1000',
            ...env,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    entry.proc.stdout.on('data', (d) => { entry.log += d; });
    entry.proc.stderr.on('data', (d) => { entry.log += d; });
    servers[name] = entry;
    return entry;
}

async function waitForHealth(entry, wanted, ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        try {
            const r = await fetch(`${entry.base}/api/health`);
            const body = await r.json();
            if (wanted(r.status, body)) return { status: r.status, body };
        } catch { /* not listening yet */ }
        await sleep(200);
    }
    return null;
}

class Client {
    constructor(base) { this.base = base; this.cookie = null; this.setCookies = []; }
    async req(method, url, body, headers = {}) {
        const res = await fetch(this.base + url, {
            method,
            headers: { 'Content-Type': 'application/json', ...(this.cookie ? { Cookie: this.cookie } : {}), ...headers },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        this.setCookies = res.headers.getSetCookie();
        for (const c of this.setCookies) {
            const pair = c.split(';')[0];
            const [name, ...rest] = pair.split('=');
            if (name === 'lumina_token') this.cookie = rest.join('=') ? pair : null;
        }
        let data = null;
        try { data = await res.json(); } catch { /* non-JSON */ }
        return { status: res.status, data, headers: res.headers };
    }
    get(u, h) { return this.req('GET', u, undefined, h); }
    post(u, b, h) { return this.req('POST', u, b ?? {}, h); }
}

const main = () => new Client(servers.main.base);
const col = (name) => mongoose.connection.collection(name);
const reg = (n, extra = {}) => ({ name: `Reliability ${n}`, username: `rely_${n}`, email: `rely.${n}@example.test`, password: PASSWORD, confirmPassword: PASSWORD, ...extra });
const tokenFrom = (msg) => (msg?.text.match(/reset-password\?token=([A-Za-z0-9_-]{43})/) || [])[1];
const freePort = () => new Promise((resolve) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); }); });

test.before(async () => {
    smtp = await createSmtpSink();
    startServer('main', PORT, {
        MONGO_URI,
        EMAIL_HOST: '127.0.0.1',
        EMAIL_PORT: String(smtp.port),
        EMAIL_SECURE: 'false',
        EMAIL_IGNORE_TLS: 'true',
        EMAIL_USER: 'lumina-test',
        EMAIL_PASSWORD: 'lumina-test-password',
        EMAIL_FROM: 'Lumina <no-reply@lumina-test.example.org>',
        EMAIL_TIMEOUT_MS: '3000',
        FEEDBACK_NOTIFICATION_EMAIL: 'feedback-inbox@lumina-test.example.org',
    });
    assert.ok(await waitForHealth(servers.main, (s, b) => b.db === 'connected', 20000), servers.main.log);
    await mongoose.connect(MONGO_URI);
});

test.after(async () => {
    if (mongoose.connection.readyState === 1) {
        if (/^lumina_test_\d+_rely$/.test(mongoose.connection.db.databaseName)) await mongoose.connection.db.dropDatabase();
        await mongoose.connection.useDb(RECOVER_DB).dropDatabase().catch(() => {});
        await mongoose.disconnect();
    }
    for (const s of Object.values(servers)) s.proc.kill();
    await smtp?.close().catch(() => {});
    await new Promise((r) => (proxy ? proxy.close(r) : r()));
});

// ================================ SIGN-IN ================================

test('L1. register, then sign out and sign in again three times; account and password hash never change', async () => {
    const c = main();
    const r = await c.post('/api/auth/register', reg('one'));
    assert.equal(r.status, 201, JSON.stringify(r.data));
    assert.ok(!JSON.stringify(r.data).includes('$2'), 'no password hash in the response');
    const before = await col('users').findOne({ username: 'rely_one' });
    assert.match(before.password, /^\$2[ab]\$12\$/, 'hashed exactly once with bcrypt');
    assert.ok(await bcrypt.compare(PASSWORD, before.password), 'stored hash verifies the original password');
    const count = await col('users').countDocuments();

    assert.equal((await c.get('/api/auth/me')).status, 200, 'signed in right after sign-up');
    for (let cycle = 1; cycle <= 3; cycle++) {
        assert.equal((await c.post('/api/auth/logout')).status, 200);
        assert.equal((await c.get('/api/auth/me')).status, 401, `signed out (cycle ${cycle})`);
        const login = await c.post('/api/auth/login', { identifier: 'rely.one@example.test', password: PASSWORD });
        assert.equal(login.status, 200, `cycle ${cycle}: ${JSON.stringify(login.data)}`);
        assert.equal(login.data.user.username, 'rely_one');
        assert.equal(login.data.user.role, 'user');
        assert.equal((await c.get('/api/auth/me')).data.user.email, 'rely.one@example.test', 'the same account is restored');
    }
    const after = await col('users').findOne({ _id: before._id });
    assert.equal(after.password, before.password, 'sign-in / sign-out never rewrite the password');
    assert.equal(after.email, before.email);
    assert.equal(await col('users').countDocuments(), count, 'signing in never creates accounts');
});

test('L2. an expired session asks for a new sign-in; the original password still works (no reset needed)', async () => {
    const user = await col('users').findOne({ username: 'rely_one' });
    // A session token as it would look after the 7-day "remember me" period ran out
    const expired = jwt.sign({ id: String(user._id), role: user.role, tv: user.tokenVersion || 0, exp: Math.floor(Date.now() / 1000) - 60 }, JWT_SECRET, { jwtid: crypto.randomUUID() });
    const c = main();
    c.cookie = `lumina_token=${expired}`;
    const me = await c.get('/api/auth/me');
    assert.equal(me.status, 401);
    assert.equal(me.data.code, 'TOKEN_EXPIRED');
    assert.match(me.data.message, /session has expired/i);
    assert.ok(c.setCookies.some((x) => /^lumina_token=;/.test(x)), 'the stale cookie is cleared');

    const login = await c.post('/api/auth/login', { identifier: 'rely_one', password: PASSWORD });
    assert.equal(login.status, 200, 'original credentials create a new session');
    assert.equal((await c.get('/api/auth/me')).status, 200);
    assert.equal((await col('users').findOne({ _id: user._id })).password, user.password, 'password untouched');
    assert.equal(await col('passwordresettokens').countDocuments({ userId: user._id }), 0, 'no password reset involved');
});

test('L3. email/username capitalisation and surrounding whitespace are ignored; wrong passwords are rejected', async () => {
    for (const identifier of ['RELY.ONE@EXAMPLE.TEST', 'Rely.One@Example.Test', '  rely.one@example.test  ', '\trely.one@example.test\n', 'RELY_ONE', '  Rely_One ']) {
        const r = await main().post('/api/auth/login', { identifier, password: PASSWORD });
        assert.equal(r.status, 200, `${JSON.stringify(identifier)} → ${JSON.stringify(r.data)}`);
    }
    for (const password of ['str0ngpassw0rd', 'STR0NGPASSW0RD', `${PASSWORD} `, ` ${PASSWORD}`, 'WrongPassw0rd', '']) {
        const r = await main().post('/api/auth/login', { identifier: 'rely.one@example.test', password });
        assert.equal(r.status, password ? 401 : 400, `password ${JSON.stringify(password)} must be rejected`);
        if (password) assert.equal(r.data.message, INVALID);
    }
    const unknown = await main().post('/api/auth/login', { identifier: 'nobody.here@example.test', password: PASSWORD });
    assert.equal(unknown.status, 401);
    assert.equal(unknown.data.message, INVALID, 'same message for unknown accounts (no account enumeration)');
    assert.match(servers.main.log, /Sign-in rejected \(no_matching_account, by email\) – no such account in database "lumina_test_\d+_rely"/);
    assert.match(servers.main.log, /Sign-in rejected \(wrong_password, by email\)/);
    assert.ok(!servers.main.log.includes('nobody.here@example.test') && !servers.main.log.includes('WrongPassw0rd'), 'identifiers and passwords are never logged');
    assert.ok(await col('auditevents').findOne({ action: 'USER_LOGIN_FAILED', 'metadata.reason': 'wrong_password' }));
});

test('L4. accounts created by the original code keep working: long passwords, emails without "@", mixed case', async () => {
    const longPassword = `Legacy-${'x'.repeat(150)}-Pass1`; // the original code had no length limit
    const legacy = [
        { name: 'Legacy Long', email: ' Legacy.Long@Example.TEST ', password: await bcrypt.hash(longPassword, 10), role: 'student', isApproved: true, createdAt: new Date(), updatedAt: new Date() },
        { name: 'Legacy NoAt', email: 'legacynoat', password: await bcrypt.hash(PASSWORD, 10), role: 'student', isApproved: true, createdAt: new Date(), updatedAt: new Date() },
    ];
    const { insertedIds } = await col('users').insertMany(legacy);
    const long = await main().post('/api/auth/login', { identifier: 'legacy.long@example.test', password: longPassword });
    assert.equal(long.status, 200, JSON.stringify(long.data));
    assert.equal(long.data.user.role, 'user', 'legacy "student" role is reported as "user"');
    const noAt = await main().post('/api/auth/login', { identifier: 'LegacyNoAt', password: PASSWORD });
    assert.equal(noAt.status, 200, JSON.stringify(noAt.data));

    for (const [i, original] of legacy.entries()) {
        const stored = await col('users').findOne({ _id: insertedIds[i] });
        assert.equal(stored.password, original.password, 'legacy hash untouched');
        assert.equal(stored.email, original.email, 'legacy email untouched');
        assert.equal(stored.role, 'student');
    }
});

test('L5. cross-site frontends get a SameSite=None; Secure cookie automatically, same-site requests stay Lax', async () => {
    const proxied = { 'X-Forwarded-Proto': 'https' };
    const cross = main();
    await cross.post('/api/auth/login', { identifier: 'rely_one', password: PASSWORD }, { ...proxied, Origin: CLIENT_URL });
    const crossCookie = cross.setCookies.find((x) => x.startsWith('lumina_token='));
    assert.match(crossCookie, /SameSite=None/i);
    assert.match(crossCookie, /Secure/i);
    assert.match(crossCookie, /HttpOnly/i);
    assert.equal((await cross.get('/api/auth/me', { ...proxied, Origin: CLIENT_URL })).status, 200);
    await cross.post('/api/auth/logout', {}, { ...proxied, Origin: CLIENT_URL });
    assert.match(cross.setCookies.find((x) => x.startsWith('lumina_token=')), /lumina_token=;.*SameSite=None/i, 'cleared with the same attributes');

    const same = main();
    await same.post('/api/auth/login', { identifier: 'rely_one', password: PASSWORD }, proxied);
    assert.match(same.setCookies.find((x) => x.startsWith('lumina_token=')), /SameSite=Lax/i);

    const foreign = main();
    const r = await foreign.post('/api/auth/login', { identifier: 'rely_one', password: PASSWORD }, { ...proxied, Origin: 'https://evil.example.net' });
    assert.match(foreign.setCookies.find((x) => x.startsWith('lumina_token=')) || '', /SameSite=Lax/i, 'unknown origins never get a cross-site cookie');
    assert.equal(r.headers.get('access-control-allow-origin'), null);
    assert.match(servers.main.log, /CORS: blocked browser requests from https:\/\/evil\.example\.net/);
});

test('L6. production (vercel.app → onrender.com): cookie is always HttpOnly; Secure; SameSite=None; Path=/ and the session persists', async () => {
    const prod = startServer('prod', await freePort(), {
        NODE_ENV: 'production',
        MONGO_URI,
        EMAIL_HOST: '127.0.0.1', EMAIL_PORT: String(smtp.port), EMAIL_SECURE: 'false', EMAIL_IGNORE_TLS: 'true',
        EMAIL_USER: 'lumina-test', EMAIL_PASSWORD: 'lumina-test-password', EMAIL_FROM: 'Lumina <no-reply@lumina-test.example.org>',
        // Production mode does not exclude the Gmail relay, so never inherit a developer's real relay from server/.env
        // (an empty value present in the environment also stops dotenv from loading it).
        GMAIL_RELAY_URL: '', GMAIL_RELAY_SECRET: '', RESEND_API_KEY: '', EMAIL_PROVIDER: '',
    });
    assert.ok(await waitForHealth(prod, (s, b) => b.db === 'connected', 20000), prod.log);
    assert.match(prod.log, /email provider: smtp\b/, 'the test server must use only the local test SMTP, never a real Gmail relay');
    // A browser on the frontend site. Deliberately no X-Forwarded-Proto: the attributes must not depend on proxy headers.
    const site = { Origin: CLIENT_URL };
    const tokenCookie = (c) => c.setCookies.find((x) => x.startsWith('lumina_token='));
    const attrs = (cookie) => cookie.split(';').slice(1).map((a) => a.trim().toLowerCase());
    const assertProdCookie = (cookie, label) => {
        assert.ok(cookie, `${label}: Set-Cookie present`);
        const a = attrs(cookie);
        for (const wanted of ['httponly', 'secure', 'samesite=none', 'path=/']) assert.ok(a.includes(wanted), `${label}: ${wanted} in ${a.join('; ')}`);
        assert.ok(!a.some((x) => x.startsWith('domain=')), `${label}: no hard-coded Domain`);
        return a;
    };
    const assertCors = (headers) => {
        assert.equal(headers.get('access-control-allow-origin'), CLIENT_URL, 'exact frontend origin');
        assert.equal(headers.get('access-control-allow-credentials'), 'true');
    };

    // Preflight for the credentialed session check (axios adds X-Requested-With, which needs one)
    const pre = await fetch(`${prod.base}/api/auth/me`, { method: 'OPTIONS', headers: { ...site, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'x-requested-with' } });
    assert.equal(pre.status, 204);
    assertCors(pre.headers);

    // Sign-in without "remember me": session cookie (no Expires), 12 h token
    const c = new Client(prod.base);
    const login = await c.post('/api/auth/login', { identifier: 'rely_one', password: PASSWORD }, site);
    assert.equal(login.status, 200, JSON.stringify(login.data));
    assertCors(login.headers);
    const a = assertProdCookie(tokenCookie(c), 'sign-in');
    assert.ok(!a.some((x) => x.startsWith('expires=') || x.startsWith('max-age=')), 'browser-session cookie');
    const token = c.cookie.slice('lumina_token='.length);
    const claims = jwt.decode(token);
    assert.equal(claims.exp - claims.iat, 12 * 3600);

    // The very next request carries the cookie and is authenticated
    const me = await c.get('/api/auth/me', site);
    assert.equal(me.status, 200, JSON.stringify(me.data));
    assert.equal(me.data.user.username, 'rely_one');
    assertCors(me.headers);

    // "Remember me": cookie and token both last 7 days
    const remembered = new Client(prod.base);
    assert.equal((await remembered.post('/api/auth/login', { identifier: 'rely_one', password: PASSWORD, rememberMe: true }, site)).status, 200);
    const ra = assertProdCookie(tokenCookie(remembered), 'remember-me sign-in');
    assert.ok(ra.includes('max-age=604800'), ra.join('; '));
    const expires = Date.parse(ra.find((x) => x.startsWith('expires=')).slice('expires='.length));
    assert.ok(Math.abs(expires - (Date.now() + 7 * 86400000)) < 120000, 'Expires is 7 days ahead');
    const rClaims = jwt.decode(remembered.cookie.slice('lumina_token='.length));
    assert.equal(rClaims.exp - rClaims.iat, 7 * 86400);

    // Same attributes when the request has no Origin header (so setting and clearing can never disagree)
    const noOrigin = new Client(prod.base);
    assert.equal((await noOrigin.post('/api/auth/login', { identifier: 'rely_one', password: PASSWORD })).status, 200);
    assertProdCookie(tokenCookie(noOrigin), 'sign-in without Origin');

    // Sign-out clears the cookie with matching attributes and revokes the token
    const out = await c.post('/api/auth/logout', {}, site);
    assert.equal(out.status, 200);
    const cleared = tokenCookie(c);
    assert.match(cleared, /^lumina_token=;/);
    const ca = assertProdCookie(cleared, 'sign-out');
    assert.ok(ca.includes('expires=thu, 01 jan 1970 00:00:00 gmt'), ca.join('; '));
    assert.equal((await c.get('/api/auth/me', site)).data.code, 'NO_TOKEN', 'browser no longer sends a cookie');
    const replay = new Client(prod.base);
    replay.cookie = `lumina_token=${token}`;
    const replayed = await replay.get('/api/auth/me', site);
    assert.equal(replayed.status, 401);
    assert.equal(replayed.data.code, 'TOKEN_REVOKED', 'the signed-out token cannot be reused');

    // A stale/invalid cookie is cleared with the same attributes too (even without Origin)
    const stale = new Client(prod.base);
    stale.cookie = 'lumina_token=not-a-valid-token';
    assert.equal((await stale.get('/api/auth/me')).data.code, 'TOKEN_INVALID');
    assertProdCookie(tokenCookie(stale), 'stale cookie cleared');

    assert.ok(!prod.log.includes(token) && !prod.log.includes(JWT_SECRET), 'tokens and secrets are never logged');
    assert.ok(!/❌|Unhandled|TypeError|ReferenceError/.test(prod.log), prod.log.slice(-2000));
    prod.proc.kill();
});

// ============================ PASSWORD RESET =============================

test('P1. reset email goes to the exact address entered, with a branded single-use 15-minute link', async () => {
    const c = main();
    assert.equal((await c.post('/api/auth/register', reg('reset'))).status, 201);
    const user = await col('users').findOne({ username: 'rely_reset' });
    // Activity that must survive the reset
    await col('assessmentresults').insertOne({ user: user._id, userId: user._id, marker: 'keep' });
    await col('conversations').insertOne({ userId: user._id, marker: 'keep' });
    await col('wellbeingcheckins').insertOne({ userId: user._id, marker: 'keep' });
    await col('posts').insertOne({ author: user._id, marker: 'keep' });
    servers.main.session = c;

    const r = await main().post('/api/auth/forgot-password', { email: '  Rely.Reset@Example.TEST ' });
    assert.equal(r.status, 200);
    assert.match(r.data.message, /If an account exists/);
    assert.ok(!JSON.stringify(r.data).match(/[A-Za-z0-9_-]{43}/), 'the raw token is never in the API response');

    const msg = await smtp.waitFor((m) => /Reset your Lumina password/.test(m.subject || ''));
    assert.ok(msg, 'reset email reached the SMTP server');
    assert.deepEqual(msg.to, ['rely.reset@example.test'], 'sent to the address the user entered – nobody else');
    assert.match(msg.from, /no-reply@lumina-test\.example\.org/);
    assert.ok(!msg.raw.includes('feedback-inbox@'), 'never sent to the site administrator');
    assert.match(msg.text, /https:\/\/lumina-test\.example\.org\/#\/reset-password\?token=[A-Za-z0-9_-]{43}/, 'link built from CLIENT_URL');
    assert.match(msg.text, /Reset password/, 'reset button');
    assert.match(msg.text, /expires in 15 minutes/);
    assert.match(msg.text, /Did not request this\?/);
    assert.match(msg.text, /Hi Reliability reset/, 'greeting');
    if (require('fs').existsSync(path.join(__dirname, '..', 'assets', 'email', 'lumina-logo.png'))) assert.match(msg.raw, /Content-ID: <lumina-logo>/i, 'Lumina logo embedded');

    const token = tokenFrom(msg);
    const record = await col('passwordresettokens').findOne({ userId: user._id });
    assert.equal(record.tokenHash, crypto.createHash('sha256').update(token).digest('hex'), 'only the SHA-256 hash is stored');
    assert.ok(!JSON.stringify(record).includes(token));
    const lifetime = record.expiresAt - record.createdAt;
    assert.ok(Math.abs(lifetime - 15 * 60 * 1000) < 2000, `expires 15 minutes after creation (got ${lifetime} ms)`);
    assert.ok(!servers.main.log.includes(token), 'the raw token is never logged');
    servers.main.firstToken = token;
});

test('P2. a new request invalidates the previous link; the newest link opens the reset page', async () => {
    smtp.messages.length = 0;
    await main().post('/api/auth/forgot-password', { email: 'rely.reset@example.test' });
    const msg = await smtp.waitFor((m) => /Reset your Lumina password/.test(m.subject || ''));
    const token = tokenFrom(msg);
    assert.notEqual(token, servers.main.firstToken);
    assert.equal((await main().post('/api/auth/reset-password/verify', { token: servers.main.firstToken })).status, 400, 'older link no longer works');
    const verify = await main().post('/api/auth/reset-password/verify', { token });
    assert.equal(verify.status, 200);
    assert.equal(verify.data.valid, true);
    servers.main.token = token;
});

test('P3. reset: validation keeps the link usable; success changes only the password; old one stops working', async () => {
    const { token } = servers.main;
    const before = await col('users').findOne({ username: 'rely_reset' });
    assert.equal((await main().post('/api/auth/reset-password', { token, password: 'weak', confirmPassword: 'weak' })).status, 400);
    assert.equal((await main().post('/api/auth/reset-password', { token, password: NEW_PASSWORD, confirmPassword: 'Different9Pass' })).status, 400);
    assert.equal((await main().post('/api/auth/reset-password/verify', { token })).status, 200, 'typos do not burn the link');

    const r = await main().post('/api/auth/reset-password', { token, password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.match(r.data.message, /sign in with your new password/i);

    const after = await col('users').findOne({ _id: before._id });
    assert.notEqual(after.password, before.password);
    assert.match(after.password, /^\$2[ab]\$12\$/, 'stored as a bcrypt hash');
    assert.ok(await bcrypt.compare(NEW_PASSWORD, after.password));
    assert.equal(after.email, before.email);
    assert.equal(after.username, before.username);
    assert.equal(String(after._id), String(before._id), 'same account id');

    assert.equal((await main().post('/api/auth/login', { identifier: 'rely.reset@example.test', password: PASSWORD })).status, 401, 'old password rejected');
    const login = await main().post('/api/auth/login', { identifier: 'rely.reset@example.test', password: NEW_PASSWORD });
    assert.equal(login.status, 200, 'new password works');
    assert.equal(login.data.user.username, 'rely_reset');
    assert.equal((await servers.main.session.get('/api/auth/me')).status, 401, 'sessions from before the reset are signed out');

    for (const [name, field] of [['assessmentresults', 'user'], ['conversations', 'userId'], ['wellbeingcheckins', 'userId'], ['posts', 'author']]) {
        assert.equal(await col(name).countDocuments({ [field]: before._id, marker: 'keep' }), 1, `${name} kept`);
    }
});

test('P4. used, expired and invalid links are rejected', async () => {
    const reuse = await main().post('/api/auth/reset-password', { token: servers.main.token, password: 'Another9Secret', confirmPassword: 'Another9Secret' });
    assert.equal(reuse.status, 400);
    assert.equal(reuse.data.code, 'INVALID_TOKEN');

    const user = await col('users').findOne({ username: 'rely_reset' });
    const raw = crypto.randomBytes(32).toString('base64url');
    await col('passwordresettokens').insertOne({ userId: user._id, tokenHash: crypto.createHash('sha256').update(raw).digest('hex'), expiresAt: new Date(Date.now() - 1000), usedAt: null, invalidatedAt: null, createdAt: new Date(Date.now() - 16 * 60 * 1000) });
    assert.equal((await main().post('/api/auth/reset-password/verify', { token: raw })).status, 400, 'expired link rejected on open');
    assert.equal((await main().post('/api/auth/reset-password', { token: raw, password: 'Another9Secret', confirmPassword: 'Another9Secret' })).data.code, 'INVALID_TOKEN');

    for (const token of [crypto.randomBytes(32).toString('base64url'), 'not-a-token', '', { $ne: null }]) {
        const r = await main().post('/api/auth/reset-password', { token, password: 'Another9Secret', confirmPassword: 'Another9Secret' });
        assert.equal(r.status, 400, `invalid token ${JSON.stringify(token)}`);
    }
    assert.ok(await bcrypt.compare(NEW_PASSWORD, (await col('users').findOne({ _id: user._id })).password), 'password unchanged by rejected attempts');
});

test('P5. email provider down: neutral response, failure recorded, sign-in unaffected', async () => {
    await smtp.close();
    const r = await main().post('/api/auth/forgot-password', { email: 'rely.one@example.test' });
    assert.equal(r.status, 200);
    assert.match(r.data.message, /If an account exists/);
    const user = await col('users').findOne({ username: 'rely_one' });
    let delivery;
    for (let i = 0; i < 60 && !(delivery?.status === 'failed'); i++) {
        await sleep(100);
        delivery = await col('emaildeliveries').findOne({ userId: user._id, type: 'password_reset' });
    }
    assert.equal(delivery?.status, 'failed', 'the failed delivery is recorded for the admin email dashboard');
    assert.match(servers.main.log, /Email password_reset → r\*\*\*@example\.test: failed via smtp/);
    assert.equal((await main().post('/api/auth/login', { identifier: 'rely_one', password: PASSWORD })).status, 200);
});

// ============================ DATABASE OUTAGES ===========================

test('D1. database unreachable: quick 503 instead of a misleading error, retries continue, credentials never logged', async () => {
    const closed = await freePort();
    const down = startServer('down', PORT + 1, {
        MONGO_URI: `mongodb://lumina_user:${DB_PASSWORD}@127.0.0.1:${closed}/lumina_down`,
        MONGO_SELECTION_TIMEOUT_MS: '500',
        DB_WAIT_MS: '500',
    });
    const health = await waitForHealth(down, (s) => s === 503, 15000);
    assert.ok(health, down.log);
    assert.equal(health.body.db, 'disconnected');

    const started = Date.now();
    const r = await new Client(down.base).post('/api/auth/login', { identifier: 'rely_one', password: PASSWORD });
    assert.equal(r.status, 503);
    assert.equal(r.data.code, 'DB_UNAVAILABLE');
    assert.match(r.data.message, /temporarily unavailable/);
    assert.ok(Date.now() - started < 4000, 'answered quickly');

    for (let i = 0; i < 40 && !/attempt 2\)/.test(down.log); i++) await sleep(250);
    assert.match(down.log, /MongoDB connection failed \(attempt 1\)/);
    assert.match(down.log, /MongoDB connection failed \(attempt 2\)/, 'keeps retrying');
    assert.ok(!down.log.includes(DB_PASSWORD), 'database password never logged');
    down.proc.kill();
});

test('D2. database reachable only after start-up: the server connects by itself, sign-in then works', async () => {
    const port = await freePort();
    const recover = startServer('recover', PORT + 2, {
        MONGO_URI: `mongodb://127.0.0.1:${port}/${RECOVER_DB}`,
        MONGO_SELECTION_TIMEOUT_MS: '700',
    });
    for (let i = 0; i < 60 && !/attempt 2\)/.test(recover.log); i++) await sleep(250);
    assert.match(recover.log, /attempt 2\)/, 'first attempts failed');

    // The database "wakes up": a TCP proxy to the real MongoDB starts listening on that port
    const target = new URL(MONGO_BASE.replace(/^mongodb:/, 'http:'));
    proxy = net.createServer((client) => {
        const upstream = net.connect(Number(target.port || 27017), target.hostname);
        client.pipe(upstream).pipe(client);
        upstream.on('error', () => client.destroy());
        client.on('error', () => upstream.destroy());
    });
    await new Promise((r) => proxy.listen(port, '127.0.0.1', r));

    const healthy = await waitForHealth(recover, (s, b) => s === 200 && b.db === 'connected', 30000);
    assert.ok(healthy, recover.log);
    assert.match(recover.log, new RegExp(`MongoDB connected – database "${RECOVER_DB}"`));
    const c = new Client(recover.base);
    assert.equal((await c.post('/api/auth/register', reg('late'))).status, 201);
    assert.equal((await c.post('/api/auth/logout')).status, 200);
    assert.equal((await c.post('/api/auth/login', { identifier: 'rely_late', password: PASSWORD })).status, 200);
    recover.proc.kill();
});

test('server logs contain no unexpected errors', () => {
    assert.ok(!/Unhandled|TypeError|ReferenceError|ValidationError/.test(servers.main.log), servers.main.log.slice(-2000));
});
