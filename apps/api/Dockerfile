FROM node:22-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv && rm -rf /var/lib/apt/lists/*
RUN corepack enable pnpm
WORKDIR /app

# Dedicated venv for on-demand pymavlink CLI parsing (0 MB idle RAM)
RUN python3 -m venv /opt/venv && /opt/venv/bin/pip install --no-cache-dir pymavlink

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/

RUN pnpm install --frozen-lockfile --filter @espyro/api...

COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
COPY services/log-parser ./services/log-parser

RUN pnpm --filter @espyro/shared build && pnpm --filter @espyro/api build

EXPOSE 3001
CMD ["node", "apps/api/dist/index.js"]
