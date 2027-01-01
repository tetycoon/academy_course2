#!/bin/bash
set -euo pipefail

# Standard deployment script — repeatable, automatable, auditable.
# Usage: bash infrastructure/scripts/deploy.sh
#
# The Docker build is self-contained (installs deps and builds inside each
# image), so there's no separate host-side install/build step. Migrations
# run automatically when the api container starts (see api.Dockerfile's
# CMD), so they aren't triggered separately here either.

COMPOSE_FILE="infrastructure/compose/docker-compose.prod.yml"
DEPLOY_BRANCH="${DEPLOY_BRANCH:-prod/v1}"
PROJECT_DIR=${PROJECT_DIR:-$(pwd)}

echo "[Step 1/4] Pulling latest code (${DEPLOY_BRANCH})..."
cd "${PROJECT_DIR}"
git checkout "${DEPLOY_BRANCH}"
git pull origin "${DEPLOY_BRANCH}"

echo "[Step 2/4] Building images and starting services..."
docker compose -f "${COMPOSE_FILE}" up -d --build

echo "[Step 3/4] Waiting for services to report healthy..."
for i in $(seq 1 30); do
  status=$(docker compose -f "${COMPOSE_FILE}" ps --format json api 2>/dev/null | grep -o '"Health":"[a-z]*"' || true)
  if echo "${status}" | grep -q healthy; then
    break
  fi
  sleep 5
done
docker compose -f "${COMPOSE_FILE}" ps

echo "[Step 4/4] Verifying deployment..."
# Runs against the api container directly (its port isn't published to the
# host — only nginx's 80/443 are), so this hits it over the Docker network.
docker compose -f "${COMPOSE_FILE}" exec -T api curl -f http://localhost:4000/api/health

echo "Deployment completed successfully!"
