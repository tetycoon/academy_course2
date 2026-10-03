FROM node:20-alpine AS builder

# Prisma's engine binaries need OpenSSL to be present to detect the correct
# target — without it, `prisma generate`/the query engine fail at runtime
# with "Could not parse schema engine response".
RUN apk add --no-cache openssl

# Pinned to match packageManager in package.json — pnpm's newer releases
# require Node 22+ (node:sqlite), which node:20-alpine doesn't have.
RUN npm install -g pnpm@9.15.4

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/ ./packages/
COPY prisma/ ./prisma/

RUN pnpm install --frozen-lockfile

COPY . .

# Scoped strictly to the builder stage to give TypeScript/NestJS sufficient memory
# within standard GitHub Actions runner limits (7GB RAM), preventing V8 heap OOM.
ENV NODE_OPTIONS="--max-old-space-size=4096"

RUN pnpm --filter @antony/api exec prisma generate
RUN pnpm --filter @antony/api build

FROM node:20-alpine AS production

# Chromium is used by puppeteer-core to render certificate PDFs. openssl is
# required by Prisma's engine binaries (see builder stage note above).
RUN apk add --no-cache chromium curl openssl

RUN npm install -g pnpm@9.15.4

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

# --chown sets ownership during the copy itself (one filesystem pass) rather
# than a separate `chown -R` afterward, which is dramatically slower over a
# tree the size of node_modules.
COPY --from=builder --chown=appuser:appgroup /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=appuser:appgroup /app/apps/api/templates ./apps/api/templates
COPY --from=builder --chown=appuser:appgroup /app/packages ./packages
COPY --from=builder --chown=appuser:appgroup /app/node_modules ./node_modules
# pnpm's workspace install also symlinks apps/api's own dependencies (e.g.
# @nestjs/core) into apps/api/node_modules itself, separate from the shared
# root node_modules — Node's module resolution needs this too, or `node
# dist/main.js` fails with "Cannot find module '@nestjs/core'".
COPY --from=builder --chown=appuser:appgroup /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder --chown=appuser:appgroup /app/prisma ./prisma
COPY --from=builder --chown=appuser:appgroup /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder --chown=appuser:appgroup /app/package.json ./package.json

RUN mkdir -p /app/uploads/images /app/uploads/files /app/uploads/videos \
  && chown -R appuser:appgroup /app/uploads

USER appuser

ENV CERTIFICATE_PDF_BROWSER_PATH=/usr/bin/chromium-browser

WORKDIR /app/apps/api

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD curl -f http://localhost:4000/api/health || exit 1

# Migrations need a live DATABASE_URL, which is only available at container
# runtime (via env_file), not during the image build — run them on start.
# Invoked directly (not via `pnpm exec`) since the production stage doesn't
# carry pnpm-workspace.yaml/pnpm-lock.yaml, so pnpm can't resolve workspace
# binaries here — the prisma CLI itself is still present in node_modules/.bin.
CMD ["sh", "-c", "/app/node_modules/.bin/prisma migrate deploy && node dist/main.js"]
