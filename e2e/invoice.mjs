// E-invoice e2e: runs a SECOND dev server (copy of the project, port 3100) with the ezPay env switched on and a local mock
// ezPay on :3199, so the user's own dev server on :3000 is untouched. Fakes NewebPay's paid notify, then checks what ezPay received.
import { execSync, spawn } from "node:child_process";
import { createCipheriv, createDecipheriv } from "node:crypto";
import http from "node:http";
import { cpSync, mkdirSync, rmSync } from "node:fs";
const W = process.cwd(); process.loadEnvFile(W + "/.env");
const { sha } = await import(W + "/src/lib/newebpay.ts");
const { checkCode } = await import(W + "/src/lib/einvoice-core.ts");
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const K = process.env.NEWEBPAY_HASH_KEY, IV = process.env.NEWEBPAY_HASH_IV, MID = process.env.NEWEBPAY_MERCHANT_ID;
const IK = "abcdefghijklmnopqrstuvwxyzabcdef", II = "1234567891234567", IMID = "3622183";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };

// mock ezPay
let mode = "ok", got = [];
const mock = http.createServer((req, res) => {
  let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => {
    const p = new URLSearchParams(b); const d = createDecipheriv("aes-256-cbc", IK, II);
    const f = Object.fromEntries(new URLSearchParams(d.update(p.get("PostData_"), "hex", "utf8") + d.final("utf8"))); got.push({ mid: p.get("MerchantID_"), f });
    res.setHeader("content-type", "application/json");
    if (mode === "error") return res.end(JSON.stringify({ Status: "INV10012", Message: "bad amount" }));
    const r = { MerchantID: IMID, MerchantOrderNo: f.MerchantOrderNo, InvoiceTransNo: "15110317583641325", TotalAmt: Number(f.TotalAmt), InvoiceNumber: "DS12223139", RandomNum: "4253", CreateTime: "2026-10-31 12:00:00" };
    r.CheckCode = mode === "badcheck" ? "0".repeat(64) : checkCode(r, { key: IK, iv: II });
    res.end(JSON.stringify({ Status: "SUCCESS", Message: "ok", Result: JSON.stringify(r) }));
  });
}).listen(3199);

