const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const COOKIE_NAME = 'lumina_token';
const SESSION_TTL = '12h';           // token lifetime when "remember me" is off
const REMEMBER_TTL_DAYS = 7;         // token + cookie lifetime when "remember me" is on

let devSecret;

/**
 * Returns the JWT signing secret.
 * Production refuses to start without JWT_SECRET; development falls back to a
 * per-process random secret (sessions then reset on restart) and logs a warning.
 */
function getJwtSecret() {
    const secret = process.env.JWT_SECRET && process.env.JWT_SECRET.trim();
    if (secret) return secret;
    if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_SECRET must be set in production');
    }
    if (!devSecret) {
        devSecret = crypto.randomBytes(48).toString('hex');
        console.warn('⚠️  JWT_SECRET is not set. Using a temporary development secret; logins reset when the server restarts.');
    }
    return devSecret;
}

function signToken(user, rememberMe = false) {
    return jwt.sign(
        { id: String(user._id || user.id), role: user.role, tv: user.tokenVersion || 0 },
        getJwtSecret(),
        {
            expiresIn: rememberMe ? `${REMEMBER_TTL_DAYS}d` : SESSION_TTL,
            // Unique session id, so signing out can revoke this one token without touching other devices
            jwtid: crypto.randomUUID(),
        }
    );
}

function verifyToken(token) {
    return jwt.verify(token, getJwtSecret());
}

/**
 * SameSite mode for the session cookie. COOKIE_SAMESITE wins when set.
 *
 * Production defaults to `None` (always with Secure): the frontend (vercel.app) and the API (onrender.com)
 * are different sites, and browsers never store or send a Lax/Strict cookie on cross-site fetch/XHR, so
 * the user would look signed out right after a successful sign-in. This is decided from configuration
 * only, never from request headers, so every response (sign-in, sign-out, clearing a stale session) sets
 * the cookie with identical attributes. CSRF protection comes from the Origin allow-list (verifyOrigin).
 *
 * Outside production the cookie is `Lax`, except for HTTPS requests from an allow-listed frontend on a
 * different host, which get `None` for the same reason.
 */
function resolveSameSite(req) {
    const configured = (process.env.COOKIE_SAMESITE || '').trim().toLowerCase();
    if (['lax', 'strict', 'none'].includes(configured)) return configured;
    if (process.env.NODE_ENV === 'production') return 'none';
    const origin = req?.get?.('origin');
    if (!origin || !req.secure) return 'lax';
    try {
        const { protocol, host } = new URL(origin);
        // Lazy require: security.js imports this module
        const { getAllowedOrigins } = require('../middleware/security');
        if (host !== req.get('host') && getAllowedOrigins().includes(`${protocol}//${host}`)) return 'none';
    } catch {
        // malformed Origin header – keep the strict default
    }
    return 'lax';
}

function cookieOptions(rememberMe = false, req) {
    const isProd = process.env.NODE_ENV === 'production';
    const sameSite = resolveSameSite(req);
    const secure = sameSite === 'none' ? true : (process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProd);
    const options = {
        httpOnly: true,
        secure,
        sameSite,
        path: '/',
    };
    if (rememberMe) options.maxAge = REMEMBER_TTL_DAYS * 24 * 60 * 60 * 1000;
    return options;
}

function setAuthCookie(res, token, rememberMe = false) {
    res.cookie(COOKIE_NAME, token, cookieOptions(rememberMe, res.req));
}

function clearAuthCookie(res) {
    const { maxAge, ...options } = cookieOptions(false, res.req);
    res.clearCookie(COOKIE_NAME, options);
}

module.exports = {
    COOKIE_NAME,
    getJwtSecret,
    signToken,
    verifyToken,
    setAuthCookie,
    clearAuthCookie,
    cookieOptions,
};
