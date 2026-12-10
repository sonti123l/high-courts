# High Court Cause Lists

Cause lists, display boards and rosters of India's High Courts in one place: pick a state
on the map, open its High Court, read today's cause lists.

```
highcourt-cause-list/
├── backend/           API: Hono + Drizzle (Postgres). Talks to eCourts and the courts' sites.
├── frontend/          Web app: TanStack Start + React + Tailwind.
├── packages/shared/   The API's types, used by both apps (the contract between them).
├── scripts/           Repo checks (file-size limit).
└── CONTRIBUTING.md    How the code is organised and the rules every change follows.
```

## How it fits together

```
 browser ──► frontend ──(GET /api/…)──► backend ──► Postgres   (courts, benches, search configs)
                                           ├──────► eCourts     (cause lists + PDFs)
                                           └──────► court sites (display board / roster, mirrored)
```

All court data — names, eCourts bench URLs, display board / roster links, map states, search
configs — lives in **the database**, not in code or `.env`. Change it through the API
(see [backend/README.md](backend/README.md)) or `pnpm db:studio`.

## Getting started

Requires Node 24 (`.nvmrc`) and pnpm 10, plus a local Postgres for development (below).

```bash
pnpm install

cp backend/.env.example backend/.env       # DATABASE_URL = your local database (and ADMIN_API_KEY to edit data)
cp frontend/.env.example frontend/.env     # VITE_API_BASE_URL=http://localhost:4000

pnpm db:migrate     # create the tables
pnpm db:seed        # load the 25 High Courts, 40 eCourts benches, 15 search configs

pnpm dev            # backend on :4000, frontend on :3000
```

### Local database

Develop against a Postgres on your own machine, **never the production database**: the local
backend writes to whatever `DATABASE_URL` names (saved lists, case searches, data edits), and
production is shared by every visitor. On a Mac:

```bash
brew install postgresql@17 && brew services start postgresql@17   # 14 or newer works
createdb highcourts                # DATABASE_URL=postgres://localhost:5432/highcourts
pnpm db:migrate && pnpm db:seed
```

Or with Docker: `docker run -d --name highcourts-db -p 5432:5432 -e POSTGRES_HOST_AUTH_METHOD=trust
-e POSTGRES_DB=highcourts postgres:18`. Production runs Postgres 18 on Railway.

`pnpm db:seed` refuses a non-local database unless run as `SEED_REMOTE=yes pnpm db:seed`: it
rewrites court data in place.

## Everyday commands (from the repo root)

| Command            | Does                                                                           |
| ------------------ | ------------------------------------------------------------------------------ |
| `pnpm dev`         | Run backend and frontend together                                              |
| `pnpm check`       | **Everything CI checks**: format, lint, file sizes, types. Run before pushing. |
| `pnpm fix`         | Auto-format and apply safe lint fixes                                          |
| `pnpm db:generate` | After changing `backend/src/db/schema/`: write a migration                     |
| `pnpm db:migrate`  | Apply migrations                                                               |
| `pnpm db:seed`     | (Re)load the seed data — safe to repeat                                        |
| `pnpm db:studio`   | Browse and edit the database in the browser                                    |

## Deploying (Vercel)

Two Vercel projects from this repo:

| Project  | Root Directory | Environment variables                                                                           |
| -------- | -------------- | ----------------------------------------------------------------------------------------------- |
| backend  | `backend`      | `DATABASE_URL` (pooled), `ADMIN_API_KEY`, `CRON_SECRET`, `FRONTEND_ORIGIN` = the frontend's URL |
| frontend | `frontend`     | `VITE_API_BASE_URL` = the backend's URL                                                         |

Both projects run in Vercel's Mumbai region (`regions` in each `vercel.json`): several High Court
sites refuse connections from outside India.

Run `pnpm db:migrate` against the production database before deploying a schema change, on purpose
and once: `DATABASE_URL=<production URL> pnpm db:migrate`.

The cause-list warm-up runs from [.github/workflows/warm-up.yml](.github/workflows/warm-up.yml)
(every 30 minutes in the court day) and, as a backup, from the backend's `vercel.json`. Both call
it with `CRON_SECRET`: add the same value as the repository secret `CRON_SECRET` on GitHub.

## Deploying elsewhere (AWS or any container host)

Nothing in the code needs Vercel. `backend/Dockerfile` and `frontend/Dockerfile` build plain Node
servers; build both from the repo root:

```sh
docker build -f backend/Dockerfile -t highcourts-backend .
docker build -f frontend/Dockerfile --build-arg VITE_API_BASE_URL=https://<backend address> -t highcourts-frontend .
```

| Piece    | On AWS                                                        | Notes                                                                                                                                                                                                    |
| -------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | App Runner or ECS Fargate, **Mumbai (ap-south-1)**, port 4000 | Same settings as on Vercel, plus `TRUSTED_PROXY_HOPS` (1 behind a load balancer, 2 with CloudFront in front of it). Not Lambda behind API Gateway: its 29 s limit cuts off slow courts and the warm-up.  |
| CDN      | CloudFront in front of the backend                            | Include the query string in the cache key and forward `Origin`; it follows the API's `Cache-Control` (s-maxage, stale-while-revalidate). Without a CDN every visit reaches the backend and the database. |
| Frontend | App Runner or ECS, port 3000                                  | `VITE_API_BASE_URL` is fixed when the image is built.                                                                                                                                                    |
| Database | Railway as now, or RDS Postgres in Mumbai                     | Move with `pg_dump` / `pg_restore`; `pnpm db:migrate` sets up an empty database. RDS in Mumbai also removes the ~0.23 s per query from Vercel to Railway.                                                |
| Warm-up  | the GitHub Actions job                                        | Set the repository variable `BACKEND_URL` to the new backend address.                                                                                                                                    |

Headless Chrome (the last way in to a few court sites) is left out of the backend image; build with
`--build-arg INSTALL_BROWSER=true` to include it (~500 MB). The Punjab & Haryana site refuses AWS
servers as it refuses Vercel's.
