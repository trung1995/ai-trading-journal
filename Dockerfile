FROM node:22-slim
WORKDIR /app
RUN corepack enable

COPY --chown=node:node  package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --chown=node:node  apps/api/package.json apps/api/
COPY --chown=node:node  packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter api...

COPY --chown=node:node  packages/shared packages/shared
COPY --chown=node:node  apps/api apps/api

ENV NODE_ENV=production
USER node
WORKDIR /app/apps/api
CMD ["./node_modules/.bin/tsx", "src/server.ts"]