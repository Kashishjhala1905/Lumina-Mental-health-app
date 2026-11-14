// Start-up configuration report. Prints which settings are missing or unsafe, never their values,
// so a misconfigured deployment explains itself in the host's logs (e.g. Render → Logs).
const { getAllowedOrigins } = require('../middleware/security');
const { appUrlIssues, getAppBaseUrl } = require('../services/email/appUrl');
const { getProvider } = require('../services/email/providers');

function configProblems(env = process.env) {
    const isProd = env.NODE_ENV === 'production';
    const problems = [];
    const warnings = [];

    if (!(env.MONGO_URI || '').trim()) problems.push('MONGO_URI is not set – nobody can register or sign in.');
    if (!(env.JWT_SECRET || '').trim()) (isProd ? problems : warnings).push('JWT_SECRET is not set – sessions cannot be signed (production refuses to start).');
    if (isProd && !(env.DATA_ENCRYPTION_KEY || '').trim()) warnings.push('DATA_ENCRYPTION_KEY is not set – sensitive victim-support text is stored unencrypted.');

    const origins = getAllowedOrigins();
    if (isProd && !origins.length) problems.push('CLIENT_URL is not set – browsers on the Lumina website are blocked by CORS, so sign-in fails with "Cannot reach the Lumina server".');
    if (isProd && origins.some((o) => /localhost|127\.0\.0\.1/.test(o))) warnings.push('CLIENT_URL contains a localhost address in production.');
    for (const issue of appUrlIssues()) (isProd ? problems : warnings).push(issue);
    const sameSite = (env.COOKIE_SAMESITE || '').trim().toLowerCase();
    if (isProd && (sameSite === 'lax' || sameSite === 'strict')) {
        warnings.push(`COOKIE_SAMESITE=${sameSite} – browsers drop this cookie when the website and the API are on different sites (e.g. vercel.app → onrender.com), so users look signed out right after signing in. Remove it unless both are served from the same site.`);
    }

    const provider = getProvider();
    if (!provider.isConfigured()) {
        (isProd ? problems : warnings).push(`Email is not configured (${provider.configIssues().join('; ')}) – password reset emails are NOT sent.`);
    }
    return { problems, warnings, origins, provider: provider.name, appUrl: getAppBaseUrl() };
}

function reportStartupConfig() {
    const { problems, warnings, origins, provider, appUrl } = configProblems();
    console.log(`ℹ️  Allowed browser origins (CLIENT_URL): ${origins.length ? origins.join(', ') : '(none)'}`);
    console.log(`ℹ️  Password reset links: ${appUrl ? `${appUrl}/#/reset-password?token=…` : '(not configured)'} · email provider: ${provider}`);
    for (const p of problems) console.error(`❌ Configuration: ${p}`);
    for (const w of warnings) console.warn(`⚠️  Configuration: ${w}`);
}

module.exports = { configProblems, reportStartupConfig };
