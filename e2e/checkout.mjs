import { chromium } from "playwright";
import { execSync } from "node:child_process";
import { createCipheriv } from "node:crypto";
const W = process.cwd();
process.loadEnvFile(W + "/.env");
const { sha, open } = await import(W + "/src/lib/newebpay.ts");
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = (process.env.E2E_BASE ?? "http://localhost:3000");

sql("delete from sms_log where phone='+886987654321'");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
let gw = null;
await p.route("https://ccore.newebpay.com/**", (r) => { gw = new URLSearchParams(r.request().postData()); r.fulfill({ body: "<h1>fake NewebPay</h1>", contentType: "text/html" }); });

// guest: add to cart, go to payment → login → back at checkout
await p.goto(B + "/products/lip-barrier-balm"); await p.click("text=ADD TO CART"); await p.click("[aria-label=Close]");
await p.goto(B + "/cart"); await p.click("text=Go to payment");
await p.waitForURL("**/login**"); console.log("guest → ", new URL(p.url()).pathname + new URL(p.url()).search);
await p.fill("#phone", "0987 654 321"); await p.click("text=Continue"); await p.waitForSelector("#code"); await p.waitForTimeout(300);
await p.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await p.click("text=Verify");
await p.waitForURL("**/checkout"); console.log("after login →", new URL(p.url()).pathname);

// two screens now: ① shipping method + recipient, ② contact / e-invoice / payment
await p.click("text=7-ELEVEN store pickup"); await p.fill("#recipientName", "Chen Mei-Ling");
console.log("Continue is enabled after choosing a method:", await p.locator("button:has-text('Continue')").isEnabled());
await p.click("button:has-text('Continue')"); await p.waitForURL(/step=info/);
await p.fill("#email", "mei@example.com");
await p.click("text=Company Tax ID"); await p.fill("[name=invoiceValue]", "1234567"); await p.fill("[name=invoiceTitle]", "ACME");
console.log("invalid tax id blocks submit:", await p.locator("[name=invoiceValue]").evaluate((e) => !e.checkValidity()));
await p.fill("[name=invoiceValue]", "12345678");
console.log("summary:", (await p.textContent("dl")).replace(/\s+/g, " "));
await p.check("[name=terms]");
await p.screenshot({ path: "e2e/out/checkout.png", fullPage: true });
await p.click("button:has-text('Place order')");
await p.waitForSelector("text=fake NewebPay");
const no = sql("select number from \"order\" order by id desc limit 1");
const { createDecipheriv } = await import("node:crypto");
const K = process.env.NEWEBPAY_HASH_KEY, IV = process.env.NEWEBPAY_HASH_IV;
const d = createDecipheriv("aes-256-cbc", K, IV);
const req = Object.fromEntries(new URLSearchParams(d.update(gw.get("TradeInfo"), "hex", "utf8") + d.final("utf8")));
console.log("gateway sha ok:", sha(gw.get("TradeInfo")) === gw.get("TradeSha"), "| fields:", [...gw.keys()].join(","));
console.log("MPG params:", JSON.stringify(req));
console.log("order row:", sql(`select status, shipping, total, invoice_type, invoice_value, invoice_title, payment_method from "order" where number='${no}'`));

// simulate NewebPay
const seal = (obj) => { const c = createCipheriv("aes-256-cbc", K, IV); const t = c.update(JSON.stringify(obj), "utf8", "hex") + c.final("hex"); return { TradeInfo: t, TradeSha: sha(t), Status: obj.Status, MerchantID: process.env.NEWEBPAY_MERCHANT_ID, Version: "2.0" }; };
const post = (path, form) => fetch(B + path, { method: "POST", body: new URLSearchParams(form), redirect: "manual" });
const result = (amt) => ({ Status: "SUCCESS", Message: "授權成功", Result: { MerchantID: process.env.NEWEBPAY_MERCHANT_ID, Amt: amt, TradeNo: "26103012345678", MerchantOrderNo: no, PaymentType: "CREDIT", StoreCode: "135624", StoreName: "忠孝門市", StoreAddr: "台北市大安區忠孝東路四段210號", CVSCOMName: "陳美玲", CVSCOMPhone: "0987654321" } });
const stockBefore = sql("select stock from variant v join product p on p.id=v.product_id where p.slug='lip-barrier-balm'");
const total = +req.Amt;
console.log("forged sha →", (await post("/api/newebpay/notify", { ...seal(result(total)), TradeSha: "00" })).status);
console.log("wrong amount →", (await post("/api/newebpay/notify", seal(result(1)))).status, sql(`select status from "order" where number='${no}'`));
console.log("real notify →", (await post("/api/newebpay/notify", seal(result(total)))).status);
console.log("repeat notify →", (await post("/api/newebpay/notify", seal(result(total)))).status);
console.log("order after:", sql(`select status, payment_trade_no, store_id, store_name, recipient_name, recipient_phone from "order" where number='${no}'`));
console.log("stock:", stockBefore, "→", sql("select stock from variant v join product p on p.id=v.product_id where p.slug='lip-barrier-balm'"));
console.log("points:", sql(`select delta, reason from points_ledger where reason='Order ${no}'`), "| cart rows:", sql("select count(*) from cart_item c join \"user\" u on u.id=c.user_id where u.phone_number='+886987654321'"));
const ret = await post("/api/newebpay/return", seal(result(total)));
console.log("return →", ret.status, ret.headers.get("location"));
const fail = await post("/api/newebpay/return", seal({ Status: "MPG03008", Message: "Card declined", Result: { MerchantOrderNo: no } }));
console.log("failed return →", fail.headers.get("location"));

await p.goto(ret.headers.get("location"));
console.log("1.10:", (await p.textContent("main")).replace(/\s+/g, " ").slice(0, 400));
await p.screenshot({ path: "e2e/out/order.png", fullPage: true });
await p.goto(fail.headers.get("location")); await p.waitForTimeout(300);
console.log("failed banner:", await p.textContent("[role=alert]").catch(() => "none (cart empty → redirected to " + p.url() + ")"));
console.log("errors:", errs);
await b.close();
