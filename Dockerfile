# syntax=docker/dockerfile:1

ARG NODE_VERSION=24.14.0
ARG LITESTREAM_VERSION=0.5.20

FROM litestream/litestream:${LITESTREAM_VERSION} AS litestream

FROM node:${NODE_VERSION}-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Installs every dependency and builds the standalone server.
FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Installs the pnpm version that package.json names in packageManager.
RUN npm install -g "pnpm@$(node -p "require('./package.json').packageManager.split('@')[1]")"
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# Carries only the traced server output, Litestream and the start script.
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# The sqlite3 shell is here for inspecting the database over `fly ssh console`.
RUN apt-get update \
    && apt-get install -y --no-install-recommends sqlite3 \
    && rm -rf /var/lib/apt/lists/*

COPY --from=litestream /usr/local/bin/litestream /usr/local/bin/litestream
COPY litestream.yml /etc/litestream.yml

COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/drizzle ./drizzle
COPY scripts/start.sh ./start.sh

EXPOSE 3000
CMD ["./start.sh"]
