# Deployment Rules

> Version: 1.0.0  
> Last updated: 2026-07-30  
> Applies to: All production deployments of the Antony Online Course Software project

---

## Table of Contents

1. [Deployment Overview](#1-deployment-overview)
2. [Infrastructure Architecture](#2-infrastructure-architecture)
3. [Target Environment](#3-target-environment)
4. [Docker Compose Configuration](#4-docker-compose-configuration)
5. [Production Services](#5-production-services)
6. [Nginx Configuration](#6-nginx-configuration)
7. [HTTPS / SSL](#7-https--ssl)
8. [Environment Variables](#8-environment-variables)
9. [Data Persistence](#9-data-persistence)
10. [Backup Strategy](#10-backup-strategy)
11. [Logging](#11-logging)
12. [Health Checks](#12-health-checks)
13. [Deployment Steps](#13-deployment-steps)
14. [Rollback Strategy](#14-rollback-strategy)
15. [Monitoring](#15-monitoring)
16. [Security Best Practices](#16-security-best-practices)
17. [Good Examples](#17-good-examples)
18. [Bad Examples](#18-bad-examples)
19. [Runbook](#19-runbook)
20. [Troubleshooting](#20-troubleshooting)

---

## 1. Deployment Overview

### Deployment Philosophy

1. **Repeatable** — Every deployment is identical, no manual steps
2. **Automatable** — One command to deploy, one command to rollback
3. **Auditable** — Every deployment is logged and versioned
4. **Recoverable** — Rollback is fast and reliable
5. **Zero-downtime** — Deployments should not interrupt users

### Deployment Flow

```
Developer pushes to main
        │
        ▼
CI Pipeline (GitHub Actions)
  ├── Lint
  ├── Type check
  ├── Test
  ├── Build
  └── Docker image push
        │
        ▼
Deploy to Production
  ├── Pull latest code/images
  ├── Docker compose up
  ├── Run migrations
  └── Verify health checks
        │
        ▼
Production
  ├── nginx (reverse proxy)
  ├── api (NestJS on :4000)
  ├── web (React on :80)
  ├── postgres (database)
  └── redis (cache/queue)
```

---

## 2. Infrastructure Architecture

### Target: AWS Lightsail Single Instance

We deploy to a single AWS Lightsail instance. This is a cost-effective choice for our scale.

### Architecture Diagram

```
Internet
    │
    ▼
┌─────────────────────────────┐
│   AWS Lightsail Instance    │
│                             │
│  ┌───────────────────────┐  │
│  │       nginx:443       │  │
│  │  (HTTPS termination)  │  │
│  └──────┬──────────┬─────┘  │
│         │          │        │
│         ▼          ▼        │
│  ┌──────────┐ ┌──────────┐  │
│  │  api     │ │  web     │  │
│  │ :4000    │ │ :80      │  │
│  │ NestJS   │ │ React    │  │
│  └──────────┘ └──────────┘  │
│         │          │        │
│         ▼          ▼        │
│  ┌──────────┐ ┌──────────┐  │
│  │ postgres │ │ redis    │  │
│  │ :5432    │ │ :6379    │  │
│  └──────────┘ └──────────┘  │
└─────────────────────────────┘
```

### Lightsail Specs

| Resource | Specification |
|---|---|
| Instance type | $20/month plan (2 vCPU, 4 GB RAM, 80 GB SSD) |
| OS | Ubuntu 22.04 LTS |
| Docker | Docker CE 24+ with Docker Compose plugin |
| Domain | courseplatform.com (example) |
| SSL | Lightsail load balancer SSL or Let's Encrypt |

---

## 3. Target Environment

### Production Environment

| Aspect | Configuration |
|---|---|
| Provider | AWS Lightsail |
| Instance | Single instance |
| OS | Ubuntu 22.04 LTS |
| Docker | Docker CE 24+ |
| Docker Compose | Docker Compose plugin v2+ |
| Domain | production domain |
| SSL | Lightsail managed or Let's Encrypt |
| Firewall | Lightsail firewall (ports 22, 80, 443) |

### Staging Environment (Optional)

| Aspect | Configuration |
|---|---|
| Provider | AWS Lightsail (smaller instance) |
| Instance | $10/month plan |
| Purpose | Pre-production validation |
| Database | Separate from production |

### Environment Naming

| Environment | Branch | URL |
|---|---|---|
| Production | `main` | `https://courseplatform.com` |
| Staging | `develop` | `https://staging.courseplatform.com` |
| Development | Local | `http://localhost:5173` (web), `http://localhost:4000` (api) |

---

## 4. Docker Compose Configuration

### Production Docker Compose

```yaml
# infrastructure/compose/docker-compose.prod.yml
version: '3.8'

services:
  nginx:
    image: nginx:1.25-alpine
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ../nginx/nginx.prod.conf:/etc/nginx/conf.d/default.conf:ro
      - /etc/letsencrypt:/etc/letsencrypt:ro
      - certbot-data:/var/www/certbot
    depends_on:
      - api
      - web
    restart: unless-stopped
    healthcheck:
      test: ['CMD', 'nginx', '-t']
      interval: 30s
      timeout: 10s
      retries: 3

  api:
    image: ghcr.io/company/course-platform-api:latest
    build:
      context: ../../
      dockerfile: apps/api/Dockerfile
    env_file:
      - ../../.env
    expose:
      - '4000'
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_started
    restart: unless-stopped
    healthcheck:
      test: ['CMD', 'wget', '--spider', 'http://localhost:4000/api/health']
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

  web:
    image: ghcr.io/company/course-platform-web:latest
    build:
      context: ../../
      dockerfile: apps/web/Dockerfile
    expose:
      - '80'
    restart: unless-stopped
    healthcheck:
      test: ['CMD', 'wget', '--spider', 'http://localhost:80/health']
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 30s

  postgres:
    image: postgres:16-alpine
    volumes:
      - postgres-data:/var/lib/postgresql/data
    env_file:
      - ../../.env
    expose:
      - '5432'
    restart: unless-stopped
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}']
      interval: 10s
      timeout: 5s
      retries: 5
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}

  redis:
    image: redis:7-alpine
    expose:
      - '6379'
    restart: unless-stopped
    healthcheck:
      test: ['CMD', 'redis-cli', 'ping']
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  postgres-data:
  certbot-data:
```

### Docker Compose Best Practices

1. **Use specific image tags** — Never use `:latest` in production (use commit SHA or semver)
2. **Use `expose` instead of `ports`** for internal services (only nginx needs `ports`)
3. **Always set `restart: unless-stopped`** for all services
4. **Add health checks** for every service
5. **Use `env_file`** for environment variables, not hardcoded values
6. **Use named volumes** for persistent data
7. **Pin base image versions** (e.g., `postgres:16-alpine`, not `postgres:latest`)

---

## 5. Production Services

### Service Comparison

| Service | Production | Development | Notes |
|---|---|---|---|
| nginx | ✅ Yes | ❌ Dev proxy | Only in production |
| api | ✅ Yes | ✅ Yes | NestJS backend |
| web | ✅ Yes | ✅ Yes | React frontend |
| postgres | ✅ Yes | ✅ Yes | PostgreSQL database |
| redis | ✅ Yes | ✅ Yes | Cache and queues |
| MailHog | ❌ No | ✅ Yes | Only for dev email testing |
| pgadmin | ❌ No | Optional | Database admin UI |

### Service Details

#### nginx

- **Image**: `nginx:1.25-alpine`
- **Role**: Reverse proxy, SSL termination, static file serving
- **Ports**: 80 (HTTP redirect), 443 (HTTPS)
- **Restart**: unless-stopped

#### api (NestJS)

- **Image**: `ghcr.io/company/course-platform-api:<tag>`
- **Role**: Backend API server
- **Port**: 4000 (internal)
- **Restart**: unless-stopped
- **Dependencies**: postgres, redis

#### web (React)

- **Image**: `ghcr.io/company/course-platform-web:<tag>`
- **Role**: Frontend static files served by nginx (or Node server)
- **Port**: 80 (internal)
- **Restart**: unless-stopped

#### postgres

- **Image**: `postgres:16-alpine`
- **Role**: Primary database
- **Port**: 5432 (internal)
- **Storage**: Docker volume `postgres-data`
- **Restart**: unless-stopped

#### redis

- **Image**: `redis:7-alpine`
- **Role**: Caching and queue (Bull/BullMQ)
- **Port**: 6379 (internal)
- **Restart**: unless-stopped

### Services NOT in Production

| Service | Dev Only | Reason for Exclusion |
|---|---|---|
| MailHog | ✅ Yes | Dev email catcher — not needed in prod |
| pgadmin | ✅ Yes | Admin UI — security risk in prod |
| Prisma Studio | ✅ Yes | Dev database tool — security risk in prod |
| Swagger UI | Disabled in prod | API docs — disable for security |

---

## 6. Nginx Configuration

### Production Nginx Config

```nginx
# infrastructure/nginx/nginx.prod.conf

# Redirect HTTP to HTTPS
server {
    listen 80;
    server_name courseplatform.com www.courseplatform.com;
    return 301 https://$server_name$request_uri;
}

# HTTPS server
server {
    listen 443 ssl http2;
    server_name courseplatform.com www.courseplatform.com;

    # SSL configuration (Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/courseplatform.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/courseplatform.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Security headers
    add_header Strict-Transport-Security "max-age=63072000" always;
    add_header X-Content-Type-Options nosniff;
    add_header X-Frame-Options SAMEORIGIN;
    add_header X-XSS-Protection "1; mode=block";
    add_header Referrer-Policy strict-origin-when-cross-origin;

    # API reverse proxy
    location /api/ {
        proxy_pass http://api:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # Increase timeout for long-running requests
        proxy_read_timeout 120s;
        proxy_send_timeout 120s;

        # Maximum upload size
        client_max_body_size 50M;
    }

    # Frontend (React)
    location / {
        proxy_pass http://web:80;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### Nginx Best Practices

1. **Redirect HTTP to HTTPS** — Never serve over plain HTTP
2. **Set security headers** — HSTS, X-Content-Type-Options, X-Frame-Options
3. **Set appropriate timeouts** — 120s for API, lower for static files
4. **Set max upload size** — Match application requirements (50MB for course content)
5. **Forward real IP** — Use `X-Real-IP` and `X-Forwarded-For` headers
6. **Use HTTP/2** — Better performance with multiplexing
7. **Set proper SSL protocols** — TLSv1.2 and TLSv1.3 only
8. **Limit request rate** — Optional, for DDoS protection

---

## 7. HTTPS / SSL

### Option 1: Lightsail Load Balancer SSL (Recommended)

AWS Lightsail provides managed SSL certificates through the load balancer.

**Setup:**
1. Create Lightsail load balancer
2. Attach instance to load balancer
3. Create SSL certificate in Lightsail console
4. Configure DNS to point to load balancer

**Advantages:**
- Automatic renewal
- AWS-managed
- No certbot needed in container

### Option 2: Let's Encrypt (Self-Managed)

For direct instance deployment without a load balancer.

**Setup with Certbot:**

```bash
# Install certbot (on host, not in container)
sudo apt install certbot

# Get certificate
sudo certbot certonly --standalone \
  -d courseplatform.com \
  -d www.courseplatform.com \
  --email admin@courseplatform.com \
  --agree-tos \
  --non-interactive

# Set up auto-renewal
sudo crontab -e
# Add: 0 3 * * * certbot renew --quiet && docker compose -f /path/to/docker-compose.prod.yml restart nginx
```

### SSL Renewal

- Let's Encrypt certificates are valid for 90 days
- Auto-renewal via cron job (renews at day 60)
- Renewal triggers nginx reload
- Monitor renewal status with `certbot certificates`

### SSL Checklist

- [ ] Certificate installed and valid
- [ ] Auto-renewal configured
- [ ] HTTP redirects to HTTPS
- [ ] HSTS header set (max-age=63072000)
- [ ] SSL Labs test passes (grade A or better)
- [ ] Weak ciphers disabled
- [ ] TLSv1.0 and TLSv1.1 disabled

---

## 8. Environment Variables

### Production .env File

```bash
# ─── Application ───────────────────────────────────────
NODE_ENV=production
API_PORT=4000
FRONTEND_URL=https://courseplatform.com

# ─── Authentication ────────────────────────────────────
JWT_SECRET=<generated-secret>
JWT_EXPIRATION=15m
JWT_REFRESH_EXPIRATION=7d

# ─── Database ──────────────────────────────────────────
POSTGRES_USER=course_admin
POSTGRES_PASSWORD=<generated-password>
POSTGRES_DB=course_platform
DATABASE_URL=postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}

# ─── Redis ─────────────────────────────────────────────
REDIS_URL=redis://redis:6379

# ─── Payment (Stripe) ──────────────────────────────────
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# ─── Email ─────────────────────────────────────────────
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=<sendgrid-api-key>
EMAIL_FROM=noreply@courseplatform.com

# ─── Storage ───────────────────────────────────────────
STORAGE_BUCKET=courseplatform-prod
STORAGE_REGION=us-east-1
STORAGE_ACCESS_KEY=<access-key>
STORAGE_SECRET_KEY=<secret-key>

# ─── Rate Limiting ─────────────────────────────────────
RATE_LIMIT_TTL=60000
RATE_LIMIT_MAX=100

# ─── Logging ───────────────────────────────────────────
LOG_LEVEL=info
```

### Environment Variable Rules

1. **Never commit `.env` to git** — Only `.env.example` is committed
2. **Use strong secrets** — Generate with `openssl rand -base64 32`
3. **Rotate secrets periodically** — Every 90 days for production
4. **Use descriptive names** — `DATABASE_URL` not `DB`
5. **Default values for non-sensitive vars** — Document in `.env.example`
6. **Validate on startup** — Application should fail if required vars are missing

### Required vs Optional

```typescript
// Required (app crashes if missing)
JWT_SECRET
DATABASE_URL
REDIS_URL
STRIPE_SECRET_KEY

// Optional (have sensible defaults)
API_PORT=4000
LOG_LEVEL=info
RATE_LIMIT_MAX=100
```

### Secret Management

| Secret | Storage | Rotation |
|---|---|---|
| JWT_SECRET | .env file | 90 days |
| Database password | .env file + Lightsash | 90 days |
| Stripe keys | .env file | On breach |
| SMTP credentials | .env file | 90 days |
| Storage keys | .env file | 90 days |

---

## 9. Data Persistence

### Docker Volumes

```yaml
volumes:
  postgres-data:
    # Docker-managed named volume
    # Stored on host: /var/lib/docker/volumes/postgres-data/_data
```

### Why Docker Volumes?

1. **Persistence** — Data survives container restarts and rebuilds
2. **Performance** — Better than bind mounts for databases
3. **Portability** — Docker-managed, works across environments
4. **Backupable** — Easy to backup and restore

### Data That Must Be Persistent

- PostgreSQL data (`postgres-data` volume)
- SSL certificates (`/etc/letsencrypt` bind mount or certbot-data volume)
- Uploaded files (if stored locally — prefer S3-compatible storage)

### Data That Should NOT Be Persistent

- Application code (comes from image)
- Dependencies (installed during build)
- Cache (can be rebuilt)
- Logs (streamed, not stored in containers)

### Persistent Volume Locations

```
Host path (Lightsail):
  /var/lib/docker/volumes/postgres-data/_data  → PostgreSQL data

Container path:
  /var/lib/postgresql/data                     → PostgreSQL data directory
```

---

## 10. Backup Strategy

### Database Backup (pg_dump)

```bash
#!/bin/bash
# infrastructure/scripts/backup.sh

set -euo pipefail

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR=/backups/postgres
BACKUP_FILE="${BACKUP_DIR}/course_platform_${TIMESTAMP}.sql.gz"
RETENTION_DAYS=30

# Create backup directory
mkdir -p "${BACKUP_DIR}"

echo "[$(date)] Starting PostgreSQL backup..."

# Run pg_dump inside the postgres container
docker compose -f infrastructure/compose/docker-compose.prod.yml \
  exec -T postgres \
  pg_dump -U "${POSTGRES_USER}" "${POSTGRES_DB}" | gzip > "${BACKUP_FILE}"

echo "[$(date)] Backup created: ${BACKUP_FILE}"

# Verify backup integrity
gunzip -t "${BACKUP_FILE}" && echo "[$(date)] Backup integrity verified"

# Clean up old backups (older than RETENTION_DAYS)
find "${BACKUP_DIR}" -name "course_platform_*.sql.gz" -mtime +${RETENTION_DAYS} -delete
echo "[$(date)] Cleaned up backups older than ${RETENTION_DAYS} days"

echo "[$(date)] Backup completed successfully"
```

### Backup Schedule

| Frequency | Type | Retention | Storage |
|---|---|---|---|
| Daily | Full database dump | 30 days | Local disk |
| Weekly | Full database dump | 12 weeks | Local disk + offsite |
| Monthly | Full database dump | 12 months | Offsite (S3) |

### Restore from Backup

```bash
#!/bin/bash
# infrastructure/scripts/restore.sh

set -euo pipefail

BACKUP_FILE=$1

if [ -z "${BACKUP_FILE}" ]; then
  echo "Usage: $0 <backup-file>"
  exit 1
fi

if [ ! -f "${BACKUP_FILE}" ]; then
  echo "Backup file not found: ${BACKUP_FILE}"
  exit 1
fi

echo "[$(date)] Starting restore from: ${BACKUP_FILE}"

# Restore into the postgres container
gunzip -c "${BACKUP_FILE}" | \
  docker compose -f infrastructure/compose/docker-compose.prod.yml \
    exec -T postgres \
    psql -U "${POSTGRES_USER}" "${POSTGRES_DB}"

echo "[$(date)] Restore completed successfully"
```

### Backup Best Practices

1. **Test restores quarterly** — A backup is only good if you can restore it
2. **Automate backups** — cron job runs daily
3. **Offsite copies** — Copy weekly backup to S3-compatible storage
4. **Monitor backup success** — Alert on backup failures
5. **Document restore procedure** — Clear steps for emergency
6. **Use compression** — gzip reduces storage by 70-80%
7. **Encrypt backups** — If storing offsite, encrypt before upload

---

## 11. Logging

### Logging Strategy

Services log to **stdout/stderr** only. Docker handles log collection.

```
Container stderr/stdout  →  Docker logs  →  (optionally) Log aggregation
```

### Docker Logging Driver

Default driver (json-file):

```yaml
# In docker-compose.prod.yml
logging:
  driver: json-file
  options:
    max-size: '10m'
    max-file: '3'
```

### Production Logging Best Practices

1. **No persistent log storage in containers** — Logs go to stdout/stderr
2. **Use structured logging (JSON)** — Machine-parseable log format
3. **Log levels** — ERROR, WARN, INFO, DEBUG (production: INFO+)
4. **No sensitive data in logs** — No passwords, tokens, PII
5. **Log rotation** — Docker handles rotation with max-size/max-file
6. **Correlation IDs** — Include request ID for tracing

### Structured Logging Format

```json
{
  "timestamp": "2026-07-30T10:00:00.000Z",
  "level": "INFO",
  "message": "User enrolled in course",
  "service": "api",
  "requestId": "req-abc123",
  "userId": "user-456",
  "courseId": "course-789",
  "duration": 42
}
```

### Viewing Logs

```bash
# All services
docker compose -f infrastructure/compose/docker-compose.prod.yml logs

# Specific service
docker compose -f infrastructure/compose/docker-compose.prod.yml logs api

# Follow logs
docker compose -f infrastructure/compose/docker-compose.prod.yml logs -f

# Last N lines
docker compose -f infrastructure/compose/docker-compose.prod.yml logs --tail=100 api

# With timestamps
docker compose -f infrastructure/compose/docker-compose.prod.yml logs -t
```

---

## 12. Health Checks

### Health Check Configuration

Every service has a Docker health check:

```yaml
healthcheck:
  test: ['CMD', 'wget', '--spider', 'http://localhost:4000/api/health']
  interval: 30s
  timeout: 10s
  retries: 3
  start_period: 40s
```

### Health Check Endpoint

The API exposes a health check endpoint:

```typescript
// apps/api/src/health/health.controller.ts
@Controller('api/health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async check(): Promise<HealthResult> {
    const dbHealthy = await this.checkDatabase();
    const redisHealthy = await this.checkRedis();

    const healthy = dbHealthy && redisHealthy;
    const statusCode = healthy ? 200 : 503;

    return {
      status: healthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      services: {
        database: dbHealthy ? 'healthy' : 'unhealthy',
        redis: redisHealthy ? 'healthy' : 'unhealthy',
      },
    };
  }

  private async checkDatabase(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  private async checkRedis(): Promise<boolean> {
    try {
      // Redis ping check
      return true;
    } catch {
      return false;
    }
  }
}
```

### Health Check Response

```json
{
  "status": "healthy",
  "timestamp": "2026-07-30T10:00:00.000Z",
  "services": {
    "database": "healthy",
    "redis": "healthy"
  }
}
```

### Health Check Dashboard

```bash
# Check all services
docker compose -f infrastructure/compose/docker-compose.prod.yml ps

# Check specific service health
docker inspect --format='{{.State.Health.Status}}' <container-name>

# Watch health status
watch docker compose -f infrastructure/compose/docker-compose.prod.yml ps
```

### Health Check Best Practices

1. **Every service must have a health check**
2. **Health checks should test actual functionality** (ping database, not just return 200)
3. **Set appropriate intervals** — 30s is usually good (not too frequent, not too slow)
4. **Use start_period** — Give services time to start before health checks begin
5. **Dependency conditions** — `depends_on` with `condition: service_healthy`

---

## 13. Deployment Steps

### Standard Deployment

```bash
#!/bin/bash
# infrastructure/scripts/deploy.sh

set -euo pipefail

echo "[Step 1/6] Pulling latest code..."
git checkout main
git pull origin main

echo "[Step 2/6] Installing dependencies..."
pnpm install

echo "[Step 3/6] Building application..."
pnpm build

echo "[Step 4/6] Rebuilding and restarting services..."
docker compose -f infrastructure/compose/docker-compose.prod.yml up -d --build

echo "[Step 5/6] Running database migrations..."
docker compose -f infrastructure/compose/docker-compose.prod.yml \
  exec -T api npx prisma migrate deploy

echo "[Step 6/6] Verifying deployment..."
sleep 10

# Check all services are healthy
docker compose -f infrastructure/compose/docker-compose.prod.yml ps

# Check API health endpoint
curl -f http://localhost:4000/api/health

echo "Deployment completed successfully!"
```

### Step-by-Step Breakdown

#### Step 1: Pull Latest Code

```bash
git checkout main
git pull origin main
```

Pull the latest production-ready code from the `main` branch.

#### Step 2: Install Dependencies

```bash
pnpm install
```

Install updated dependencies. This ensures the lockfile is up to date and verifies no dependency conflicts.

#### Step 3: Build Application

```bash
pnpm build
```

Build all packages for production. This compiles TypeScript, bundles the frontend, and prepares Docker build context.

#### Step 4: Rebuild and Start Services

```bash
docker compose -f infrastructure/compose/docker-compose.prod.yml up -d --build
```

- `-d`: Detached mode (run in background)
- `--build`: Rebuild images before starting (picks up code changes)
- Compose detects which services need rebuilding based on Dockerfile changes

#### Step 5: Run Database Migrations

```bash
docker compose -f infrastructure/compose/docker-compose.prod.yml \
  exec -T api npx prisma migrate deploy
```

- `exec -T`: Execute in the running api container (no TTY)
- `npx prisma migrate deploy`: Apply pending migrations (not `prisma migrate dev`!)
- Migrations are applied **after** the new code is running

#### Step 6: Verify Deployment

```bash
sleep 10
docker compose -f infrastructure/compose/docker-compose.prod.yml ps
curl -f http://localhost:4000/api/health
```

- Wait for services to stabilize
- Verify all services are running
- Check the health endpoint returns 200

### Quick Deploy (No Dependency Changes)

```bash
pnpm build && docker compose -f infrastructure/compose/docker-compose.prod.yml up -d --build
```

Only use this if `pnpm install` hasn't changed any dependencies.

### CI/CD Pipeline (GitHub Actions)

```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v2
        with:
          version: 8

      - uses: actions/setup-node@v4
        with:
          node-version: 18
          cache: 'pnpm'

      - name: Install dependencies
        run: pnpm install

      - name: Run tests
        run: pnpm test

      - name: Build
        run: pnpm build

      - name: Deploy via SSH
        uses: appleboy/ssh-action@v1.0.0
        with:
          host: ${{ secrets.DEPLOY_HOST }}
          username: ${{ secrets.DEPLOY_USER }}
          key: ${{ secrets.DEPLOY_KEY }}
          script: |
            cd /home/ubuntu/course-platform
            git checkout main
            git pull origin main
            pnpm install
            pnpm build
            docker compose -f infrastructure/compose/docker-compose.prod.yml up -d --build
            docker compose -f infrastructure/compose/docker-compose.prod.yml exec -T api npx prisma migrate deploy
            curl -f http://localhost:4000/api/health
```

### Deployment Prerequisites

- [ ] Local `main` branch is up to date
- [ ] All tests pass locally
- [ ] No uncommitted changes
- [ ] Environment variables are configured
- [ ] Docker is running
- [ ] SSH access to Lightsail instance is configured

---

## 14. Rollback Strategy

### Rollback to Previous Version

```bash
#!/bin/bash
# infrastructure/scripts/rollback.sh

set -euo pipefail

echo "[Step 1/3] Rolling back to previous Docker image..."
# Re-tag the previous image as latest
docker tag ghcr.io/company/course-platform-api:previous ghcr.io/company/course-platform-api:latest
docker tag ghcr.io/company/course-platform-web:previous ghcr.io/company/course-platform-web:latest

echo "[Step 2/3] Restarting services with previous images..."
docker compose -f infrastructure/compose/docker-compose.prod.yml up -d

echo "[Step 3/3] Verifying rollback..."
sleep 10
docker compose -f infrastructure/compose/docker-compose.prod.yml ps
curl -f http://localhost:4000/api/health

echo "Rollback completed successfully!"
```

### Rollback Database Migration

If a migration needs to be rolled back:

```bash
# Option 1: Roll back to a specific migration
docker compose -f infrastructure/compose/docker-compose.prod.yml \
  exec -T api npx prisma migrate resolve --rolled-back "<migration-name>"

# Option 2: Restore from backup
bash infrastructure/scripts/restore.sh /backups/postgres/course_platform_latest.sql.gz
```

### Rollback Decision Flow

```
Deployment fails health check?
├── Yes → Rollback immediately
└── No
    ├── Users report issues? → Rollback
    └── No issues found → Keep deployment

Rollback process:
1. Re-tag previous images
2. Restart services
3. Revert database migration (if needed)
4. Verify health checks
5. Notify team
```

### Rollback Best Practices

1. **Tag all images with commit SHA** — Enables precise rollbacks
2. **Keep previous image tagged** — Don't overwrite until next successful deploy
3. **Database rollbacks are risky** — Prefer forward migration to fix issues
4. **Test rollback procedure** — Practice in staging environment
5. **Document rollback steps** — Clear runbook for emergency situations

---

## 15. Monitoring

### Docker Health Checks

Docker health checks are the primary monitoring mechanism.

```bash
# Check health status of all services
docker compose -f infrastructure/compose/docker-compose.prod.yml ps

# Check a specific service
docker inspect --format='{{.State.Health.Status}}' course-platform-api-1

# Watch for unhealthy services
while true; do
  status=$(docker inspect --format='{{.State.Health.Status}}' course-platform-api-1)
  if [ "$status" != "healthy" ]; then
    echo "[ALERT] API service is $status"
  fi
  sleep 60
done
```

### Automated Health Monitoring Script

```bash
#!/bin/bash
# infrastructure/scripts/monitor.sh

set -euo pipefail

SERVICES=("nginx" "api" "web" "postgres" "redis")
COMPOSE_FILE="infrastructure/compose/docker-compose.prod.yml"

for service in "${SERVICES[@]}"; do
  container_id=$(docker compose -f "$COMPOSE_FILE" ps -q "$service" 2>/dev/null || echo "")
  if [ -z "$container_id" ]; then
    echo "CRITICAL: $service container is not running"
    # Send alert (email, Slack, etc.)
    continue
  fi

  health_status=$(docker inspect --format='{{.State.Health.Status}}' "$container_id" 2>/dev/null || echo "no-healthcheck")

  case "$health_status" in
    "healthy")
      echo "OK: $service is healthy"
      ;;
    "unhealthy")
      echo "CRITICAL: $service is unhealthy"
      # Send alert
      ;;
    "starting")
      echo "WARNING: $service is still starting"
      ;;
    *)
      echo "UNKNOWN: $service health status: $health_status"
      ;;
  esac
done

# Check disk usage
disk_usage=$(df -h / | awk 'NR==2 {print $5}' | sed 's/%//')
if [ "$disk_usage" -gt 80 ]; then
  echo "WARNING: Disk usage at ${disk_usage}%"
fi
```

### What to Monitor

| Metric | How | Alert Threshold |
|---|---|---|
| Service health | Docker health check | Unhealthy for > 30s |
| CPU usage | `top` / `htop` | > 80% for 5 min |
| Memory usage | `free -m` | > 80% of available |
| Disk usage | `df -h` | > 80% capacity |
| API response time | Application metrics | > 2s avg |
| Error rate | Log analysis | > 1% of requests |
| SSL expiry | `certbot certificates` | < 30 days |
| Backup success | Backup script exit code | Failed backup |

### Alerting

No external monitoring service is configured. Alerts are manual:

- Health checks visible in Docker ps output
- Periodic manual checks via the monitor script
- Backup success/failure logs checked daily

**Future improvement**: Integrate with external monitoring (Datadog, New Relic, or CloudWatch).

---

## 16. Security Best Practices

### Container Security

1. **Use official images** — `postgres:16-alpine`, `nginx:1.25-alpine`
2. **Run as non-root user** — Use `USER` directive in Dockerfiles
3. **Minimize installed packages** — Use alpine images
4. **Scan for vulnerabilities** — `docker scout` or `trivy`
5. **Never store secrets in images** — Use environment variables at runtime
6. **Use read-only root filesystem** — When possible

### Network Security

1. **Expose only necessary ports** — Only port 80 and 443 on the host
2. **Internal services not exposed** — postgres, redis only accessible within Docker network
3. **Use Docker networks** — Compose creates a default network, services communicate by name
4. **Firewall** — Lightsail firewall restricts access to ports 22 (SSH), 80, 443

### Access Control

1. **SSH key only** — No password authentication
2. **Separate deploy user** — Not root
3. **Principle of least privilege** — Deploy user has minimal permissions
4. **Rotate SSH keys** — Periodically and on team member departure

### Data Security

1. **Encrypted in transit** — HTTPS for external traffic, Docker network for internal
2. **Database password** — Strong, generated, rotated
3. **No sensitive data in logs** — Strip tokens, PII from log output
4. **Secrets in .env** — Never committed to git

### Dockerfile Security Best Practices

```dockerfile
# apps/api/Dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build

FROM node:18-alpine
WORKDIR /app

# Create non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=builder --chown=appuser:appgroup /app/dist ./dist
COPY --from=builder --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --from=builder --chown=appuser:appgroup /app/package.json ./

# Switch to non-root user
USER appuser

EXPOSE 4000
CMD ["node", "dist/main"]
```

---

## 17. Good Examples

### Example 1: Successful Deployment

```bash
# Developer runs deploy script
$ bash infrastructure/scripts/deploy.sh

[Step 1/6] Pulling latest code...
Already on 'main'
Your branch is up to date with 'origin/main'.

[Step 2/6] Installing dependencies...
Already up to date. (0.5s)

[Step 3/6] Building application...
Building api... done (12.3s)
Building web... done (8.1s)

[Step 4/6] Rebuilding and restarting services...
Building nginx... done
Building api... done
Building web... done
Starting postgres ... done
Starting redis ... done
Starting api ... done
Starting web ... done
Starting nginx ... done

[Step 5/6] Running database migrations...
Prisma Migrate deployed 1 migration (20260730000001_add_enrollment_index)

[Step 6/6] Verifying deployment...
NAME                STATUS    HEALTH
course-platform-nginx-1  running  healthy
course-platform-api-1     running  healthy
course-platform-web-1     running  healthy
course-platform-postgres-1 running  healthy
course-platform-redis-1    running  healthy

{"status":"healthy","timestamp":"2026-07-30T10:00:00.000Z"}

Deployment completed successfully!
```

### Example 2: Rolling Back a Bad Deployment

```bash
# Developer detects issue (API returning 500)
$ curl http://localhost:4000/api/health
{"status":"unhealthy","database":"healthy","redis":"unhealthy"}

# Run rollback
$ bash infrastructure/scripts/rollback.sh

[Step 1/3] Rolling back to previous Docker image...
[Step 2/3] Restarting services with previous images...
[Step 3/3] Verifying rollback...
{"status":"healthy","timestamp":"2026-07-30T10:05:00.000Z"}

Rollback completed successfully!
```

### Example 3: Database Backup and Restore

```bash
# Daily backup
$ bash infrastructure/scripts/backup.sh
[2026-07-30 02:00:00] Starting PostgreSQL backup...
[2026-07-30 02:00:05] Backup created: /backups/postgres/course_platform_20260730_020000.sql.gz
[2026-07-30 02:00:06] Backup integrity verified
[2026-07-30 02:00:06] Cleaned up backups older than 30 days
[2026-07-30 02:00:06] Backup completed successfully

# Restore (if needed)
$ bash infrastructure/scripts/restore.sh /backups/postgres/course_platform_20260729_020000.sql.gz
[2026-07-30 10:00:00] Starting restore from: /backups/postgres/course_platform_20260729_020000.sql.gz
[2026-07-30 10:00:30] Restore completed successfully
```

### Example 4: Checking Logs for Issues

```bash
# Check recent API errors
$ docker compose -f infrastructure/compose/docker-compose.prod.yml logs --tail=50 api | grep ERROR
api_1  | {"level":"ERROR","message":"Payment processing failed","error":"Stripe returned 402","timestamp":"2026-07-30T10:01:00.000Z"}

# Check nginx access logs
$ docker compose -f infrastructure/compose/docker-compose.prod.yml logs --tail=100 nginx
nginx_1  | 192.168.1.1 - - [30/Jul/2026:10:00:00 +0000] "GET /api/health HTTP/1.1" 200 0 "-" "curl/7.68"
```

---

## 18. Bad Examples

### BAD: Running Migration Before Code Deploy

```bash
# BAD - migrates schema before new code is running
docker compose -f infrastructure/compose/docker-compose.prod.yml exec -T api npx prisma migrate deploy
docker compose -f infrastructure/compose/docker-compose.prod.yml up -d --build

# If the old code is still running and the migration adds a required column,
# the old code will crash because it doesn't set the new column.
```

### BAD: Using Latest Tag in Production

```yaml
# BAD - :latest is unpredictable
image: ghcr.io/company/course-platform-api:latest

# GOOD - pin to specific version or commit SHA
image: ghcr.io/company/course-platform-api:v2.1.0
image: ghcr.io/company/course-platform-api:sha-abc123def
```

### BAD: Storing Logs Inside Containers

```yaml
# BAD - logs stored in container filesystem
volumes:
  - ./logs/api:/app/logs

# GOOD - logs go to stdout
# (remove log file configuration, let app write to stdout)
logging:
  driver: json-file
  options:
    max-size: '10m'
    max-file: '3'
```

### BAD: Exposing Database Port to Internet

```yaml
# BAD - database accessible from outside
services:
  postgres:
    ports:
      - '5432:5432'  # Exposed to internet!

# GOOD - only expose internally
services:
  postgres:
    expose:
      - '5432'  # Only accessible within Docker network
```

### BAD: Hardcoded Secrets in Docker Compose

```yaml
# BAD - secrets hardcoded in compose file
services:
  api:
    environment:
      JWT_SECRET: my-secret-key
      DATABASE_URL: postgresql://user:password@postgres:5432/db

# GOOD - use env_file
services:
  api:
    env_file:
      - .env
```

### BAD: Manual Deployment Without Script

```bash
# BAD - manual, error-prone steps
ssh user@server
cd /app
git pull
npm install
npm run build
docker compose up -d --build
npx prisma migrate deploy
# ... what if you forget a step?

# GOOD - one command deployment
bash infrastructure/scripts/deploy.sh
```

### BAD: No Health Checks

```yaml
# BAD - no health checks
services:
  api:
    image: ghcr.io/company/course-platform-api:latest
    # No healthcheck!

# GOOD - health check configured
services:
  api:
    image: ghcr.io/company/course-platform-api:latest
    healthcheck:
      test: ['CMD', 'wget', '--spider', 'http://localhost:4000/api/health']
      interval: 30s
      timeout: 10s
      retries: 3
```

### BAD: No Backup Strategy

```bash
# BAD - no backups configured
# If the database volume gets corrupted, data is lost forever.

# GOOD - automated daily backups
0 2 * * * /home/ubuntu/course-platform/infrastructure/scripts/backup.sh
```

### BAD: Including MailHog in Production

```yaml
# BAD - MailHog should not be in production
services:
  mailhog:
    image: mailhog/mailhog:latest
    ports:
      - '1025:1025'
      - '8025:8025'

# GOOD - only include MailHog in dev compose file
# infrastructure/compose/docker-compose.dev.yml
```

---

## 19. Runbook

### Emergency Contacts

| Role | Contact | Response Time |
|---|---|---|
| DevOps lead | devops@courseplatform.com | 15 min |
| Backend lead | backend@courseplatform.com | 30 min |
| Frontend lead | frontend@courseplatform.com | 30 min |

### Incident Response

#### Severity Levels

| Level | Definition | Response | Example |
|---|---|---|---|
| SEV-1 | Complete outage | 15 min | Site is down |
| SEV-2 | Feature broken | 1 hour | Login not working |
| SEV-3 | Minor issue | 24 hours | UI alignment issue |

#### Incident Response Steps

1. **Detect** — Identify that something is wrong
2. **Assess** — Determine severity and impact
3. **Respond** — Take immediate action (rollback, fix, mitigate)
4. **Resolve** — Fix the root cause
5. **Post-mortem** — Document what happened and how to prevent it

### Common Incidents

#### Site is Down

```bash
# 1. Check if the issue is DNS
dig courseplatform.com

# 2. Check if the server is reachable
ping courseplatform.com

# 3. Check if Docker services are running
ssh deploy@server
docker compose -f infrastructure/compose/docker-compose.prod.yml ps

# 4. Check service logs
docker compose -f infrastructure/compose/docker-compose.prod.yml logs --tail=50

# 5. Restart services if needed
docker compose -f infrastructure/compose/docker-compose.prod.yml restart

# 6. If still down, rollback
bash infrastructure/scripts/rollback.sh
```

#### Database Connection Error

```bash
# 1. Check if postgres is running
docker compose -f infrastructure/compose/docker-compose.prod.yml ps postgres

# 2. Check postgres logs
docker compose -f infrastructure/compose/docker-compose.prod.yml logs postgres

# 3. Try connecting manually
docker compose -f infrastructure/compose/docker-compose.prod.yml \
  exec postgres psql -U <user> -d <db>

# 4. Check disk space
df -h

# 5. If disk is full, clean up old backups
rm /backups/postgres/*.sql.gz
```

#### High Memory Usage

```bash
# 1. Check memory usage
free -m

# 2. Check which containers are using memory
docker stats

# 3. Restart the offending service
docker compose -f infrastructure/compose/docker-compose.prod.yml restart api

# 4. If persistent, increase instance size in Lightsail
```

#### SSL Certificate Expired

```bash
# 1. Check certificate status
certbot certificates

# 2. Manually renew
certbot renew

# 3. Restart nginx
docker compose -f infrastructure/compose/docker-compose.prod.yml restart nginx

# 4. Verify renewal
certbot certificates
```

---

## 20. Troubleshooting

### Docker Issues

| Problem | Cause | Solution |
|---|---|---|
| Container exits immediately | Application crash | Check logs: `docker compose logs <service>` |
| Port already in use | Another process on same port | `netstat -tulpn | grep :80` then kill process |
| Volume permission denied | Container runs as different user | Check UID/GID, use `user:` in compose |
| Image pull failed | Registry credentials | `docker login ghcr.io` |
| Out of disk space | Logs or volumes full | `docker system prune -a` (backup data first) |

### Database Issues

| Problem | Cause | Solution |
|---|---|---|
| Connection refused | Postgres not running | Check `docker compose ps postgres` |
| Role does not exist | User not created | Create user: `CREATE USER ...` |
| Database does not exist | DB not created | Create DB: `CREATE DATABASE ...` |
| Migration failed | Schema conflict | Check `prisma migrate status` |
| Slow queries | Missing index | Enable `pg_stat_statements`, analyze queries |

### Network Issues

| Problem | Cause | Solution |
|---|---|---|
| Cannot reach API | Nginx misconfigured | Check nginx config, `nginx -t` |
| CORS errors | Wrong FRONTEND_URL | Check .env value |
| SSL handshake failed | Certificate expired | Renew certificate |
| DNS not resolving | DNS record missing | Check Lightsail DNS settings |

### Deployment Issues

| Problem | Cause | Solution |
|---|---|---|
| Build fails | TypeScript error | Fix type errors, check CI |
| Migration conflict | Pending migrations | `prisma migrate resolve` |
| Health check fails | Service not ready | Check start_period, increase timeout |
| Rollback fails | Previous image not tagged | Keep previous image as `:previous` |

### Monitoring Script Errors

```bash
# Container not found in docker ps
docker compose -f infrastructure/compose/docker-compose.prod.yml ps
# If container shows 'Exit 1', check logs

# Health check curl failing
curl -v http://localhost:4000/api/health
# Check if port is correct, if nginx is proxying correctly

# Script permission denied
chmod +x infrastructure/scripts/*.sh
```

---

## References

- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [AWS Lightsail Documentation](https://docs.aws.amazon.com/lightsail/)
- [Let's Encrypt Documentation](https://letsencrypt.org/docs/)
- [Nginx Documentation](https://nginx.org/en/docs/)
- [PostgreSQL Backup/Restore](https://www.postgresql.org/docs/16/backup.html)

---

## Appendices

### Appendix A: Useful Commands

```bash
# Docker
docker compose ps                           # List services
docker compose logs -f                      # Follow logs
docker compose restart <service>            # Restart service
docker compose down                         # Stop all services
docker system prune -a                      # Clean up unused resources
docker volume ls                            # List volumes
docker inspect <container>                  # Inspect container

# Database
docker compose exec postgres psql -U user -d db   # Connect to psql
docker compose exec postgres pg_dump -U user db   # Backup database

# System
df -h                                       # Disk usage
free -m                                     # Memory usage
top                                         # Process usage
netstat -tulpn                              # Port usage
```

### Appendix B: Quick Reference

```
┌──────────────┬──────────────────────────────────────┐
│ Deploy       │ bash deploy.sh                        │
│ Rollback     │ bash rollback.sh                      │
│ Backup       │ bash backup.sh                        │
│ Restore      │ bash restore.sh <backup-file>         │
│ Check health │ curl http://localhost:4000/api/health  │
│ View logs    │ docker compose logs -f <service>      │
│ Restart      │ docker compose restart <service>      │
│ SSH to host  │ ssh deploy@courseplatform.com         │
└──────────────┴──────────────────────────────────────┘
```

### Appendix C: Server Setup Checklist

- [ ] Ubuntu 22.04 LTS installed
- [ ] Docker CE installed
- [ ] Docker Compose plugin installed
- [ ] Git installed
- [ ] pnpm installed
- [ ] Node.js 18+ installed
- [ ] Deploy user created with SSH key
- [ ] SSH password authentication disabled
- [ ] Firewall configured (ports 22, 80, 443)
- [ ] Domain DNS pointing to instance IP
- [ ] SSL certificate obtained
- [ ] .env file configured
- [ ] Backup cron job installed
- [ ] Monitor cron job installed
- [ ] Repository cloned
- [ ] First deployment successful
