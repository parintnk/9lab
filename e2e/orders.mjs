import { chromium } from "playwright";
import { execSync } from "node:child_process";
import { createCipheriv, createDecipheriv } from "node:crypto";
const W = process.cwd();
process.loadEnvFile(W + "/.env");
const { sha } = await import(W + "/src/lib/newebpay.ts");
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = (process.env.E2E_BASE ?? "http://localhost:3000"), K = process.env.NEWEBPAY_HASH_KEY, IV = process.env.NEWEBPAY_HASH_IV;
const ME = `(select id from "user" where phone_number='+886987654321')`;
const stock = (slug, v) => +sql(`select stock from variant v join product p on p.id=v.product_id where p.slug='${slug}' and v.name='${v}'`);
const check = (label, got, want) => console.log(`${got === want ? "PASS" : "FAIL"}  ${label}: ${got}${got === want ? "" : `  (wanted ${want})`}`);

sql(`delete from rate_limit; delete from sms_log where phone='+886987654321'; delete from admin_login_attempt; delete from admin_session;
     delete from cart_item where user_id=${ME}; delete from user_coupon where user_id=${ME}; delete from points_ledger where user_id=${ME};
     delete from "order" where user_id=${ME}`);
sql(`update variant set stock=100 where name='1 pc'; update variant set stock=20 where name='30 ml' and product_id=(select id from product where slug='ceramide-barrier-repair-cream'); update variant set stock=40 where name='30 ml' and product_id=(select id from product where slug='travel-cleanser')`);
const exe = process.env.HOME + "/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome";
const b = await chromium.launch();
const errs = [];
const watch = (p) => { p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !m.text().includes("Failed to load resource") && errs.push(m.text().slice(0, 200))); };

// ─── customer side ───────────────────────────────────────────────────────────────────────────────
const cctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const c = await cctx.newPage(); watch(c);
let gw = null;
await c.route("https://ccore.newebpay.com/**", (r) => { gw = new URLSearchParams(r.request().postData()); r.fulfill({ body: "<h1>fake NewebPay</h1>", contentType: "text/html" }); });
await c.goto(B + "/login"); await c.waitForLoadState("networkidle"); await c.waitForTimeout(500); await c.fill("#phone", "0987 654 321"); await c.click("text=Continue"); await c.waitForSelector("#code"); await c.waitForTimeout(300);
await c.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await c.click("text=Verify");
await c.waitForURL((u) => u.pathname !== "/login"); await c.waitForTimeout(500);

const mpg = () => { const d = createDecipheriv("aes-256-cbc", K, IV); return Object.fromEntries(new URLSearchParams(d.update(gw.get("TradeInfo"), "hex", "utf8") + d.final("utf8"))); };
const seal = (o) => { const ci = createCipheriv("aes-256-cbc", K, IV); const t = ci.update(JSON.stringify(o), "utf8", "hex") + ci.final("hex"); return { TradeInfo: t, TradeSha: sha(t), Status: o.Status }; };
const pay = (number, amt) => fetch(B + "/api/newebpay/notify", { method: "POST", body: new URLSearchParams(seal({ Status: "SUCCESS", Message: "ok", Result: { MerchantID: process.env.NEWEBPAY_MERCHANT_ID, Amt: amt, TradeNo: "T" + number, MerchantOrderNo: number, PaymentType: "CREDIT", StoreCode: "135624", StoreName: "Zhongxiao", StoreAddr: "Taipei", CVSCOMName: "Chen", CVSCOMPhone: "0987654321" } })) });
const cartAdd = async (slug, label) => { await c.goto(`${B}/products/${slug}`); await c.click(`button:has-text('${label}')`); await c.click("text=ADD TO CART"); await c.click("[aria-label=Close]"); await c.waitForTimeout(700); };
async function place(items, coupon) {
  sql(`delete from cart_item where user_id=${ME}`);
  for (const [s, l] of items) await cartAdd(s, l);
  await c.goto(B + "/cart"); await c.evaluate(() => localStorage.removeItem("9lab:coupon")); await c.reload(); await c.waitForSelector("text=Subtotal");
  if (coupon) { await c.fill("[aria-label='Discount code']", coupon); await c.click("button:has-text('Apply')"); await c.waitForSelector(`text=${coupon}`); await c.waitForTimeout(500); }
  await c.goto(B + "/checkout"); await c.waitForTimeout(1200);
  await c.click("text=7-ELEVEN store pickup"); await c.fill("#recipientName", "Chen Mei-Ling"); await c.click("button:has-text('Continue')"); await c.waitForURL(/step=info/); await c.fill("#email", "mei@example.com"); await c.check("[name=terms]");
  await c.click("button:has-text('Place order')"); await c.waitForSelector("text=fake NewebPay");
  return { number: mpg().MerchantOrderNo, amt: +mpg().Amt };
}

