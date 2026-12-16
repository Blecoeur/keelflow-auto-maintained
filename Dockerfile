# Keelflow image built from source.
#   docker build -t keelflow .
#   docker run -d -p 3000:3000 -v ~/.keelflow:/home/node/.keelflow keelflow
# An existing Flowise volume works too: -v ~/.flowise:/home/node/.flowise

# Pinned by digest: node:24-alpine manifest list sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4

# ---------- build ----------
FROM node@sha256:dbb2466ce9312874d6fb2e7424c0b85a11ba3da17d1c322d0760c78c47d031ff AS build

RUN apk add --no-cache libc6-compat python3 make g++ build-base cairo-dev pango-dev git && \
    npm install -g pnpm@10.26.0

ENV PUPPETEER_SKIP_DOWNLOAD=true \
    CYPRESS_INSTALL_BINARY=0 \
    HUSKY=0 \
    TURBO_TELEMETRY_DISABLED=1 \
    NODE_OPTIONS=--max-old-space-size=8192

WORKDIR /src
COPY . .

# Build everything, then copy only the server and its production dependencies to /app
RUN pnpm install --frozen-lockfile && \
    pnpm build && \
    pnpm --filter keelflow deploy --prod --legacy /app && \
    rm -rf /app/src /app/test

# ---------- runtime ----------
FROM node@sha256:dbb2466ce9312874d6fb2e7424c0b85a11ba3da17d1c322d0760c78c47d031ff

# chromium for the Puppeteer/Playwright document loaders; cairo/pango for canvas
RUN apk add --no-cache libc6-compat chromium curl cairo pango

ENV NODE_ENV=production \
    PORT=3000 \
    PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

COPY --from=build --chown=node:node /app /app

# Owned by node so a named volume mounted here is writable. While it stays empty,
# a mounted ~/.flowise is used instead (see getDataDir).
RUN mkdir -p /home/node/.keelflow && chown node:node /home/node/.keelflow

WORKDIR /app
USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD curl -fs http://localhost:${PORT}/healthz || exit 1

ENTRYPOINT ["node", "/app/bin/run"]
CMD ["start"]
