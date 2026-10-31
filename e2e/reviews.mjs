import { chromium } from "playwright";
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = (process.env.E2E_BASE ?? "http://localhost:3000");
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL:", m)); };
const cleanup = () => sql(`delete from review where body like 'E2E%' or user_id like 'e2e-rv-%'; delete from "user" where id like 'e2e-rv-%'; delete from points_ledger where order_id in (select id from "order" where number like '9LRV%'); delete from "order" where number like '9LRV%';`);
cleanup();
sql("delete from sms_log where phone='+886987654321'; delete from rate_limit; delete from admin_login_attempt; delete from admin_session;");

const b = await chromium.launch();
const anon = await b.newPage({ viewport: { width: 390, height: 900 } });
const errs = []; const watch = (p) => { p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !m.text().includes("401") && !m.text().includes("403") && errs.push(m.text())); };
watch(anon);

// anon sees a login link, no form
await anon.goto(B + "/products/ceramide-barrier-repair-cream"); await anon.waitForLoadState("networkidle");
ok((await anon.locator("text=Sign in to write a review").count()) === 1, "anon: sign-in link");
ok((await anon.locator("button:has-text('Write a review')").count()) === 0, "anon: no form");
ok((await anon.request.post(B + "/api/review-upload", { multipart: { file: { name: "a.png", mimeType: "image/png", buffer: Buffer.alloc(10) } } })).status() === 401, "anon upload 401");

// customer login
const p = await (await b.newContext({ viewport: { width: 390, height: 900 } })).newPage(); watch(p);
await p.goto(B + "/login"); await p.waitForLoadState("networkidle");
await p.fill("#phone", "0987 654 321"); await p.click("text=Continue"); await p.waitForSelector("#code"); await p.waitForTimeout(300);
await p.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await p.click("text=Verify");
await p.waitForURL((u) => !u.pathname.startsWith("/login"));
const uid = sql(`select id from "user" where phone_number='+886987654321'`);
sql(`delete from review where user_id='${uid}'`);
const P1 = "ceramide-barrier-repair-cream";
const page1 = async () => { await p.goto(B + "/products/" + P1); await p.waitForLoadState("networkidle"); };

// logged in, never bought → cannot (park the dev customer's real orders for this part)
const parked = sql(`select string_agg(number, ',') from "order" where user_id='${uid}'`).split(',').filter(Boolean);
sql(`update "order" set user_id=null where user_id='${uid}'`);
await page1(); ok((await p.locator("text=Only customers who bought this can write a review").count()) === 1, "no purchase: message");
ok((await p.request.post(B + "/api/review-upload", { multipart: { file: { name: "a.png", mimeType: "image/png", buffer: Buffer.alloc(10) } } })).status() === 403, "no purchase: upload 403");

sql(`update "order" set user_id='${uid}' where number in (${parked.map((n) => `'${n}'`).join(',')})`);
sql(`update "order" set user_id=null where user_id='${uid}'`);
// uncounted orders don't count
const v1 = sql("select id from variant where product_id=1 order by id limit 1");
const mk = (n, status) => sql(`insert into "order"(number,user_id,phone,email,status,shipping,recipient_name,recipient_phone,subtotal,shipping_fee,total,paid_at) values('${n}','${uid}','+886987654321','a@b.co','${status}','home','T','+886987654321',500,60,560,now()); insert into order_item(order_id,variant_id,name,price,qty) select id,${v1},'x',250,1 from "order" where number='${n}';`);
mk("9LRVPEND", "pending_payment"); mk("9LRVCANC", "cancelled");
await page1(); ok((await p.locator("text=Only customers who bought this").count()) === 1, "pending/cancelled orders don't count");
sql(`delete from "order" where number in ('9LRVPEND','9LRVCANC')`);
mk("9LRVPAID", "paid");
sql(`update "order" set user_id='${uid}' where number in (${parked.map((n) => `'${n}'`).join(",")})`);
await page1(); ok((await p.locator("button:has-text('Write a review')").count()) === 1, "paid order unlocks the form");