const cream = ["ceramide-barrier-repair-cream", "30 ml"], mask = ["centella-sheet-mask", "1 pc"], cleanser = ["travel-cleanser", "30 ml"];
const s0 = { mask: stock(...mask), cream: stock(...cream), cleanser: stock(...cleanser) };
console.log("baseline stock:", JSON.stringify(s0));

// O1: paid, with the free-gift coupon (so a coupon, a gift line, stock and points are all in play)
const o1 = await place([cream, mask], "GIFTMASK"); await pay(o1.number, o1.amt);
check("O1 paid: mask stock (bought 1 + gift 1)", stock(...mask), s0.mask - 2);
check("O1 points earned", +sql(`select coalesce(sum(delta),0) from points_ledger where user_id=${ME}`), 10);
check("O1 coupon consumed", sql(`select used_at is not null from user_coupon uc join coupon c on c.id=uc.coupon_id where c.code='GIFTMASK' and user_id=${ME}`), "t");
// O2: left unpaid (reserves WELCOME100)
const o2 = await place([cream, mask], "WELCOME100");
check("O2 pending: coupon reserved, not used", sql(`select order_id is not null and used_at is null from user_coupon uc join coupon c on c.id=uc.coupon_id where c.code='WELCOME100' and user_id=${ME}`), "t");
// O3: plain paid order (shipping tests)
const o3 = await place([cleanser], null); await pay(o3.number, o3.amt);
console.log("orders:", o1.number, o2.number, o3.number);

// ─── admin side ──────────────────────────────────────────────────────────────────────────────────
const actx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const a = await actx.newPage(); watch(a);
const adm = await actx.newPage(); watch(adm); // second tab: a stale view of the same order
await a.goto(B + "/admin/orders"); check("anonymous /admin/orders redirects to login", new URL(a.url()).pathname, "/admin/login");
await cctx.pages()[0].goto(B + "/admin/orders"); check("signed-in CUSTOMER can't open /admin/orders", new URL(cctx.pages()[0].url()).pathname, "/admin/login");
await a.fill("#email", "admin@9lab.test"); await a.fill("#password", "dev-admin-password-1"); await a.click("button:has-text('Sign in')"); await a.waitForURL((u) => u.pathname === "/admin");

