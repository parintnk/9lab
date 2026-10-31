# NewebPay sandbox: try the whole 7-ELEVEN and invoice flow without accounts

The sandbox is a stand-in for NewebPay's payment page, its logistics API and ezPay e-invoice. It lets you (and 9Lab) click through the real shop and see a **sample label**, a **sample invoice**, the **store picker** and parcel **statuses moving**, before any real account exists.

**What it is not:** it follows *our reading* of NewebPay's manuals (`docs/newebpay-all`, `docs/ezpay-invoice`), not NewebPay's real output. The label and invoice are look-alikes with a SAMPLE watermark and are not valid documents. It proves our side (flow, state changes, errors, display). The first real round trip (`NEWEBPAY-acceptance.md`) is what proves NewebPay's actual formats.

## Run it
1. Append `.env.sandbox.example` to `.env.local` and restart `npm run dev`.
2. In another terminal: `npm run mock:newebpay` (http://localhost:3198, the **control console**).
3. Open the shop (http://localhost:3000) on your phone-sized window.

## Click path
| Step | Where | What you should see |
|---|---|---|
| 1 | Shop: add a product, Checkout, choose **7-ELEVEN store pickup** | Strip "Pickup store: not selected" |
| 2 | **Choose store →** | The sandbox's sample store map (5 fictional stores, search box). Tap one |
| 3 | Back at checkout | The store name, number and address in the strip; Continue works |
| 4 | Continue, fill email, tick the terms, **Place order** | The sandbox payment page |
| 5 | **Pay now (sandbox)** | Back on your order page, status Paid |
| 6 | Order page | **E-invoice** line with a number like `AB12345678` and a **View invoice** link (the sample 電子發票證明聯) |
| 7 | Admin → Orders → that order | Card "Parcel (NewebPay logistics)": Shipment created |
| 8 | **Print label** | The sample C2C label in a new tab: store, order, shipping number, barcode, kiosk print code |
| 9 | Sandbox console: press **2 Store received**, **5 Arrived at store**, **6 Picked up** | The order moves to Shipping, Arrived, Picked up on its own (shop and admin) |
| 10 | Console: press **11 Pickup store closed** | Red "Parcel problem" flag on the order and a dashboard alert |

The sandbox keeps its payments, shipments and invoices in `.mock-newebpay-state.json` (git-ignored), so a restart does not lose them. Delete that file for a clean slate.

## Console switches (to see the error paths)
* **Prepaid balance empty (1114):** the next paid order gets no shipment; the admin shows the error and a dashboard alert; top up (switch off) and press *Create shipment*.
* **Reject the next logistics request (4103):** one request fails as if the keys were wrong.
* **Reply with a wrong hash / Invoices: wrong CheckCode:** the shop must refuse the reply (it does).
* **Invoices: refuse (INV10012):** the order stays paid, the error is saved, the admin can retry.
* **Slow replies:** 4 seconds per request.

## Automatic checks
`e2e/sandbox.mjs` walks the whole table above in a browser (17 checks). `src/lib/mock-newebpay.test.ts` runs the shop's own builders against the sandbox's rules (tax math, duplicate order, NT$20,000 cap, hash and timestamp, CheckCode). The older suites (`e2e/store.mjs`, `logistics.mjs`, `invoice.mjs`) use the same sandbox, so it cannot drift from what the shop is tested against.
