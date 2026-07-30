# Docker Rules

## Overview

This document defines Docker standards for this project. Docker is used for both development and production environments to ensure consistency across all environments.

## Table of Contents

1. [Environment Overview](#1-environment-overview)
2. [Multi-Stage Dockerfiles](#2-multi-stage-dockerfiles)
3. [Health Checks](#3-health-checks)
4. [Restart Policy](#4-restart-policy)
5. [Named Volumes for Persistent Data](#5-named-volumes-for-persistent-data)
6. [Networks for Inter-Service Communication](#6-networks-for-inter-service-communication)
7. [No localhost Communication](#7-no-localhost-communication)
8. [Environment Variables](#8-environment-variables)
9. [.dockerignore for Build Context](#9-dockerignore-for-build-context)
10. [Image Tagging Strategy](#10-image-tagging-strategy)
11. [Security Best Practices](#11-security-best-practices)
12. [Logging](#12-logging)
13. [Resource Limits](#13-resource-limits)
14. [Checklist](#14-checklist)

---

## 1. Environment Overview

### Development Containers

| Container | Purpose | Exposed Port |
|-----------|---------|--------------|
| `postgres` | Local database | 5432 |
| `redis` | Local cache/queue | 6379 |
| `mailhog` | Email testing | 1025 (SMTP), 8025 (Web UI) |

### Production Containers

| Container | Purpose | Exposed Port |
|-----------|---------|--------------|
| `api` | NestJS backend | 3000 |
| `web` | Vite/React frontend (served via Nginx) | 80 |
| `postgres` | Database | — (internal only) |
| `redis` | Cache/queue | — (internal only) |
| `nginx` | Reverse proxy | 80, 443 |

### Good Example

```yaml
# docker-compose.dev.yml → postgres, redis, mailhog
# docker-compose.prod.yml → all services including nginx
```

### Bad Example

```yaml
# ❌ Running database in production without Docker
# ❌ Different databases in dev and prod
```

---

## 2. Multi-Stage Dockerfiles

### Rule

Use multi-stage builds to minimize final image size. Separate build and production stages.

### Good Example — API (NestJS)

```dockerfile
# Dockerfile.api
# ── Build Stage ──
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files for layer caching
COPY package.json package-lock.json ./
RUN npm ci --only=production
RUN cp -R node_modules /tmp/node_modules

# Install all deps for build
RUN npm ci

# Copy source and build
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src/ ./src/
RUN npm run build

# ── Production Stage ──
FROM node:20-alpine AS production

WORKDIR /app

# Create non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Copy production dependencies
COPY --from=builder /tmp/node_modules ./node_modules

# Copy built application
COPY --from=builder /app/dist ./dist
COPY package.json ./

# Set user
USER appuser

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

EXPOSE 3000

CMD ["node", "dist/main"]
```

### Good Example — Web (Vite/React)

```dockerfile
# Dockerfile.web
# ── Build Stage ──
FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ── Production Stage ──
FROM nginx:1.25-alpine AS production

# Remove default nginx config
RUN rm -rf /usr/share/nginx/html/* && rm /etc/nginx/conf.d/default.conf

# Copy built assets
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy custom nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:80/health || exit 1

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
```

### Bad Example

```dockerfile
# ❌ Single stage — bloated image
FROM node:20

WORKDIR /app

COPY . .
RUN npm install
RUN npm run build

# ❌ Includes dev dependencies, source code, and build tools
# ❌ No non-root user
# ❌ No health check

EXPOSE 3000
CMD ["npm", "run", "start:prod"]
```

### Why Multi-Stage?

| Metric | Single Stage | Multi-Stage |
|--------|-------------|-------------|
| Image size | ~1.2 GB | ~200 MB |
| Dependencies | Dev + Prod | Prod only |
| Attack surface | High (build tools) | Low (minimal packages) |
| Build caching | Poor | Good |

---

## 3. Health Checks

### Rule

Every service MUST have a health check. Docker will restart unhealthy containers.

### Good Example

```dockerfile
# API — HTTP health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

# PostgreSQL — pg_isready
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=5 \
  CMD pg_isready -U postgres || exit 1

# Redis — ping
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD redis-cli ping || exit 1

# Nginx — HTTP check
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:80/health || exit 1
```

### Bad Example

```dockerfile
# ❌ No health check — Docker can't detect failures
EXPOSE 3000
CMD ["node", "dist/main"]
```

### Health Check Parameters

| Parameter | Description | Recommended |
|-----------|-------------|-------------|
| `--interval` | How often to run the check | 30s (API), 10s (DB) |
| `--timeout` | Max time for a single check | 3s (API), 5s (DB) |
| `--start-period` | Grace period before first check | 5-10s |
| `--retries` | Consecutive failures before unhealthy | 3 |

---

## 4. Restart Policy

### Rule

All containers MUST use `unless-stopped` restart policy.

### Good Example

```yaml
# docker-compose.yml
services:
  api:
    restart: unless-stopped
  postgres:
    restart: unless-stopped
  redis:
    restart: unless-stopped
  nginx:
    restart: unless-stopped
```

### Bad Example

```yaml
# ❌ No restart policy — container stays dead after crash
services:
  api:
    # restart not specified — defaults to "no"

# ❌ always — restarts even when manually stopped
services:
  api:
    restart: always
```

### Restart Policy Comparison

| Policy | Restarts After Crash | Restarts After Daemon Restart | Stays Stopped if Manually Stopped |
|--------|---------------------|------------------------------|-----------------------------------|
| `no` | ❌ | ❌ | ✅ |
| `always` | ✅ | ✅ | ❌ |
| `unless-stopped` | ✅ | ✅ | ✅ |
| `on-failure` | ✅ (exit code ≠ 0) | ❌ | ✅ |

---

## 5. Named Volumes for Persistent Data

### Rule

Use named volumes for all persistent data. NEVER use bind mounts for database data in production.

### Good Example

```yaml
services:
  postgres:
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
    driver: local
  redis_data:
    driver: local
```

### Bad Example

```yaml
# ❌ Bind mount for database data (host-dependent, permission issues)
services:
  postgres:
    volumes:
      - ./data/postgres:/var/lib/postgresql/data

# ❌ No volume — data lost on container restart
services:
  postgres:
    # No volumes section — all data ephemeral
```

### Volume Types

| Type | When to Use |
|------|-------------|
| Named volume | Production persistent data (DB, Redis) |
| Bind mount | Development config files, hot-reload |
| tmpfs | Temporary data (sessions, cache) — never persistent |

---

## 6. Networks for Inter-Service Communication

### Rule

All services MUST be on a dedicated network for inter-service communication. Use separate networks for frontend and backend if needed.

### Good Example

```yaml
services:
  api:
    networks:
      - backend
      - frontend

  postgres:
    networks:
      - backend

  redis:
    networks:
      - backend

  nginx:
    networks:
      - frontend

  web:
    networks:
      - frontend

networks:
  backend:
    driver: bridge
    internal: true  # No external access to backend network
  frontend:
    driver: bridge
```

### Bad Example

```yaml
# ❌ No network — uses default bridge, services communicate via IP
services:
  api:
    # No networks defined — relies on links (deprecated) or IP
```

---

## 7. No localhost Communication

### Rule

Containers MUST communicate using service names, NOT `localhost` or `127.0.0.1`.

### Good Example

```typescript
// ✅ Using service name
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: 'postgresql://user:password@postgres:5432/antony_courses',
    },
  },
});

// ✅ Redis via service name
const redis = new Redis({ host: 'redis', port: 6379 });

// ✅ MailHog via service name
const transporter = nodemailer.createTransport({
  host: 'mailhog',  // Service name, not localhost
  port: 1025,
});
```

### Bad Example

```typescript
// ❌ localhost — works on host but NOT inside Docker containers
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: 'postgresql://user:password@localhost:5432/antony_courses',
    },
  },
});

// ❌ Hardcoded IP — fragile, breaks on different hosts
const redis = new Redis({ host: '127.0.0.1', port: 6379 });
```

### How Docker DNS Works

- Docker has a built-in DNS resolver
- Service names resolve to container IPs automatically
- No need for `links` or `extra_hosts`
- Services must be on the same Docker network

---

## 8. Environment Variables

### Rule

Use environment variables for all configuration. NEVER hardcode values in Dockerfiles.

### Good Example

```dockerfile
# Dockerfile — uses build args for versioning
ARG NODE_VERSION=20-alpine
FROM node:${NODE_VERSION} AS builder

# docker-compose.yml — environment variables
services:
  api:
    environment:
      NODE_ENV: production
      PORT: 3000
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      REDIS_HOST: redis
      JWT_SECRET: ${JWT_SECRET}
      SMTP_HOST: mailhog
      SMTP_PORT: 1025
    env_file:
      - .env.production
```

### Bad Example

```dockerfile
# ❌ Hardcoded values in Dockerfile
ENV DATABASE_URL="postgresql://user:pass@localhost:5432/db"
ENV JWT_SECRET="hardcoded-secret" # ❌ Security risk
EXPOSE 3000
```

---

## 9. .dockerignore for Build Context

### Rule

Always use `.dockerignore` to exclude unnecessary files from the Docker build context.

### Good Example

```dockerignore
# .dockerignore
node_modules
npm-debug.log
dist
.git
.gitignore
.env
.env.*
*.md
coverage
.dockerignore
Dockerfile
docker-compose*.yml
.vscode
.idea
__pycache__
*.log
.DS_Store
```

### Bad Example

```dockerfile
# ❌ No .dockerignore — large build context
# Docker sends entire project directory to daemon including:
# node_modules/ (hundreds of MB)
# .git/ (potentially GB)
# .env (secrets!)
```

### Build Context Size Comparison

| With .dockerignore | Without .dockerignore |
|-------------------|----------------------|
| ~50 MB (source + lock files) | ~800 MB (includes node_modules, git) |
| Fast build | Slow build (large context transfer) |
| No secrets exposed | .env files in context |

---

## 10. Image Tagging Strategy

### Rule

Use semantic versioning and Git SHA for image tags.

### Good Example

```bash
# Production release
docker build -t antony/api:1.0.0 -t antony/api:latest -f Dockerfile.api .
docker build -t antony/web:1.0.0 -t antony/web:latest -f Dockerfile.web .

# Development build
docker build -t antony/api:dev-$(git rev-parse --short HEAD) -f Dockerfile.api .

# CI/CD pipeline
docker build -t antony/api:${CI_COMMIT_TAG} -t antony/api:latest -f Dockerfile.api .
```

### Bad Example

```bash
# ❌ Ambiguous tags
docker build -t api .                    # No registry, no version
docker build -t antony/api:latest .       # What version is "latest"?

# ❌ No version tracking
docker build -t myapp:1 .                 # Not reproducible
```

---

## 11. Security Best Practices

### Rule

Follow Docker security best practices.

### Good Example

```dockerfile
# 1. Use official, minimal base images
FROM node:20-alpine  # ✅ Alpine — small, secure
# FROM node:20       # ❌ Larger, more vulnerabilities

# 2. Create non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

# 3. Don't run as root
# USER root (BAD)

# 4. Use secrets management (Docker BuildKit)
# docker build --secret id=mysecret,src=./secret.txt
RUN --mount=type=secret,id=mysecret \
    cat /run/secrets/mysecret

# 5. Scan images for vulnerabilities
# docker scan antony/api:1.0.0
# trivy image antony/api:1.0.0

# 6. Keep base images updated
# Regularly rebuild with: docker build --pull ...
```

### Bad Example

```dockerfile
# ❌ Root user
FROM node:20
USER root  # ❌ Container runs as root — security risk

# ❌ Unnecessary packages
RUN apt-get update && apt-get install -y vim curl wget git build-essential
# ❌ All these packages increase attack surface

# ❌ Storing secrets in image layers
RUN echo "DATABASE_URL=postgresql://user:pass@host/db" > .env
# ❌ Secret persists in image history
```

---

## 12. Logging

### Rule

Containers MUST log to stdout/stderr. Use Docker's logging driver; do NOT write logs to files inside containers.

### Good Example

```json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
```

```yaml
# docker-compose.yml
services:
  api:
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
```

```typescript
// NestJS — logs to stdout
const app = await NestFactory.create(AppModule, {
  logger: ['log', 'error', 'warn', 'debug', 'verbose'],
});
```

### Bad Example

```typescript
// ❌ Writing logs to files inside container
import { createWriteStream } from 'fs';
const logStream = createWriteStream('/app/logs/app.log', { flags: 'a' });
// ❌ Logs lost on container restart, fills container disk
```

---

## 13. Resource Limits

### Rule

Set CPU and memory limits on all containers to prevent resource starvation.

### Good Example

```yaml
services:
  api:
    deploy:
      resources:
        limits:
          cpus: '0.5'
          memory: 512M
        reservations:
          cpus: '0.25'
          memory: 256M

  postgres:
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 1G
        reservations:
          cpus: '0.5'
          memory: 512M

  redis:
    deploy:
      resources:
        limits:
          cpus: '0.5'
          memory: 256M

  nginx:
    deploy:
      resources:
        limits:
          cpus: '0.25'
          memory: 128M
```

### Bad Example

```yaml
# ❌ No resource limits — one container can starve others
services:
  api:
    # No limits — can consume all CPU and memory
```

---

## 14. Checklist

Before submitting Docker-related changes for review, ensure:

- [ ] Development containers: postgres, redis, mailhog only
- [ ] Production containers: api, web, postgres, redis, nginx
- [ ] Multi-stage Dockerfiles for build optimization
- [ ] Health check configured on every service
- [ ] Restart policy: `unless-stopped`
- [ ] Named volumes for persistent data (postgres_data, redis_data)
- [ ] Networks defined for inter-service communication
- [ ] Service names used instead of localhost
- [ ] Environment variables from .env or env_file
- [ ] `.dockerignore` excludes node_modules, .git, .env, etc.
- [ ] Images tagged with semantic version + Git SHA
- [ ] Non-root user in containers
- [ ] Base images are minimal (alpine variants where possible)
- [ ] No secrets baked into images (use BuildKit secrets or env vars)
- [ ] Logging to stdout/stderr, not files
- [ ] Resource limits set (CPU, memory)
- [ ] `--pull` flag used to get latest base images
- [ ] Images scanned for vulnerabilities
- [ ] Dockerfile production stage is lean (no build tools, no dev dependencies)
- [ ] No hardcoded values in Dockerfile
