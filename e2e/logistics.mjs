// Logistics phase 2 e2e: shipment on paid orders, 1114 retry, label printing. Second dev server (:3100, NEWEBPAY_LOGISTICS=1) + mock NewebPay logistics (:3198).
import { execSync, spawn } from "node:child_process";
import { createCipheriv, createDecipheriv } from "node:crypto";
import http from "node:http";
import { cpSync, mkdirSync, openSync, rmSync } from "node:fs";
import { chromium } from "playwright";
const W = process.cwd(); process.loadEnvFile(W + "/.env");
const { sha } = await import(W + "/src/lib/newebpay.ts");
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const K = process.env.NEWEBPAY_HASH_KEY, IV = process.env.NEWEBPAY_HASH_IV, MID = process.env.NEWEBPAY_MERCHANT_ID;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const enc = (o) => { const c = createCipheriv("aes-256-cbc", K, IV); const t = c.update(JSON.stringify(o), "utf8", "hex") + c.final("hex"); return t; };
const dec = (h) => { const d = createDecipheriv("aes-256-cbc", K, IV); return Object.fromEntries(new URLSearchParams(d.update(h, "hex", "utf8") + d.final("utf8"))); };

let mode = "ok"; const calls = [];
const mock = http.createServer((req, res) => {
  let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => {
    const api = req.url.split("/").pop(); const p = new URLSearchParams(b);
    const rec = { api, fields: Object.fromEntries(p), plain: p.get("EncryptData_") ? dec(p.get("EncryptData_")) : {}, hashOk: p.get("HashData_") === sha(p.get("EncryptData_") ?? "") };
    calls.push(rec);
    if (api === "printLabel") { res.setHeader("content-type", "text/html"); return res.end("<h1>fake label sheet</h1>"); }
    res.setHeader("content-type", "application/json");
    const reply = (status, message, data) => { const e = data ? enc(data) : undefined; res.end(JSON.stringify({ Status: status, Message: message, UID: MID, Version: "1.0", ...(e && { EncryptData: e, HashData: mode === "badhash" ? "0".repeat(64) : sha(e) }) })); };
    if (mode === "1114") return reply("1114", "預付費用餘額不足");
    if (api === "createShipment") return reply("SUCCESS", "ok", { MerchantID: MID, Amt: Number(rec.plain.Amt), MerchantOrderNo: rec.plain.MerchantOrderNo, TradeNo: "T1", LgsType: rec.plain.LgsType, ShipType: rec.plain.ShipType, StoreID: rec.plain.StoreID, TradeType: 3 });
    if (api === "getShipmentNo") { const n = JSON.parse(rec.plain.MerchantOrderNo); return reply("SUCCESS", "ok", { SUCCESS: n.map((x) => ({ MerchantOrderNo: x, LgsNo: "C2C" + x.slice(-6), StorePrintNo: "K1234567890", ShipType: "1", LgsType: "C2C", ErrorCode: "SUCCESS" })), ERROR: [] }); }
    reply("2100", "unknown api");
  });
}).listen(3198);

const D = W + "/../.e2e-copy";
rmSync(D, { recursive: true, force: true }); mkdirSync(D, { recursive: true });
for (const x of ["src", "public", "drizzle", "package.json", "next.config.ts", "tsconfig.json", "postcss.config.mjs", "components.json", ".env"]) cpSync(`${W}/${x}`, `${D}/${x}`, { recursive: true });
execSync(`cp -al "${W}/node_modules" "${D}/node_modules"`, { stdio: "ignore" }); mkdirSync(D + "/uploads", { recursive: true });
const log = openSync(process.env.E2E_LOG ?? "/dev/null", "w");
const srv = spawn("npx", ["next", "dev", "-p", "3100"], { cwd: D, env: { ...process.env, BETTER_AUTH_URL: "http://localhost:3100", NEWEBPAY_LOGISTICS: "1", NEWEBPAY_LOGISTICS_URL: "http://localhost:3198/API/Logistic" }, stdio: ["ignore", log, log] });
const clean = () => sql(`delete from points_ledger where order_id in (select id from "order" where number like '9LLGS%'); delete from order_item where order_id in (select id from "order" where number like '9LLGS%'); delete from "order" where number like '9LLGS%'`);
let b;
const done = async () => { await b?.close(); srv.kill("SIGTERM"); mock.close(); rmSync(D, { recursive: true, force: true }); clean(); sql("delete from admin_login_attempt; delete from admin_session"); console.log(`pass ${pass} fail ${fail}`); process.exit(fail ? 1 : 0); };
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
mode = "1114"; mk("9LLGS0003"); await pay("9LLGS0003");
ok(col("9LLGS0003", "status") === "paid" && col("9LLGS0003", "logistics_status") === "" && /^1114: Prepaid balance/.test(col("9LLGS0003", "logistics_error")), "1114 saved: " + col("9LLGS0003", "logistics_error"));
// 4. forged reply (bad hash) → rejected
mode = "badhash"; mk("9LLGS0004"); await pay("9LLGS0004"); ok(/hash check/.test(col("9LLGS0004", "logistics_error")) && col("9LLGS0004", "logistics_status") === "", "reply with a wrong hash rejected");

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
mode = "ok";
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
ok((await popup.textContent("body")).includes("fake label sheet"), "label opened in a new tab");
ok(col("9LLGS0003", "logistics_no") === "C2CGS0003" && col("9LLGS0003", "logistics_print_no") === "K1234567890", "shipping no. and kiosk code saved");
await a.reload(); await a.waitForSelector("text=Kiosk print code"); ok((await a.textContent("main")).includes("K1234567890"), "order page shows the kiosk print code");
// not shown for a home-delivery order
await a.goto("http://localhost:3100/admin/orders/9LLGS0002", { timeout: 90000 }); await a.waitForTimeout(800); ok(!(await a.textContent("main")).includes("Parcel (NewebPay logistics)"), "no parcel card on a home-delivery order");
console.log("errors:", errs); await done();
