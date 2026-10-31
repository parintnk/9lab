// Client review images: every user-side mobile screen, per language. Usage: node e2e/shots-client-mobile.mjs <outDir> [en|zh-Hant]
import { chromium } from "playwright";
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = "http://localhost:3000"; const O = process.argv[2]; const L = process.argv[3] ?? "en";
mkdirSync(`${O}/${L}`, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await ctx.addCookies([{ name: "lang", value: L, url: B }]);
const p = await ctx.newPage(); let n = 0; const done = [];
const shot = async (name, full = true) => { await p.addStyleTag({ content: `nextjs-portal{display:none!important}${full ? "header{position:static!important}" : ""}` }); await p.waitForTimeout(700); const f = `${String(++n).padStart(2, "0")}-${name}`; await p.screenshot({ path: `${O}/${L}/${f}.png`, fullPage: full }); done.push(f); };
const go = async (u) => { await p.goto(B + u, { timeout: 90000 }); await p.waitForTimeout(900); };
const step = async (label, fn) => { try { await fn(); } catch (e) { console.log("FAIL", label, String(e).split("\n")[0]); } };
const esc = async () => { await p.keyboard.press("Escape"); await p.waitForTimeout(300); };

// guest
await step("home-popup", async () => { await go("/"); await shot("home-welcome-popup", false); await esc(); });
await step("home", async () => { await go("/"); await esc(); await shot("home"); });
await step("drawer", async () => { await go("/"); await esc(); await p.click("[aria-label*='enu' i], [aria-label*='選單'], [aria-label*='选单']"); await shot("menu-drawer", false); await esc(); });
await step("search-overlay", async () => { await go("/"); await esc(); await p.click("[aria-label*='earch' i], [aria-label*='搜尋'], [aria-label*='搜索']"); await shot("search-overlay", false); await p.keyboard.type("cer"); await shot("search-typing", false); await esc(); });
await step("list", async () => { await go("/products"); await esc(); await shot("product-list"); });
await step("search", async () => { await go("/search?q=cream"); await esc(); await shot("search-results"); });
await step("pdp", async () => { await go("/products/ceramide-barrier-repair-cream"); await esc(); await shot("product-detail"); });
await step("login", async () => { await go("/login"); await esc(); await shot("sign-in", false); });
await step("signup", async () => { await go("/login"); await p.click("text=/Sign up|註冊|注册/").catch(() => {}); await shot("sign-up", false); });
for (const s of ["about", "shipping-returns", "faq"]) await step(s, async () => { await go("/pages/" + s); await shot("page-" + s); });
await step("cart-empty", async () => { await go("/cart"); await shot("cart-empty", false); });

// signed in
await go("/login?next=/member"); await p.fill("#phone", "0987 654 321"); await p.click("button:has-text('Continue'), button:has-text('繼續'), button:has-text('继续')"); await p.waitForSelector("#code"); await p.waitForTimeout(400);
await p.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await p.click("button:has-text('Verify'), button:has-text('驗證'), button:has-text('验证')");
await p.waitForURL("**/member", { timeout: 60000 }); await p.waitForTimeout(800); await esc();
await step("member", async () => { await shot("member-profile"); });
await step("account-menu", async () => { await p.click("[aria-label*='ccount' i], [aria-label*='會員'], [aria-label*='会员']"); await shot("account-menu", false); await esc(); });
for (const [s, name] of [["coupons", "my-coupon"], ["favorites", "my-favorite"], ["history", "browsing-history"], ["back-in-stock", "back-in-stock"], ["orders", "my-orders"]]) await step(s, async () => { await go("/member/" + s); await esc(); await shot(name); });
await step("add", async () => { await go("/products/ceramide-barrier-repair-cream"); await esc(); await p.click("text=/Add to cart|加入購物車|加入购物车/i"); await shot("mini-cart", false); await esc(); });
await step("cart", async () => { await go("/cart"); await shot("cart"); });
await step("checkout1", async () => { await go("/checkout"); await shot("checkout-1-shipping"); });
await step("checkout2", async () => {
  await p.click("text=/Home delivery|宅配/i"); await p.waitForTimeout(300);
  await p.fill("input[name=name]", "Chen Mei-Ling").catch(() => {});
  const sel = p.locator("select"); await sel.nth(0).selectOption({ index: 1 }); await p.waitForTimeout(300); await sel.nth(1).selectOption({ index: 1 });
  await p.fill("input[name=street]", "No. 1, Section 1, Zhongxiao E. Rd.").catch(() => {});
  await p.click("button:has-text('Continue'), button:has-text('繼續'), button:has-text('继续')"); await p.waitForTimeout(900);
  await shot("checkout-2-info-payment");
});
// order tracking needs a real order: place one (pending payment), shoot it, then remove it
await step("track", async () => {
  await p.click("button:has-text('Place order'), button:has-text('送出訂單'), button:has-text('送出订单'), button:has-text('Pay')").catch(() => {});
  await p.waitForTimeout(3000);
  const num = sql(`select o.number from "order" o join "user" u on u.id=o.user_id where u.phone_number='+886987654321' order by o.id desc limit 1`);
  if (num) { await go("/orders/" + num); await shot("order-tracking"); try { sql(`delete from "order" where number='${num}'`); } catch { console.log("order", num, "left in dev db"); } }
});
console.log(done.length, "shots in", `${O}/${L}`);
await b.close();
