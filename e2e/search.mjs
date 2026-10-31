import { chromium } from "playwright";
import { execSync } from "node:child_process";
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = (process.env.E2E_BASE ?? "http://localhost:3000");
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL:", m)); };
const names = async (p) => (await p.locator("main ul li span.text-pretty").allTextContents());

sql("delete from setting where key='popular'; delete from admin_login_attempt; delete from admin_session; delete from rate_limit;");
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 900 } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
const go = async (u) => { await p.goto(B + u); await p.waitForLoadState("networkidle"); };

// results: name, description, category name
await go("/search?q=serum");
let n = await names(p);
ok(n.length === 2 && n.every((x) => /serum/i.test(x)), "serum finds the 2 serums: " + n);
ok((await p.textContent("h1")).includes("Results for “serum”") && (await p.textContent("main > p")).includes("2 results"), "header + count");
await go("/search?q=cleanser"); ok((await names(p)).length === 1, "category/name match");
await go("/search?q=MASK"); ok((await names(p)).length === 1, "case-insensitive");
// wildcards are literal
for (const q of ["%%", "_", "\\"]) { await go("/search?q=" + encodeURIComponent(q)); ok((await p.locator("text=No results").count()) === 1, `wildcard ${q} matches nothing`); }
await go("/search?q=zzzz"); ok((await p.locator("text=No results for “zzzz”").count()) === 1 && (await p.locator("text=Browse all products").count()) === 1, "no-results page");
// filters + sort
await go("/search?sort=price_asc"); n = await names(p); ok(n.length === 6 && n[0].includes("Sheet Mask") && n[5].includes("Vitamin C"), "price asc: " + n);
await go("/search?sort=price_desc"); n = await names(p); ok(n[0].includes("Vitamin C") && n[5].includes("Sheet Mask"), "price desc");
await go("/search?sort=newest"); n = await names(p); ok(n[0].includes("Lip") && n[5].includes("Ceramide"), "newest");
await go("/search?min=200&max=900&sort=price_asc"); n = await names(p); ok(n.length === 2 && n[0].includes("Lip") && n[1].includes("Niacinamide"), "price range: " + n);
await go("/search?stock=1"); n = await names(p); ok(n.length === 5 && !n.some((x) => x.includes("Vitamin C")), "in stock only hides sold out");
await go("/search?category=serum"); n = await names(p); ok(n.length === 2, "category filter: " + n);
await go("/search?category=nope"); ok((await names(p)).length === 0, "unknown category = no results");
await go("/search?min=abc&sort=bogus&stock=zz"); ok((await names(p)).length === 6, "garbage params ignored");
// best selling: put a counted order for Centella (product 4)
const uid = sql(`select id from "user" limit 1`);
const v4 = sql("select id from variant where product_id=4 limit 1");
sql(`delete from "order" where number='9LSRCH1'; insert into "order"(number,user_id,phone,email,status,shipping,recipient_name,recipient_phone,subtotal,shipping_fee,total,paid_at) values('9LSRCH1','${uid}','+886987654321','a@b.co','paid','home','T','+886987654321',90,60,150,now()); insert into order_item(order_id,variant_id,name,price,qty) select id,${v4},'x',90,5 from "order" where number='9LSRCH1';`);
await go("/search?sort=best"); ok((await names(p))[0].includes("Sheet Mask"), "best selling first");
sql(`delete from "order" where number='9LSRCH1'`);
// inactive product hidden
sql("update product set active=false where id=5"); await go("/search?q=cleanser"); ok((await names(p)).length === 0, "inactive hidden"); sql("update product set active=true where id=5");

// suggest API
const sg = async (q) => (await p.request.get(B + "/api/search/suggest?q=" + encodeURIComponent(q))).json();
ok((await sg("s")).length === 0, "suggest needs 2 chars");
ok((await sg("se")).length >= 1, "suggest 2 chars works");
ok((await sg("e")).length === 0 && (await sg("a".repeat(500))).length === 0, "suggest long/short safe");
ok((await sg("%%")).length === 0, "suggest wildcard literal");
const all = await sg("er"); ok(all.length <= 5, "suggest max 5");

// overlay
await go("/"); await p.keyboard.press("Escape"); // the welcome popup
await p.click("button[aria-label=Search]");
ok((await p.locator("text=Popular searches").count()) === 0, "no popular section while empty");
await p.keyboard.press("Escape"); ok((await p.locator("[role=dialog][aria-label=Search]").count()) === 0, "Esc closes");

// admin sets popular
const a = await (await b.newContext()).newPage();
await a.goto(B + "/admin/login"); await a.fill("#email", "admin@9lab.test"); await a.fill("#password", "dev-admin-password-1"); await a.click("button:has-text('Sign in')"); await a.waitForURL((u) => u.pathname === "/admin");
await a.goto(B + "/admin/content", { timeout: 90000 }); await a.waitForSelector("text=Popular searches");
await a.fill('textarea[aria-label="Popular searches"]', "serum\n sunscreen \nserum\n<b>x</b>"); await a.click("text=Save popular searches"); await a.waitForTimeout(1000);
const pv = sql("select value::text from setting where key='popular'"); console.log(pv); ok(pv === '{"items": ["serum", "sunscreen", "<b>x</b>"]}', "saved + de-duplicated");
await go("/"); await p.keyboard.press("Escape"); await p.click("button[aria-label=Search]");
ok((await p.locator("text=Popular searches").count()) === 1 && (await p.locator("button:has-text('sunscreen')").count()) === 1, "overlay shows popular");
ok((await p.locator("button:has-text('<b>x</b>')").count()) === 1 && (await p.locator("dialog b, [role=dialog] b").count()) === 0, "html shown as text");
await p.fill("input[type=search]", "ser"); await p.waitForSelector("[role=dialog] a[href^='/products/']");
console.log("sugg", await p.locator("[role=dialog] a[href^=\"/products/\"]").allTextContents()); ok((await p.locator("[role=dialog] a[href^=\"/products/\"]").count()) === 3, "suggestions after typing (ser matches Cleanser too)");
await p.fill("input[type=search]", "serum"); await p.keyboard.press("Enter"); await p.waitForURL(/\/search\?q=serum/);
ok((await p.locator("[role=dialog]").count()) === 0, "overlay closed after Enter");
await p.screenshot({ path: "e2e/out/search-results.png", caret: "initial" });
await p.click("button[aria-label=Search]"); await p.screenshot({ path: "e2e/out/search-overlay.png", caret: "initial" });
await p.keyboard.press("Escape");
// no-results shows popular
await go("/search?q=zzzz"); ok((await p.locator("a:has-text('sunscreen')").count()) === 1, "no-results shows popular");
// non-admin can't save popular: forged call from a customer/anon context
const anon = await b.newPage(); await anon.goto(B + "/admin/content"); ok(anon.url().includes("/admin/login"), "anon redirected from admin content");
sql("delete from setting where key='popular'");
console.log("errors:", JSON.stringify(errs)); console.log(`pass ${pass} fail ${fail}`);
await b.close();
