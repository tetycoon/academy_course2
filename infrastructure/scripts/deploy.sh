#!/bin/bash
set -euo pipefail

# Standard deployment script — repeatable, automatable, auditable.
# Usage: bash infrastructure/scripts/deploy.sh
#
# Order matters: new code is built and started BEFORE migrations are applied,
# so old code never runs against a new schema.

COMPOSE_FILE="infrastructure/compose/docker-compose.prod.yml"
PROJECT_DIR=${PROJECT_DIR:-$(pwd)}

echo "[Step 1/6] Pulling latest code..."
cd "${PROJECT_DIR}"
git checkout main
git pull origin main

echo "[Step 2/6] Installing dependencies..."
pnpm install --frozen-lockfile

echo "[Step 3/6] Building application..."
pnpm build

echo "[Step 4/6] Rebuilding and restarting services..."
docker compose -f "${COMPOSE_FILE}" up -d --build

echo "[Step 5/6] Running database migrations..."
docker compose -f "${COMPOSE_FILE}" exec -T api npx prisma migrate deploy

echo "[Step 6/6] Verifying deployment..."
sleep 10
docker compose -f "${COMPOSE_FILE}" ps
curl -f http://localhost:4000/health

echo "Deployment completed successfully!"
