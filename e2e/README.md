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

## Base URL
The older suites (everything `run.sh` runs, plus `skin` and `address`) read the server address from `E2E_BASE` (default `http://localhost:3000`). If your own dev server has the NewebPay sandbox switched on (`.env.local`), the payment page is the sandbox's and these suites cannot intercept it: start a clean copy without `.env.local` on another port (set `BETTER_AUTH_URL` to that address) and run `E2E_BASE=http://localhost:3100 e2e/run.sh`. The self-contained suites (`expire`, `store`, `logistics`, `invoice`, `sandbox`) start their own server on :3100 and their own mock on :3197 / :3199, so stop anything on those ports first.

`members.mjs` (admin Members, 27 checks) runs against the dev server on :3000 (`E2E_BASE`) and cleans up its own coupon and ledger rows.
Warning: `orders.mjs` deletes the dev customer's orders on purpose.

