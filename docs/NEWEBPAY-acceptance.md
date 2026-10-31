# First real NewebPay / ezPay round trip: acceptance checklist

Everything built so far (store picker, shipment, label, status push, e-invoice) was written from the manuals and tested against the sandbox (`DEMO-sandbox.md`). This checklist is the one-time proof against the **real** services (test environment first). It doubles as the sign-off for 9Lab.

## Before you start (needs 9Lab / NewebPay)
* NewebPay **test** merchant (https://cwww.newebpay.com/) with: Hash Key / IV, logistics enabled (member center → 商店資料設定 → 物流設定: service type C2C, return store), prepaid balance added with "模擬存入".
* ezPay e-invoice **test** account (https://cinv.pay2go.com/) with a test track number range, its own Hash Key / IV. Confirm with ezPay that the `pay2go.com` hosts in the manual are still current.
* A public HTTPS address for the shop (a tunnel is fine) and its URL in `BETTER_AUTH_URL`. The store-map return URL is limited to **50 characters** by the manual: check it fits.
* In `.env`: the NewebPay test keys and `NEWEBPAY_GATEWAY` (test host), `NEWEBPAY_LOGISTICS=1`, `NEWEBPAY_LOGISTICS_URL=https://ccore.newebpay.com/API/Logistic`, the `EZPAY_INVOICE_*` test values (`EZPAY_INVOICE_URL=https://cinv.pay2go.com/API/invoice_issue`), and `NEWEBPAY_RECORD=./newebpay-record`.

## The round trip
| # | Do | Must happen | Tick |
|---|---|---|---|
| 1 | Checkout with 7-ELEVEN, **Choose store** | NewebPay's real store map opens; picking a store returns to checkout with the right name / number / address in the strip | ☐ |
| 2 | Pay with a NewebPay test card | Order page shows Paid | ☐ |
| 3 | Admin order page | Parcel card shows **Shipment created** (no error) | ☐ |
| 4 | **Print label** | NewebPay's label opens in a new tab and shows the right store, recipient and shipping number | ☐ |
| 5 | Order page | An **E-invoice** number appears (real format), the View-invoice link is decided (see below) | ☐ |
| 6 | NewebPay test tools / wait | Status updates arrive: the order moves to Shipping / Arrived / Picked up by itself | ☐ |
| 7 | Cancel nothing; try an empty prepaid balance | Shipment fails with the 1114 message; after topping up, *Create shipment* works | ☐ |

## Send back
The folder `newebpay-record/` (files `logistics.jsonl`, `invoice.jsonl`): every request we sent and every decrypted reply, with no keys in them. **They do contain personal data** (names, phones, emails, store, invoice details): place the test orders with made-up details, and delete the folder after the comparison. Compare each reply with what the sandbox returns (`scripts/mock-newebpay.mjs`); where they differ, fix the parser in `src/lib/logistics-core.ts` / `einvoice.ts` **and** the sandbox together, then rerun `npm test` and `e2e/sandbox.mjs`.

## Decisions this settles
* Which URL the customer's **View invoice** link should use (ezPay's own invoice page, or none): set `EZPAY_INVOICE_VIEW_URL` or leave it unset.
* Whether ezPay emails the invoice to the shopper by itself (check the test account's settings).
* Whether `ReturnURL` with the real domain stays within 50 characters.
