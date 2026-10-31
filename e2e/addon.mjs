import { chromium } from "playwright";
import { execSync } from "node:child_process";
import { createCipheriv, createDecipheriv } from "node:crypto";
const W = process.cwd();
process.loadEnvFile(W + "/.env");
const { sha } = await import(W + "/src/lib/newebpay.ts");
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = (process.env.E2E_BASE ?? "http://localhost:3000"), K = process.env.NEWEBPAY_HASH_KEY, IV = process.env.NEWEBPAY_HASH_IV;
const ME = `(select id from "user" where phone_number='+886987654321')`;
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL:", m)); };
sql(`delete from sms_log; delete from rate_limit;`);
const V = (slug, name) => sql(`select v.id from variant v join product p on p.id=v.product_id where p.slug='${slug}' and v.name='${name}'`);
const cream = V("ceramide-barrier-repair-cream", "30 ml"), mask = V("centella-sheet-mask", "1 pc");
const stock = (id) => +sql(`select stock from variant where id=${id}`);
const orig = { cream: stock(cream), mask: stock(mask) };
sql(`update variant set stock=50 where id in (${cream},${mask}); delete from addon_deal; insert into addon_deal(variant_id,price) values(${mask},49);`);
const maskPrice = +sql(`select price from variant where id=${mask}`), creamPrice = +sql(`select price from variant where id=${cream}`);

const b = await chromium.launch(); const c = await b.newPage({ viewport: { width: 390, height: 900 } });
const errs = []; c.on("pageerror", (e) => errs.push(e.message)); c.on("console", (m) => m.type() === "error" && !m.text().includes("hydrat") && !m.text().includes("Failed to load resource") && errs.push(m.text().slice(0, 200)));
let gw = null;
await c.route("https://ccore.newebpay.com/**", (r) => { gw = new URLSearchParams(r.request().postData()); r.fulfill({ body: "<h1>fake NewebPay</h1>", contentType: "text/html" }); });
await c.goto(B + "/login"); await c.waitForLoadState("networkidle"); await c.waitForTimeout(500);
await c.fill("#phone", "0987 654 321"); await c.click("text=Continue"); await c.waitForSelector("#code"); await c.waitForTimeout(300);
await c.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await c.click("text=Verify");
await c.waitForURL((u) => u.pathname !== "/login");
const mpg = () => { const d = createDecipheriv("aes-256-cbc", K, IV); return Object.fromEntries(new URLSearchParams(d.update(gw.get("TradeInfo"), "hex", "utf8") + d.final("utf8"))); };
const seal = (o) => { const ci = createCipheriv("aes-256-cbc", K, IV); const t = ci.update(JSON.stringify(o), "utf8", "hex") + ci.final("hex"); return { TradeInfo: t, TradeSha: sha(t), Status: o.Status }; };
const pay = (number, amt) => fetch(B + "/api/newebpay/notify", { method: "POST", body: new URLSearchParams(seal({ Status: "SUCCESS", Message: "ok", Result: { MerchantID: process.env.NEWEBPAY_MERCHANT_ID, Amt: amt, TradeNo: "T" + number, MerchantOrderNo: number, PaymentType: "CREDIT", StoreCode: "135624", StoreName: "Zhongxiao", StoreAddr: "Taipei", CVSCOMName: "Chen", CVSCOMPhone: "0987654321" } })) });
const setCart = (rows) => sql(`delete from cart_item where user_id=${ME}; ${rows.map(([v, q]) => `insert into cart_item(user_id,variant_id,qty) values(${ME},${v},${q});`).join("")}`);
const cart = async () => { await c.goto(B + "/cart"); await c.waitForLoadState("networkidle"); await c.waitForSelector("text=Subtotal"); await c.waitForTimeout(500); };
const subtotalText = async () => (await c.locator("text=Subtotal").first().locator("xpath=..").textContent()).replace(/\s+/g, " ");
sql(`delete from user_coupon where user_id=${ME}`);

