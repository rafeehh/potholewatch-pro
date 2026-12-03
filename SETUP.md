# Setup — connect your own Google Sheet (free)

The website is static: it has no server of its own and holds no demo data. Everything live — reports, likes, email codes, the AI photo check — goes through a Google Apps Script web app that writes into a spreadsheet **you** own.

Total cost: **₹0**. Free Google account, free Gemini API key, free GitHub Pages hosting.

---

## 1. Create the spreadsheet

1. Go to [sheets.new](https://sheets.new) and name it **PotholeWatch Kerala**.
2. That is the register. You do not need to add tabs or headers: the script creates `Reports`, `Likes`, `Sessions` and `Codes` on first call.

## 2. Add the backend script

1. In the sheet: **Extensions → Apps Script**.
2. Delete the placeholder `myFunction`, then paste the whole of [`apps-script/Code.gs`](apps-script/Code.gs) from this repository.
3. Save (Ctrl/Cmd + S).

## 3. Set the script properties

**Project Settings (⚙) → Script properties → Add script property**:

| Property | Value | Required |
| --- | --- | --- |
| `ADMIN_EMAILS` | Your Gmail address, comma separated for more moderators | Yes |
| `GEMINI_API_KEY` | Free key from <https://aistudio.google.com/apikey> | Yes, for the AI check |
| `GEMINI_MODEL` | `gemini-2.0-flash` (default) | No |
| `SESSION_DAYS` | `30` (default) | No |

Without `GEMINI_API_KEY` the site still works, but every report is marked **"Photo not checked"** and goes to moderators as pending. No AI verdict is invented.

## 4. Deploy the web app

1. **Deploy → New deployment → Web app**.
2. **Execute as:** *Me*. **Who has access:** *Anyone*.
3. Click **Deploy**, authorise the permissions (Sheets, Drive, Gmail — all needed).
4. Copy the **Web app URL** (it ends in `/exec`).

Re-deploy (or "Manage deployments → Edit → New version") every time you edit `Code.gs`.

## 5. Point the site at it

```bash
cp .env.example .env
# paste the URL into .env
# VITE_API_URL=https://script.google.com/macros/s/XXXX/exec

npm install
npm run dev      # local test
npm run build    # production bundle
```

The deployed site needs the same value. Pick one:

- **Repository secret (recommended):** GitHub → Settings → Secrets and variables → Actions → **New repository secret** named `VITE_API_URL`, value = the `/exec` URL. The workflow passes it to the build.
- **Committed file:** create `.env.production` with `VITE_API_URL=…` and commit it. The URL is public, so this is safe — but never commit `GEMINI_API_KEY`.

> `.env` is git-ignored. The only value in it is your public Apps Script URL — never put the Gemini key there. The key lives only in Apps Script → Script properties, server-side.

## 6. First run

1. Open the site, click **Sign in**, enter your email → check your inbox for the 6-digit code.
2. Signing in with an address listed in `ADMIN_EMAILS` unlocks **Authenticator** (the spreadsheet view of every complaint, including reporter emails and AI verdicts).
3. File one report with a real pothole photo. You should see:
   - a row in the `Reports` tab,
   - the photo in the Drive folder `PotholeWatch Kerala Photos`,
   - an AI verdict in the row,
   - a card on the public feed within ~20 seconds.

## What the sheet holds

`Reports` columns: `ID · CreatedAt · Email · Name · District · Taluk · Place · Road · HazardType · Severity · Description · Lat · Lng · Accuracy · PhotoFileId · PhotoUrl · AiVerdict · AiConfidence · AiReason · Status · Likes · AdminNote · UpdatedAt`

- `Likes` — one row per person per report, so backing is idempotent and countable.
- `Sessions` — SHA-256 hashes of login tokens, never the tokens themselves.
- `Codes` — one-time codes with an expiry and an attempt counter.

## How the anti-scam checks work

1. **Email verification** — you cannot file without a real inbox that receives the 6-digit code. Codes expire in 10 minutes, are single-use, and stop after 5 wrong attempts.
2. **AI photo check (Gemini)** — the uploaded image is sent to Gemini with a strict prompt: real camera photo of an actual road hazard, or AI-generated / screenshot / stock / not road damage. Answers come back as JSON with a confidence and a one-line reason.
   - `real` + confidence ≥ 0.7 → auto-verified.
   - `generated` → auto-rejected and hidden from the feed (a moderator can override).
   - anything else → pending review.
3. **Duplicate guard** — the same place reported in the last 14 days returns an error asking people to back the existing report instead.
4. **Rate limits** — 5 codes per hour per email, 5 reports per day per email.
5. **Server-side validation** — district/taluk must be real Kerala entries, text is length-capped and stripped, coordinates must fall inside Kerala (8.1–12.9°N, 74.5–77.6°E), images are decoded and size-capped.

## Honest limits

- **"Unhackable" is not achievable** and nobody should promise it. What this design does: no secrets in the browser, all writes validated server-side, tokens hashed, emails never exposed publicly, admin actions gated by an allow-list. What it does not do: stop a determined person with a verified email from filing a fake report — that is what the AI check and moderators are for.
- Apps Script web apps are public URLs. Traffic limits apply (roughly 20k requests/day on consumer accounts); fine for a district-scale project, not for a national one.
- Drive photo links use `lh3.googleusercontent.com/d/<id>`. If Google ever changes that URL shape, set the `PhotoUrl` column to the file's Drive link instead.
- MailApp on a consumer Gmail account sends up to ~100 emails/day.
- Everything lives in one Google account. If that account is deleted, the register goes with it — export the sheet regularly.

## Free-tier checklist

| Piece | Service | Cost |
| --- | --- | --- |
| Website hosting | GitHub Pages | Free |
| Database + register | Google Sheets | Free |
| Photos | Google Drive (15 GB) | Free |
| Login codes | Gmail via MailApp | Free (quota ~100/day) |
| AI photo check | Gemini API free tier | Free (rate limited) |
| Domain | `*.github.io` | Free |
