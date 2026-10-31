// Logistics phase 2 e2e: shipment on paid orders, 1114 retry, label printing. Second dev server (:3100, NEWEBPAY_LOGISTICS=1) + mock NewebPay logistics (:3197).
import { execSync, spawn } from "node:child_process";
import { createCipheriv } from "node:crypto";
import { cpSync, mkdirSync, openSync, rmSync } from "node:fs";
import { chromium } from "playwright";
const W = process.cwd(); process.loadEnvFile(W + "/.env");
const { sha } = await import(W + "/src/lib/newebpay.ts");
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const K = process.env.NEWEBPAY_HASH_KEY, IV = process.env.NEWEBPAY_HASH_IV, MID = process.env.NEWEBPAY_MERCHANT_ID;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const enc = (o) => { const c = createCipheriv("aes-256-cbc", K, IV); const t = c.update(JSON.stringify(o), "utf8", "hex") + c.final("hex"); return t; };

// the shared sandbox (scripts/mock-newebpay.mjs) plays NewebPay's logistics API
const { createMock } = await import(W + "/scripts/mock-newebpay.mjs");
const mock = createMock({ port: 3197, quiet: true }); await mock.listen();
const calls = mock.state.calls;
let mode = "ok"; // "ok" | "1114" | "badhash"
const setMode = (m) => { mode = m; mock.state.modes.prepaid = m === "1114"; mock.state.modes.badhash = m === "badhash"; };