// list: tab counts vs SQL
await a.goto(B + "/admin/orders", { timeout: 90000 }); await a.waitForSelector("[role=tab]");
const tabs = Object.fromEntries((await a.locator("[role=tab]").allTextContents()).map((t) => { const m = t.match(/^(.*?)(\d+)$/); return [m[1], +m[2]]; }));
const cnt = (w) => +sql(`select count(*) from "order" where ${w}`);
check("tab All", tabs["All"], cnt("true")); check("tab To ship", tabs["To ship"], cnt("status in ('paid','preparing')"));
check("tab Awaiting payment", tabs["Awaiting payment"], cnt("status='pending_payment'")); check("tab Refunds needed", tabs["Refunds needed"], 0);
const search = async (q) => { await a.goto(B + "/admin/orders?q=" + encodeURIComponent(q)); await a.waitForSelector("h1:has-text('Orders')"); return a.locator("tbody tr").count(); };
check("search by order number", await search(o1.number), 1);
check("search by local phone 0987 654 321", await search("0987 654 321"), cnt("phone='+886987654321' or recipient_phone='+886987654321'"));
check("search by name", await search("demo recipient 29"), 1);
check("search '%' matches literally (nothing), not everything", await search("%"), 0);
check("search '_' matches literally (nothing)", await search("_"), 0);
check("search with SQL-ish text is harmless", await search("'; drop table \"order\"; --"), 0);
check("pagination: page 2 of all orders", (await a.goto(B + "/admin/orders?page=2"), await a.locator("tbody tr").count()), 20);
await a.goto(B + "/admin/orders?status=to_ship"); await a.screenshot({ caret: "initial", path: "e2e/out/orders-list.png", fullPage: true });

// detail + status moves
await a.goto(B + "/admin/orders/" + o3.number); await a.waitForSelector("text=Manage");
await a.click("button:has-text('Preparing')"); await a.waitForSelector("text=Marked as preparing");
check("O3 status after 'Preparing'", sql(`select status from "order" where number='${o3.number}'`), "preparing");
await adm.goto(B + "/admin/orders/" + o3.number); await adm.waitForSelector("text=Manage");   // tab B opens while O3 is 'preparing'
await a.fill("#tracking", "7-11 AB123456"); await a.click("button:has-text('Save'):near(#tracking)"); await a.waitForSelector("text=Tracking number saved");
await a.click("button:has-text('Arrived')"); await a.waitForSelector("text=Marked as arrived");
check("O3 status (jumped ahead, skipping 'In transit')", sql(`select status from "order" where number='${o3.number}'`), "arrived");
check("O3 tracking saved", sql(`select logistics_no from "order" where number='${o3.number}'`), "7-11 AB123456");
// tab B is stale: it still offers 'In transit' and 'Cancel order'. The SERVER must refuse both.
await adm.click("button:has-text('In transit')"); await adm.waitForSelector("text=Couldn't do that");
console.log("      stale tab, move back →", (await adm.locator("[data-slot=toast], [role=alert], [role=status]").allTextContents()).join(" | ").replace(/\s+/g, " ").slice(0, 160));
check("O3 still 'arrived' after the refused move backwards", sql(`select status from "order" where number='${o3.number}'`), "arrived");
await adm.click("button:has-text('Cancel order')"); await adm.click("[role=alertdialog] button:has-text('Cancel order')"); await adm.waitForTimeout(1200);
check("shipped order can't be cancelled (server refused)", sql(`select status from "order" where number='${o3.number}'`), "arrived");
check("stock of O3 item untouched", stock(...cleanser), s0.cleanser - 1);
await a.reload(); await a.waitForSelector("text=Manage"); check("fresh page hides Cancel for shipped order", await a.locator("button:has-text('Cancel order')").count(), 0);
// customer sees tracking number
await cctx.pages()[0].goto(B + "/member/orders"); check("customer sees the tracking number", (await cctx.pages()[0].textContent("main")).includes("7-11 AB123456"), true);
await a.setViewportSize({ width: 1440, height: 900 }); await a.screenshot({ caret: "initial", path: "e2e/out/order-detail.png", fullPage: true });

