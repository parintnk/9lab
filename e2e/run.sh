#!/usr/bin/env bash
# Runs the browser tests against the dev server (localhost:3000) and the dev database (docker `db`).
#   usage (from the website/ folder):  e2e/run.sh            # everything
#                                      e2e/run.sh notify cancel
# They sign in as the dev customer (0987 654 321) and admin@9lab.test, create their own fixtures and clean up after.
# Stock goes back to the seed values before every suite (several of them change it). orders.mjs wipes that dev customer's orders on purpose. Screenshots go to e2e/out/.
set -u
cd "$(dirname "$0")/.."
clear() { docker exec -i "$(docker ps -qf name=db)" psql -U app -tA -c "delete from sms_log; delete from rate_limit; update variant set stock=s.v from (values (1,20),(2,15),(3,0),(4,30),(5,0),(6,100),(7,12),(8,39),(9,25),(10,3)) s(id,v) where variant.id=s.id" >/dev/null 2>&1; }
tests=("$@"); [ ${#tests[@]} -eq 0 ] && tests=(cart checkout orders fav catalog search reviews selfrev notify addon cancel returns adminnotify i18n i18n2 i18n3 i18n4)
for t in "${tests[@]}"; do
  clear; echo "== $t"
  timeout 240 node "e2e/$t.mjs" 2>&1 | grep -E "FAIL|^pass|errors:|Error|PASS" | head -6
done
clear; node scripts/seed-home.mjs >/dev/null 2>&1 # the search suite deletes the popular-searches setting
