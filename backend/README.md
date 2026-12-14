# Backend API

Hono + Drizzle (Postgres). Serves the courts, fetches cause lists and PDFs from eCourts, and
mirrors the courts' own display board / roster pages. Start reading at `src/app.ts`.
How the code is organised: [../CONTRIBUTING.md](../CONTRIBUTING.md).

## Database

| Table            | One row per                | Holds                                                                 |
| ---------------- | -------------------------- | --------------------------------------------------------------------- |
| `high_courts`    | High Court                 | name, map state codes, its own cause-list page, display board, roster |
| `benches`        | bench                      | name ("Madurai Bench"), eCourts URL and/or court-site reader, order   |
| `court_searches` | court with a search config | the Playwright steps for each search (JSON)                           |

Deleting a court deletes its benches and search config. The initial data is in
`src/db/seed/data/` and is loaded by `pnpm db:seed` (safe to re-run).

## Settings (`backend/.env`, see `.env.example`)

| Key               |                                                                         |
| ----------------- | ----------------------------------------------------------------------- |
| `DATABASE_URL`    | Postgres connection string — required                                   |
| `ADMIN_API_KEY`   | Bearer token for write endpoints (16+ chars). Unset = writes answer 503 |
| `CRON_SECRET`     | Vercel Cron sends it to the warm-up route (16+ chars). Production only  |
| `FRONTEND_ORIGIN` | Origins allowed by CORS, comma-separated                                |
| `PORT`            | Default 4000                                                            |

The server refuses to start with a clear message if a setting is missing or malformed.

## When eCourts is down: the courts' own sites

A bench is read from eCourts, from its court's own website, or from eCourts **with the court's site
as backup** (both `ecourts_url` and `site` set). When eCourts fails for a backed-up bench, its lists
are read from the court's site instead, saved with `from_court_site`, and the app says where they
came from. The readers are in `src/modules/official-sites/`, listed in its `index.ts`:

| Reader        | Courts (benches)                              | What the site gives                              |
| ------------- | --------------------------------------------- | ------------------------------------------------ |
| `kerala`      | Kerala                                        | every bench's list, with judges, court and time  |
| `bombay`      | Bombay: Appellate and Original Side (Mumbai)  | every coram's lists; links expire, so re-asked   |
| `clists`      | Madras, Madurai, Chhattisgarh                 | the day's complete PDF per list type             |
| `dated-pdfs`  | Jharkhand; J&K (Jammu, Srinagar, Ladakh)      | PDF links titled with their date                 |
| `gauhati`     | Gauhati (Principal Seat)                      | daily, supplementary, lawazima lists and notices |
| `uttarakhand` | Uttarakhand                                   | the day's PDFs                                   |
| `manipur`     | Manipur                                       | each bench's PDF under the date                  |
| `sikkim`      | Sikkim                                        | each bench's PDF by date                         |
| `odisha`      | Orissa                                        | the latest weekly/supplementary list and notices |
| `karnataka`   | Karnataka (Bengaluru, Dharwad, Kalaburagi)    | latest entire list only (offered today/tomorrow) |
| `andhra`      | Andhra Pradesh                                | latest entire list only (offered today/tomorrow) |
| `delhi`, `mp` | Delhi; Madhya Pradesh (not on eCourts at all) | the court's only source, case status too         |

Not backed up yet: Telangana, Allahabad, Calcutta, Himachal Pradesh, Rajasthan (Jaipur; Jodhpur's
PDFs fall back to its own page), Tripura, Bombay's other benches, and Gauhati's Kohima/Aizawl/Itanagar
benches. Gujarat, Patna and Meghalaya put a CAPTCHA before their cause lists, and are not read
automatically.

**Case status** has no automatic backup: every court site checked (Bombay, Karnataka, Kerala,
Meghalaya, Andhra Pradesh, Gujarat) puts a CAPTCHA on its case search, and Telangana's adds a bot
check. Instead, `high_courts.case_status_url` links the court's own search, and the app offers it
when eCourts cannot answer a case search; the visitor fills in the CAPTCHA there.

## Endpoints