// second dev server on a copy
const D = W + "/../.e2e-copy"; // same filesystem as node_modules, so hard links work
rmSync(D, { recursive: true, force: true }); mkdirSync(D, { recursive: true });
for (const x of ["src", "public", "drizzle", "package.json", "next.config.ts", "tsconfig.json", "postcss.config.mjs", "components.json", ".env"]) cpSync(`${W}/${x}`, `${D}/${x}`, { recursive: true });
execSync(`cp -al "${W}/node_modules" "${D}/node_modules"`, { stdio: "ignore" }); mkdirSync(D + "/uploads", { recursive: true }); // Turbopack rejects a symlinked node_modules
const srv = spawn("npx", ["next", "dev", "-p", "3100"], { cwd: D, env: { ...process.env, EZPAY_INVOICE_MERCHANT_ID: IMID, EZPAY_INVOICE_HASH_KEY: IK, EZPAY_INVOICE_HASH_IV: II, EZPAY_INVOICE_URL: "http://localhost:3199/API/invoice_issue" }, stdio: "ignore" });
const done = (code) => { srv.kill("SIGTERM"); mock.close(); rmSync(D, { recursive: true, force: true }); sql("delete from points_ledger where order_id in (select id from \"order\" where number like '9LINV%'); delete from order_item where order_id in (select id from \"order\" where number like '9LINV%'); delete from \"order\" where number like '9LINV%'"); console.log(`pass ${pass} fail ${fail}`); process.exit(code ?? (fail ? 1 : 0)); };
for (let i = 0; i < 90; i++) { try { if ((await fetch("http://localhost:3100/login")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 1000)); }

sql("delete from points_ledger where order_id in (select id from \"order\" where number like '9LINV%'); delete from order_item where order_id in (select id from \"order\" where number like '9LINV%'); delete from \"order\" where number like '9LINV%'");
const ME = `(select id from "user" where phone_number='+886987654321')`;
const mk = (n, extra = "") => sql(`insert into "order"(number,user_id,phone,email,shipping,recipient_name,recipient_phone,subtotal,shipping_fee,discount,total,invoice_type,invoice_value,payment_method${extra ? "," + extra.split("|")[0] : ""}) values ('${n}',${ME},'+886987654321','mei@example.com','cvs_711','Mei','0987654321',1000,60,100,960,'mobile_barcode','/ABC1234','CREDIT'${extra ? "," + extra.split("|")[1] : ""}) returning id`) && sql(`insert into order_item(order_id,name,price,qty) select id,'Serum',500,2 from "order" where number='${n}'`);
const seal = (o) => { const c = createCipheriv("aes-256-cbc", K, IV); const t = c.update(JSON.stringify(o), "utf8", "hex") + c.final("hex"); return { TradeInfo: t, TradeSha: sha(t), Status: o.Status }; };
const pay = (n, amt = 960) => fetch("http://localhost:3100/api/newebpay/notify", { method: "POST", body: new URLSearchParams(seal({ Status: "SUCCESS", Message: "ok", Result: { MerchantID: MID, Amt: amt, TradeNo: "T" + n, MerchantOrderNo: n, PaymentType: "CREDIT" } })) });
const col = (n, c) => sql(`select coalesce(${c},'') from "order" where number='${n}'`);

// 1. paid → invoice issued, fields right, number saved
mk("9LINV0001"); await pay("9LINV0001");
ok(got.length === 1 && got[0].mid === IMID, "one request to ezPay");
const f = got[0]?.f ?? {};
ok(f.MerchantOrderNo === "9LINV0001" && f.Category === "B2C" && f.CarrierType === "0" && f.CarrierNum === "/ABC1234" && f.TotalAmt === "960" && f.PrintFlag === "N", "fields: " + JSON.stringify(f).slice(0, 200));
ok(Number(f.Amt) + Number(f.TaxAmt) === 960 && f.ItemName === "Serum|Shipping", "amounts + shipping line");
ok(col("9LINV0001", "invoice_number") === "DS12223139" && col("9LINV0001", "invoice_error") === "", "number stored, no error");
ok(col("9LINV0001", "status") === "paid", "order is paid");
// 2. NewebPay re-sends notify → not issued twice
await pay("9LINV0001"); ok(got.length === 1, "re-sent notify does not issue again");
// 3. ezPay error → order still paid, error saved
mode = "error"; mk("9LINV0002"); await pay("9LINV0002");
ok(col("9LINV0002", "status") === "paid" && col("9LINV0002", "invoice_number") === "" && /INV10012/.test(col("9LINV0002", "invoice_error")), "error saved, order still paid");
// 4. forged response → rejected
mode = "badcheck"; mk("9LINV0003"); await pay("9LINV0003");
ok(col("9LINV0003", "invoice_number") === "" && /CheckCode/.test(col("9LINV0003", "invoice_error")), "bad CheckCode rejected");
// 5. invalid barcode stored on the order → error, not sent
mode = "ok"; const n = got.length; sql(`insert into "order"(number,user_id,phone,email,shipping,recipient_name,recipient_phone,subtotal,shipping_fee,discount,total,invoice_type,invoice_value,payment_method) values ('9LINV0004',${ME},'+886987654321','a@b.co','cvs_711','Mei','0987654321',960,0,0,960,'mobile_barcode','bad','CREDIT')`); sql(`insert into order_item(order_id,name,price,qty) select id,'Serum',960,1 from "order" where number='9LINV0004'`); await pay("9LINV0004");
ok(got.length === n && /barcode/i.test(col("9LINV0004", "invoice_error")), "bad barcode is not sent");
done();