// cancel paid O1: stock + points + coupon back, refund flagged
await a.goto(B + "/admin/orders/" + o1.number); await a.waitForSelector("text=Manage");
await a.click("button:has-text('Cancel order')"); await a.screenshot({ caret: "initial", path: "e2e/out/order-cancel-dialog.png" });
await a.click("[role=alertdialog] button:has-text('Cancel order')"); await a.waitForSelector("text=Order cancelled");
check("O1 status", sql(`select status from "order" where number='${o1.number}'`), "cancelled");
check("O1 stock restored (gift included)", stock(...mask), s0.mask);
check("O1 net points (this order only: +10 then −10)", +sql(`select coalesce(sum(delta),0) from points_ledger where order_id=(select id from "order" where number='${o1.number}')`), 0);
check("O1 coupon usable again", sql(`select used_at is null and order_id is null from user_coupon uc join coupon c on c.id=uc.coupon_id where c.code='GIFTMASK' and user_id=${ME}`), "t");
check("O1 refund flag", sql(`select refund_status from "order" where number='${o1.number}'`), "needed");
await a.waitForSelector("text=Refund NT$1,130 to the customer");
await adm.goto(B + "/admin/orders/" + o1.number); await adm.waitForSelector("text=Manage");
await adm.goto(B + "/admin"); await adm.waitForSelector("text=Revenue over time"); check("dashboard shows refunds alert", await adm.locator("text=1 refund is waiting").count(), 1);
check("sidebar badge = orders to ship", (await adm.locator("[data-sidebar=menu-badge]").first().textContent()).trim(), sql(`select count(*) from "order" where status in ('paid','preparing')`));
await adm.screenshot({ caret: "initial", path: "e2e/out/dash-refund.png" });
// cancel again from a stale view → refused, stock not restored twice
await a.reload(); await a.waitForSelector("text=Manage"); check("fresh O1 page offers no cancel", await a.locator("button:has-text('Cancel order')").count(), 0);
await a.click("button:has-text('Mark refund done')"); await a.waitForSelector("text=Refund marked as done");
check("O1 refund done", sql(`select refund_status from "order" where number='${o1.number}'`), "done");
await adm.goto(B + "/admin"); await adm.waitForSelector("text=Revenue over time"); check("refunds alert gone", await adm.locator("text=refund is waiting").count(), 0);

// O2: cancel the unpaid order, then the customer pays it late (ATM)
await a.goto(B + "/admin/orders/" + o2.number); await a.waitForSelector("text=Manage");
await a.click("button:has-text('Cancel order')"); await a.click("[role=alertdialog] button:has-text('Cancel order')"); await a.waitForSelector("text=Order cancelled");
check("O2 (unpaid) cancelled, no refund flag", sql(`select status||'/'||coalesce(refund_status,'-') from "order" where number='${o2.number}'`), "cancelled/-");
check("O2 coupon released", sql(`select order_id is null and used_at is null from user_coupon uc join coupon c on c.id=uc.coupon_id where c.code='WELCOME100' and user_id=${ME}`), "t");
const stockBefore = stock(...mask), pointsBefore = +sql(`select coalesce(sum(delta),0) from points_ledger where user_id=${ME}`);
check("late payment accepted by NewebPay callback (200)", (await pay(o2.number, o2.amt)).status, 200);
check("O2 stays cancelled but flags a refund", sql(`select status||'/'||refund_status||'/'||(paid_at is not null)::text from "order" where number='${o2.number}'`), "cancelled/needed/true");
check("O2 late payment: stock untouched", stock(...mask), stockBefore);
check("O2 late payment: no points", +sql(`select coalesce(sum(delta),0) from points_ledger where user_id=${ME}`), pointsBefore);
check("O2 note explains it", sql(`select admin_note like 'Paid NT$%after the order was cancelled%' from "order" where number='${o2.number}'`), "t");
await a.goto(B + "/admin/orders?status=refund"); await a.waitForSelector("tbody tr"); check("Refunds tab lists O2", await a.locator(`tbody tr:has-text('${o2.number}')`).count(), 1);
await a.setViewportSize({ width: 390, height: 844 }); await a.goto(B + "/admin/orders"); await a.waitForSelector("tbody tr"); await a.screenshot({ caret: "initial", path: "e2e/out/orders-mobile.png", fullPage: true });
console.log("browser errors:", errs);
await b.close();
sql(`delete from user_coupon where user_id=${ME}`);