Reads are public. Writes need `Authorization: Bearer <ADMIN_API_KEY>`.
Errors are always `{ "error": "message" }` (400 invalid input, 401 key, 404, 409 duplicate, 502 eCourts, 503 database).

**Courts** — `/api/courts`

|        |                   | Body                                                                                                        |
| ------ | ----------------- | ----------------------------------------------------------------------------------------------------------- |
| GET    | `/api/courts`     | — every court with its benches                                                                              |
| GET    | `/api/courts/:id` | — one court                                                                                                 |
| POST   | `/api/courts`     | `{ name, stateCodes?, websiteCauseListUrl?, displayBoardUrl?, displayBoardNote?, rosterUrl?, rosterNote? }` |
| PATCH  | `/api/courts/:id` | any of those fields                                                                                         |
| DELETE | `/api/courts/:id` | —                                                                                                           |

**Benches** (eCourts URLs) — `/api/benches`

|        |                             | Body                                                                                   |
| ------ | --------------------------- | -------------------------------------------------------------------------------------- |
| GET    | `/api/benches?highCourtId=` | —                                                                                      |
| GET    | `/api/benches/:id`          | —                                                                                      |
| POST   | `/api/benches`              | `{ highCourtId, name, ecourtsUrl, position? }` — the URL must be an eCourts bench page |
| PATCH  | `/api/benches/:id`          | any of those fields                                                                    |
| DELETE | `/api/benches/:id`          | —                                                                                      |

**Cause lists**

|     |                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------- |
| GET | `/api/courts/:id/cause-list?date=DD-MM-YYYY` — every list that day, per bench                     |
| GET | `/api/cause-list/pdf?state=&dist=&court=&date=&filename=` — one PDF (use `pdfPath` from the list) |
| GET | `/api/cause-lists/warm-up/today` or `/tomorrow` — reads every bench's lists ahead of visitors     |

**Warm-up (Vercel Cron).** A list is otherwise read only when someone opens it, so a list nobody had
opened yet failed whenever eCourts or the court's site was down. `vercel.json` `crons` call the
warm-up at about 06:00 and 07:00 IST for today and 20:00 and 21:00 IST for tomorrow (times are UTC
there; on the Hobby plan a job runs at some point within its hour). The second run of each pair reads
only benches the first missed. The route needs `Authorization: Bearer <CRON_SECRET>` (Vercel sends it)
or the admin key, to run it by hand. It answers `{ date, read, skipped, failed, notReached }`, and the
same is in the function logs as `[warm-up]`. Benches that fail are tried once more at the end of the run, and
the run also clears out old case searches (`case-status/clean-up.ts`). What else protects the courts'
sites and where: [docs/engineering-map.md](../docs/engineering-map.md).

**Search configs** (Playwright) — `/api/court-searches`

|        |                                                                                                 |
| ------ | ----------------------------------------------------------------------------------------------- |
| GET    | `/api/court-searches`, `/api/court-searches/:courtId`                                           |
| PUT    | `/api/court-searches/:courtId` — `{ notes?, searches: CourtSearch[] }`, every step is validated |
| DELETE | `/api/court-searches/:courtId`                                                                  |

**Other:** `GET /api/health` (checks the database), `ALL /api/courts/:id/site/…` (court page mirror,
see `src/modules/court-sites/README.md`).

### Example: fix a bench URL

```bash
curl -X PATCH https://<backend>/api/benches/12 \
  -H "Authorization: Bearer $ADMIN_API_KEY" -H "Content-Type: application/json" \
  -d '{"ecourtsUrl":"https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=1&dist_cd=1&court_code=3"}'
```

## Scripts

|                                                             |                                                     |
| ----------------------------------------------------------- | --------------------------------------------------- |
| `pnpm dev`                                                  | API with reload on :4000                            |
| `pnpm db:generate` / `db:migrate` / `db:seed` / `db:studio` | database (see root README)                          |
| `pnpm search <courtId> <kind> <DD-MM-YYYY> [key=value…]`    | run a court's Playwright search in a visible Chrome |
| `pnpm ocr <image> [preset]`                                 | try the CAPTCHA OCR on an image                     |
