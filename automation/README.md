# Backend API

High Court cause lists from eCourts, served to the frontend.

```
npm install
npm run dev        # http://localhost:4000
```

## Settings (`automation/.env`)

| Key | What |
|---|---|
| `PORT` | API port (default 4000) |
| `FRONTEND_ORIGIN` | Origin(s) allowed by CORS, comma-separated (default `http://localhost:3000`) |
| `*_CAUSE_LIST_*URL` | Each bench's eCourts cause-list page — the same keys as `frontend/.env` without `VITE_` |

The frontend only needs `VITE_API_BASE_URL=http://localhost:4000` in `frontend/.env`.

## Endpoints

| Method | Path | Returns |
|---|---|---|
| GET | `/api/health` | `{ status: "ok" }` |
| GET | `/api/courts` | Every court with its benches |
| GET | `/api/courts/:id` | One court |
| GET | `/api/courts/:id/cause-list?date=DD-MM-YYYY` | Every list published that day, per bench |
| GET | `/api/cause-list/pdf?state=&dist=&court=&date=&filename=` | The list's PDF (use the `pdfPath` from the cause-list response) |

Errors come back as `{ "error": "message" }` with a 400 / 404 / 500 / 502 status.

## Layout

```
src/
  index.ts                 server: CORS, logging, error handling, /api routes
  config/env.ts            reads .env
  data/high-courts.ts      courts and the .env keys of their benches  ← add courts here
  routes/                  URL → controller
  controllers/             reads and checks the request, sends the response
  services/
    courts.service.ts      courts + bench URLs from .env
    cause-list.service.ts  a court's lists for a date (benches in parallel)
    ecourts.service.ts     talks to eCourts (query, parse, PDF download)
  utils/                   validation, HttpError
  @types/court.ts          shared types
```

To add a court: put its URL in both `.env` files (`VITE_` prefix in the frontend one),
then add an entry with that key (no prefix) to `src/data/high-courts.ts`.

The older Playwright scripts (`components/open-website.ts`, `helpers/`) are still here
but not used by the API.
