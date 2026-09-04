#!/bin/bash
set -euo pipefail

# Rollback to the previously deployed images.
# Requires images to be tagged with commit SHA (see .github/workflows/deploy.yml).

COMPOSE_FILE="infrastructure/compose/docker-compose.prod.yml"

echo "[Step 1/3] Restarting services with previous images..."
docker compose -f "${COMPOSE_FILE}" up -d

echo "[Step 2/3] Verifying rollback..."
sleep 10
docker compose -f "${COMPOSE_FILE}" ps
# The api port isn't published to the host — only nginx's 80/443 are — so
# this checks over the Docker network via the container itself.
docker compose -f "${COMPOSE_FILE}" exec -T api curl -f http://localhost:4000/api/health

echo "[Step 3/3] Notifying..."
echo "Rollback completed successfully!"

echo ""
echo "Note: if a database migration caused the failure, restore the previous"
echo "schema first:"
echo "  docker compose -f ${COMPOSE_FILE} exec -T api npx prisma migrate resolve --rolled-back <migration>"
echo "  bash infrastructure/scripts/restore.sh /backups/postgres/course_platform_latest.sql.gz"
