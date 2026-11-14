// Email providers. Each provider implements:
//   name, isConfigured(), configIssues(), send({ from, to, subject, html, text, idempotencyKey, tags }) → { messageId }
//   optional verify() → { ok, message }
//   optional idempotent: true when the provider de-duplicates by idempotencyKey (retries can never send twice)
// Errors are thrown as EmailError with { code, retryable, uncertain } so the caller can retry safely.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const axios = require('axios');

class EmailError extends Error {
    constructor(code, message, { retryable = false, uncertain = false, status } = {}) {
        super(message);
        this.code = code;
        this.retryable = retryable;
        this.uncertain = uncertain;
        this.status = status;
    }
}

const timeoutMs = () => parseInt(process.env.EMAIL_TIMEOUT_MS, 10) || 10000;

// ---------------------------------------------------------------------------
// Resend – HTTPS API (https://resend.com/docs/api-reference/emails/send-email)
// Idempotency-Key makes retries safe: the provider will not send the same email twice.
// ---------------------------------------------------------------------------
const resend = {
    name: 'resend',
    idempotent: true,
    isConfigured: () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM),
    configIssues: () => [
        !process.env.RESEND_API_KEY && 'RESEND_API_KEY is not set',
        !process.env.EMAIL_FROM && 'EMAIL_FROM is not set (must use a domain verified in Resend)',
    ].filter(Boolean),
    async send({ from, to, subject, html, text, idempotencyKey, tags }) {
        const baseUrl = (process.env.RESEND_API_URL || 'https://api.resend.com').replace(/\/+$/, '');
        try {
            const res = await axios.post(`${baseUrl}/emails`, {
                from, to: [to], subject, html, text,
                tags: (tags || []).map(([name, value]) => ({ name, value: String(value).replace(/[^A-Za-z0-9_-]/g, '_') })),
            }, {
                timeout: timeoutMs(),
                headers: {
                    Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
                    'Content-Type': 'application/json',
                    ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey.slice(0, 256) } : {}),
                },
            });
            if (!res.data?.id) throw new EmailError('invalid_response', 'Provider response did not include a message id', { retryable: false, uncertain: true });
            return { messageId: res.data.id };
        } catch (err) {
            if (err instanceof EmailError) throw err;
            const status = err.response?.status;
            const providerName = err.response?.data?.name;
            if (status === 401 || status === 403) throw new EmailError('auth', `Provider rejected the API key (${providerName || status})`, { status });
            if (status === 409) throw new EmailError('idempotency_conflict', 'Provider reported an idempotency conflict', { status, uncertain: true });
            if (status === 400 || status === 422) throw new EmailError('invalid_request', `Provider rejected the message (${providerName || status})`, { status });
            if (status === 429) throw new EmailError('rate_limited', 'Provider rate limit reached', { status, retryable: true });
            if (status >= 500) throw new EmailError('provider_error', `Provider error (${status})`, { status, retryable: true });
            if (['ECONNABORTED', 'ETIMEDOUT'].includes(err.code)) throw new EmailError('timeout', 'Provider request timed out', { retryable: true, uncertain: true });
            if (['ENOTFOUND', 'ECONNREFUSED', 'ECONNRESET', 'EAI_AGAIN'].includes(err.code)) throw new EmailError('network', `Network error (${err.code})`, { retryable: true });
            throw new EmailError('unknown', err.message || 'Unknown provider error', { retryable: false, uncertain: true });
        }
    },
    async verify() {
        // Sending-only API keys cannot call management endpoints, so the only reliable check is a test send.
        return { ok: this.isConfigured(), message: this.isConfigured() ? 'Configured. Send a test email to confirm the key and sender domain.' : this.configIssues().join('; ') };
    },
};

// ---------------------------------------------------------------------------
// SMTP – any standard SMTP server (Gmail app password, Brevo, SendGrid SMTP, Mailgun SMTP, ...)
// SMTP has no idempotency, so errors after the DATA command are "uncertain" and are not retried.
// ---------------------------------------------------------------------------
// Accepts both naming styles: SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/SMTP_SECURE
// and EMAIL_HOST/EMAIL_PORT/EMAIL_USER/EMAIL_PASSWORD/EMAIL_SECURE (e.g. Brevo: smtp-relay.brevo.com:587).
function smtpConfig() {
    const env = process.env;
    const port = parseInt(env.SMTP_PORT || env.EMAIL_PORT, 10) || 587;
    const secureRaw = env.SMTP_SECURE ?? env.EMAIL_SECURE;
    return {
        host: (env.SMTP_HOST || env.EMAIL_HOST || '').trim(),
        port,
        secure: secureRaw !== undefined && secureRaw !== '' ? secureRaw === 'true' : port === 465,
        user: (env.SMTP_USER || env.EMAIL_USER || '').trim(),
        pass: env.SMTP_PASS || env.EMAIL_PASSWORD || '',
        requireTLS: (env.SMTP_REQUIRE_TLS ?? env.EMAIL_REQUIRE_TLS) === 'true',
        ignoreTLS: (env.SMTP_IGNORE_TLS ?? env.EMAIL_IGNORE_TLS) === 'true', // local development/test servers only
    };
}

