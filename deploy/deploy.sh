#!/bin/sh
# Build the app image here, send it to the VPS and restart. Re-run to update.  usage: deploy/deploy.sh   (DEPLOY_HOST=user@host to override)
# The server needs /opt/9lab/.env first (see NOTES.md). The image never contains .env* (.dockerignore).
set -e
HOST=${DEPLOY_HOST:-root@152.42.229.22}
cd "$(dirname "$0")/.."
TAG=$(date +%Y%m%d-%H%M%S)
docker build --platform linux/amd64 -t "9lab-app:$TAG" -t 9lab-app:latest .
docker save "9lab-app:$TAG" 9lab-app:latest | gzip | ssh "$HOST" 'gunzip | docker load'
ssh "$HOST" 'mkdir -p /opt/9lab/scripts /opt/9lab/backups /opt/9lab/sandbox'
scp -q deploy/docker-compose.server.yml "$HOST:/opt/9lab/docker-compose.yml"
scp -q Caddyfile "$HOST:/opt/9lab/Caddyfile"
scp -q scripts/backup.sh scripts/expire-orders.sh "$HOST:/opt/9lab/scripts/"
scp -q scripts/mock-newebpay.mjs scripts/mock-newebpay-pages.mjs "$HOST:/opt/9lab/sandbox/"
ssh "$HOST" 'cd /opt/9lab && chmod +x scripts/*.sh && docker compose up -d && docker image prune -f >/dev/null && docker compose ps'
echo "deployed 9lab-app:$TAG (previous tags are kept for rollback: docker tag 9lab-app:<old> 9lab-app:latest && docker compose up -d)"
