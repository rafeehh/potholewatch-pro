# PotholeWatch Kerala

A pothole reporting site for Kerala: people post a photo of the hazard with the exact place and time, others back it with a like, and everything lands in a Google Sheet you own — with an AI check that the photo is a real photo, not an AI-generated or stock image.

Runs on GitHub Pages. No server to rent, no database to buy, no analytics, **₹0/month**.

Live: **https://rafeehh.github.io/potholewatch-pro/**

---

## What it does

| Screen | What you get |
| --- | --- |
| **Feed** | Photo posts of hazards, ranked. The three most-backed reports sit at the top with `#1`, `#2`, `#3`; every card shows severity, status, place, AI verdict, and a heart button to back it. Filters for all 14 Kerala districts, severity, and free-text search. Refreshes every 20 seconds. |
| **Report** | Email-verified form: district → taluk → town/locality, road, hazard type, severity, description, live photo, optional GPS pin. The photo is downscaled in the browser, checked by Gemini, stored in Drive, and written to the Sheet. |
| **Post page** | Full-size evidence photo, AI verdict with confidence and reason, coordinates and a Google Maps link, backers, status, moderator note. |
| **Authenticator** (`/admin`) | Moderator-only spreadsheet of every complaint — reporter name, email, place, district/taluk, severity, AI verdict, backings, status dropdown, editable note, CSV export. |
| **Sign in** | Email + 6-digit code, mailed by Apps Script. No passwords to leak. |

## Kerala coverage

All 14 districts with their taluks (sub-districts) and reference towns for each:

- **Thiruvananthapuram** — Thiruvananthapuram, Chirayinkeezhu, Neyyattinkara, Nedumangad, Varkala, Kattakada
- **Kollam** — Kollam, Karunagappally, Kunnathur, Pathanapuram, Kottarakkara, Punalur
- **Pathanamthitta** — Pathanamthitta, Adoor, Ranni, Kozhencherry, Mallappally, Thiruvalla
- **Alappuzha** — Alappuzha, Chengannur, Karthikappally, Kuttanad, Mavelikkara, Cherthala
- **Kottayam** — Kottayam, Changanassery, Kanjirappally, Meenachil, Vaikom
- **Idukki** — Devikulam, Udumbanchola, Peerumade, Thodupuzha, Idukki
- **Ernakulam** — Ernakulam, Kanayannur, Kochi, Paravur, Aluva, Muvattupuzha, Kunnathunad
- **Thrissur** — Thrissur, Chalakudy, Kodungallur, Ollur, Wadakkanchery
- **Palakkad** — Palakkad, Alathur, Chittur, Mannarkkad, Ottapalam, Pattambi
- **Malappuram** — Malappuram, Tirur, Ponnani, Perinthalmanna, Nilambur, Kondotty, Tirurangadi
- **Kozhikode** — Kozhikode, Koyilandy, Vadakara, Thamarassery
- **Wayanad** — Vythiri, Mananthavady, Sulthan Bathery
- **Kannur** — Kannur, Taliparamba, Thalassery, Iritty, Payyanur
- **Kasaragod** — Kasaragod, Hosdurg, Vellarikundu, Manjeshwaram

The server rejects any district/taluk pair that is not in this list, and any GPS pin outside Kerala (8.1–12.9°N, 74.5–77.6°E).

## Architecture

```
Browser (GitHub Pages, static)
   │  POST text/plain JSON
   ▼
Google Apps Script web app  ← apps-script/Code.gs
   ├── Google Sheet  "Dashboard / Reports / Likes / Sessions / Codes / Events"
   │     created, formatted and appended to automatically
   ├── Google Drive  "PotholeWatch Kerala Photos"
   ├── Gmail (MailApp)  6-digit login codes
   └── Gemini API       real-photo vs AI-generated check
```

Every write from every visitor is appended to the sheet as it happens — reports, backings, sign-ins, page opens and moderator edits — so the register is always current without an export, cron job or sync step.

Why Apps Script: it is the only way to get a live, shared, writeable spreadsheet backend on a Google account for free, with email sending and Drive storage included. The site itself stays a static bundle, so hosting is free forever and there is no server process to keep alive.

## Setup

Read **[SETUP.md](SETUP.md)** — paste `apps-script/Code.gs` into a new Apps Script project, add a free `GEMINI_API_KEY` if you want the photo check, deploy it as a web app, and point the build at the `/exec` URL. The spreadsheet, its tabs, the dashboard and the Drive folder are created by the script on the first request; the deploying account is the moderator automatically.

```bash
cp .env.example .env    # paste your Apps Script /exec URL
npm install
npm run dev             # http://127.0.0.1:5173
npm run build           # typecheck + bundle
```

Push to `main` and `.github/workflows/deploy.yml` publishes the build.

## Anti-scam design

- **Email verification** for every post and like — one inbox per account, codes expire in 10 minutes and allow 5 attempts.
- **AI photo verification** (Gemini): rejects AI-generated images, screenshots, illustrations, stock/marketing photos and non-road-damage pictures; auto-verifies a confident real photo and sends everything ambiguous to a moderator.
- **Duplicate guard** by district + place within 14 days — people are told to back the existing report instead.
- **Rate limits** — 5 codes per hour per email, 5 reports per day per email.
- **Server-side validation** of districts, taluks, text lengths, image type/size and coordinates.
- **Minimal exposure** — reporter emails are never returned by public endpoints; session tokens are stored as SHA-256 hashes; the Gemini key lives only in Apps Script properties.
- **Moderation override** — a human can verify, repair or reject any report, and the change is written straight into the Sheet.

**Honest caveat:** no website can be "unhackable". This one has no secrets in client code and validates everything server-side, but a person with a verified email can still file a false report; that is what the AI check and moderators cover. See the limits section in [SETUP.md](SETUP.md).

## Ranking

`rank = backings × 3 + severity weight (critical 3 / medium 2 / low 1) + min(days open, 60) × 0.5`

Backings are counted one per person per report, so a report cannot be inflated by clicking repeatedly.

## Project structure

```
index.html                 app shell
vite.config.ts             base: './' — works at any GitHub Pages path
.github/workflows/deploy.yml   build + publish on push
apps-script/Code.gs        the whole backend (Sheet, Drive, Gmail, Gemini)
SETUP.md                   backend setup walkthrough
src/
  config.ts                VITE_API_URL
  lib/api.ts               typed client + shared labels
  lib/session.tsx          email-code session context
  lib/places.ts            14 districts, taluks, towns
  lib/photo.ts             image downscaling + geolocation
  lib/format.ts            date/coordinate formatting
  components/Layout.tsx    nav, session chip, footer
  components/PostCard.tsx  photo post with like + AI badge
  pages/Feed.tsx           ranked feed, filters, 20 s refresh
  pages/ReportPage.tsx     report form
  pages/PostPage.tsx       single report + AI verdict
  pages/Login.tsx          email → code → session
  pages/AdminPage.tsx      moderator spreadsheet + CSV export
public/demo/*.jpg          sample photos used while testing
```

## Local testing without a backend

Point `VITE_API_URL` at any server that speaks the same JSON envelope (`{action, ...}` → `{ok:true, ...}`). Actions are listed at the top of `apps-script/Code.gs`.

## License

MIT.