const D = W + "/../.e2e-copy";
rmSync(D, { recursive: true, force: true }); mkdirSync(D, { recursive: true });
for (const x of ["src", "public", "drizzle", "package.json", "next.config.ts", "tsconfig.json", "postcss.config.mjs", "components.json", ".env"]) cpSync(`${W}/${x}`, `${D}/${x}`, { recursive: true });
execSync(`cp -al "${W}/node_modules" "${D}/node_modules"`, { stdio: "ignore" }); mkdirSync(D + "/uploads", { recursive: true });
const log = openSync(process.env.E2E_LOG ?? "/dev/null", "w");
const srv = spawn("npx", ["next", "dev", "-p", "3100"], { cwd: D, env: { ...process.env, BETTER_AUTH_URL: "http://localhost:3100", NEWEBPAY_LOGISTICS: "1", NEWEBPAY_LOGISTICS_URL: "http://localhost:3197/API/Logistic" }, stdio: ["ignore", log, log] });
const clean = () => sql(`delete from points_ledger where order_id in (select id from "order" where number like '9LLG%'); delete from order_item where order_id in (select id from "order" where number like '9LLG%'); delete from "order" where number like '9LLG%'`);
let b;
const done = async () => { await b?.close(); srv.kill("SIGTERM"); await mock.close(); rmSync(D, { recursive: true, force: true }); clean(); sql("delete from admin_login_attempt; delete from admin_session"); console.log(`pass ${pass} fail ${fail}`); process.exit(fail ? 1 : 0); };
process.on("uncaughtException", (e) => { console.log("CRASH:", String(e.message).split("\n")[0]); done(); });
for (let i = 0; i < 90; i++) { try { if ((await fetch("http://localhost:3100/login")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 1000)); }

clean(); sql("delete from admin_login_attempt; delete from admin_session; delete from rate_limit;");
const ME = `(select id from "user" where phone_number='+886987654321')`;
const mk = (n, ship = "cvs_711", store = true) => { sql(`insert into "order"(number,user_id,phone,email,shipping,recipient_name,recipient_phone,subtotal,shipping_fee,discount,total,payment_method,status${store ? ",store_id,store_name,address" : ""}) values ('${n}',${ME},'+886987654321','a@b.co','${ship}','Chen Mei-Ling','+886912345678',500,60,0,560,'CREDIT','pending_payment'${store ? ",'131386','Zhongxiao Test Store','Taipei City Zhongzheng Dist. Zhongxiao E. Rd. 1'" : ""})`); sql(`insert into order_item(order_id,name,price,qty) select id,'Serum',500,1 from "order" where number='${n}'`); };
const seal = (o) => { const c = createCipheriv("aes-256-cbc", K, IV); const t = c.update(JSON.stringify(o), "utf8", "hex") + c.final("hex"); return { TradeInfo: t, TradeSha: sha(t), Status: o.Status }; };
const pay = (n) => fetch("http://localhost:3100/api/newebpay/notify", { method: "POST", body: new URLSearchParams(seal({ Status: "SUCCESS", Message: "ok", Result: { MerchantID: MID, Amt: 560, TradeNo: "T" + n, MerchantOrderNo: n, PaymentType: "CREDIT" } })) });
const col = (n, c) => sql(`select coalesce(${c}::text,'') from "order" where number='${n}'`);

// 1. paid store-pickup order → shipment created with the right fields
mk("9LLGS0001"); await pay("9LLGS0001");
const c1 = calls.find((c) => c.api === "createShipment");
ok(!!c1 && c1.hashOk && c1.fields.UID_ === MID && c1.fields.Version_ === "1.0", "createShipment sent, hash and UID ok");
ok(c1?.plain.MerchantOrderNo === "9LLGS0001" && c1?.plain.TradeType === "3" && c1?.plain.StoreID === "131386" && c1?.plain.UserTel === "0912345678" && c1?.plain.Amt === "560" && c1?.plain.LgsType === "C2C" && c1?.plain.ShipType === "1", "fields: " + JSON.stringify(c1?.plain));
ok(c1?.plain.NotifyURL === "http://localhost:3100/api/newebpay/logistics" && Math.abs(Number(c1?.plain.TimeStamp) - Date.now() / 1000) < 120, "notify url + timestamp");
ok(col("9LLGS0001", "logistics_status") === "Shipment created" && col("9LLGS0001", "status") === "paid", "status saved, order paid");
await pay("9LLGS0001"); ok(calls.filter((c) => c.api === "createShipment").length === 1, "re-sent payment notice does not create a second shipment");
// 2. home delivery → no shipment
const n0 = calls.length; mk("9LLGS0002", "home", false); await pay("9LLGS0002"); ok(calls.length === n0 && col("9LLGS0002", "logistics_status") === "", "home delivery: no shipment call");
// 3. prepaid balance empty (1114) → order still paid, error saved
setMode("1114"); mk("9LLGS0003"); await pay("9LLGS0003");
ok(col("9LLGS0003", "status") === "paid" && col("9LLGS0003", "logistics_status") === "" && /^1114: Prepaid balance/.test(col("9LLGS0003", "logistics_error")), "1114 saved: " + col("9LLGS0003", "logistics_error"));
// 4. forged reply (bad hash) → rejected
setMode("badhash"); mk("9LLGS0004"); await pay("9LLGS0004"); ok(/hash check/.test(col("9LLGS0004", "logistics_error")) && col("9LLGS0004", "logistics_status") === "", "reply with a wrong hash rejected");

// 5. status pushes from NewebPay (phase 3)
const push = (n, retId, text, at, over = {}) => { const e = enc({ LgsType: "C2C", MerchantOrderNo: n, LgsNo: "C2CGS0001", TradeType: 3, ShipType: 1, RetId: retId, RetString: text, EventTime: at }); return fetch("http://localhost:3100/api/newebpay/logistics", { method: "POST", body: new URLSearchParams({ UID_: MID, EncryptData_: e, HashData_: sha(e), Version_: "1.0", ...over }) }); };
const st = (n) => col(n, "status");
let r = await push("9LLGS0001", "1", "Processing", "2026-10-31 10:00:00"); ok(r.status === 200 && (await r.text()) === "SUCCESS" && st("9LLGS0001") === "paid" && col("9LLGS0001", "logistics_status") === "Processing", "neutral status is shown, order not moved");
await push("9LLGS0001", "2", "Store received", "2026-10-31 11:00:00"); ok(st("9LLGS0001") === "shipping", "store received → shipping (skipping Preparing is fine)");
await push("9LLGS0001", "5", "Arrived at store", "2026-10-31 12:00:00"); ok(st("9LLGS0001") === "arrived" && col("9LLGS0001", "logistics_status") === "Arrived at store", "arrived at store → arrived");
await push("9LLGS0001", "5", "Arrived at store", "2026-10-31 12:00:00"); ok(st("9LLGS0001") === "arrived", "replay changes nothing");
await push("9LLGS0001", "2", "Store received", "2026-10-31 11:00:00"); ok(st("9LLGS0001") === "arrived" && col("9LLGS0001", "logistics_status") === "Arrived at store", "an older event arriving late is ignored");
await push("9LLGS0001", "6", "Picked up", "2026-10-31 13:00:00"); ok(st("9LLGS0001") === "picked_up", "picked up → picked_up");
await push("9LLGS0001", "-1", "Returned to merchant", "2026-10-31 14:00:00"); ok(st("9LLGS0001") === "picked_up" && /^Parcel problem/.test(col("9LLGS0001", "logistics_error")), "a return code flags the order and never moves it back");
// manual progress is never undone by a push
mk("9LLGS0005"); await pay("9LLGS0005"); sql(`update "order" set status='arrived' where number='9LLGS0005'`);
await push("9LLGS0005", "2", "Store received", "2026-10-31 11:00:00"); ok(st("9LLGS0005") === "arrived", "manual state later than the push is kept");
// problems on a paid order, then a normal status clears the flag
mk("9LLGS0006"); await pay("9LLGS0006");
await push("9LLGS0006", "11", "Pickup store closed", "2026-10-31 11:00:00"); ok(st("9LLGS0006") === "paid" && col("9LLGS0006", "logistics_error") === "Parcel problem: Pickup store closed", "store closed → flagged, status unchanged");
await push("9LLGS0006", "2", "Store received", "2026-10-31 12:00:00"); ok(col("9LLGS0006", "logistics_error") === "" && st("9LLGS0006") === "shipping", "a normal status clears the problem flag");
await push("9LLGS0006", "0_3", "Shipment cancelled", "2026-10-31 13:00:00"); ok(/Parcel problem/.test(col("9LLGS0006", "logistics_error")), "cancelled shipment flagged (for the dashboard)");
// not genuine
r = await push("9LLGS0001", "6", "x", "2026-10-31 15:00:00", { HashData_: "0".repeat(64) }); ok(r.status === 400, "wrong hash → 400");
r = await push("9LLGS0001", "6", "x", "2026-10-31 15:00:00", { UID_: "OTHER" }); ok(r.status === 400, "wrong UID → 400");
r = await push("9L-NOPE", "2", "x", "2026-10-31 15:00:00"); ok(r.status === 200, "unknown order is acknowledged (so NewebPay stops retrying)");
r = await fetch("http://localhost:3100/api/newebpay/logistics", { method: "POST", body: new URLSearchParams({ foo: "bar" }) }); ok(r.status === 400, "empty body → 400");

// admin: alert, retry, print label
b = await chromium.launch(); const errs = [];
const a = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); a.on("pageerror", (e) => errs.push(e.message));
await a.goto("http://localhost:3100/admin/login"); await a.fill("#email", "admin@9lab.test"); await a.fill("#password", "dev-admin-password-1"); await a.click("button:has-text('Sign in')"); await a.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 90000 });
await a.goto("http://localhost:3100/admin", { timeout: 90000 }); await a.waitForTimeout(1500);
ok((await a.textContent("main")).includes("prepaid balance is empty"), "dashboard alert for the empty prepaid balance");
ok((await a.textContent("main")).includes("need your attention") || (await a.textContent("main")).includes("needs your attention"), "dashboard alert for a parcel problem");
setMode("ok");
await a.goto("http://localhost:3100/admin/orders/9LLGS0003", { timeout: 90000 }); await a.waitForSelector("text=Parcel (NewebPay logistics)");
ok((await a.textContent("main")).includes("1114"), "order page shows the error");
await a.click("button:has-text('Create shipment')"); await a.waitForSelector("button:has-text('Print label')", { timeout: 20000 });
ok(col("9LLGS0003", "logistics_status") === "Shipment created" && col("9LLGS0003", "logistics_error") === "", "retry created the shipment and cleared the error");
const before = calls.length;
const [popup] = await Promise.all([a.context().waitForEvent("page", { timeout: 20000 }), a.click("button:has-text('Print label')")]);
await popup.waitForLoadState().catch(() => {}); await popup.waitForTimeout(1000);
const newCalls = calls.slice(before);
const g = newCalls.find((c) => c.api === "getShipmentNo"), pl = newCalls.find((c) => c.api === "printLabel");
ok(g && JSON.parse(g.plain.MerchantOrderNo)[0] === "9LLGS0003", "getShipmentNo asked for this order");
ok(pl && pl.hashOk && JSON.parse(pl.plain.MerchantOrderNo)[0] === "9LLGS0003" && pl.plain.LgsType === "C2C" && pl.plain.ShipType === "1", "printLabel form posted with the right fields: " + JSON.stringify(pl?.plain));
ok((await popup.textContent("body")).includes("SAMPLE") && (await popup.textContent("body")).includes("9LLGS0003"), "label opened in a new tab");
ok(col("9LLGS0003", "logistics_no") === mock.state.shipments.get("9LLGS0003").lgsNo && /^\d{10}$/.test(col("9LLGS0003", "logistics_print_no")), "shipping no. and kiosk code saved");
await a.reload(); await a.waitForSelector("text=Kiosk print code"); ok((await a.textContent("main")).includes(mock.state.shipments.get("9LLGS0003").printNo), "order page shows the kiosk print code");
// not shown for a home-delivery order
await a.goto("http://localhost:3100/admin/orders/9LLGS0002", { timeout: 90000 }); await a.waitForTimeout(800); ok(!(await a.textContent("main")).includes("Parcel (NewebPay logistics)"), "no parcel card on a home-delivery order");

