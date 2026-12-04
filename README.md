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

Requires Node 24 (`.nvmrc`) and pnpm 10, plus a Postgres database (local, or Neon / Supabase).

```bash
pnpm install

cp backend/.env.example backend/.env       # set DATABASE_URL (and ADMIN_API_KEY to edit data)
cp frontend/.env.example frontend/.env     # VITE_API_BASE_URL=http://localhost:4000

pnpm db:migrate     # create the tables
pnpm db:seed        # load the 25 High Courts, 40 eCourts benches, 15 search configs

pnpm dev            # backend on :4000, frontend on :3000
```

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

| Project  | Root Directory | Environment variables                                                            |
| -------- | -------------- | -------------------------------------------------------------------------------- |
| backend  | `backend`      | `DATABASE_URL` (pooled), `ADMIN_API_KEY`, `FRONTEND_ORIGIN` = the frontend's URL |
| frontend | `frontend`     | `VITE_API_BASE_URL` = the backend's URL                                          |

Both projects run in Vercel's Mumbai region (`regions` in each `vercel.json`): several High Court
sites refuse connections from outside India.

Run `pnpm db:migrate` against the production database before deploying a schema change.
