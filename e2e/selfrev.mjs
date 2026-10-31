import { chromium } from "playwright";
import { execSync } from "node:child_process";
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = (process.env.E2E_BASE ?? "http://localhost:3000");
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL:", m)); };
sql("delete from sms_log; delete from rate_limit;");
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 900 } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !m.text().includes("hydrat") && errs.push(m.text()));
await p.goto(B + "/login"); await p.waitForLoadState("networkidle");
await p.fill("#phone", "0987 654 321"); await p.click("text=Continue"); await p.waitForSelector("#code"); await p.waitForTimeout(300);
await p.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await p.click("text=Verify");
await p.waitForURL((u) => !u.pathname.startsWith("/login"));
const uid = sql(`select id from "user" where phone_number='+886987654321'`);
const v1 = sql("select id from variant where product_id=1 order by id limit 1");
const cleanup = () => sql(`delete from review where user_id='${uid}' or user_id like 'e2e-sr-%'; delete from "user" where id like 'e2e-sr-%'; delete from points_ledger where order_id in (select id from "order" where number like '9LSR%'); delete from "order" where number like '9LSR%';`);
cleanup();
sql(`insert into "order"(number,user_id,phone,email,status,shipping,recipient_name,recipient_phone,subtotal,shipping_fee,total,paid_at) values('9LSRPAID','${uid}','+886987654321','a@b.co','paid','home','T','+886987654321',500,60,560,now()); insert into order_item(order_id,variant_id,name,price,qty) select id,${v1},'x',250,1 from "order" where number='9LSRPAID';`);
sql(`insert into "user"(id,name,email,first_name) values('e2e-sr-1','n','e2e-sr-1@x.co','Other'); insert into review(product_id,user_id,rating,body) values(1,'e2e-sr-1',2,'E2E someone elses review');`);
const P = "/products/ceramide-barrier-repair-cream";
const go = async (u) => { await p.goto(B + u); await p.waitForLoadState("networkidle"); };

// write → edit → delete
await go(P); await p.locator("button:has-text('Write a review')").click();
await p.locator("button[aria-label='3 stars']").click(); await p.locator("textarea[name=body]").fill("E2E first version"); await p.click("button:has-text('Submit review')");
await p.waitForSelector("button:has-text('Edit your review')");
ok(sql(`select rating||body from review where user_id='${uid}'`) === "3E2E first version", "created");
await p.locator("button:has-text('Edit your review')").click();
ok((await p.locator("textarea[name=body]").inputValue()) === "E2E first version" && (await p.locator("button[aria-label='3 stars'][aria-checked=true]").count()) === 1, "edit form prefilled");
await p.locator("button[aria-label='5 stars']").click(); await p.locator("textarea[name=body]").fill("E2E second version"); await p.click("button:has-text('Save changes')");
await p.waitForTimeout(1200);
ok(sql(`select rating||body from review where user_id='${uid}'`) === "5E2E second version", "edited in db");
await go(P); ok((await p.locator("#reviews li:has-text('E2E second version')").count()) === 1 && (await p.locator("#reviews li:has-text('first version')").count()) === 0, "shop shows edited text");
ok(sql(`select count(*) from review where product_id=1 and body like 'E2E someone%'`) === "1", "other's review untouched");
// short text refused on edit (forged: remove minlength)
await p.locator("button:has-text('Edit your review')").click();
await p.evaluate(() => { const t = document.querySelector("textarea[name=body]"); t.removeAttribute("minlength"); t.value = "no"; });
await p.click("button:has-text('Save changes')"); await p.waitForTimeout(800);
ok(sql(`select body from review where user_id='${uid}'`) === "E2E second version" && (await p.locator("[role=alert]").count()) >= 1, "short edit refused");
// forged photo URL refused on edit
await p.evaluate(() => { const f = document.querySelector("input[name=productId]").closest("form"); f.querySelector("textarea").value = "E2E valid again"; const i = document.createElement("input"); i.type = "hidden"; i.name = "photo"; i.value = "https://evil.com/x.png"; f.appendChild(i); });
await p.click("button:has-text('Save changes')"); await p.waitForTimeout(800);
ok(sql(`select body from review where user_id='${uid}'`) === "E2E second version", "outside photo refused on edit");
// hidden stays hidden after edit
sql(`update review set hidden=true where user_id='${uid}'`);
await go(P); await p.locator("button:has-text('Edit your review')").click(); await p.locator("textarea[name=body]").fill("E2E edited while hidden"); await p.click("button:has-text('Save changes')"); await p.waitForTimeout(1200);
ok(sql(`select hidden||body from review where user_id='${uid}'`) === "trueE2E edited while hidden", "edit keeps hidden");
sql(`update review set hidden=false where user_id='${uid}'`);
// delete
p.on("dialog", (d) => d.accept());
await go(P); await p.click("button:has-text('Delete my review')"); await p.waitForSelector("button:has-text('Write a review')");
ok(sql(`select count(*) from review where user_id='${uid}'`) === "0", "deleted; can write again");
ok(sql(`select count(*) from review where body like 'E2E someone%'`) === "1", "other's review still there after my delete");

// browsing history
await p.evaluate(() => localStorage.removeItem("9lab:history"));
const slugs = ["ceramide-barrier-repair-cream", "niacinamide-10-clarifying-serum", "centella-sheet-mask"];
for (const s of slugs) await go("/products/" + s);
await go("/products/ceramide-barrier-repair-cream");
const ids = await p.evaluate(() => JSON.parse(localStorage.getItem("9lab:history")));
ok(ids.length === 3 && ids[0] === 1, "history newest first, no dupes: " + ids);
await go("/member/history"); await p.waitForSelector("main ul li");
const names = await p.locator("main ul li span.text-pretty").allTextContents();
ok(names.length === 3 && names[0].includes("Ceramide") && names[1].includes("Centella"), "history page order: " + names);
ok((await p.locator("a:has-text('Browsing history')").count()) >= 1, "tab shown");
// hidden/inactive product skipped, junk ids safe
sql("update product set active=false where id=4"); await go("/member/history"); await p.waitForSelector("main ul li");
ok((await p.locator("main ul li").count()) === 2, "inactive product skipped"); sql("update product set active=true where id=4");
const api = async (q) => (await p.request.get(B + "/api/products/cards?ids=" + q)).json();
ok((await api("abc,-1,1.5,,999999")).length === 0, "junk ids safe");
ok((await api(Array.from({ length: 60 }, (_, i) => i + 1).join(","))).length <= 20, "api capped at 20");
await p.evaluate(() => localStorage.setItem("9lab:history", "{{not json"));
await go("/member/history"); ok((await p.locator("text=Nothing viewed yet").count()) === 1, "corrupt storage = empty");
await p.evaluate(() => localStorage.setItem("9lab:history", "[1,2]")); await go("/member/history"); await p.waitForSelector("main ul li");
await p.screenshot({ path: "e2e/out/history.png", fullPage: true, caret: "initial" });
await p.click("button:has-text('Clear')"); ok((await p.locator("text=Nothing viewed yet").count()) === 1 && (await p.evaluate(() => localStorage.getItem("9lab:history"))) === null, "clear works");
cleanup();
console.log("errors:", JSON.stringify(errs)); console.log(`pass ${pass} fail ${fail}`);
await b.close();