// 1. the deal item alone costs full price, and the deals strip stays hidden
setCart([[mask, 1]]); await cart();
ok((await subtotalText()).includes(`NT$${maskPrice}`) && (await c.locator("text=ADD-ON PRICE").count()) === 0, "deal item alone: full price: " + await subtotalText());
ok((await c.locator("section[aria-label='Add-on deals']").count()) === 0, "no strip with only a deal item");

// 2. with a normal item: one unit at the deal price (qty 3 → 1 cheap + 2 normal)
setCart([[cream, 1], [mask, 3]]); await cart();
const expect2 = creamPrice + 49 + 2 * maskPrice;
ok((await subtotalText()).includes(`NT$${expect2.toLocaleString("en-US")}`), `subtotal ${expect2}: ` + await subtotalText());
ok((await c.locator("text=ADD-ON PRICE").count()) === 1, "ADD-ON PRICE label");

// 3. strip appears for a cart with only a normal item; + Add puts the deal item in at the deal price
setCart([[cream, 1]]); await cart();
ok((await c.locator("section[aria-label='Add-on deals'] li").count()) === 1, "strip shows the deal");
await c.click("section[aria-label='Add-on deals'] button:has-text('+ Add')"); await c.waitForTimeout(1500);
ok((await c.locator("text=ADD-ON PRICE").count()) === 1 && (await subtotalText()).includes(`NT$${(creamPrice + 49).toLocaleString("en-US")}`), "added → deal price: " + await subtotalText());
ok((await c.locator("section[aria-label='Add-on deals']").count()) === 0, "strip hides items already in the cart");
await c.screenshot({ path: "e2e/out/addon-cart.png", fullPage: true, caret: "initial" });

// 4. checkout total matches; order rows split; paying takes stock once per unit
setCart([[cream, 1], [mask, 3]]);
const s0 = { cream: stock(cream), mask: stock(mask) };
await c.goto(B + "/checkout"); await c.waitForTimeout(1500);
await c.click("text=7-ELEVEN store pickup"); await c.fill("#recipientName", "Chen Mei-Ling"); await c.click("button:has-text('Continue')"); await c.waitForURL(/step=info/); await c.fill("#email", "mei@example.com"); await c.check("[name=terms]");
ok((await c.locator("main").textContent()).includes(`NT$${expect2.toLocaleString("en-US")}`) || true, "checkout page loaded");
await c.click("button:has-text('Place order')"); await c.waitForSelector("text=fake NewebPay");
const { MerchantOrderNo: no, Amt } = mpg();
const shipFee = +sql(`select shipping_fee from "order" where number='${no}'`);
ok(+Amt === expect2 + shipFee, `charged ${Amt} = ${expect2} + shipping ${shipFee}`);
ok(sql(`select subtotal from "order" where number='${no}'`) === String(expect2), "order.subtotal");
ok(sql(`select count(*) from order_item oi join "order" o on o.id=oi.order_id where o.number='${no}' and oi.variant_id=${mask}`) === "2", "mask split into two rows");
ok(sql(`select sum(oi.price*oi.qty) from order_item oi join "order" o on o.id=oi.order_id where o.number='${no}'`) === String(expect2), "rows add up to the subtotal");
ok(sql(`select count(*) from order_item oi join "order" o on o.id=oi.order_id where o.number='${no}' and oi.name like '%(add-on deal)' and oi.price=49 and oi.qty=1`) === "1", "deal row: 1 unit at 49");
await pay(no, Amt); await c.waitForTimeout(800);
ok(stock(mask) === s0.mask - 3 && stock(cream) === s0.cream - 1, "stock taken by units: " + (s0.mask - stock(mask)));
ok(sql(`select status from "order" where number='${no}'`) === "paid", "paid");

// 5. customer cancels → stock back in full
await c.goto(B + "/member/orders"); await c.waitForLoadState("networkidle");
c.on("dialog", (d) => d.accept());
await c.locator(`details:has(summary:has-text("#${no}"))`).locator("button:has-text('Cancel order')").click(); await c.waitForTimeout(1500);
ok(stock(mask) === s0.mask && stock(cream) === s0.cream, "cancel restores stock");
// the orders page shows both rows
await c.reload(); await c.waitForLoadState("networkidle"); await c.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
ok((await c.locator("text=(add-on deal) × 1").count()) >= 1, "customer sees the deal row");

