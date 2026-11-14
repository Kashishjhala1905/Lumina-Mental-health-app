/**
 * Lumina Gmail relay – Google Apps Script web app.
 *
 * Sends Lumina's emails (password reset, security notices, reminders) from YOUR Gmail account. The Lumina
 * server calls this script over HTTPS, so it works on hosts that block SMTP (e.g. Render's free plan).
 *
 * Setup (5 minutes) – full guide in docs/GMAIL_RELAY.md:
 *   1. script.google.com → New project → paste this file into Code.gs → Save.
 *   2. Project Settings → Script Properties → add RELAY_SECRET = the same value as GMAIL_RELAY_SECRET
 *      on the server (at least 32 random characters).
 *   3. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone → Deploy → authorise.
 *   4. Copy the web app URL (ends in /exec) into GMAIL_RELAY_URL on the server.
 *
 * Safety: requests without the secret are refused; one recipient per email; size limits; retries with the
 * same idempotency key never send twice. Nothing is stored except a 6-hour de-duplication marker.
 */

var MAX_SUBJECT = 200;
var MAX_HTML = 200000;
var MAX_TEXT = 50000;
var MAX_INLINE_IMAGES = 3;
var MAX_IMAGE_BASE64 = 400000;
var DEDUP_SECONDS = 6 * 60 * 60;
var EMAIL_RE = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/;

function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return reply_({ ok: false, error: 'invalid_request', message: 'Body is not JSON' });
  }

  var secret = PropertiesService.getScriptProperties().getProperty('RELAY_SECRET');
  if (!secret || secret.length < 32) {
    return reply_({ ok: false, error: 'relay_not_configured', message: 'Set the RELAY_SECRET script property (at least 32 characters)' });
  }
  if (!safeEqual_(String(req.secret || ''), secret)) return reply_({ ok: false, error: 'unauthorized' });

  if (req.action === 'ping') {
    return reply_({ ok: true, account: Session.getEffectiveUser().getEmail(), remainingQuota: MailApp.getRemainingDailyQuota() });
  }

  var to = String(req.to || '').trim();
  if (!EMAIL_RE.test(to)) return reply_({ ok: false, error: 'invalid_recipient' });
  var subject = String(req.subject || '').trim();
  var html = String(req.html || '');
  var text = String(req.text || '');
  if (!subject || subject.length > MAX_SUBJECT) return reply_({ ok: false, error: 'invalid_request', message: 'Missing or too long subject' });
  if (!html && !text) return reply_({ ok: false, error: 'invalid_request', message: 'Empty message' });
  if (html.length > MAX_HTML || text.length > MAX_TEXT) return reply_({ ok: false, error: 'invalid_request', message: 'Message too large' });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return reply_({ ok: false, error: 'busy' });
  try {
    var cache = CacheService.getScriptCache();
    var key = req.idempotencyKey ? 'lumina:' + String(req.idempotencyKey).slice(0, 200) : null;
    var previous = key ? cache.get(key) : null;
    if (previous) return reply_({ ok: true, id: previous, duplicate: true });

    if (MailApp.getRemainingDailyQuota() < 1) return reply_({ ok: false, error: 'quota_exceeded' });

    var options = {
      to: to,
      subject: subject,
      body: text || 'Please open this email in an app that shows HTML.',
      name: String(req.fromName || 'Lumina').slice(0, 60),
    };
    if (html) options.htmlBody = html;

    var images = {};
    var count = 0;
    (req.inlineImages || []).slice(0, MAX_INLINE_IMAGES).forEach(function (img) {
      if (img && /^[A-Za-z0-9_-]{1,40}$/.test(img.cid) && typeof img.base64 === 'string' && img.base64.length <= MAX_IMAGE_BASE64) {
        images[img.cid] = Utilities.newBlob(Utilities.base64Decode(img.base64), img.contentType || 'image/png', img.filename || img.cid);
        count += 1;
      }
    });
    if (count) options.inlineImages = images;

    MailApp.sendEmail(options);
    var id = Utilities.getUuid();
    if (key) cache.put(key, id, DEDUP_SECONDS);
    return reply_({ ok: true, id: id });
  } catch (err) {
    var message = String((err && err.message) || err);
    if (/too many times|quota|limit exceeded/i.test(message)) return reply_({ ok: false, error: 'quota_exceeded' });
    if (/invalid email|recipient/i.test(message)) return reply_({ ok: false, error: 'invalid_recipient' });
    return reply_({ ok: false, error: 'send_failed', message: message.slice(0, 300) });
  } finally {
    lock.releaseLock();
  }
}

// Opening the URL in a browser shows only that the relay is deployed. It never sends anything.
function doGet() {
  return reply_({ ok: true, service: 'lumina-gmail-relay' });
}

// Run once from the Apps Script editor (choose "authorize" in the toolbar → Run) to open Google's consent
// screen and grant "Send email as you". It only reads the remaining daily quota: it never sends an email
// and never reads or logs RELAY_SECRET.
function authorize() {
  var remaining = MailApp.getRemainingDailyQuota();
  console.log('Gmail permission OK. Emails left today: ' + remaining);
  return remaining;
}

function reply_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

function safeEqual_(a, b) {
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
