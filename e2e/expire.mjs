// Unpaid-order clean-up e2e: second dev server (copy of the project, :3100) with CRON_SECRET set; the user's dev server on :3000 is untouched.
import { execSync, spawn } from "node:child_process";
import { createCipheriv } from "node:crypto";
import { cpSync, mkdirSync, rmSync } from "node:fs";
const W = process.cwd(); process.loadEnvFile(W + "/.env");
const { sha } = await import(W + "/src/lib/newebpay.ts");
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const K = process.env.NEWEBPAY_HASH_KEY, IV = process.env.NEWEBPAY_HASH_IV, MID = process.env.NEWEBPAY_MERCHANT_ID, SECRET = "test-cron-secret-123";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };

const D = W + "/../.e2e-copy";
rmSync(D, { recursive: true, force: true }); mkdirSync(D, { recursive: true });
for (const x of ["src", "public", "drizzle", "package.json", "next.config.ts", "tsconfig.json", "postcss.config.mjs", "components.json", ".env"]) cpSync(`${W}/${x}`, `${D}/${x}`, { recursive: true });
execSync(`cp -al "${W}/node_modules" "${D}/node_modules"`, { stdio: "ignore" }); mkdirSync(D + "/uploads", { recursive: true });
const srv = spawn("npx", ["next", "dev", "-p", "3100"], { cwd: D, env: { ...process.env, CRON_SECRET: SECRET }, stdio: "ignore" });
const clean = () => sql(`delete from user_coupon where order_id in (select id from "order" where number like '9LEXP%'); delete from points_ledger where order_id in (select id from "order" where number like '9LEXP%'); delete from order_item where order_id in (select id from "order" where number like '9LEXP%'); delete from "order" where number like '9LEXP%'`);
const done = () => { srv.kill("SIGTERM"); rmSync(D, { recursive: true, force: true }); clean(); console.log(`pass ${pass} fail ${fail}`); process.exit(fail ? 1 : 0); };
for (let i = 0; i < 90; i++) { try { if ((await fetch("http://localhost:3100/login")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 1000)); }

clean();
const ME = `(select id from "user" where phone_number='+886987654321')`;
const VID = sql("select id from variant order by id limit 1"), CID = sql("select id from coupon limit 1");
const mk = (n, status, hoursAgo, extra = "") => sql(`insert into "order"(number,user_id,phone,email,shipping,recipient_name,recipient_phone,subtotal,shipping_fee,discount,total,payment_method,status,created_at${extra ? "," + extra.split("|")[0] : ""}) values ('${n}',${ME},'+886987654321','a@b.co','cvs_711','Mei','0987654321',500,60,0,560,'VACC','${status}',now() - interval '${hoursAgo} hours'${extra ? "," + extra.split("|")[1] : ""})`) && sql(`insert into order_item(order_id,variant_id,name,price,qty) select id,${VID},'Serum',500,1 from "order" where number='${n}'`);
const st = (n, c = "status") => sql(`select coalesce(${c}::text,'') from "order" where number='${n}'`);
mk("9LEXP0001", "pending_payment", 80);                 // old unpaid → cancelled
mk("9LEXP0002", "pending_payment", 5);                  // fresh unpaid → stays
mk("9LEXP0003", "paid", 200, "paid_at|now() - interval '190 hours'"); // old but paid → stays
mk("9LEXP0004", "cancelled", 200);                      // old cancelled → stays
mk("9LEXP0005", "pending_payment", 71);                 // just under the limit → stays
sql(`insert into user_coupon(user_id,coupon_id,source,order_id) select ${ME},${CID},'claimed',id from "order" where number='9LEXP0001'`);
const call = (headers = {}) => fetch("http://localhost:3100/api/cron/expire-orders", { method: "POST", headers });

let r = await call(); ok(r.status === 401, "no secret → 401: " + r.status);
r = await call({ authorization: "Bearer wrong-secret-xxxxxxx" }); ok(r.status === 401, "wrong secret → 401");
r = await fetch("http://localhost:3100/api/cron/expire-orders"); ok(r.status === 405, "GET not allowed: " + r.status);
ok(st("9LEXP0001") === "pending_payment", "nothing changed without the secret");
r = await call({ authorization: `Bearer ${SECRET}` }); const j = await r.json();
ok(r.status === 200 && j.cancelled >= 1, "right secret → cancelled " + JSON.stringify(j));
ok(st("9LEXP0001") === "cancelled", "old unpaid order cancelled");
ok(st("9LEXP0002") === "pending_payment" && st("9LEXP0005") === "pending_payment", "fresh and just-under-limit stay unpaid");
ok(st("9LEXP0003") === "paid" && st("9LEXP0004") === "cancelled", "paid and already-cancelled untouched");
ok(st("9LEXP0001", "refund_status") === "", "no refund flag on a never-paid order");
ok(sql(`select count(*) from user_coupon where order_id is not null and order_id=(select id from "order" where number='9LEXP0001')`) === "0", "its coupon reservation was released");
r = await call({ authorization: `Bearer ${SECRET}` }); ok((await r.json()).cancelled === 0, "second run is a no-op");
ok(st("9LEXP0001") === "cancelled" && st("9LEXP0002") === "pending_payment", "second run changes nothing more");

// a late NewebPay payment for the expired order: kept as paid-after-cancel, refund flagged, stock and points untouched
const stock = () => sql(`select stock from variant where id=${VID}`); const s0 = stock();
const seal = (o) => { const c = createCipheriv("aes-256-cbc", K, IV); const t = c.update(JSON.stringify(o), "utf8", "hex") + c.final("hex"); return { TradeInfo: t, TradeSha: sha(t), Status: o.Status }; };
await fetch("http://localhost:3100/api/newebpay/notify", { method: "POST", body: new URLSearchParams(seal({ Status: "SUCCESS", Message: "ok", Result: { MerchantID: MID, Amt: 560, TradeNo: "TLATE1", MerchantOrderNo: "9LEXP0001", PaymentType: "VACC" } })) });
ok(st("9LEXP0001") === "cancelled" && st("9LEXP0001", "refund_status") === "needed", "late payment → still cancelled, refund needed");
ok(stock() === s0 && sql(`select count(*) from points_ledger where order_id=(select id from "order" where number='9LEXP0001')`) === "0", "late payment: stock and points untouched");
done();
