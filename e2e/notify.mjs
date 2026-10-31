import { chromium } from "playwright";
import { execSync } from "node:child_process";
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = "http://localhost:3000";
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL:", m)); };
sql("delete from sms_log; delete from rate_limit;");
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 900 } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !m.text().includes("hydrat") && errs.push(m.text()));
const go = async (u) => { await p.goto(B + u); await p.waitForLoadState("networkidle"); };
const SOLD = "/products/vitamin-c-brightening-serum";
const stock0 = sql("select string_agg(id||':'||stock, ',' order by id) from variant where product_id=3");
const cleanup = () => sql(`delete from stock_alert; delete from review where user_id='e2e-nf-1'; delete from "user" where id='e2e-nf-1'; update variant set stock=0 where product_id=3;`);

// anon: link to login, no button
await go(SOLD);
ok((await p.locator("a:has-text('NOTIFY ME')").count()) === 1 && (await p.locator("button:has-text('ADD TO CART')").count()) === 0, "anon sees Notify me link, no Add to cart");

await p.goto(B + "/login"); await p.waitForLoadState("networkidle");
await p.fill("#phone", "0987 654 321"); await p.click("text=Continue"); await p.waitForSelector("#code"); await p.waitForTimeout(300);
await p.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await p.click("text=Verify");
await p.waitForURL((u) => !u.pathname.startsWith("/login"));
const uid = sql(`select id from "user" where phone_number='+886987654321'`);
sql(`delete from stock_alert where user_id='${uid}'`);
const nvar = sql("select count(*) from variant where product_id=3 and active");

// in-stock product has no Notify me; forged subscribe to it is refused
await go("/products/ceramide-barrier-repair-cream"); ok((await p.locator("button:has-text('NOTIFY ME')").count()) === 0, "in-stock product: no Notify me");
await go(SOLD);
await p.route("**/products/**", async (route) => { const r = route.request(); const body = r.postData() ?? ""; if (r.method() === "POST" && r.headers()["next-action"] && body.includes("[3,true]")) return route.continue({ postData: body.replace("[3,true]", "[1,true]") }); return route.continue(); });
await p.click("button:has-text('NOTIFY ME')"); await p.waitForTimeout(1200);
ok(sql(`select count(*) from stock_alert where user_id='${uid}'`) === "0", "forged subscribe to an in-stock product refused");
ok((await p.locator("[role=alert]").first().textContent().catch(() => ""))?.includes("in stock"), "refusal shown");
await p.unroute("**/products/**");

await p.click("button:has-text('NOTIFY ME')"); await p.waitForSelector("text=Stop notifying me");
ok(sql(`select count(*) from stock_alert where user_id='${uid}'`) === nvar, "one row per variant: " + nvar);
ok(sql(`select distinct channel from stock_alert where user_id='${uid}'`) === "app", "channel app");
await p.click("button:has-text('NOTIFY ME')").catch(() => {});
await go("/member/back-in-stock"); await p.waitForSelector("main ul li");
ok((await p.locator("main ul li").count()) === 1 && (await p.locator("text=BACK!").count()) === 0 && (await p.locator("text=Sold out").count()) === 1, "tab lists it, not back yet");
// restock → BACK! and the buy box returns
sql("update variant set stock=5 where product_id=3 and id=(select min(id) from variant where product_id=3)");
await go("/member/back-in-stock"); ok((await p.locator("text=BACK!").count()) === 1, "BACK! after restock");
await go(SOLD); ok((await p.locator("button:has-text('ADD TO CART')").count()) === 1 && (await p.locator("button:has-text('NOTIFY ME')").count()) === 0, "restocked → buy box");
sql("update variant set stock=0 where product_id=3");
await go(SOLD); await p.click("text=Stop notifying me"); await p.waitForSelector("button:has-text('NOTIFY ME')");
ok(sql(`select count(*) from stock_alert where user_id='${uid}'`) === "0", "unsubscribed");
await go("/member/back-in-stock"); ok((await p.locator("text=Nothing here yet").count()) === 1, "tab empty again");

// stars on cards
sql(`insert into "user"(id,name,email,first_name) values('e2e-nf-1','n','e2e-nf-1@x.co','Fan'); insert into review(product_id,user_id,rating,body) values(1,'e2e-nf-1',4,'E2E star card'), (2,'e2e-nf-1',5,'E2E star card');`);
await go("/products");
const card = (n) => p.locator(`main ul li:has-text("${n}")`).first();
ok((await card("Ceramide").locator("text=★ 4.0").count()) === 1 && (await card("Ceramide").locator("text=(1)").count()) === 1, "card shows ★ 4.0 (1)");
ok((await card("Niacinamide").locator("text=★ 5.0").count()) === 1, "second card ★ 5.0");
ok((await card("Centella").locator("text=★").count()) === 0, "no reviews → no stars");
sql("update review set hidden=true where user_id='e2e-nf-1' and product_id=1"); await go("/products");
ok((await card("Ceramide").locator("text=★").count()) === 0, "hidden review not counted on card");
await go("/search?q=serum"); ok((await p.locator("main ul li:has-text('★ 5.0')").count()) === 1, "stars on search results too");
await p.screenshot({ path: "e2e/out/cards-stars.png", caret: "initial" });
await go(SOLD); await p.screenshot({ path: "e2e/out/notify.png", fullPage: true, caret: "initial" });

cleanup(); sql(`update variant set stock=${stock0.split(",").find((x) => x.endsWith(":0")) ? 0 : 0} where product_id=3`);
console.log("stock3", sql("select string_agg(id||':'||stock, ',') from variant where product_id=3"), "was", stock0);
console.log("errors:", JSON.stringify(errs)); console.log(`pass ${pass} fail ${fail}`);
await b.close();
