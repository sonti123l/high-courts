# How this codebase is organised

The goal: anyone can open the repo, find the code for a feature in one folder, and change it
without having to ask. These rules exist for that — and `pnpm check` (run by CI on every push)
enforces the mechanical ones.

## The rules

1. **Organise by feature, not by kind of file.** Everything about benches is in
   `backend/src/modules/benches/`; everything about the cause-list screen is in
   `frontend/src/features/cause-list/`. No global `controllers/`, `services/`, `utils/` folders.
2. **One responsibility per file, ≤ 200 lines.** If a file grows past that, it is doing two
   things: split it (a component, a hook, a helper). `pnpm check:files` fails over the limit.
   Seed data is exempt — it's data, not code.
3. **Data is not code or config.** Court URLs, benches, map states and search configs live in
   the database. `.env` holds only settings (database URL, secrets, allowed origins).
4. **One definition of every shape.** API request/response types live in `packages/shared`.
   Backend validation schemas are typed against them, so the two can't drift apart.
5. **Validate at the edge.** Every route validates its params / query / body with zod
   (`validate(...)`) before the handler runs. Handlers stay thin: read the valid input, call
   the service, return JSON.
6. **Routes are a table of contents.** Frontend route files only load data and render a page
   component. Backend route files only wire middleware → service.
7. **Say why, not what.** Comments explain the non-obvious reason (an eCourts quirk, a browser
   limitation), not what the next line does.

## Backend (`backend/src`)

```
index.ts                 starts the server (and is the Vercel entry)
app.ts                   every route of the API on one screen — start reading here
config/env.ts            all settings, validated at startup
db/
  schema/                one file per table
  client.ts              the connection
  seed/                  pnpm db:seed — data/ holds the initial courts and search configs
modules/<feature>/
  <feature>.routes.ts    URLs → validation → service
  <feature>.schemas.ts   zod schemas for the requests
  <feature>.service.ts   the logic and database access
  …                      feature-specific helpers (e.g. ecourts.client.ts)
shared/http/             errors, validation helper, admin-key guard, visitor limits
shared/resilience/       job batches, circuit breaker, single flight (see docs/engineering-map.md)
automation/              the Playwright search runner (CLI: pnpm --filter backend search)
```

**Adding an endpoint:** add the zod schema to `<feature>.schemas.ts`, the function to
`<feature>.service.ts`, one line to `<feature>.routes.ts`. If it's a new feature, create
`modules/<feature>/` and mount it in `app.ts`. Write endpoints get `requireAdmin`.

**Changing the database:** edit `db/schema/`, run `pnpm db:generate`, review the SQL in
`backend/drizzle/`, commit it with the change, then `pnpm db:migrate`.

## Frontend (`frontend/src`)

```
routes/                  thin: load data, render a page (TanStack Router file routes)
features/<feature>/
  <Feature>Page.tsx      the page or tab
  components/            pieces only this feature uses
  hooks/ or use*.ts      state and data loading
  api.ts                 the feature's calls to the backend
  lib/                   plain helpers (no React)
components/              small pieces used by several features
lib/api-client.ts        fetch + error handling shared by every api.ts
```

Features: `courts` (home: map + list), `india-map`, `court-page`, `cause-list`,
`document-viewer` (PDFs), `court-site` (display board / roster frame).

**Adding UI:** put it in the feature that owns it. A component used by two features moves
to `components/`. Data loading goes in a hook, not in the component body.

## Before you push

```bash
pnpm fix     # format + safe fixes
pnpm check   # what CI runs (format, lint, file sizes, types, tests): must pass
```

Editors: install the Biome extension (recommended in `.vscode/extensions.json`); it formats
on save with the same settings.
