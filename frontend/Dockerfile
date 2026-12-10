# The web app as a container, for hosts other than Vercel (AWS App Runner / ECS, a VM).
# Build from the repo root, with the backend's public address baked in:
#   docker build -f frontend/Dockerfile --build-arg VITE_API_BASE_URL=https://api.example.com -t highcourts-frontend .
# Run:  docker run -p 3000:3000 highcourts-frontend
# On Vercel, Nitro picks its Vercel target by itself; here it builds a plain Node server.

FROM node:24-bookworm-slim AS build
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json frontend/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter frontend...
COPY packages/shared packages/shared
COPY frontend frontend
ARG VITE_API_BASE_URL
RUN test -n "$VITE_API_BASE_URL" || (echo "Pass --build-arg VITE_API_BASE_URL=<backend address>" && exit 1)
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL NITRO_PRESET=node-server
RUN pnpm --filter frontend build

FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=3000
WORKDIR /app
# Nitro's output carries everything it needs: no node_modules.
COPY --from=build /repo/frontend/.output .output
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