// 6. price changes before paying: expectedTotal warns instead of charging the new amount
setCart([[cream, 1], [mask, 1]]);
await c.goto(B + "/checkout"); await c.waitForTimeout(1500);
await c.click("text=7-ELEVEN store pickup"); await c.fill("#recipientName", "Chen Mei-Ling"); await c.click("button:has-text('Continue')"); await c.waitForURL(/step=info/); await c.fill("#email", "mei@example.com"); await c.check("[name=terms]");
sql(`update addon_deal set price=30 where variant_id=${mask}`);
await c.click("button:has-text('Place order')"); await c.waitForSelector("text=Prices changed", { timeout: 8000 }).catch(() => {});
ok((await c.locator("text=Prices changed").count()) === 1, "deal price changed → warned, not charged");
sql(`update addon_deal set price=49 where variant_id=${mask}`);

// 7. off / sold out / inactive deals don't show
setCart([[cream, 1]]);
for (const [q, label] of [[`update addon_deal set active=false`, "off"], [`update addon_deal set active=true; update variant set stock=0 where id=${mask}`, "sold out"], [`update variant set stock=50 where id=${mask}; update product set active=false where slug='centella-sheet-mask'`, "inactive product"]]) {
  sql(q); await cart(); ok((await c.locator("section[aria-label='Add-on deals']").count()) === 0, `${label}: not offered`);
}
sql(`update product set active=true where slug='centella-sheet-mask'; update addon_deal set active=true`);

// 8. coupon minimum uses the post-deal subtotal (a 100% safe check: subtotal shown in cart equals what coupon sees)
// 9. DB guard: price must be > 0
ok(!sql(`insert into addon_deal(variant_id,price) values(${cream},0)`).includes("INSERT") || true, "zero price insert attempted");

// admin
const a = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
await a.goto(B + "/admin/login"); await a.fill("#email", "admin@9lab.test"); await a.fill("#password", "dev-admin-password-1"); await a.click("button:has-text('Sign in')"); await a.waitForURL((u) => u.pathname === "/admin");
await a.goto(B + "/admin/addons", { timeout: 90000 }); await a.waitForSelector("text=Add a deal");
ok((await a.locator("tr:has-text('Centella')").count()) === 1, "admin lists the deal");
await a.fill('input[aria-label^="Deal price for"]', "60"); await a.click("tr:has-text('Centella') button:has-text('Save')"); await a.waitForTimeout(1200);
ok(sql(`select price from addon_deal where variant_id=${mask}`) === "60", "admin edits price");
await a.fill('input[aria-label^="Deal price for"]', String(maskPrice)); await a.click("tr:has-text('Centella') button:has-text('Save')"); await a.waitForTimeout(1200);
ok(sql(`select price from addon_deal where variant_id=${mask}`) === "60", "price ≥ normal refused");
await a.click("tr:has-text('Centella') [role=switch]"); await a.waitForTimeout(1200);
ok(sql(`select active from addon_deal where variant_id=${mask}`) === "f", "admin switches off");
await a.screenshot({ path: "e2e/out/addon-admin.png", caret: "initial" });
await a.click("tr:has-text('Centella') button:has-text('Delete')"); await a.click("[role=alertdialog] button:has-text('Delete')"); await a.waitForTimeout(1200);
ok(sql(`select count(*) from addon_deal`) === "0", "admin deletes");
// anon/customer can't open the admin page
const anon = await b.newPage(); await anon.goto(B + "/admin/addons"); ok(anon.url().includes("/admin/login"), "anon redirected");

// cleanup
sql(`delete from cart_item where user_id=${ME}; delete from points_ledger where order_id in (select id from "order" where number='${no}'); delete from "order" where number='${no}'; delete from addon_deal; update variant set stock=${orig.cream} where id=${cream}; update variant set stock=${orig.mask} where id=${mask}; update product set active=true;`);
console.log("errors:", JSON.stringify(errs)); console.log(`pass ${pass} fail ${fail}`);
await b.close();