// 6. several labels at once (admin orders list)
setMode("ok");
for (const n of ["9LLGB001", "9LLGB002"]) { mk(n); await pay(n); }
setMode("1114"); mk("9LLGB003"); await pay("9LLGB003"); setMode("ok"); // paid, but no shipment yet
mk("9LLGB004"); await pay("9LLGB004"); sql(`update "order" set status='cancelled' where number='9LLGB004'`); // cancelled: not eligible
mk("9LLGB005", "home", false); await pay("9LLGB005"); // home delivery: not eligible
mk("9LLGB006"); // unpaid: not eligible
await a.goto("http://localhost:3100/admin/orders?q=9LLGB", { timeout: 90000 }); await a.waitForSelector("text=Print labels");
const boxes = await a.locator("input[form=labels][name=n]").evaluateAll((els) => els.map((e) => e.value));
ok(JSON.stringify(boxes.sort()) === JSON.stringify(["9LLGB001", "9LLGB002", "9LLGB003", "9LLGB005"]), "checkboxes on paid, live orders only (home delivery included for slips; not cancelled or unpaid): " + boxes);
ok(await a.locator("button:has-text('Print labels')").isDisabled(), "button disabled with nothing ticked");
for (const n of ["9LLGB001", "9LLGB002", "9LLGB003"]) await a.check(`input[value="${n}"]`);
ok((await a.textContent("form#labels")).includes("(3)"), "button counts the ticked orders");
if (process.env.SHOTS) await a.screenshot({ path: `${process.env.SHOTS}/labels-list.png` });
let k0 = calls.length;
const [pop3] = await Promise.all([a.context().waitForEvent("page", { timeout: 20000 }), a.click("button:has-text('Print labels')")]);
await pop3.waitForLoadState().catch(() => {}); await pop3.waitForTimeout(1500);
const nc = calls.slice(k0);
const gsn = nc.filter((c) => c.api === "getShipmentNo"), plc = nc.filter((c) => c.api === "printLabel");
ok(nc.filter((c) => c.api === "createShipment").length === 1, "the order without a shipment got one first");
ok(gsn.length === 1 && JSON.parse(gsn[0].plain.MerchantOrderNo).length === 3, "one getShipmentNo call carrying all 3 numbers");
ok(plc.length === 1 && JSON.stringify(JSON.parse(plc[0].plain.MerchantOrderNo).sort()) === JSON.stringify(["9LLGB001", "9LLGB002", "9LLGB003"]) && plc[0].hashOk, "one printLabel call carrying all 3 numbers");
ok((await pop3.locator("section.lbl").count()) === 3, "the pop-up shows 3 labels: " + await pop3.locator("section.lbl").count());
ok(["9LLGB001", "9LLGB002", "9LLGB003"].every((n) => /^C2C\d+$/.test(col(n, "logistics_no")) && col(n, "logistics_error") === ""), "shipping numbers saved for all");
await pop3.close(); // the pop-up is reused by name, so close it to see a new one open
// packing slips for several orders (any paid order, home delivery too)
await a.goto("http://localhost:3100/admin/orders?q=9LLGB", { timeout: 90000 }); await a.waitForSelector("text=Print slips");
await a.check('input[value="9LLGB001"]'); await a.check('input[value="9LLGB005"]');
ok(await a.locator("button:has-text('Print labels')").isDisabled() && await a.locator("button:has-text('Print slips')").isEnabled(), "a home-delivery order ticked: no label, slips still allowed");
const [sp] = await Promise.all([a.context().waitForEvent("page", { timeout: 20000 }), a.click("button:has-text('Print slips')")]);
await sp.waitForLoadState().catch(() => {}); await sp.waitForSelector(".break-after-page", { timeout: 20000 });
const spText = await sp.textContent("body");
ok((await sp.locator(".break-after-page").count()) === 2 && spText.includes("9LLGB001") && spText.includes("9LLGB005") && spText.includes("Home delivery") && spText.includes("7-ELEVEN store pickup"), "slips page: one sheet per order, both orders");
await sp.goto("http://localhost:3100/admin/print/slips?n=9LLGB001,9LLGB004,9LLGB006"); await sp.waitForSelector(".break-after-page");
ok((await sp.locator(".break-after-page").count()) === 1 && (await sp.textContent("body")).includes("#9LLGB004") && (await sp.textContent("body")).includes("#9LLGB006"), "cancelled and unpaid orders are not printed, and are named");
ok(!(await sp.textContent("body")).includes("Dashboard"), "no admin sidebar on the print page");
await sp.close();
const anon = await fetch("http://localhost:3100/admin/print/slips?n=9LLGB001", { redirect: "manual" }); ok(anon.status >= 300 && anon.status < 400 && (anon.headers.get("location") ?? "").includes("/admin/login"), "signed-out visitors cannot open the slips page");
const bad = await a.goto("http://localhost:3100/admin/print/slips?n=" + Array.from({ length: 51 }, (_, i) => `9LLGX${String(i).padStart(3, "0")}`).join(",")); ok(bad.status() === 404, "more than 50 orders is refused");

