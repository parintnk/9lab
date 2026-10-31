import { chromium } from "playwright";
import { execSync } from "node:child_process";
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = (process.env.E2E_BASE ?? "http://localhost:3000");
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL:", m)); };
const b = await chromium.launch(); const errs = [];
const ENGLISH = /Track my order|Deliver to|Ask about an order|Hi, |Gold member|Member ·|Unclaimed|Day\b|Month\b|Year\b|Profile|Orders\b|My coupon|Browsing history|Back in stock|Request a return|Cancel order|Tracking no|Shipping\b|Total\b|Unclaimed|Claimed|History|No coupons|Redeem|Enter coupon|Add all to cart|Shop now|Last name|First name|Birthday|Gender|Save changes|Sign out|Nothing viewed|Order cancelled|Return requested|Check payment status|Awaiting payment|In transit/;
for (const [loc, hit] of [["zh-TW", /個人資料|訂單/], ["zh-CN", /个人资料|订单/]]) {
  sql("delete from sms_log; delete from rate_limit;");
  const c = await b.newContext({ viewport: { width: 390, height: 900 }, extraHTTPHeaders: { "accept-language": loc } }); const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !m.text().includes("hydrat") && errs.push(m.text().slice(0, 160)));
  await p.goto(B + "/login"); await p.waitForLoadState("networkidle"); await p.waitForTimeout(400);
  await p.fill("#phone", "0987 654 321"); await p.click("main form button"); await p.waitForSelector("#code"); await p.waitForTimeout(300);
  await p.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await p.keyboard.press("Enter");
  await p.waitForURL((u) => !u.pathname.startsWith("/login"));
  const me = sql(`select id from "user" where phone_number='+886987654321'`);
  const v = sql("select id from variant where product_id=1 order by id limit 1");
  sql(`delete from points_ledger where order_id in (select id from "order" where number like '9LI18%'); delete from "order" where number like '9LI18%';`);
  const mk = (n, st, extra = "") => sql(`insert into "order"(number,user_id,phone,email,status,shipping,recipient_name,recipient_phone,subtotal,shipping_fee,total,paid_at ${extra ? ",refund_status" : ""}) values('${n}','${me}','+886987654321','a@b.co','${st}','home','T','+886987654321',500,60,560,now() ${extra ? `,'${extra}'` : ""}); insert into order_item(order_id,variant_id,name,price,qty) select id,${v},'Test item',250,2 from "order" where number='${n}';`);
  mk("9LI18PAID", "paid"); mk("9LI18ARR", "arrived"); mk("9LI18CAN", "cancelled", "needed");
  sql(`update variant set stock=5 where id=${v}`);
  for (const [name, url] of [["profile", "/member"], ["favorites", "/member/favorites"], ["history", "/member/history"], ["back", "/member/back-in-stock"], ["coupons", "/member/coupons"], ["orders", "/member/orders"]]) {
    await p.goto(B + url); await p.waitForLoadState("networkidle"); await p.waitForTimeout(700);
    await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
    const body = await p.locator("body").innerText();
    const m = body.match(ENGLISH);
    ok(!m, `${loc} ${name}: English UI left: ${m ? m[0] : ""}`);
    if (name === "orders" && loc === "zh-TW") await p.screenshot({ path: "e2e/out/i18n-zh-orders.png", fullPage: true, caret: "initial" });
  }
  await p.goto(B + "/member"); ok(hit.test(await p.locator("body").innerText()), `${loc}: member tabs translated`);
  const ordersBody = (await (async () => { await p.goto(B + "/member/orders"); await p.waitForLoadState("networkidle"); await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true))); return p.locator("body").innerText(); })());
  ok(/取消訂單|取消订单/.test(ordersBody) && /申請退貨|申请退货/.test(ordersBody), `${loc}: cancel + return actions translated`);
  // forged cancel in the language: refusal message translated
  sql(`delete from points_ledger where order_id in (select id from "order" where number like '9LI18%'); delete from "order" where number like '9LI18%';`);
  await c.close();
}
console.log("errors:", JSON.stringify(errs)); console.log(`pass ${pass} fail ${fail}`);
await b.close();