let smtpTransport = null;
let smtpKey = '';
function getSmtpTransport() {
    const cfg = smtpConfig();
    const key = [cfg.host, cfg.port, cfg.user, cfg.secure, cfg.requireTLS, cfg.ignoreTLS].join('|');
    if (smtpTransport && smtpKey === key) return smtpTransport;
    const nodemailer = require('nodemailer');
    smtpTransport = nodemailer.createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: cfg.secure,
        requireTLS: cfg.requireTLS,
        ignoreTLS: cfg.ignoreTLS,
        auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
        connectionTimeout: timeoutMs(),
        greetingTimeout: timeoutMs(),
        socketTimeout: timeoutMs() + 5000,
    });
    smtpKey = key;
    return smtpTransport;
}

function classifySmtpError(err) {
    const code = err.code;
    const response = err.responseCode;
    const afterData = err.command === 'DATA' || err.command === 'DATA END' || /^\.$/.test(err.command || '');
    if (code === 'EAUTH') return new EmailError('auth', 'SMTP authentication failed – check EMAIL_USER / EMAIL_PASSWORD (or SMTP_USER / SMTP_PASS)', { status: response });
    if (response && response >= 500) return new EmailError('rejected', `SMTP server rejected the message (${response})`, { status: response });
    if (response && [421, 450, 451, 452].includes(response)) return new EmailError('temporary_failure', `SMTP temporary failure (${response})`, { status: response, retryable: !afterData, uncertain: afterData });
    if (['ETIMEDOUT', 'ESOCKET', 'ECONNECTION', 'ECONNRESET'].includes(code) || err.command === 'CONN') {
        // Render sets RENDER=true. Its free instances block outbound SMTP (ports 25/465/587) entirely.
        const hint = process.env.RENDER ? ' – Render free instances block SMTP ports; use the Gmail relay (GMAIL_RELAY_URL, see docs/GMAIL_RELAY.md)' : '';
        return afterData
            ? new EmailError('timeout', 'Connection lost after the message was submitted – delivery uncertain', { uncertain: true })
            : new EmailError('network', `Could not reach the SMTP server (${code || 'connection error'})${hint}`, { retryable: true });
    }
    if (code === 'EENVELOPE') return new EmailError('invalid_recipient', 'The recipient address was rejected');
    return new EmailError('unknown', err.message || 'Unknown SMTP error', { uncertain: true });
}

const smtp = {
    name: 'smtp',
    supportsInlineImages: true,
    isConfigured: () => !!(smtpConfig().host && process.env.EMAIL_FROM),
    configIssues: () => {
        const cfg = smtpConfig();
        return [
            !cfg.host && 'EMAIL_HOST (or SMTP_HOST) is not set',
            !process.env.EMAIL_FROM && 'EMAIL_FROM is not set',
            cfg.host && !cfg.user && 'EMAIL_USER (or SMTP_USER) is not set (most providers require authentication)',
            cfg.host && cfg.user && !cfg.pass && 'EMAIL_PASSWORD (or SMTP_PASS) is not set',
        ].filter(Boolean);
    },
    async send({ from, to, subject, html, text, idempotencyKey, attachments }) {
        try {
            const info = await getSmtpTransport().sendMail({
                from, to, subject, html, text,
                attachments: attachments?.length ? attachments : undefined,
                headers: idempotencyKey ? { 'X-Lumina-Ref': crypto.createHash('sha256').update(idempotencyKey).digest('hex').slice(0, 32) } : undefined,
            });
            if (info.rejected?.length) throw new EmailError('invalid_recipient', 'The SMTP server rejected the recipient');
            return { messageId: info.messageId };
        } catch (err) {
            if (err instanceof EmailError) throw err;
            throw classifySmtpError(err);
        }
    },
    async verify() {
        try {
            await getSmtpTransport().verify();
            return { ok: true, message: 'SMTP connection and authentication succeeded.' };
        } catch (err) {
            const e = classifySmtpError(err);
            return { ok: false, message: e.message, code: e.code };
        }
    },
};

