# One image for every role: setup (migrations and seed), api (web SSR + API), and worker.
# Build arg NPM_REGISTRY switches the npm registry (e.g. https://registry.npmmirror.com in mainland China).
FROM node:24-trixie-slim AS base
WORKDIR /app
# pg_dump is optional for external database dumps; node runtime and postgres driver run natively in JS.

FROM base AS build
ARG NPM_REGISTRY=
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/backend/package.json packages/backend/
COPY packages/contracts/package.json packages/contracts/
COPY industry/package.json industry/
COPY site/package.json site/
RUN npm ci --no-audit --no-fund ${NPM_REGISTRY:+--registry=$NPM_REGISTRY}
COPY . .
RUN npm run build -w @aihot/web && npm prune --omit=dev --no-audit --no-fund

FROM base
# PDF article bodies: some publishers (MTR press releases) ship the story only as a PDF.
RUN apt-get update \
  && apt-get install -y --no-install-recommends poppler-utils \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
# The slim image ships no system CA store, so Node verifies against its bundled Mozilla list only.
# Chinese sites chained to Certum (e.g. www.njmetro.com.cn: leaf → SHECA OV G5 → UCA Global G2 →
# Certum Trusted Network CA) fail there with UNABLE_TO_VERIFY_LEAF_SIGNATURE. The file carries
# the root plus its two intermediates: supplying the root alone does not let Node build this chain.
# NODE_EXTRA_CA_CERTS appends to the defaults rather than replacing them.
ENV NODE_EXTRA_CA_CERTS=/app/docker/certs/certum-chain.pem
COPY --from=build --chown=node:node /app /app
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
CMD ["node", "apps/api/src/main.ts"]
