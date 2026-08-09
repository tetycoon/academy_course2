#!/bin/bash
set -euo pipefail

# Restore a PostgreSQL backup created by backup.sh.
# Usage: bash infrastructure/scripts/restore.sh <backup-file.sql.gz>

BACKUP_FILE=${1:-}

if [ -z "${BACKUP_FILE}" ]; then
  echo "Usage: $0 <backup-file>"
  exit 1
fi

if [ ! -f "${BACKUP_FILE}" ]; then
  echo "Backup file not found: ${BACKUP_FILE}"
  exit 1
fi

COMPOSE_FILE="infrastructure/compose/docker-compose.prod.yml"

echo "[$(date '+%F %T')] Starting restore from: ${BACKUP_FILE}"

gunzip -c "${BACKUP_FILE}" | \
  docker compose -f "${COMPOSE_FILE}" \
    exec -T postgres \
    psql -U "${POSTGRES_USER:-antony}" "${POSTGRES_DB:-antony_course_platform}"

echo "[$(date '+%F %T')] Restore completed successfully"
