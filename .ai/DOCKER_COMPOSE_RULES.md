# Docker Compose Rules

## Overview

This document defines Docker Compose standards for this project. Separate Compose files are used for development and production environments.

## Table of Contents

1. [Environment Separation](#1-environment-separation)
2. [Development Compose](#2-development-compose)
3. [Production Compose](#3-production-compose)
4. [Service Names Consistency](#4-service-names-consistency)
5. [Volume Management](#5-volume-management)
6. [Network Configuration](#6-network-configuration)
7. [Port Mapping](#7-port-mapping)
8. [Dependency Ordering](#8-dependency-ordering)
9. [Environment Variable Inheritance](#9-environment-variable-inheritance)
10. [Profiles for Partial Services](#10-profiles-for-partial-services)
11. [Checklist](#11-checklist)

---

## 1. Environment Separation

### Rule

Use separate Compose files for development and production. NEVER use a single Compose file for both.

### Good Example

```yaml
# docker-compose.dev.yml — development only
# docker-compose.prod.yml — production only
# .env — shared environment variables
# .env.dev — development overrides
# .env.prod — production overrides
```

```bash
# Development
docker compose -f docker-compose.dev.yml up -d

# Production
docker compose -f docker-compose.prod.yml up -d

# Override with environment-specific .env files
docker compose -f docker-compose.dev.yml --env-file .env.dev up -d
```

### Bad Example

```yaml
# ❌ Single Compose file for all environments
# Complex conditionals, hard to maintain, risk of running prod config in dev
```

---

## 2. Development Compose

### Rule

Development Compose MUST only include infrastructure services: PostgreSQL, Redis, MailHog. The application (API, Web) runs on the host machine for hot-reload.

### Good Example

```yaml
# docker-compose.dev.yml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    container_name: antony-postgres-dev
    restart: unless-stopped
    ports:
      - '5432:5432'
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-antony}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-antony_dev_pass}
      POSTGRES_DB: ${POSTGRES_DB:-antony_courses_dev}
    volumes:
      - postgres_dev_data:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U ${POSTGRES_USER:-antony}']
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 10s
    networks:
      - antony-dev

  redis:
    image: redis:7-alpine
    container_name: antony-redis-dev
    restart: unless-stopped
    ports:
      - '6379:6379'
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD:-antony_redis_dev_pass}
    volumes:
      - redis_dev_data:/data
    healthcheck:
      test: ['CMD', 'redis-cli', 'ping']
      interval: 10s
      timeout: 3s
      retries: 3
      start_period: 5s
    networks:
      - antony-dev

  mailhog:
    image: mailhog/mailhog:latest
    container_name: antony-mailhog-dev
    restart: unless-stopped
    ports:
      - '1025:1025'   # SMTP
      - '8025:8025'   # Web UI
    networks:
      - antony-dev

volumes:
  postgres_dev_data:
    driver: local
  redis_dev_data:
    driver: local

networks:
  antony-dev:
    driver: bridge
```

### Bad Example

```yaml
# ❌ Running API in Docker for development — no hot-reload
services:
  api:
    build: .
    ports:
      - '3000:3000'
    volumes:
      - .:/app  # Bind mount for code changes
    # ❌ Volume mounts for node_modules conflict with host's node_modules
    # ❌ Hot-reload with file watching is slower in Docker
```

---

## 3. Production Compose

### Rule

Production Compose MUST include all services: API, Web (served via Nginx), PostgreSQL, Redis, and Nginx.

### Good Example

```yaml
# docker-compose.prod.yml
version: '3.8'

services:
  nginx:
    image: nginx:1.25-alpine
    container_name: antony-nginx
    restart: unless-stopped
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro
      - ./ssl:/etc/nginx/ssl:ro
      - certbot_data:/var/www/certbot
    depends_on:
      api:
        condition: service_healthy
      web:
        condition: service_started
    networks:
      - antony-frontend
    healthcheck:
      test: ['CMD', 'wget', '--no-verbose', '--tries=1', '--spider', 'http://localhost:80/health']
      interval: 30s
      timeout: 3s
      retries: 3
      start_period: 10s

  web:
    image: ${REGISTRY:-ghcr.io}/antony/web:${IMAGE_TAG:-latest}
    container_name: antony-web
    restart: unless-stopped
    expose:
      - '80'
    networks:
      - antony-frontend
    healthcheck:
      test: ['CMD', 'wget', '--no-verbose', '--tries=1', '--spider', 'http://localhost:80/health']
      interval: 30s
      timeout: 3s
      retries: 3
      start_period: 10s

  api:
    image: ${REGISTRY:-ghcr.io}/antony/api:${IMAGE_TAG:-latest}
    container_name: antony-api
    restart: unless-stopped
    expose:
      - '3000'
    environment:
      NODE_ENV: production
      PORT: 3000
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      REDIS_HOST: redis
      REDIS_PORT: 6379
      REDIS_PASSWORD: ${REDIS_PASSWORD}
      JWT_SECRET: ${JWT_SECRET}
      JWT_EXPIRES_IN: ${JWT_EXPIRES_IN}
      SMTP_HOST: ${SMTP_HOST}
      SMTP_PORT: ${SMTP_PORT}
      SMTP_USER: ${SMTP_USER}
      SMTP_PASS: ${SMTP_PASS}
      CORS_ORIGINS: ${CORS_ORIGINS}
    env_file:
      - .env.production
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - antony-backend
      - antony-frontend
    healthcheck:
      test: ['CMD', 'wget', '--no-verbose', '--tries=1', '--spider', 'http://localhost:3000/api/health']
      interval: 30s
      timeout: 3s
      retries: 3
      start_period: 15s

  postgres:
    image: postgres:16-alpine
    container_name: antony-postgres
    restart: unless-stopped
    expose:
      - '5432'
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - antony-backend
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U ${POSTGRES_USER}']
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 10s

  redis:
    image: redis:7-alpine
    container_name: antony-redis
    restart: unless-stopped
    expose:
      - '6379'
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
    networks:
      - antony-backend
    healthcheck:
      test: ['CMD', 'redis-cli', '-a', '${REDIS_PASSWORD}', 'ping']
      interval: 10s
      timeout: 3s
      retries: 3
      start_period: 5s

volumes:
  postgres_data:
    driver: local
  redis_data:
    driver: local
  certbot_data:
    driver: local

networks:
  antony-frontend:
    driver: bridge
  antony-backend:
    driver: bridge
    internal: true  # Backend network is not accessible from outside
```

### Bad Example

```yaml
# ❌ Exposing database ports in production
services:
  postgres:
    ports:
      - '5432:5432' # ❌ Database directly accessible from host

# ❌ No depends_on with health checks
services:
  api:
    depends_on:
      - postgres # ❌ Starts after postgres, but postgres may not be ready
```

---

## 4. Service Names Consistency

### Rule

Service names MUST be consistent across development and production Compose files.

### Good Example

```yaml
# Both files use the same service names:
# postgres → always postgres
# redis → always redis
# api → only in production
# web → only in production
# nginx → only in production
# mailhog → only in development
```

### Bad Example

```yaml
# ❌ Different names — env vars and config need different values
# dev: postgres_db, prod: database
# dev: cache, prod: redis
```

---

## 5. Volume Management

### Rule

Use named volumes for persistent data. Bind mounts are acceptable for development config files only.

### Good Example

```yaml
# Production — named volumes
volumes:
  postgres_data:
    driver: local
  redis_data:
    driver: local

services:
  postgres:
    volumes:
      - postgres_data:/var/lib/postgresql/data

# Development — bind mount for config (optional)
services:
  postgres:
    volumes:
      - postgres_dev_data:/var/lib/postgresql/data
      - ./init.sql:/docker-entrypoint-initdb.d/init.sql:ro  # Init script
```

### Bad Example

```yaml
# ❌ Bind mount for database in production
services:
  postgres:
    volumes:
      - ./data/postgres:/var/lib/postgresql/data  # ❌ Host-dependent, permission issues
```

---

## 6. Network Configuration

### Rule

Use separate networks for frontend and backend. Backend network should be `internal: true` in production.

### Good Example

```yaml
networks:
  antony-frontend:
    driver: bridge
  antony-backend:
    driver: bridge
    internal: true  # No external access to backend

services:
  nginx:
    networks:
      - antony-frontend
  web:
    networks:
      - antony-frontend
  api:
    networks:
      - antony-frontend   # API needs to be accessible from nginx
      - antony-backend    # API needs to talk to database
  postgres:
    networks:
      - antony-backend    # Only API can reach database
  redis:
    networks:
      - antony-backend    # Only API can reach redis
```

### Bad Example

```yaml
# ❌ Single network — all services can talk to each other
networks:
  antony-net:

# ❌ No network isolation — database could be accessed from web
```

---

## 7. Port Mapping

### Rule

- **Development**: Expose ports for all services (DBs, Redis, MailHog)
- **Production**: Only expose through Nginx (ports 80/443). NEVER expose database or Redis ports.

### Good Example

```yaml
# Development — expose for host access
services:
  postgres:
    ports:
      - '5432:5432'
  redis:
    ports:
      - '6379:6379'
  mailhog:
    ports:
      - '1025:1025'
      - '8025:8025'

# Production — only expose through nginx
services:
  nginx:
    ports:
      - '80:80'
      - '443:443'
  postgres:
    expose:
      - '5432'  # Internal only — no ports mapping
  redis:
    expose:
      - '6379'  # Internal only — no ports mapping
  api:
    expose:
      - '3000'  # Internal only — accessed via nginx
```

### Bad Example

```yaml
# ❌ Exposing database in production
services:
  postgres:
    ports:
      - '5432:5432'  # ❌ Security risk

# ❌ Not mentioning ports (default: none exposed)
services:
  nginx:
    # ❌ No ports — can't access from outside
```

---

## 8. Dependency Ordering

### Rule

Use `depends_on` with `condition: service_healthy` to ensure services start in the correct order and are fully ready.

### Good Example

```yaml
services:
  api:
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy

  nginx:
    depends_on:
      api:
        condition: service_healthy
      web:
        condition: service_started
```

### Bad Example

```yaml
# ❌ depends_on without health check
services:
  api:
    depends_on:
      - postgres  # ❌ Only waits for container to start, not for PG to be ready
```

### Dependency Graph

```
nginx → api → postgres (healthy)
            → redis (healthy)
      → web
```

---

## 9. Environment Variable Inheritance

### Rule

Use a combination of `environment` (inline) and `env_file` for environment variables. Use `${VAR}` syntax for variable substitution.

### Good Example

```yaml
# .env file (shared defaults)
POSTGRES_USER=antony
POSTGRES_DB=antony_courses
REDIS_HOST=redis

# docker-compose.prod.yml
services:
  api:
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      REDIS_HOST: ${REDIS_HOST}
      JWT_SECRET: ${JWT_SECRET}      # From .env.production (not committed)
      SMTP_HOST: ${SMTP_HOST}        # From .env.production
      SMTP_USER: ${SMTP_USER}
      SMTP_PASS: ${SMTP_PASS}
    env_file:
      - .env.production              # Secrets that shouldn't be in Compose file
```

### Bad Example

```yaml
# ❌ Hardcoded secrets in Compose file
services:
  api:
    environment:
      JWT_SECRET: "my-super-secret-key-that-should-not-be-here" # ❌
      DATABASE_URL: "postgresql://user:password@postgres:5432/db" # ❌
```

### Environment Variable Precedence

1. `docker compose run -e VAR=value` (highest)
2. `environment:` section in Compose file
3. `env_file:` in Compose file
4. `.env` file in same directory
5. Shell environment variables (lowest)

---

## 10. Profiles for Partial Services

### Rule

Use Docker Compose profiles to start only specific service groups when needed.

### Good Example

```yaml
# docker-compose.dev.yml
services:
  postgres:
    profiles: ['infra', 'all']

  redis:
    profiles: ['infra', 'all']

  mailhog:
    profiles: ['infra', 'all']

  api:
    profiles: ['app', 'all']
    # ...

  web:
    profiles: ['app', 'all']
    # ...

# Start only infrastructure
docker compose -f docker-compose.dev.yml --profile infra up -d

# Start everything
docker compose -f docker-compose.dev.yml --profile all up -d
```

### Bad Example

```yaml
# ❌ No profiles — always starts all services
# Wasteful when only infrastructure is needed
```

---

## 11. Checklist

Before submitting Docker Compose changes for review, ensure:

- [ ] Separate Compose files for dev and prod
- [ ] Dev Compose only has postgres, redis, mailhog
- [ ] Prod Compose has nginx, web, api, postgres, redis
- [ ] Service names are consistent across environments
- [ ] Named volumes used for persistent data
- [ ] Separate frontend and backend networks
- [ ] Backend network is `internal: true` in production
- [ ] Database and Redis ports NOT exposed in production
- [ ] Only Nginx exposes ports 80/443 in production
- [ ] `depends_on` with `condition: service_healthy` for all dependencies
- [ ] Health checks on all services
- [ ] Restart policy: `unless-stopped`
- [ ] Environment variables use `${VAR}` substitution
- [ ] Secrets NOT hardcoded in Compose files
- [ ] `.env.production` in `.gitignore` (not committed)
- [ ] Profiles used for selective service startup
- [ ] Service names used internally (not localhost)
- [ ] Container names are prefixed (e.g., `antony-postgres`)
- [ ] `expose` used instead of `ports` for internal services
- [ ] Volumes for cert/LetsEncrypt data in production
- [ ] Application config (nginx.conf) mounted as read-only (`:ro`)
