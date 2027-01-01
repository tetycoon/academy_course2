FROM node:20-alpine AS builder

# Pinned to match packageManager in package.json — pnpm's newer releases
# require Node 22+ (node:sqlite), which node:20-alpine doesn't have.
RUN npm install -g pnpm@9.15.4

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/
COPY packages/ ./packages/

RUN pnpm install --frozen-lockfile

COPY . .

ARG VITE_API_URL=/api
ARG VITE_TESTIMONIAL_VIDEO_BASE_URL
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_TESTIMONIAL_VIDEO_BASE_URL=$VITE_TESTIMONIAL_VIDEO_BASE_URL

RUN pnpm --filter @antony/web build

FROM nginx:alpine AS production

RUN apk add --no-cache curl

COPY --from=builder /app/apps/web/dist /usr/share/nginx/html

# The web container only ever serves the built static SPA (with a
# client-side-routing fallback). The outer reverse-proxy's nginx.conf
# (infrastructure/nginx/nginx.conf) is a different file — it terminates TLS
# and routes /api + /uploads to the api container; reusing it here would
# make this container try to proxy to itself.
COPY infrastructure/nginx/web.nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
