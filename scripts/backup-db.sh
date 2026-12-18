#!/usr/bin/env bash
# Encrypted Postgres backup helper for RoleLoop.
# Requires: pg_dump, openssl, DATABASE_URL, and BACKUP_ENCRYPTION_KEY in env.
# Never echoes secrets or raw database URLs.

set -euo pipefail

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL is not set." >&2
  exit 1
fi

if [[ -z "${BACKUP_ENCRYPTION_KEY:-}" || ${#BACKUP_ENCRYPTION_KEY} -lt 16 ]]; then
  echo "ERROR: BACKUP_ENCRYPTION_KEY must be set (minimum 16 characters)." >&2
  exit 1
fi

OUT_DIR="${BACKUP_OUT_DIR:-./backups}"
mkdir -p "$OUT_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${OUT_DIR}/roleloop-${STAMP}.sql.gz.enc"

pg_dump "$DATABASE_URL" --no-owner --no-privileges --clean --if-exists \
  | gzip -c \
  | openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_ENCRYPTION_KEY -out "$OUT_FILE"

chmod 600 "$OUT_FILE"
echo "Encrypted backup created: $OUT_FILE"
echo "Retention reminder: store off-site (e.g., encrypted S3/R2 bucket) and delete backups older than 30 days."
