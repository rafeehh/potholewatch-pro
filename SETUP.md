# Setup — paste once, deploy once, everything else is automatic

The website is static: it has no server of its own and holds no demo data. Everything live — reports, backings, email codes, the AI photo check — goes through a Google Apps Script web app that writes into a spreadsheet **you** own.

You do not build the spreadsheet. On the first request the script creates it, adds every tab and header, formats them, makes the `Dashboard`, creates the Drive photo folder and starts appending data. The Google account that deploys the web app is automatically the moderator — no email list to fill in.

Total cost: **₹0**. Free Google account, free Gemini key, free GitHub Pages hosting.

---

## 1. Add the backend script

1. Open <https://script.new> (a new standalone Apps Script project). Name it `PotholeWatch Kerala`.
2. Delete the placeholder `myFunction`, then paste the whole of [`apps-script/Code.gs`](apps-script/Code.gs).
3. Save (Ctrl/Cmd + S).

Do not create a spreadsheet first — the script makes its own and remembers it in `SHEET_ID`.

## 2. Optional: the AI photo check

**Project Settings (⚙) → Script properties → Add script property**:

| Property | Value | Required |
| --- | --- | --- |
| `GEMINI_API_KEY` | Free key from <https://aistudio.google.com/apikey> | Only for the AI check |
| `GEMINI_MODEL` | `gemini-2.0-flash` (default) | No |
| `ADMIN_EMAILS` | Extra moderators, comma separated | No — the deploying account is already a moderator |
| `SESSION_DAYS` | `30` (default) | No |

Without `GEMINI_API_KEY` the site still works, but every report is marked **"Photo not checked"** and stays pending. No AI verdict is invented.

## 3. Deploy the web app

1. **Deploy → New deployment → Web app**.
2. **Execute as:** *Me*. **Who has access:** *Anyone*.
3. **Deploy**, then authorise the permissions (Sheets, Drive, Gmail — all needed).
4. Copy the **Web app URL** (it ends in `/exec`).

Re-deploy (**Manage deployments → Edit → New version**) whenever you edit `Code.gs`.

## 4. Point the site at it

The URL is public, so it is safe to ship. Pick one:

- **Repository secret (recommended):** GitHub → Settings → Secrets and variables → Actions → **New repository secret** named `VITE_API_URL`, value = the `/exec` URL. The workflow passes it to the build.
- **Local development:** `cp .env.example .env`, paste the URL as `VITE_API_URL`, then `npm run dev`.

```bash
npm install
npm run dev      # local test
npm run build    # production bundle
```

> Never put the Gemini key anywhere in this repository or in `.env` — it lives only in Apps Script → Script properties, server-side.

## 5. What happens from then on

The first visitor's request creates everything. Every action after that is appended to the spreadsheet as it happens, from every user, with no exports, no sync job and no manual step:

| Action | Where it lands |
| --- | --- |
| Report filed | `Reports` row + photo in Drive + `Events` row |
| Backing added or removed | `Likes` row and the `Likes` count on the report |
| Email code sent / sign-in | `Codes` and `Sessions` rows + `Events` row |
| Feed, report form or post opened | `Events` row (`feed.open`, `report.open`, `post.view`) |
| Moderator changes a status or note | `Reports` row updated + `Events` row |

## The tabs the script keeps

- **Dashboard** — live counts (reports, verified, pending, backings, districts, sign-ins, actions), per-district totals, top 5 by backings, latest activity. All formulas: it updates itself.
- **Reports** — `ID · CreatedAt · Email · Name · District · Taluk · Place · Road · HazardType · Severity · Description · Lat · Lng · Accuracy · PhotoFileId · PhotoUrl · AiVerdict · AiConfidence · AiReason · Status · Likes · AdminNote · UpdatedAt`
- **Likes** — one row per person per report, so backing stays idempotent and countable.
- **Sessions** — SHA-256 hashes of login tokens, never the tokens themselves.
- **Codes** — one-time codes with an expiry and an attempt counter (pruned after two days).
- **Events** — the audit trail: timestamp, action, email, report id, detail, outcome. Trimmed automatically if it passes 60,000 rows.

## First run check

1. Open the site, click **Sign in**, enter your email → the 6-digit code arrives.
2. The deploying Google account unlocks **Authenticator** (the register view with reporter emails and AI verdicts).
3. File one report with a real pothole photo. Within a few seconds you should see:
   - a row in `Reports` and a line in `Events`,
   - the photo in the Drive folder `PotholeWatch Kerala Photos`,
   - the AI verdict in the row,
   - a card on the public feed within ~20 seconds.

## How the anti-scam checks work

1. **Email verification** — you cannot file without a real inbox that receives the 6-digit code. Codes expire in 10 minutes, are single-use, and stop after 5 wrong attempts.
2. **AI photo check (Gemini)** — the uploaded image is sent to Gemini with a strict prompt: real camera photo of an actual road hazard, or AI-generated / screenshot / stock / not road damage. Answers come back as JSON with a confidence and a one-line reason.
   - `real` + confidence ≥ 0.7 → auto-verified.
   - `generated` → auto-rejected and hidden from the feed (a moderator can override).
   - anything else → pending review.
3. **Duplicate guard** — the same place reported in the last 14 days returns an error asking people to back the existing report instead.
4. **Rate limits** — 5 codes per hour per email, 5 reports per day per email.
5. **Server-side validation** — district/taluk must be real Kerala entries, text is length-capped and stripped, coordinates must fall inside Kerala (8.1–12.9°N, 74.5–77.6°E), images are decoded and size-capped.
6. **Write locking** — every write runs under `LockService`, so two people submitting at the same moment cannot overwrite each other's row or lose a backing.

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
| Database + register + dashboard | Google Sheets | Free |
| Photos | Google Drive (15 GB) | Free |
| Login codes | Gmail via MailApp | Free (quota ~100/day) |
| AI photo check | Gemini API free tier | Free (rate limited) |
| Domain | `*.github.io` | Free |
