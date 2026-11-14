# Sending Lumina's emails from Gmail (Gmail relay)

Password-reset links, "your password was changed" notices and reminders can be sent from **your own Gmail account**, for free, even when the API runs on **Render's free plan**. Render's free plan blocks outgoing SMTP (ports 25, 465 and 587), so ordinary Gmail SMTP cannot work there.

How it works: a small Google Apps Script (`server/scripts/gmail-relay.gs`) runs in your Google account and sends the mail with Gmail. The Lumina server calls it over HTTPS with a shared secret. Emails come from your Gmail address with the display name "Lumina" and also appear in that account's *Sent* folder.

| | |
|---|---|
| Cost | Free |
| Daily limit | About **100 emails per day** for a personal gmail.com account (Google's Apps Script quota) |
| Works on | Localhost and Render (free or paid) |
| Server variables | `GMAIL_RELAY_URL`, `GMAIL_RELAY_SECRET`, optional `EMAIL_FROM` (display name) |

## One-time setup (about 5 minutes)

### 1. Create a secret

Run this on your computer and keep the output. You need it in steps 3 and 5.

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

### 2. Create the script

1. Sign in to Google with the Gmail account that should send Lumina's emails, then open <https://script.google.com>.
2. Click **New project** and rename it to *Lumina Gmail relay*.
3. Delete everything in `Code.gs`, paste the whole content of `server/scripts/gmail-relay.gs`, and click **Save**.

### 3. Store the secret in the script

**Project Settings** (gear icon) → **Script Properties** → **Add script property**:

- Property: `RELAY_SECRET`
- Value: the secret from step 1

Click **Save script properties**.

### 4. Deploy it as a web app

1. **Deploy** → **New deployment** → gear icon → **Web app**.
2. *Execute as*: **Me**. *Who has access*: **Anyone**. The secret is what protects it; "Anyone" only means the Lumina server can reach it without a Google login.
3. Click **Deploy**, then **Authorize access**. Pick your account, then **Advanced** → **Go to Lumina Gmail relay (unsafe)** → **Allow**. Google shows this warning for every personal script; it only grants the script access to *your* account.
4. Copy the **Web app URL**. It looks like `https://script.google.com/macros/s/…/exec`.

### 5. Configure the server

**Locally**, add to `server/.env` and restart the server:

```
GMAIL_RELAY_URL=https://script.google.com/macros/s/…/exec
GMAIL_RELAY_SECRET=<the secret from step 1>
EMAIL_FROM=Lumina <your.address@gmail.com>
```

Then check it from the `server` folder. The second command sends a real test email:

```
node scripts/emailTest.js
node scripts/emailTest.js your.address@gmail.com
```

**On Render**: Dashboard → your API service → **Environment** → add the same three variables → **Save, rebuild and deploy**.

- If `EMAIL_PROVIDER` is set to `smtp`, delete it or change it to `gmail-relay`.
- Leftover `EMAIL_HOST` / `EMAIL_USER` / `EMAIL_PASSWORD` values do no harm; the relay is preferred automatically.

After the deploy, the Render logs show `email provider: gmail-relay` at start-up. Each reset request then logs `📧 Email password_reset → x***@…: accepted by gmail-relay`.

## Troubleshooting

The server log and **Admin → Email & Reminders** show one of these reasons:

| Reason | Fix |
|---|---|
| `auth` – *rejected GMAIL_RELAY_SECRET* | `GMAIL_RELAY_SECRET` on the server must equal the `RELAY_SECRET` script property exactly. |
| `relay_misconfigured` – *did not answer with JSON* | The deployment's *Who has access* is not **Anyone**. Fix it via **Deploy → Manage deployments → Edit**. |
| `relay_misconfigured` – *URL not found* | `GMAIL_RELAY_URL` must be the **/exec** URL of the deployment, not the editor URL. |
| `relay_misconfigured` – *missing its RELAY_SECRET* | Step 3 was skipped. |
| `rate_limited` – *daily sending limit* | Gmail's daily quota is used up; sending resumes within 24 hours. |
| `NOT sent – email is not configured` | The server has no email settings at all. Do step 5. |

## Changing the script later

Edit `Code.gs`, then **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. The URL stays the same.

To rotate the secret, change it in the script property *and* in `GMAIL_RELAY_SECRET`.

## Safety

- Requests without the secret are refused, and the secret is never logged.
- Each request sends to exactly one recipient, with size limits.
- Retries with the same idempotency key are recognised for 6 hours and never send a second email.
- No email content is stored. The script keeps only a short-lived "already sent" marker.
- Automated tests never use the relay unless a test selects it explicitly (`EMAIL_PROVIDER=gmail-relay`), so running the test suite can't send real email from your account.
