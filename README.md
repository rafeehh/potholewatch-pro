# PotholeWatch

A pothole complaint register that runs as a **static website on GitHub Pages** — no server, no database, no hosting bill.

Anyone can file a complaint with their **name, phone number, road, landmark, exact time, severity and photo**, and every complaint lands in a **spreadsheet-style register** you can filter, sort, print, and export straight into Excel or Google Sheets.

Live site: **https://rafeehh.github.io/potholewatch-pro/**

---

## What it does

| Screen | What you get |
| --- | --- |
| **Register** (`#/`) | A spreadsheet of every complaint: reference, date and time, reporter name, phone, district, road, landmark, hazard type, severity, status, photo thumbnail. Sort any column, filter by status or severity, search everything in one box. |
| **File a complaint** (`#/report`) | Form with name, phone, district, road (with suggestions), nearest landmark, hazard type, severity, description, optional photo (camera or gallery), optional GPS pin. Time is stamped automatically. |
| **Complaint detail** (`#/c/:id`) | Full record, large photo, coordinates with a Google Maps link, status workflow (New → Verified → In progress → Repaired / Rejected), council notes, delete, copy-summary. |

Register toolbar actions:

- **Export CSV** — the current filtered view, 17 columns, UTF-8 with BOM so Excel opens it correctly and Google Sheets imports it cleanly.
- **Import** — read back a PotholeWatch CSV or JSON file; duplicates are skipped by reference.
- **Backup JSON** — every row *including photos*, for moving data between devices.
- **Print** — a clean printable table (nav and buttons are hidden).
- **Reset demo data** — restore the bundled sample register.

## The spreadsheet

The CSV export has one row per complaint and these columns:

`Ref · Reported at · Reporter · Phone · District · Road · Landmark · Hazard type · Severity · Status · Description · Latitude · Longitude · GPS accuracy (m) · Photo · Notes · Updated at`

### Opening it as a sheet

- **Excel:** double-click the downloaded `.csv`, or *Data → From Text/CSV*.
- **Google Sheets:** *File → Import → Upload* and pick the CSV. Then share the sheet with whoever needs it, or publish it.
- **Google Form alternative:** if you want live multi-user collection, point people at a Google Form and paste its response sheet back into the register with **Import**.

## Where the data lives (read this)

There is no backend. Complaints are stored in the browser that files them, in **IndexedDB** (photos included, shrunk to 1280 px so a 12 MP phone photo does not blow up storage).

That means:

- Each browser/device has its **own** register. Filing on your phone does not appear on your laptop by itself.
- To move data around, use **Backup JSON** → *Import* on the other device, or hand over the **CSV**.
- Clearing site data / "clear browsing history including site data" deletes the register. Export first.
- Multiple people can each keep their own register and send the CSV to one coordinator who imports them all.

This is the deliberate trade for zero cost and zero maintenance: no server to run, no database bill, no accounts, nothing that can be breached.

## Run it locally

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # typecheck + production bundle in dist/
npm run preview    # serve the built bundle
```

Node 20+.

## Deploy to GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds and publishes on every push to `main`.

One-time setup:

1. Repo → **Settings → Pages**.
2. **Build and deployment → Source: GitHub Actions**.
3. Push to `main` (or run the workflow manually from the **Actions** tab).

The site appears at `https://<user>.github.io/<repo>/`. Because the build uses relative asset paths and hash routing, it also works on a user page, a custom domain, or any subfolder — no rebuild or config change.

## Project structure

```
index.html                 app shell
vite.config.ts             base: './' so it runs from any path
.github/workflows/deploy.yml  build + publish to Pages
src/
  App.tsx                  hash routes: register, report, detail
  styles.css               dark civic-tech theme + print styles
  components/
    Layout.tsx             top bar, nav, footer
    badges.tsx             severity/status badges, photo cell
  lib/
    types.ts               Complaint model, labels, districts, roads
    db.ts                  IndexedDB read/write
    register.ts            in-memory cache + persistence + ref numbering
    useRegister.ts         React hook over the register
    sheet.ts               CSV build/parse, JSON backup, search helpers
    photo.ts               image downscaling, geolocation wrapper
  data/seed.json           16 demo complaints (Sri Lanka roads)
  pages/
    SheetPage.tsx          the spreadsheet
    ReportPage.tsx         the complaint form
    ComplaintPage.tsx      single complaint + status workflow
public/
  favicon.svg
  demo/*.jpg               sample evidence photos
```

## Demo data

The first load seeds 16 realistic complaints on Galle Road, Baseline Road, Havelock Road, Duplication Road, Kotte Road, High Level Road and Union Place, with three bundled evidence photos. They are ordinary rows: edit their status, add notes, delete them, or wipe everything with **Reset demo data**.

## Limits / non-goals

- Not a multi-user realtime system: no shared backend, no live sync, no server-side validation. Anyone can edit or delete rows in their own browser — which is fine for a personal/council register you export, not for adversarial public input.
- Photos are stored uncompressed beyond the 1280 px downscale; a very large register will eventually hit the browser's storage quota, and the page will warn you.
- No automatic geocoding: coordinates come from the device GPS or are typed in.
- CSV import maps columns by header name and skips rows it cannot understand.

## Roadmap ideas

- Optional Google Apps Script / Google Sheets endpoint so submissions land in one shared sheet.
- Map view plotting every complaint by coordinates.
- Duplicate detection by distance when a second person reports the same hole.
- Severity-based priority score and SLA ageing report.

## License

MIT.
