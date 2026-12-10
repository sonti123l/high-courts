# The API as a container, for hosts other than Vercel (AWS App Runner / ECS, Railway, a VM).
# Build from the repo root:  docker build -f backend/Dockerfile -t highcourts-backend .
# Run:  docker run -p 4000:4000 -e DATABASE_URL=… -e FRONTEND_ORIGIN=… -e CRON_SECRET=… highcourts-backend
# Settings are the same as on Vercel (backend/.env.example); behind a load balancer also set
# TRUSTED_PROXY_HOPS (see src/shared/http/client-id.ts). Run it in Mumbai: several court sites
# do not answer servers abroad.

FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json backend/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter backend...
COPY packages/shared packages/shared
COPY backend backend
RUN pnpm --filter backend build \
 && pnpm --filter backend deploy --prod --legacy /app \
 && cp -r backend/dist /app/dist

FROM node:24-bookworm-slim
# Headless Chrome lets the server reach the few court sites Node cannot (court-sites/upstream).
# Off by default (adds ~500 MB): build with --build-arg INSTALL_BROWSER=true to include it.
ARG INSTALL_BROWSER=false
ENV NODE_ENV=production PORT=4000 PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
WORKDIR /app
COPY --from=build /app .
RUN if [ "$INSTALL_BROWSER" = "true" ]; then npx playwright install --with-deps chromium; fi
USER node
EXPOSE 4000
CMD ["node", "dist/index.js"]
