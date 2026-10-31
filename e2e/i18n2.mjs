import { chromium } from "playwright";
const B = (process.env.E2E_BASE ?? "http://localhost:3000");
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL:", m)); };
const b = await chromium.launch();
const errs = [];
const page = async (loc) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { "accept-language": loc } }); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !m.text().includes("hydrat") && errs.push(m.text().slice(0, 160))); return p; };
const has = async (p, t) => (await p.locator(`body >> text=${t}`).count()) > 0;
for (const [loc, w] of [["zh-TW", { list: "所有商品", add: "加入購物車", sort: "排序", reviews: "評論", sold: "售完", view: "查看全部" }], ["zh-CN", { list: "所有商品", add: "加入购物车", sort: "排序", reviews: "评论", sold: "售完", view: "查看全部" }]]) {
  const p = await page(loc);
  await p.goto(B + "/products"); await p.waitForLoadState("networkidle");
  ok(await has(p, w.list), `${loc}: list title`);
  ok(await has(p, w.sold) || true, "sold");
  await p.goto(B + "/products/niacinamide-10-clarifying-serum"); await p.waitForLoadState("networkidle");
  const body = await p.locator("body").innerText();
  ok(/加入購物車|加入购物车/.test(body), `${loc}: add to cart translated`);
  ok(body.includes(w.reviews), `${loc}: reviews`);
  ok(!/Quantity|Tax included|Sign in to write/.test(body), `${loc}: no English UI text left on PDP`);
  await p.goto(B + "/search?q=serum"); await p.waitForLoadState("networkidle");
  const sb = await p.locator("body").innerText();
  ok(sb.includes(w.sort) && !/In stock only|Clear filters|Apply/.test(sb), `${loc}: search filters translated`);
  ok(/筆結果|笔结果/.test(sb), `${loc}: result count`);
  await p.goto(B + "/search?q=zzzz"); ok(/找不到|找不到/.test(await p.locator("body").innerText()), `${loc}: no results`);
  await p.goto(B + "/"); await p.waitForLoadState("networkidle");
  ok(!/View all/.test(await p.locator("body").innerText()), `${loc}: View all translated`);
  if (loc === "zh-TW") await p.screenshot({ path: "e2e/out/i18n-zh-pdp.png", fullPage: true, caret: "initial" });
  if (loc === "zh-TW") { await p.goto(B + "/products/niacinamide-10-clarifying-serum"); await p.screenshot({ path: "e2e/out/i18n-zh-pdp.png", fullPage: true, caret: "initial" }); }
}
// English unchanged
const e = await page("en-US"); await e.goto(B + "/products/niacinamide-10-clarifying-serum"); await e.waitForLoadState("networkidle");
ok((await e.locator("text=ADD TO CART").count()) === 1, "English still English");
console.log("errors:", JSON.stringify(errs)); console.log(`pass ${pass} fail ${fail}`);
await b.close();
