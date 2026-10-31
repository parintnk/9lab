import { chromium } from "playwright";
import { execSync } from "node:child_process";
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = "http://localhost:3000";
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL:", m)); };
sql("delete from sms_log; delete from rate_limit;");
const b = await chromium.launch(); const errs = [];
for (const [loc, tag] of [["zh-TW", "繁"], ["zh-CN", "简"]]) {
  const c = await b.newContext({ viewport: { width: 390, height: 900 }, extraHTTPHeaders: { "accept-language": loc } }); const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !m.text().includes("hydrat") && !m.text().includes("Failed to load") && errs.push(m.text().slice(0, 160)));
  sql("delete from sms_log; delete from rate_limit;"); await p.goto(B + "/login"); await p.waitForLoadState("networkidle"); await p.waitForTimeout(400);
  await p.fill("#phone", "0987 654 321"); await p.click("main form button");  await p.waitForSelector("#code"); await p.waitForTimeout(300);
  await p.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await p.keyboard.press("Enter");
  await p.waitForURL((u) => !u.pathname.startsWith("/login"));
  const me = sql(`select id from "user" where phone_number='+886987654321'`);
  const v = (slug, n) => sql(`select v.id from variant v join product p on p.id=v.product_id where p.slug='${slug}' and v.name='${n}'`);
  sql(`delete from cart_item where user_id='${me}'; insert into cart_item(user_id,variant_id,qty) values('${me}',${v("ceramide-barrier-repair-cream", "30 ml")},1);`);
  await p.goto(B + "/cart"); await p.waitForLoadState("networkidle"); await p.waitForTimeout(800);
  let body = await p.locator("body").innerText();
  ok(/購物車（1）|购物车（1）/.test(body), `${loc}: cart title`);
  ok(!/Subtotal|Go to payment|Keep shopping|REWARDS|Discount code|Remove\b/.test(body), `${loc}: no English UI left in cart: ` + (body.match(/Subtotal|Go to payment|Keep shopping|REWARDS|Discount code|Remove\b/) || [""])[0]);
  await p.goto(B + "/checkout"); await p.waitForLoadState("networkidle"); await p.waitForTimeout(1000);
  body = await p.locator("body").innerText();
  const left = body.match(/SHIPPING METHOD|RECIPIENT|CONTACT|E-INVOICE|PAYMENT|ORDER SUMMARY|PURCHASE NOTICE|Place order|Credit card|Member carrier|Back to cart|Subtotal|Recipient/);
  ok(!left, `${loc}: no English UI left at checkout: ` + (left ? left[0] : ""));
  ok(/送出訂單|提交订单|送出订单|提交訂單/.test(body), `${loc}: place order button`);
  const terms = await p.locator("label:has(input[name=terms])").innerText();
  ok(/服務條款|服务条款/.test(terms) && /隱私權政策|隐私权政策|隱私政策|隐私政策/.test(terms), `${loc}: terms sentence: ${terms}`);
  // validation error shown in the language
  await p.fill("#recipientName", "Chen Mei-Ling"); await p.fill("#email", "mei@example.com"); await p.locator("input[name=terms]").check({ force: true });
  if (loc === "zh-TW") await p.screenshot({ path: "e2e/out/i18n-zh-checkout.png", fullPage: true, caret: "initial" });
  sql(`delete from cart_item where user_id='${me}'`);
  await p.goto(B + "/cart"); await p.waitForLoadState("networkidle"); await p.waitForTimeout(600);
  ok(/購物車是空的|购物车是空的|購物車內沒有|購物車空空|购物车空空|购物车内没有|購物車目前|购物车目前|購物車還是空|空的/.test(await p.locator("body").innerText()), `${loc}: empty cart message`);
  await c.close();
}
console.log("errors:", JSON.stringify(errs)); console.log(`pass ${pass} fail ${fail}`);
await b.close();
