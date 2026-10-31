#!/bin/sh
# Cancels orders that were never paid (see UNPAID_EXPIRY_HOURS in src/lib/order-flow.ts). On the VPS: crontab -e →
#   0 * * * * /path/to/website/scripts/expire-orders.sh
# Needs CRON_SECRET in .env. ponytail: curl through the app container; swap for the public URL if the app isn't on this host.
set -e
cd "$(dirname "$0")/.."
. ./.env
docker compose exec -T app wget -qO- --post-data='' --header="Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/expire-orders
echo