// ---------------------------------------------------------------------------
// Gmail relay – a Google Apps Script web app (server/scripts/gmail-relay.gs) deployed from the sending
// Gmail account. Mail goes out through Gmail itself, but the server talks to it over HTTPS (port 443),
// so it works where SMTP ports are blocked (e.g. Render's free plan). The script checks a shared secret
// and de-duplicates by idempotency key, so retries never send twice. Setup: docs/GMAIL_RELAY.md
// ---------------------------------------------------------------------------
const RELAY_MIN_SECRET = 32;
const relayConfig = () => ({
    url: (process.env.GMAIL_RELAY_URL || '').trim(),
    secret: (process.env.GMAIL_RELAY_SECRET || '').trim(),
});
const relayTimeoutMs = () => parseInt(process.env.EMAIL_TIMEOUT_MS, 10) || 20000; // Apps Script can take a few seconds to start
const maskAddress = (email = '') => { const [l, d] = String(email).split('@'); return d ? `${l.slice(0, 1)}***@${d}` : 'the relay account'; };
/** Display name from EMAIL_FROM ("Lumina <x@gmail.com>" → "Lumina"). Gmail always sends from the account's own address. */
const displayName = (from) => (/^\s*"?([^"<]+?)"?\s*</.exec(from || '')?.[1] || 'Lumina').trim().slice(0, 60);

async function relayRequest(body) {
    const { url } = relayConfig();
    let res;
    try {
        // Apps Script answers a POST with a 302 to a one-time URL that holds the JSON result; axios follows it.
        res = await axios.post(url, body, {
            timeout: relayTimeoutMs(),
            maxRedirects: 5,
            headers: { 'Content-Type': 'application/json' },
            responseType: 'text',
            transformResponse: [(d) => d],
            validateStatus: () => true,
        });
    } catch (err) {
        if (['ECONNABORTED', 'ETIMEDOUT'].includes(err.code)) throw new EmailError('timeout', 'Gmail relay request timed out', { retryable: true, uncertain: true });
        if (['ENOTFOUND', 'ECONNREFUSED', 'ECONNRESET', 'EAI_AGAIN', 'EHOSTUNREACH'].includes(err.code)) throw new EmailError('network', `Could not reach the Gmail relay (${err.code})`, { retryable: true });
        throw new EmailError('unknown', 'Gmail relay request failed', { uncertain: true });
    }
    if (res.status === 404) throw new EmailError('relay_misconfigured', 'Gmail relay URL not found – GMAIL_RELAY_URL must be the web app URL ending in /exec', { status: 404 });
    if (res.status === 429) throw new EmailError('rate_limited', 'Gmail relay rate limit reached', { status: 429, retryable: true });
    if (res.status >= 500) throw new EmailError('provider_error', `Gmail relay error (${res.status})`, { status: res.status, retryable: true });
    let data = null;
    try { data = JSON.parse(res.data); } catch { /* not JSON */ }
    if (!data || typeof data !== 'object') {
        // Typically a Google sign-in page: the web app is not deployed with "Who has access: Anyone"
        throw new EmailError('relay_misconfigured', 'Gmail relay did not answer with JSON – deploy the Apps Script as a web app with "Execute as: Me" and "Who has access: Anyone"', { status: res.status });
    }
    return data;
}

const RELAY_ERRORS = {
    unauthorized: ['auth', 'Gmail relay rejected GMAIL_RELAY_SECRET – it must equal the RELAY_SECRET script property'],
    relay_not_configured: ['relay_misconfigured', 'Gmail relay is missing its RELAY_SECRET script property (Apps Script → Project Settings → Script Properties)'],
    quota_exceeded: ['rate_limited', 'Gmail daily sending limit reached – sending resumes within 24 hours'],
    invalid_recipient: ['invalid_recipient', 'The recipient address was rejected'],
    invalid_request: ['invalid_request', 'Gmail relay rejected the message'],
    busy: ['temporary_failure', 'Gmail relay was busy', { retryable: true }],
    send_failed: ['provider_error', 'Gmail could not send the message', { retryable: true }],
};
function relayError(data) {
    const [code, message, opts] = RELAY_ERRORS[data.error] || ['unknown', 'Gmail relay returned an unexpected answer', { uncertain: true }];
    const detail = ['send_failed', 'invalid_request'].includes(data.error) && data.message ? `: ${String(data.message).slice(0, 200)}` : '';
    return new EmailError(code, message + detail, opts || {});
}

