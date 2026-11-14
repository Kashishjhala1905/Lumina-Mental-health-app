const path = require('path');
const dotenv = require('dotenv');

// Load server/.env first, then fall back to the repository-root .env.
// dotenv never overrides variables that are already set.
dotenv.config({ path: path.join(__dirname, '.env'), quiet: true });
dotenv.config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { Server } = require('socket.io');
const { connectDB, isConnected, waitForConnection } = require('./config/db');
const { reportStartupConfig } = require('./config/startupCheck');
const { getJwtSecret } = require('./utils/authTokens');
const { sanitizeRequest, verifyOrigin, apiLimiter, getAllowedOrigins } = require('./middleware/security');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// Fail fast on a missing JWT secret in production; warn in development.
getJwtSecret();
if (process.env.NODE_ENV !== 'test') reportStartupConfig();

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

const allowedOrigins = getAllowedOrigins();
const reportedOrigins = new Set();
const corsOptions = {
    origin(origin, callback) {
        // Allow same-origin / non-browser requests (no Origin header) and allow-listed origins.
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        // A blocked origin means the browser cannot read any response (sign-in shows "Cannot reach the
        // Lumina server"). Say so once per origin, so a missing CLIENT_URL entry is obvious in the logs.
        if (reportedOrigins.size < 50 && !reportedOrigins.has(origin)) {
            reportedOrigins.add(origin);
            console.warn(`⚠️  CORS: blocked browser requests from ${origin.slice(0, 200)}. If this is the Lumina website, add it to CLIENT_URL (comma separated).`);
        }
        return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
};

// Middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors(corsOptions));
app.use(express.json({
    limit: '100kb',
    // Keep the raw body only for signed provider webhooks (signature verification needs exact bytes)
    verify: (req, res, buf) => { if (req.originalUrl.startsWith('/api/email/webhooks')) req.rawBody = buf.toString('utf8'); },
}));
app.use(cookieParser());
app.use(sanitizeRequest);
app.use('/api', verifyOrigin);
app.use('/api', apiLimiter);
// API responses carry personal data: never let the browser or a proxy cache them, so nothing
// private can be shown again (e.g. via the Back button) after signing out.
app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});

// Health check: 503 while the database is unavailable, so the host can see (and restart) a broken instance.
app.get('/api/health', (req, res) => {
    const connected = isConnected();
    res.status(connected ? 200 : 503).json({ success: connected, status: connected ? 'ok' : 'degraded', db: connected ? 'connected' : 'disconnected' });
});

// Every other API route needs the database. Right after a cold start the connection may still be opening,
// so wait briefly; if it is still unavailable, say so clearly instead of a slow, generic error.
const DB_WAIT_MS = parseInt(process.env.DB_WAIT_MS, 10) || 10000;
app.use('/api', async (req, res, next) => {
    if (isConnected() || await waitForConnection(DB_WAIT_MS)) return next();
    res.set('Retry-After', '30');
    return res.status(503).json({
        success: false,
        code: 'DB_UNAVAILABLE',
        message: 'Lumina is temporarily unavailable. Your account and data are safe – please try again in a minute.',
    });
});

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/appointment', require('./routes/appointmentRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/chatbot', require('./routes/chatbotRoutes'));
app.use('/api/resources', require('./routes/resourceRoutes'));
app.use('/api/community', require('./routes/communityRoutes'));
app.use('/api/counseling', require('./routes/counselingRoutes'));
app.use('/api/mood', require('./routes/moodRoutes'));
app.use('/api/assessments', require('./routes/assessmentRoutes'));
app.use('/api/feedback', require('./routes/feedbackRoutes'));
app.use('/api/history', require('./routes/historyRoutes'));
app.use('/api/victim-support', require('./routes/victimSupportRoutes'));
app.use('/api/counselor', require('./routes/counselorRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/internal', require('./routes/internalRoutes'));
app.use('/api/email/webhooks', require('./routes/emailWebhookRoutes'));

// Root route
app.get('/', (req, res) => {
    res.send('API is running...');
});

app.use('/api', notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Connect to DB (also runs when imported by Vercel's serverless runtime)
connectDB();

// Built-in resources are synced once per process (idempotent, race-safe)
require('mongoose').connection.once('open', () => {
    require('./services/resourceCatalog').ensureCatalogue().catch((err) => console.error('Resource catalogue sync failed:', err.message));
});

/**
 * Start the HTTP server, Socket.io and the centralized reminder scheduler.
 * Only used for long-running processes (local dev / VPS); serverless imports skip it.
 */
function startServer(port = PORT) {
    const server = http.createServer(app);
    const io = new Server(server, { cors: { origin: allowedOrigins, credentials: true } });
    io.on('connection', (socket) => console.log('Socket.io client connected', socket.id));
    app.set('io', io);

    const { startReminderScheduler } = require('./services/reminderScheduler');
    startReminderScheduler();

    server.listen(port, () => console.log(`Server running on port ${port}`));
    return server;
}

if (require.main === module) {
    startServer();
}

module.exports = app;
module.exports.startServer = startServer;
