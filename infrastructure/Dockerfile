FROM node:26.15.0-trixie-slim AS base
# better-sqlite3 and sharp both ship glibc x64 prebuilds, so the toolchain is a
# fallback rather than the normal path — but a version bump that drops a
# prebuild would otherwise fail the build with a cryptic node-gyp error.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY core/package.json ./core/
COPY api/package.json ./api/
COPY ui/package.json ./ui/
COPY vendor/domutils-compat ./vendor/domutils-compat

FROM base AS deps
RUN npm ci

FROM base AS prod-deps
RUN npm ci --omit=dev --workspace @newspapper/core --workspace @newspapper/api

FROM deps AS builder
COPY tsconfig.base.json ./
COPY core ./core
COPY api ./api
RUN npm run build -w @newspapper/core && npm run build -w @newspapper/api
COPY ui ./ui
ARG NEWSPAPPER_BASE=/
RUN NEWSPAPPER_BASE=$NEWSPAPPER_BASE npm run build -w @newspapper/ui

FROM node:26.15.0-trixie-slim AS prod
RUN PLAYWRIGHT_BROWSERS_PATH=/ms-playwright npx -y playwright@1.66.0 install --with-deps --only-shell chromium \
 && rm -rf /var/lib/apt/lists/* /root/.npm
LABEL org.opencontainers.image.title="Newspapper" \
      org.opencontainers.image.description="Turns today's news into an Instagram-style slide post"
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
WORKDIR /app
# The WHOLE of the prod-deps stage's /app, not just ./node_modules — npm hoists
# most packages to the root tree but leaves some NESTED in a workspace (this
# install keeps fflate in `core/node_modules`; the full install nested sharp's
# `@img/*` platform binaries there too). Copying only /app/node_modules would
# silently leave those behind, and the image would build clean and fail at
# require-time on the render path — the one path a smoke test does not reach.
# Taking the directory wholesale also means a future dependency that nests
# somewhere new is picked up without another line here to forget.
COPY --from=prod-deps /app ./
RUN node -e "require('playwright').chromium.launch().then((b) => b.close())"
COPY --from=builder /app/core/dist ./core/dist
COPY --from=builder /app/api/dist ./api/dist
COPY api/vendor ./api/vendor
COPY assets ./assets
COPY data/sources.json ./data/sources.json
COPY --from=builder /app/ui/dist ./ui/dist
ENV NODE_ENV=production \
    MALLOC_ARENA_MAX=2 \
    NODE_OPTIONS=--conditions=newspapper-built \
    PORT=3001 \
    NEWSPAPPER_DB_PATH=/data/newspapper.db \
    UPLOADS_DIR=/data/uploads
VOLUME /data
VOLUME /app/output
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "api/dist/server.js"]