const gmailRelay = {
    name: 'gmail-relay',
    supportsInlineImages: true,
    idempotent: true,
    configIssues: () => {
        const { url, secret } = relayConfig();
        return [
            !url && 'GMAIL_RELAY_URL is not set (the Apps Script web app URL ending in /exec)',
            url && !/^https:\/\//.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url) && 'GMAIL_RELAY_URL must start with https://',
            !secret && 'GMAIL_RELAY_SECRET is not set',
            secret && secret.length < RELAY_MIN_SECRET && `GMAIL_RELAY_SECRET must be at least ${RELAY_MIN_SECRET} characters`,
        ].filter(Boolean);
    },
    isConfigured: () => gmailRelay.configIssues().length === 0,
    async send({ from, to, subject, html, text, idempotencyKey, attachments }) {
        const inlineImages = (attachments || [])
            .filter((a) => a.cid && a.path && fs.existsSync(a.path))
            .map((a) => ({ cid: a.cid, filename: a.filename || a.cid, contentType: 'image/png', base64: fs.readFileSync(a.path).toString('base64') }));
        const data = await relayRequest({
            secret: relayConfig().secret, action: 'send', to, subject, html, text, fromName: displayName(from), idempotencyKey, inlineImages,
        });
        if (!data.ok) throw relayError(data);
        return { messageId: `gmail-relay:${data.id}` };
    },
    async verify() {
        try {
            const data = await relayRequest({ secret: relayConfig().secret, action: 'ping' });
            if (!data.ok) { const e = relayError(data); return { ok: false, message: e.message, code: e.code }; }
            return { ok: true, message: `Gmail relay reachable – sending as ${maskAddress(data.account)}, ${data.remainingQuota} emails left today.` };
        } catch (err) {
            return { ok: false, message: err.message, code: err.code };
        }
    },
};

// ---------------------------------------------------------------------------
// Outbox – DEVELOPMENT ONLY. Writes emails to server/.dev-outbox instead of sending them.
// Status is "captured" (never "accepted"/"delivered"). Disabled when NODE_ENV=production.
// ---------------------------------------------------------------------------
const OUTBOX_DIR = path.join(__dirname, '..', '..', '.dev-outbox');
const outbox = {
    name: 'outbox',
    supportsInlineImages: true,
    isConfigured: () => process.env.NODE_ENV !== 'production',
    configIssues: () => (process.env.NODE_ENV === 'production' ? ['The outbox provider is disabled in production'] : []),
    async send({ from, to, subject, html, text, attachments }) {
        fs.mkdirSync(OUTBOX_DIR, { recursive: true });
        // Inline (cid:) images become data URIs so the saved file renders like the real email
        for (const a of attachments || []) {
            if (a.cid && a.path && fs.existsSync(a.path)) {
                html = html.split(`cid:${a.cid}`).join(`data:image/png;base64,${fs.readFileSync(a.path).toString('base64')}`);
            }
        }
        const id = `${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomBytes(3).toString('hex')}`;
        const file = path.join(OUTBOX_DIR, `${id}.html`);
        const header = `<!-- DEV OUTBOX – NOT SENT\nFrom: ${from}\nTo: ${to}\nSubject: ${subject}\n\n${text.replace(/-->/g, '')}\n-->\n`;
        fs.writeFileSync(file, header + html);
        return { messageId: `outbox:${id}` };
    },
    async verify() {
        return { ok: this.isConfigured(), message: 'Development outbox: emails are written to server/.dev-outbox and never sent.' };
    },
};

const none = {
    name: 'none',
    isConfigured: () => false,
    configIssues: () => ['No email provider configured. Set GMAIL_RELAY_URL + GMAIL_RELAY_SECRET (Gmail relay, see docs/GMAIL_RELAY.md), RESEND_API_KEY, or EMAIL_HOST/EMAIL_USER/EMAIL_PASSWORD (SMTP), plus EMAIL_FROM.'],
    async send() { throw new EmailError('not_configured', 'No email provider configured'); },
    async verify() { return { ok: false, message: this.configIssues()[0] }; },
};

const PROVIDERS = { resend, 'gmail-relay': gmailRelay, smtp, outbox, none };

/**
 * Selected provider: EMAIL_PROVIDER, otherwise inferred from the credentials present.
 * The Gmail relay wins over SMTP, so leftover SMTP settings on a host that blocks SMTP do not matter.
 * In automated tests (NODE_ENV=test) the relay is only used when selected explicitly, so a developer's
 * real relay in server/.env can never send test emails.
 */
function getProvider() {
    const explicit = (process.env.EMAIL_PROVIDER || '').trim().toLowerCase();
    if (explicit && PROVIDERS[explicit]) return PROVIDERS[explicit];
    if (process.env.RESEND_API_KEY) return resend;
    if (relayConfig().url && process.env.NODE_ENV !== 'test') return gmailRelay;
    if (smtpConfig().host) return smtp;
    return none;
}

module.exports = { EmailError, getProvider, PROVIDERS, classifySmtpError, smtpConfig, OUTBOX_DIR, relayError, displayName };