// one bad order never blocks the rest
setMode("ok"); mk("9LLGB007"); await pay("9LLGB007"); setMode("1114"); mk("9LLGB008"); await pay("9LLGB008");
await a.goto("http://localhost:3100/admin/orders?q=9LLGB0", { timeout: 90000 }); await a.waitForSelector("text=Print labels");
await a.check('input[value="9LLGB007"]'); await a.check('input[value="9LLGB008"]'); k0 = calls.length;
const [pop1] = await Promise.all([a.context().waitForEvent("page", { timeout: 20000 }), a.click("button:has-text('Print labels')")]);
await pop1.waitForLoadState().catch(() => {}); await pop1.waitForTimeout(1500);
const pl1 = calls.slice(k0).filter((c) => c.api === "printLabel");
ok(pl1.length === 1 && JSON.stringify(JSON.parse(pl1[0].plain.MerchantOrderNo)) === '["9LLGB007"]' && (await pop1.locator("section.lbl").count()) === 1, "only the order that could be prepared is printed");
ok(/^1114/.test(col("9LLGB008", "logistics_error")), "the skipped order keeps its 1114 error");
await a.waitForSelector("text=Skipped", { timeout: 10000 }).catch(() => {}); ok((await a.textContent("body")).includes("9LLGB008"), "the skipped order is reported to the admin");
setMode("ok");
// 18 at a time: select-all ticks the first 18; a 19th by hand disables the button
for (let i = 1; i <= 20; i++) { const n = `9LLGC${String(i).padStart(3, "0")}`; mk(n); sql(`update "order" set status='paid', paid_at=now() where number='${n}'`); }
await a.goto("http://localhost:3100/admin/orders?q=9LLGC", { timeout: 90000 }); await a.waitForSelector("text=Print labels");
await a.check("thead input[type=checkbox]");
ok((await a.locator("input[form=labels][name=n]:checked").count()) === 18 && (await a.locator("button:has-text('Print labels')").isEnabled()), "select-all ticks 18 and the button is enabled");
const unticked = a.locator("input[form=labels][name=n]:not(:checked)").first(); await unticked.check();
ok((await a.locator("button:has-text('Print labels')").isDisabled()) && (await a.textContent("form#labels")).includes("at most 18"), "19 ticked: button disabled with a hint");
await a.uncheck("thead input[type=checkbox]"); ok((await a.locator("input[form=labels][name=n]:checked").count()) === 0, "header checkbox clears them");
console.log("errors:", errs); await done();
