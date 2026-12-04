# Backend API

Hono + Drizzle (Postgres). Serves the courts, fetches cause lists and PDFs from eCourts, and
mirrors the courts' own display board / roster pages. Start reading at `src/app.ts`.
How the code is organised: [../CONTRIBUTING.md](../CONTRIBUTING.md).

## Database

| Table            | One row per                | Holds                                                                 |
| ---------------- | -------------------------- | --------------------------------------------------------------------- |
| `high_courts`    | High Court                 | name, map state codes, its own cause-list page, display board, roster |
| `benches`        | eCourts bench              | name ("Madurai Bench"), eCourts URL, display order                    |
| `court_searches` | court with a search config | the Playwright steps for each search (JSON)                           |

Deleting a court deletes its benches and search config. The initial data is in
`src/db/seed/data/` and is loaded by `pnpm db:seed` (safe to re-run).

## Settings (`backend/.env`, see `.env.example`)

| Key               |                                                                         |
| ----------------- | ----------------------------------------------------------------------- |
| `DATABASE_URL`    | Postgres connection string — required                                   |
| `ADMIN_API_KEY`   | Bearer token for write endpoints (16+ chars). Unset = writes answer 503 |
| `FRONTEND_ORIGIN` | Origins allowed by CORS, comma-separated                                |
| `PORT`            | Default 4000                                                            |

The server refuses to start with a clear message if a setting is missing or malformed.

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
