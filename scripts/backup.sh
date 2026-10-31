#!/bin/sh
# Daily DB backup. On the VPS: crontab -e →  0 3 * * * /path/to/website/scripts/backup.sh
# ponytail: local copies only. Copy backups/ off the VPS too (rclone to R2/S3/Drive), or a dead disk takes them with it.
set -e
cd "$(dirname "$0")/.."
mkdir -p backups
docker compose exec -T db pg_dump -U app app | gzip > "backups/$(date +%F).sql.gz"
# admin-uploaded images live in the "uploads" volume; tar them from inside the app container
docker compose exec -T app tar -C /data/uploads -czf - . > "backups/$(date +%F).uploads.tgz"
find backups -name '*.uploads.tgz' -mtime +14 -delete
find backups -name '*.sql.gz' -mtime +14 -delete
