# Browser tests (Playwright)

Real browser, real dev server, real dev database. Not part of `npm test` (that's the fast unit suite).

```bash
docker compose up -d db && npm run dev      # in another terminal
npx playwright install chromium             # once
e2e/run.sh                                  # everything (~15 min), or: e2e/run.sh notify cancel
```

Each script prints `FAIL: …` for a broken check and a `pass N fail M` line (older ones print `PASS/FAIL  label`).
They assume the seed data (`npm run db:seed`, `db:seed:demo`): 6 products, Vitamin C sold out, lip balm stock 3.
`returns.mjs` has one known data-dependent check ("no second request offered") that fails when the dev customer already owns an arrived order.
