// The whole 7-ELEVEN + invoice journey against the NewebPay sandbox (scripts/mock-newebpay.mjs): store picker → payment page →
// shipment → label → statuses → invoice. A second dev server (:3100) is pointed at the sandbox (:3197). SHOTS=<dir> saves screenshots.
import { execSync, spawn } from "node:child_process";
import { cpSync, mkdirSync, openSync, rmSync } from "node:fs";
import { chromium } from "playwright";
const W = process.cwd(); process.loadEnvFile(W + "/.env");
const { createMock, INVOICE } = await import(W + "/scripts/mock-newebpay.mjs");
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const B = "http://localhost:3100", M = "http://localhost:3197", SHOTS = process.env.SHOTS;
const ME = `(select id from "user" where phone_number='+886987654321')`;

const mock = createMock({ port: 3197, shopUrl: B, strictPayments: true, quiet: true }); await mock.listen();
const D = W + "/../.e2e-copy";
rmSync(D, { recursive: true, force: true }); mkdirSync(D, { recursive: true });
for (const x of ["src", "public", "drizzle", "package.json", "next.config.ts", "tsconfig.json", "postcss.config.mjs", "components.json", ".env"]) cpSync(`${W}/${x}`, `${D}/${x}`, { recursive: true });
execSync(`cp -al "${W}/node_modules" "${D}/node_modules"`, { stdio: "ignore" }); mkdirSync(D + "/uploads", { recursive: true });
const log = openSync(process.env.E2E_LOG ?? "/dev/null", "w");
const srv = spawn("npx", ["next", "dev", "-p", "3100"], { cwd: D, stdio: ["ignore", log, log], env: { ...process.env,
  BETTER_AUTH_URL: B, NEWEBPAY_GATEWAY: `${M}/MPG/mpg_gateway`, NEWEBPAY_LOGISTICS: "1", NEWEBPAY_LOGISTICS_URL: `${M}/API/Logistic`,
  EZPAY_INVOICE_MERCHANT_ID: INVOICE.merchantId, EZPAY_INVOICE_HASH_KEY: INVOICE.key, EZPAY_INVOICE_HASH_IV: INVOICE.iv, EZPAY_INVOICE_URL: `${M}/API/invoice_issue`, EZPAY_INVOICE_VIEW_URL: `${M}/invoice` } });
let b;
const clean = () => sql(`delete from user_coupon where order_id in (select id from "order" where user_id=${ME} and created_at > now() - interval '30 minutes'); delete from points_ledger where order_id in (select id from "order" where user_id=${ME} and created_at > now() - interval '30 minutes'); delete from order_item where order_id in (select id from "order" where user_id=${ME} and created_at > now() - interval '30 minutes'); delete from "order" where user_id=${ME} and created_at > now() - interval '30 minutes'; delete from cart_item where user_id=${ME}; update "user" set default_store_id=null, default_store_name=null, default_store_addr=null where phone_number='+886987654321'; delete from admin_login_attempt; delete from admin_session`);
const done = async () => { await b?.close(); srv.kill("SIGTERM"); await mock.close(); rmSync(D, { recursive: true, force: true }); clean(); console.log(`pass ${pass} fail ${fail}`); process.exit(fail ? 1 : 0); };
process.on("uncaughtException", (e) => { console.log("CRASH:", String(e.message).split("\n")[0]); done(); });
for (let i = 0; i < 90; i++) { try { if ((await fetch(B + "/login")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 1000)); }
clean(); sql("delete from rate_limit; delete from sms_log");

b = await chromium.launch(); const errs = [];
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errs.push(e.message));
const shot = async (pg, name) => SHOTS && pg.screenshot({ path: `${SHOTS}/sandbox-${name}.png`, fullPage: true });
await p.goto(B + "/login"); await p.waitForTimeout(800); await p.fill("#phone", "0987 654 321"); await p.click("text=Continue"); await p.waitForSelector("#code"); await p.waitForTimeout(300);
await p.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await p.click("text=Verify"); await p.waitForURL((u) => u.pathname !== "/login");
await p.goto(`${B}/products/ceramide-barrier-repair-cream`); await p.click("button:has-text('30 ml')"); await p.click("text=ADD TO CART"); await p.click("[aria-label=Close]"); await p.waitForTimeout(500);

