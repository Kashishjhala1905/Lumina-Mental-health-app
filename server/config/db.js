// MongoDB connection.
// - Never gives up: if the first connection fails (database asleep, network blip, DNS issue), it keeps
//   retrying with backoff instead of leaving the API running without a database. Before this, one failed
//   attempt at start-up left the server answering every sign-in with an error until it was restarted.
// - Logs which database is used (host + name, never credentials), so it is easy to confirm that every
//   deployment points at the same database. Accounts only exist in the database they were created in.
// - The system DNS resolver is used by default. Only when a mongodb+srv lookup fails with it (some ISP
//   resolvers refuse SRV queries) does it retry with public resolvers (MONGO_DNS_SERVERS, default 8.8.8.8, 1.1.1.1).
const dns = require('dns');
const mongoose = require('mongoose');

const RETRY_MIN_MS = 2000;
const RETRY_MAX_MS = 30000;

let attempts = 0;
let connecting = null;
let retryTimer = null;
let dnsFallbackUsed = false;
let listenersAttached = false;

/** Removes credentials from anything that looks like a connection string. */
const redact = (text) => String(text || '').replace(/(mongodb(?:\+srv)?:\/\/)[^@/\s]*@/gi, '$1<credentials>@');

/** Scheme, hosts and database name of a MongoDB URI, without credentials. */
function describeMongoUri(uri) {
    const match = /^(mongodb(?:\+srv)?):\/\/(?:[^@/]*@)?([^/?]+)(?:\/([^?]*))?/i.exec(String(uri || '').trim());
    if (!match) return null;
    let dbName = match[3] || '';
    try { dbName = decodeURIComponent(dbName); } catch { /* keep raw */ }
    return { scheme: match[1].toLowerCase(), hosts: match[2], dbName };
}

const isSrvLookupError = (err) => /querySrv|queryTxt/i.test(String(err?.message)) || err?.syscall === 'querySrv';

function attachListeners() {
    if (listenersAttached) return;
    listenersAttached = true;
    const conn = mongoose.connection;
    conn.on('disconnected', () => { if (attempts > 0) console.warn('⚠️  MongoDB disconnected – the driver is reconnecting automatically.'); });
    conn.on('reconnected', () => console.log('✅ MongoDB reconnected'));
}

async function attemptConnection(uri) {
    attempts += 1;
    const dbName = (process.env.MONGO_DB_NAME || '').trim();
    try {
        await mongoose.connect(uri, {
            serverSelectionTimeoutMS: parseInt(process.env.MONGO_SELECTION_TIMEOUT_MS, 10) || 15000,
            ...(dbName ? { dbName } : {}),
        });
        const { host, name } = mongoose.connection;
        console.log(`✅ MongoDB connected – database "${name}" on ${host}${attempts > 1 ? ` (after ${attempts} attempts)` : ''}`);
        if (!dbName && !describeMongoUri(uri)?.dbName) {
            console.warn(`⚠️  MONGO_URI does not name a database, so MongoDB uses "${name}". Every deployment that should share accounts must use exactly the same URI, including the database name.`);
        }
        return true;
    } catch (err) {
        if (!dnsFallbackUsed && isSrvLookupError(err)) {
            dnsFallbackUsed = true;
            const servers = (process.env.MONGO_DNS_SERVERS || '8.8.8.8,1.1.1.1').split(',').map((s) => s.trim()).filter(Boolean);
            console.warn(`⚠️  MongoDB SRV lookup failed with the system DNS resolver (${err.code || 'error'}); retrying with ${servers.join(', ')}.`);
            dns.setServers(servers);
            return attemptConnection(uri);
        }
        const delay = Math.min(RETRY_MIN_MS * 2 ** Math.min(attempts - 1, 10), RETRY_MAX_MS);
        console.error(`❌ MongoDB connection failed (attempt ${attempts}): ${redact(err.message)}. Retrying in ${Math.round(delay / 1000)}s.`);
        retryTimer = setTimeout(() => { connecting = attemptConnection(uri); }, delay);
        retryTimer.unref?.();
        return false;
    }
}

/**
 * Connects to MongoDB (idempotent). Resolves true once connected, false if the first attempt failed
 * (retries then continue in the background). Never throws.
 */
function connectDB() {
    if (connecting) return connecting;
    const uri = (process.env.MONGO_URI || '').trim();
    if (!uri) {
        console.error('❌ MONGO_URI is not set. The API cannot sign anyone in until it is configured.');
        connecting = Promise.resolve(false);
        return connecting;
    }
    const info = describeMongoUri(uri);
    if (!info) {
        console.error('❌ MONGO_URI is not a valid mongodb:// or mongodb+srv:// connection string.');
        connecting = Promise.resolve(false);
        return connecting;
    }
    attachListeners();
    connecting = attemptConnection(uri);
    return connecting;
}

const isConnected = () => mongoose.connection.readyState === 1;

/** Resolves true as soon as the database is connected, or false after `timeoutMs`. */
async function waitForConnection(timeoutMs = 10000) {
    const deadline = Date.now() + timeoutMs;
    while (!isConnected()) {
        if (Date.now() >= deadline) return false;
        await new Promise((r) => setTimeout(r, 200));
    }
    return true;
}

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.isConnected = isConnected;
module.exports.waitForConnection = waitForConnection;
module.exports.describeMongoUri = describeMongoUri;
module.exports.redact = redact;