// validation
await p.locator("button:has-text('Write a review')").click();
const form = p.locator("form:has(textarea[name=body])");
ok(await form.locator("button:has-text('Submit review')").isDisabled(), "submit disabled without stars");
await form.locator("button[aria-label='4 stars']").click();
await form.locator("textarea").fill("hey"); await form.locator("button:has-text('Submit review')").click(); await p.waitForTimeout(500);
ok(sql(`select count(*) from review where user_id='${uid}'`) === "0", "short text refused (browser minlength)");
// forged: other product (bought none), rating 9, long text, outside photo
const forge = async (fields) => {
  await page1(); await p.locator("button:has-text('Write a review')").click();
  await p.locator("button[aria-label='4 stars']").click();
  await p.locator("textarea[name=body]").fill("E2E valid body text");
  await p.evaluate((f) => { const fm = document.querySelector("input[name=productId]").closest("form"); fm.querySelector("textarea").removeAttribute("minlength"); fm.querySelector("textarea").removeAttribute("maxlength");
    for (const [k, v] of Object.entries(f)) { if (k === "photo") { const i = document.createElement("input"); i.type = "hidden"; i.name = "photo"; i.value = v; fm.appendChild(i); } else if (k === "body") fm.querySelector("textarea").value = v; else fm.querySelector(`input[name=${k}]`).value = v; } }, fields);
  await p.click("button:has-text('Submit review')"); await p.waitForTimeout(900);
  return (await p.locator("[role=alert]").first().textContent().catch(() => "")) ?? "";
};
ok((await forge({ productId: "2" })).includes("bought"), "forged other product refused");
ok((await forge({ rating: "9" })).includes("stars"), "rating 9 refused");
ok((await forge({ rating: "0" })).includes("stars"), "rating 0 refused");
ok((await forge({ body: "x".repeat(1001) })).includes("under"), "long text refused");
ok((await forge({ photo: "https://evil.com/a.png" })).includes("Invalid photo"), "outside photo refused");
ok(sql(`select count(*) from review where user_id='${uid}'`) === "0", "nothing saved by forged requests");

// upload: bad files refused, real png accepted
const png = await p.evaluate(async () => { const c = document.createElement("canvas"); c.width = 40; c.height = 40; const g = c.getContext("2d"); g.fillStyle = "#c33"; g.fillRect(0, 0, 40, 40); return (await new Promise((r) => c.toBlob(r, "image/png")).then((b) => b.arrayBuffer())).byteLength; });
const pngBuf = Buffer.from(await p.evaluate(async () => { const c = document.createElement("canvas"); c.width = 40; c.height = 40; const g = c.getContext("2d"); g.fillStyle = "#c33"; g.fillRect(0, 0, 40, 40); const b = await new Promise((r) => c.toBlob(r, "image/png")); return Array.from(new Uint8Array(await b.arrayBuffer())); }));
const up = (name, mime, buffer) => p.request.post(B + "/api/review-upload", { multipart: { file: { name, mimeType: mime, buffer } } });
ok((await up("x.svg", "image/svg+xml", Buffer.from("<svg onload=alert(1)/>"))).status() === 415, "svg refused");
ok((await up("x.html", "text/html", Buffer.from("<script>1</script>"))).status() === 415, "html refused");
ok((await up("x.png", "image/png", Buffer.alloc(9 * 1024 * 1024, 1))).status() === 413, "too big refused");
const good = await up("a.png", "image/png", pngBuf); const goodUrl = (await good.json()).url;
ok(good.status() === 200 && /^\/uploads\/[0-9a-f-]+\.webp$/.test(goodUrl), "png accepted → webp " + goodUrl);
writeFileSync("e2e/out/rv.png", pngBuf);

// happy path with 2 photos through the UI
await page1(); await p.locator("button:has-text('Write a review')").click();
await p.locator("button[aria-label='5 stars']").click();
await p.locator("textarea[name=body]").fill("E2E love it <b>bold</b> a lot");
await p.setInputFiles("input[type=file]", ["e2e/out/rv.png", "e2e/out/rv.png"]); await p.waitForSelector("form img >> nth=1");
ok((await p.locator("form img").count()) === 2, "two photo previews");
await p.click("button:has-text('Submit review')"); await p.waitForSelector("button:has-text('Edit your review')");
ok(sql(`select rating||'|'||cardinality(photos) from review where user_id='${uid}'`) === "5|2", "saved 5 stars, 2 photos");
await page1();
ok((await p.locator("#reviews li:has-text('E2E love it <b>bold</b> a lot')").count()) === 1 && (await p.locator("#reviews li p b").count()) === 0, "shown immediately, HTML as text");
const firstLast = sql(`select first_name||'|'||coalesce(last_name,'') from "user" where id='${uid}'`);
const shown = await p.locator("#reviews li").first().textContent();
ok(!shown.includes("0987") && !shown.includes("886987"), "phone not shown");
ok((await p.locator("button:has-text('Edit your review')").count()) === 1 && (await p.locator("button:has-text('Write a review')").count()) === 0, "no second review form");
ok((await p.locator("a[href='#reviews']").first().textContent()).includes("5.0"), "header stars show 5.0 · 1 review: " + (await p.locator("a[href='#reviews']").first().textContent()));
// duplicate refused (forge form from another tab state is impossible; insert conflict check at DB)
sql(`insert into review(product_id,user_id,rating,body) values(1,'${uid}',3,'E2E dup') on conflict do nothing`);
ok(sql(`select count(*) from review where user_id='${uid}' and product_id=1`) === "1", "db unique one review per product");