// 1. store picker (the sandbox's sample store map)
await p.goto(B + "/checkout"); await p.waitForTimeout(1200); await p.click("text=7-ELEVEN store pickup"); await p.fill("#recipientName", "Chen Mei-Ling");
await p.click("text=Choose store →"); await p.waitForURL(`${M}/API/Logistic/storeMap`, { timeout: 15000 }); await p.waitForSelector("[data-store]");
ok((await p.locator("[data-store]").count()) === 5, "sample store map lists 5 stores"); await shot(p, "1-store-map");
await p.fill("#q", "信義"); await p.waitForTimeout(200); ok((await p.locator("[data-store]:visible").count()) === 1, "search narrows the stores");
await p.locator("[data-store]:visible button").click(); await p.waitForURL(`${B}/checkout`, { timeout: 15000 }); await p.waitForTimeout(1200);
ok((await p.textContent("main")).includes("示範信義門市 #131402"), "chosen store shown at checkout"); await shot(p, "2-checkout");
// 2. payment page (sandbox) → pay → back on the order page
await p.click("button:has-text('Continue')"); await p.waitForURL(/step=info/); await p.fill("#email", "mei@example.com"); await p.check("[name=terms]"); await p.click("button:has-text('Place order')");
await p.waitForURL(`${M}/MPG/mpg_gateway`, { timeout: 15000 }); ok((await p.textContent("body")).includes("Pay now"), "sandbox payment page"); await shot(p, "3-pay");
const number = sql(`select number from "order" where user_id=${ME} order by id desc limit 1`);
await p.click("button:has-text('Pay now')"); await p.waitForURL(new RegExp(`/orders/${number}`), { timeout: 20000 }); await p.waitForTimeout(2500);
ok(sql(`select status from "order" where number='${number}'`) === "paid", "order is paid after the sandbox payment");
ok(mock.state.shipments.has(number) && sql(`select logistics_status from "order" where number='${number}'`) === "Shipment created", "shipment created at the sandbox");
const inv = [...mock.state.invoices.keys()][0];
ok(!!inv && sql(`select invoice_number from "order" where number='${number}'`) === inv, "invoice issued and stored: " + inv);
await p.reload(); await p.waitForTimeout(800); ok((await p.textContent("main")).includes(inv), "order page shows the invoice number"); ok((await p.locator(`a:has-text('View invoice')`).count()) === 1, "View invoice link present (EZPAY_INVOICE_VIEW_URL set)"); await shot(p, "4-order");
// 3. sample invoice page
const ip = await b.newPage({ viewport: { width: 420, height: 800 } }); await ip.goto(`${M}/invoice/${inv}`); ok((await ip.textContent("body")).includes("SAMPLE") && (await ip.textContent("body")).includes(inv.slice(2)), "sample invoice page"); await shot(ip, "5-invoice");
// 4. admin: print the label
const a = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); a.on("pageerror", (e) => errs.push(e.message));
await a.goto(B + "/admin/login"); await a.fill("#email", "admin@9lab.test"); await a.fill("#password", "dev-admin-password-1"); await a.click("button:has-text('Sign in')"); await a.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 90000 });
await a.goto(`${B}/admin/orders/${number}`, { timeout: 90000 }); await a.waitForSelector("text=Parcel (NewebPay logistics)");
const [pop] = await Promise.all([a.context().waitForEvent("page", { timeout: 20000 }), a.click("button:has-text('Print label')")]); await pop.waitForLoadState().catch(() => {}); await pop.waitForTimeout(1200);
const label = await pop.textContent("body"); ok(label.includes("示範信義門市") && label.includes(number) && label.includes("SAMPLE") && /C2C\d+/.test(label), "sample label shows store, order and shipping number"); await shot(pop, "6-label");
await a.reload(); await a.waitForSelector("text=Kiosk print code"); await shot(a, "7-admin-order");
// 5. statuses from the sandbox console
const c = await b.newPage({ viewport: { width: 1100, height: 900 } }); await c.goto(M + "/");
const press = async (ret) => { await c.locator(`form:has(input[name=order][value="${number}"]):has(input[name=ret][value="${ret}"]) button`).click(); await c.waitForTimeout(800); };
await press("2"); ok(sql(`select status from "order" where number='${number}'`) === "shipping", "console: store received → shipping");
await press("5"); ok(sql(`select status from "order" where number='${number}'`) === "arrived", "console: arrived at store → arrived");
await press("11"); ok(/Parcel problem/.test(sql(`select coalesce(logistics_error,'') from "order" where number='${number}'`)), "console: store closed → flagged");
await press("6"); ok(sql(`select status from "order" where number='${number}'`) === "picked_up", "console: picked up → picked up"); await shot(c, "8-console");
await p.goto(`${B}/member/orders`); await p.waitForTimeout(1000); ok((await p.textContent("main")).includes(inv), "My orders shows the invoice number");
// 6. switches
await c.locator("form:has(input[name=name][value=prepaid]) button").click();
sql(`delete from cart_item where user_id=${ME}`); await p.goto(`${B}/products/ceramide-barrier-repair-cream`); await p.click("button:has-text('30 ml')"); await p.click("text=ADD TO CART"); await p.click("[aria-label=Close]"); await p.waitForTimeout(500);
await p.goto(B + "/checkout"); await p.waitForTimeout(1200); await p.click("text=7-ELEVEN store pickup"); await p.fill("#recipientName", "Chen Mei-Ling");
await p.click("button:has-text('Continue')"); await p.waitForURL(/step=info/); await p.fill("#email", "mei@example.com"); await p.check("[name=terms]"); await p.click("button:has-text('Place order')");
await p.waitForURL(`${M}/MPG/mpg_gateway`, { timeout: 15000 }); const n2 = sql(`select number from "order" where user_id=${ME} order by id desc limit 1`); await p.click("button:has-text('Pay now')"); await p.waitForURL(new RegExp(`/orders/${n2}`), { timeout: 20000 }); await p.waitForTimeout(2500);
ok(/^1114/.test(sql(`select coalesce(logistics_error,'') from "order" where number='${n2}'`)), "prepaid switch: order paid, shipment refused with 1114");
console.log("errors:", errs); await done();
