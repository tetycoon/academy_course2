# Production Deployment — `prod/v1`

Target: AWS Lightsail Ubuntu server, Docker Compose, Cloudflare R2 for file storage.

## Architecture

```
AWS Lightsail Ubuntu Server
│
├── Docker (infrastructure/compose/docker-compose.prod.yml)
│   ├── nginx   — TLS termination + reverse proxy (only container with published ports: 80/443)
│   ├── web     — built React SPA, served by its own nginx (internal only)
│   ├── api     — NestJS API (internal only)
│   ├── postgres — internal only, persistent volume
│   └── redis    — internal only, persistent volume (AOF)
│
└── Cloudflare R2 — private video/material storage (uploads never touch the server's disk)
```

All five containers share one Docker bridge network (`app-network`) and resolve each other by
service name. `postgres` and `redis` have **no `ports:` mapping** — nothing outside the Docker
network, including other processes on the host, can reach them directly.

## One-time server setup

```bash
# On the Lightsail instance (Ubuntu 22.04+)
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER   # log out/in after this
sudo apt install -y docker-compose-plugin certbot

git clone <repo-url> antony-course-selling
cd antony-course-selling
git checkout prod/v1
```

### SSL certificates

`infrastructure/nginx/nginx.conf` expects certs at
`infrastructure/nginx/ssl/fullchain.pem` and `infrastructure/nginx/ssl/privkey.pem`. Obtain them
however you prefer (Certbot standalone, DNS challenge, etc.) and place them there before starting
the `nginx` service — e.g.:

```bash
sudo certbot certonly --standalone -d yourdomain.com
mkdir -p infrastructure/nginx/ssl
sudo cp /etc/letsencrypt/live/yourdomain.com/fullchain.pem infrastructure/nginx/ssl/
sudo cp /etc/letsencrypt/live/yourdomain.com/privkey.pem infrastructure/nginx/ssl/
```

### `.env`

Copy the template and fill in real values — **never commit this file** (`.env` is gitignored):

```bash
cp .env.production.example .env
```

Generate strong secrets for anything marked `<generated-...>` / `<generated-secret>`:

```bash
openssl rand -base64 32   # run once per secret: POSTGRES_PASSWORD, REDIS_PASSWORD, JWT_SECRET, ...
```

Cloudflare R2 (required — this is the only supported production file storage; nothing is written
to the containers' local disk):

| Variable | Where to get it |
|---|---|
| `R2_ENABLED` | Set to `true` |
| `R2_ACCOUNT_ID` | Cloudflare dashboard → R2 → Overview |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | R2 → Manage API Tokens → create a token scoped to the one bucket below |
| `R2_BUCKET_NAME` | The private bucket you create for this app (course videos/materials) |
| `R2_ENDPOINT` | `https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com` |

`R2_ENABLED=false` is only for local development without a real bucket — the API falls back to
local disk storage and refuses to start with `R2_ENABLED=true` if the credentials above are
incomplete (`R2StorageService` fails fast rather than silently degrading).

## Deploy

```bash
bash infrastructure/scripts/deploy.sh
```

This builds the `api`/`web` images (self-contained — installs deps and compiles inside the
image, no host-side Node toolchain needed beyond Docker), starts all 5 services, waits for the
`api` container to report healthy, then confirms with a live health check. Database migrations
run automatically when the `api` container starts (`prisma migrate deploy`, before the app
process boots) — there's no separate migration step to remember.

Manual equivalent, if you want to run it yourself:

```bash
docker compose -f infrastructure/compose/docker-compose.prod.yml up -d --build
docker compose -f infrastructure/compose/docker-compose.prod.yml ps
```

## Verifying a deployment

```bash
# All 5 containers should show "healthy" (nginx has no healthcheck configured, that's normal)
docker compose -f infrastructure/compose/docker-compose.prod.yml ps

# API, from inside the network (its port isn't published to the host)
docker compose -f infrastructure/compose/docker-compose.prod.yml exec -T api curl -f http://localhost:4000/api/health

# End-to-end, from outside
curl -f https://yourdomain.com/api/health
curl -f https://yourdomain.com/
```

## Operations

| Task | Command |
|---|---|
| Backup Postgres (daily cron recommended) | `bash infrastructure/scripts/backup.sh` |
| Restore from a backup | `bash infrastructure/scripts/restore.sh <path-to-.sql.gz>` |
| Roll back to previous images | `bash infrastructure/scripts/rollback.sh` |
| Health/resource snapshot | `bash infrastructure/scripts/monitor.sh` |
| Tear down (keeps volumes) | `docker compose -f infrastructure/compose/docker-compose.prod.yml down` |
| Tear down + **delete data** | `docker compose -f infrastructure/compose/docker-compose.prod.yml down -v` |

Postgres and Redis both persist to named Docker volumes (`postgres_data`, `redis_data` — Redis
runs with `--appendonly yes` for durability against unexpected restarts). Data survives container
restarts and recreation; it's only lost if the volumes themselves are explicitly removed
(`down -v`) or the host disk is wiped.

## What's different from local dev

- Dev (`docker-compose.dev.yml`) only runs `postgres` + `redis` + `mailhog` as infra containers,
  with ports published to `localhost` (5436/6381/1027/8027) — the API and web apps run directly on
  the host via `turbo dev` for fast iteration. Prod runs everything in containers, nothing
  published except through `nginx`.
- Dev uses local disk uploads by default (`R2_ENABLED=false`); prod requires R2.
- Neither setup was changed to accommodate the other — `docker-compose.dev.yml`,
  `.env.development`, and `.env.example` are untouched by this branch.
