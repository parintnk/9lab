# What we need from 9Lab

One page with everything the shop is waiting on. **Blocks launch** = the shop cannot take real orders without it. **Can wait** = the shop works, this improves it. "Meanwhile" is what the shop does today.

## 1. Accounts and access (things only 9Lab can open)
| # | What | Why | Blocks launch? | Meanwhile |
|---|---|---|---|---|
| A1 | **NewebPay live merchant**: MerchantID, HashKey, HashIV; we then set the notice and return addresses to the real domain | Real payments | **Yes** | Test keys only |
| A2 | **NewebPay test merchant with logistics switched on** (物流設定: service type, return store) and the test prepaid balance ("模擬存入") | One real round trip to prove store picking, parcels, labels and status (`docs/NEWEBPAY-acceptance.md`) | Before enabling parcels | A sandbox that imitates NewebPay (sample labels) |
| A3 | **Prepaid balance (預付費用)** on the live NewebPay account | Parcel fees are taken from it; an empty balance blocks new shipping labels | If parcels are used | – |
| A4 | **ezPay e-invoice account**: company tax ID, invoice track number range, Hash Key / IV (plus a test account) | Issuing invoices automatically | **Yes** (invoices are a legal duty) | Module built and tested, switched off; the buyer's choice is stored |
| A5 | **SMS provider** (Mitake or Every8d) account | Sign-in codes: production sends nothing today | **Yes** (nobody can sign in) | Codes only appear in the developer's log |
| A6 | **Domain, DNS and the server** (confirm the VPS) | Going live | **Yes** | Runs on a laptop |
| A7 | **LINE official account** (link, optionally Messaging API) and the Instagram link | Footer icons, "+" button, later "back in stock" messages | Can wait | Sample links |
| A8 | **Mux account** (only if the brand film is wanted) | Home page video | Can wait | No video block yet |

## 2. Decisions
| # | Question | Options / our suggestion | Blocks launch? | Meanwhile |
|---|---|---|---|---|
| D1 | **7-ELEVEN parcel type** | C2C: drop the parcel at any 7-ELEVEN, FamilyMart, Hi-Life or OK mart, no approval (**our suggestion**). B2C: 7-ELEVEN only, needs approval and a test, parcels go to a warehouse, suits volume | Yes, if parcels are used | Set to C2C; switching is two settings |
| D2 | **Home delivery**: NewebPay has no home-delivery API. Which courier (T-Cat, Chunghwa Post) or do you type tracking numbers by hand? | Hand-typed numbers need nothing more | Yes, if home delivery is offered | Home delivery works; the team types the tracking number |
| D3 | **Return shipping fee** (NT$55 at 7-ELEVEN): who pays? And what happens to parcels the shopper never collects? | – | No | Team decides case by case |
| D4 | **Return window**: is it 7 days, counted from when? Today the team judges it by hand | An automatic limit is easy to add once the rule is clear | No | Team judges |
| D5 | **Points**: how many points equal NT$1 when spent, do they expire? Today they are earned (1 per NT$100) but cannot be spent | – | No | Earn only |
| D6 | **Skin types**: do you group products by skin type? The filter and the menu exist but no product is tagged | If yes, tick the types in each product in the admin; if no, we remove the filter | No | Filter shows no results |
| D7 | **Sign-in required to buy** (SMS code, no guest checkout). Is that acceptable? | Matches the brief's "guest becomes member from the phone number" | No | Required |
| D8 | **"Use my location" / map pin** for home addresses | Needs a map service, has cost and privacy implications. Not planned unless you want it | No | City and district dropdowns |
| D9 | **Traditional Chinese wording** needs a native reader's check (about 400 strings) | – | Before launch | Our drafts, based on the prototype's wording |

## 3. Content
| # | What | Blocks launch? | Meanwhile |
|---|---|---|---|
| C1 | **Product photos**, descriptions, ingredients, how-to-use | **Yes** | Grey placeholders |
| C2 | **Terms of Service** and **Privacy Policy** (the sign-up and checkout tick boxes link to them once live) | **Yes** (legal) | Pages are drafts, hidden |
| C3 | **About us, Customer info, Shipping & returns, FAQ** | Yes | Sample text |
| C4 | Announcement bar lines, welcome popup text, home-page banners | Can wait | Sample text |
| C5 | Brand film | Can wait | – |

## 4. For 9Lab's accountant
| # | Question | Today's simple choice |
|---|---|---|
| Q1 | Tax on discounted orders: coupons are spread over the goods lines; shipping is one tax-included line. Is that how you book it? | As described |
| Q2 | **Company (B2B) invoices**: the invoice total always equals the amount paid, and the pre-tax amount is worked out once from that total. Only the sum of the pre-tax line items can be a few NT$ off; we plan to put that difference on the last line. **Accountant's view (2026-12-23): the discounted tax-included total fixes the pre-tax amount; how it is split over the lines does not matter.** | Totals as the accountant describes; lines still rounded one by one (last-line fix not built yet) |
| Q3 | **Cancelled or returned orders**: void the invoice or issue a credit note, and who does it (the shop or the team)? | Not automated: the team handles it in ezPay |
| Q4 | **Points**: are earned points a liability or a cost? | Not recorded |
| Q5 | **Cash timing**: NewebPay fees (we have not seen the rate table), the 7-day cooling-off before withdrawal, and withdrawal timing | – |
| Q6 | **Parcel cost**: the prepaid balance is a running cost to reconcile against the shipping fees charged | – |
| Q7 | Card payments: should the card's last four digits go in the invoice remark? (Taiwan rules mention it for card-paid invoices) | Not printed |

## 5. What we confirm with NewebPay / ezPay ourselves
the 50-character limit on the store-map return address with the real domain · how the old store-pickup option (chosen on NewebPay's page) bills the parcel fee · the page a shopper can use to view an invoice · whether ezPay emails invoices by itself · NewebPay's fee table.

## Quickest path to go-live
A1 + A4 + A5 + A6 (accounts), C1 + C2 + C3 (content), D1 + D2 (decisions), D9 (wording check). Everything else can follow.