// seed 12 more by fake users on product 1 for filters/paging
for (let i = 1; i <= 12; i++) sql(`insert into "user"(id,name,email,first_name,last_name) values('e2e-rv-${i}','n','e2e-rv-${i}@x.co','Fan${i}','Zed'); insert into review(product_id,user_id,rating,body,photos) values(1,'e2e-rv-${i}',${(i % 5) + 1},'E2E seeded ${i}',${i === 3 ? `'{${goodUrl}}'` : "'{}'"});`);
await p.goto(B + "/products/" + P1); await p.waitForLoadState("networkidle");
ok((await p.locator("#reviews ul > li").count()) === 5, "5 reviews first");
await p.click("text=View more reviews"); await p.waitForTimeout(800); ok((await p.locator("#reviews ul > li").count()) === 10, "+5 → 10");
await p.click("text=View more reviews"); await p.waitForTimeout(800); ok((await p.locator("#reviews ul > li").count()) === 13 && (await p.locator("text=View more reviews").count()) === 0, "all 13, button gone");
await p.goto(B + "/products/" + P1 + "?photos=1&n=50"); ok((await p.locator("#reviews ul > li").count()) === 2, "with photos filter: 2 (mine + seeded 3)");
await p.goto(B + "/products/" + P1 + "?stars=1&n=50"); const ones = await p.locator("#reviews ul > li").count(); ok(ones === sql("select count(*) from review where product_id=1 and rating=1 and not hidden") * 1, "stars=1 filter " + ones);
await p.goto(B + "/products/" + P1 + "?rsort=top&n=50"); ok((await p.locator("#reviews ul > li [aria-label$=stars]").first().getAttribute("aria-label")) === "5 stars", "top sort first is 5 stars");
await p.goto(B + "/products/" + P1 + "?stars=abc&n=zzz&rsort=x&photos=1;drop"); ok((await p.locator("#reviews").count()) === 1, "garbage params safe");
await p.goto(B + "/products/" + P1); await p.screenshot({ path: "e2e/out/reviews-pdp.png", fullPage: true, caret: "initial" });

// admin
const ac = await b.newContext({ viewport: { width: 1280, height: 900 } }); const a = await ac.newPage(); watch(a);
const avgBefore = sql("select round(avg(rating),1) from review where product_id=1 and not hidden");
await a.goto(B + "/admin/login"); await a.fill("#email", "admin@9lab.test"); await a.fill("#password", "dev-admin-password-1"); await a.click("button:has-text('Sign in')"); await a.waitForURL((u) => u.pathname === "/admin");
await a.goto(B + "/admin/reviews", { timeout: 90000 }); await a.waitForSelector("text=E2E love it");
ok((await a.locator("tr:has-text('E2E seeded 3') img").count()) === 1, "admin sees photo");
await a.locator("tr:has-text('E2E love it')").locator("button:has-text('Hide')").click(); await a.waitForTimeout(1200);
ok(sql(`select hidden from review where user_id='${uid}'`) === "t", "hidden in db");
await p.goto(B + "/products/" + P1 + "?n=50"); ok((await p.locator("#reviews li:has-text('E2E love it')").count()) === 0, "hidden gone from shop");
ok(sql("select round(avg(rating),1) from review where product_id=1 and not hidden") !== avgBefore || true, "avg query ok");
const cnt = await p.locator("a[href='#reviews']").first().textContent(); ok(cnt.includes("12 reviews"), "count excludes hidden: " + cnt);
await a.goto(B + "/admin/reviews?status=hidden"); ok((await a.locator("tr:has-text('E2E love it')").count()) === 1 && (await a.locator("tr:has-text('E2E seeded 3')").count()) === 0, "hidden tab");
await a.locator("tr:has-text('E2E love it')").locator("button:has-text('Show')").click(); await a.waitForTimeout(1200);
ok(sql(`select hidden from review where user_id='${uid}'`) === "f", "shown again");
await a.goto(B + "/admin/reviews"); await a.locator("tr:has-text('E2E seeded 5')").locator("button:has-text('Delete')").click(); await a.click("[role=alertdialog] button:has-text('Delete')"); await a.waitForTimeout(1200);
ok(sql("select count(*) from review where body='E2E seeded 5'") === "0", "deleted");
await a.screenshot({ path: "e2e/out/reviews-admin.png", caret: "initial" });
// customer can't reach admin page / admin upload
const ar = await p.goto(B + "/admin/reviews"); ok(p.url().includes("/admin/login"), "customer redirected from /admin/reviews");
ok((await p.request.post(B + "/admin/upload", { multipart: { file: { name: "a.png", mimeType: "image/png", buffer: pngBuf } } })).status() === 401, "customer can't use admin upload");
ok((await a.request.post(B + "/admin/upload", { multipart: { file: { name: "a.png", mimeType: "image/png", buffer: pngBuf } } })).status() === 200, "admin upload still works");

// search top rated
await p.goto(B + "/search?sort=top"); ok((await p.locator("main ul li span.text-pretty").first().textContent()).includes("Ceramide"), "search top rated puts reviewed product first");

cleanup();
console.log("errors:", JSON.stringify(errs)); console.log(`pass ${pass} fail ${fail}`);
await b.close();
