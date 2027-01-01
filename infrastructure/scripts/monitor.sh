#!/bin/bash
set -euo pipefail

# Health and resource monitor for the production stack.
# Alerts to stdout; wire into cron + a notification script for real alerting.

SERVICES=("nginx" "api" "web" "postgres" "redis")
COMPOSE_FILE="infrastructure/compose/docker-compose.prod.yml"

for service in "${SERVICES[@]}"; do
  container_id=$(docker compose -f "${COMPOSE_FILE}" ps -q "${service}" 2>/dev/null || echo "")

  if [ -z "${container_id}" ]; then
    echo "CRITICAL: ${service} container is not running"
    continue
  fi

  health_status=$(docker inspect --format='{{.State.Health.Status}}' "${container_id}" 2>/dev/null || echo "no-healthcheck")

  case "${health_status}" in
    "healthy")   echo "OK: ${service} is healthy" ;;
    "unhealthy") echo "CRITICAL: ${service} is unhealthy" ;;
    "starting")  echo "WARNING: ${service} is still starting" ;;
    *)           echo "UNKNOWN: ${service} health status: ${health_status}" ;;
  esac
done

disk_usage=$(df -h / | awk 'NR==2 {print $5}' | sed 's/%//')
if [ "${disk_usage}" -gt 80 ]; then
  echo "WARNING: Disk usage at ${disk_usage}%"
fi

memory_usage=$(free | awk '/Mem:/ {printf "%.0f", $3/$2*100}')
if [ "${memory_usage}" -gt 80 ]; then
  echo "WARNING: Memory usage at ${memory_usage}%"
fi
