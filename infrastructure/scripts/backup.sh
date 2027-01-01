#!/bin/bash
set -euo pipefail

# Daily PostgreSQL backup for the Antony Online Course platform.
# Retention: 30 days local. Compress with gzip and verify integrity.

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR=/backups/postgres
BACKUP_FILE="${BACKUP_DIR}/course_platform_${TIMESTAMP}.sql.gz"
RETENTION_DAYS=30
COMPOSE_FILE="infrastructure/compose/docker-compose.prod.yml"

mkdir -p "${BACKUP_DIR}"

echo "[$(date '+%F %T')] Starting PostgreSQL backup..."

docker compose -f "${COMPOSE_FILE}" \
  exec -T postgres \
  pg_dump -U "${POSTGRES_USER:-antony}" "${POSTGRES_DB:-antony_course_platform}" | gzip > "${BACKUP_FILE}"

echo "[$(date '+%F %T')] Backup created: ${BACKUP_FILE}"

gunzip -t "${BACKUP_FILE}" && echo "[$(date '+%F %T')] Backup integrity verified"

find "${BACKUP_DIR}" -name "course_platform_*.sql.gz" -mtime +${RETENTION_DAYS} -delete
echo "[$(date '+%F %T')] Cleaned up backups older than ${RETENTION_DAYS} days"

echo "[$(date '+%F %T')] Backup completed successfully"
