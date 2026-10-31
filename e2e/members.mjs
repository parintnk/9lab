// Admin Members e2e: list + search, detail, manual points, give a coupon, access. Dev server + dev database (the dev customer 0987 654 321).
import { chromium } from "playwright";
import { execSync } from "node:child_process";
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = process.env.E2E_BASE ?? "http://localhost:3000";
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const PH = "+886987654321";
const uid = sql(`select id from "user" where phone_number='${PH}'`);
const bal = () => +sql(`select coalesce(sum(delta),0) from points_ledger where user_id='${uid}'`);
const clean = () => sql(`delete from points_ledger where user_id='${uid}' and reason like 'Admin adjustment: E2E%'; delete from user_coupon where coupon_id in (select id from coupon where code='E2EMEM1'); delete from coupon where code='E2EMEM1'; delete from admin_login_attempt; delete from admin_session`);
clean();
sql(`insert into coupon(code, title, kind, value, active, claimable) values ('E2EMEM1', 'E2E member coupon', 'amount', 50, true, false)`);
sql(`insert into points_ledger(user_id, delta, reason) values ('${uid}', 30, 'Admin adjustment: E2E base')`);

const b = await chromium.launch(); const errs = [];
const a = await (await b.newContext({ viewport: { width: 1280, height: 1000 } })).newPage(); a.on("pageerror", (e) => errs.push(e.message));
const anon = await fetch(`${B}/admin/members`, { redirect: "manual" }); ok(anon.status >= 300 && anon.status < 400 && (anon.headers.get("location") ?? "").includes("/admin/login"), "signed-out visitors go to the login");
await a.goto(B + "/admin/login"); await a.fill("#email", "admin@9lab.test"); await a.fill("#password", "dev-admin-password-1"); await a.click("button:has-text('Sign in')"); await a.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 90000 });

// list + search
await a.goto(B + "/admin/members", { timeout: 90000 }); await a.waitForSelector("text=Members");
ok((await a.textContent("main")).includes("0987 654 321"), "list shows the dev customer");
const total = +sql(`select count(*) from "user"`); ok((await a.textContent("main")).includes(`${total.toLocaleString("en-US")} member`), "the count matches the database: " + total);
const nOrders = +sql(`select count(*) from "order" where user_id='${uid}' and status in ('paid','preparing','shipping','arrived','picked_up')`);
const row = a.locator("tr", { hasText: "0987 654 321" }).first();
ok((await row.textContent()).includes(String(bal())) , "points balance on the row matches: " + bal());
await a.goto(B + "/admin/members?q=0987654321"); ok((await a.locator("tbody tr").count()) === 1, "search by mobile typed without spaces");
await a.goto(B + "/admin/members?q=%2B886987654321"); ok((await a.locator("tbody tr").count()) === 1, "search by +886 number");
const email = sql(`select coalesce(contact_email,'') from "user" where id='${uid}'`);
if (email) { await a.goto(B + "/admin/members?q=" + encodeURIComponent(email.slice(0, 6))); ok((await a.textContent("main")).includes("0987 654 321"), "search by email"); }
await a.goto(B + "/admin/members?q=zzzz-nobody"); ok((await a.textContent("main")).includes("No members found"), "empty search says so");
await a.goto(B + "/admin/members?q=%25"); ok((await a.locator("tbody tr").count()) === 0, "a literal % does not match everyone");

// detail (read-only)
await a.goto(`${B}/admin/members/${encodeURIComponent(uid)}`, { timeout: 90000 }); await a.waitForSelector("text=Adjust points");
const txt = await a.textContent("main");
ok(txt.includes("Profile") && txt.includes("Orders") && txt.includes("Points") && txt.includes("Coupons") && txt.includes("0987 654 321"), "detail shows profile, orders, points and coupons");
ok(txt.includes("E2E base") && txt.includes("+30"), "the points history lists the ledger");
ok((await a.locator("input[name=lastName], input[name=firstName]").count()) === 0, "no profile editing from the admin");
const nf = await a.goto(`${B}/admin/members/does-not-exist`); ok(nf?.status() === 404, "unknown member = 404");
await a.goto(`${B}/admin/members/${encodeURIComponent(uid)}`, { timeout: 90000 }); await a.waitForSelector("text=Adjust points");

// manual points
const before = bal();
ok(await a.locator("button:has-text('Apply')").isDisabled(), "Apply is disabled until the form is valid");
await a.fill("#pts", "50"); await a.fill("#why", "ab"); ok(await a.locator("button:has-text('Apply')").isDisabled(), "a 2-letter reason is not enough");
await a.fill("#why", "E2E bonus"); await a.click("button:has-text('Apply')"); await a.waitForSelector("text=Give 50 points to"); await a.click("button:has-text('Confirm')");
await a.waitForTimeout(1500);
ok(bal() === before + 50, `+50 applied: ${before} → ${bal()}`);
const line = sql(`select delta||'|'||reason from points_ledger where user_id='${uid}' and reason like 'Admin adjustment: E2E bonus%' order by id desc limit 1`);
ok(line === "50|Admin adjustment: E2E bonus (by admin@9lab.test)", "ledger line names the admin: " + line);
ok((await a.textContent("main")).includes("E2E bonus"), "the new line shows on the page after refresh");
const b1 = bal();
await a.fill("#pts", String(-(b1 + 100))); await a.fill("#why", "E2E too much"); await a.click("button:has-text('Apply')"); await a.waitForSelector("text=Take"); await a.click("button:has-text('Confirm')"); await a.waitForTimeout(1500);
ok(bal() === b1 && (await a.textContent("body")).includes("only has"), "taking more than the balance is refused and the balance is unchanged");
await a.fill("#pts", String(-b1)); await a.fill("#why", "E2E to zero"); await a.click("button:has-text('Apply')"); await a.waitForSelector("text=Take"); await a.click("button:has-text('Confirm')"); await a.waitForTimeout(1500);
ok(bal() === 0, "taking exactly the balance is fine: " + bal());
await a.fill("#pts", "1.5"); await a.fill("#why", "E2E fraction"); ok(await a.locator("button:has-text('Apply')").isDisabled(), "a fraction is not allowed");
await a.fill("#pts", "0"); ok(await a.locator("button:has-text('Apply')").isDisabled(), "0 is not allowed");

// give a coupon
await a.goto(`${B}/admin/members/${encodeURIComponent(uid)}`, { timeout: 90000 }); await a.waitForSelector("text=Give a coupon");
ok((await a.locator("#coupon option", { hasText: "E2EMEM1" }).count()) === 1, "the new coupon is offered");
await a.selectOption("#coupon", { label: "E2EMEM1 · E2E member coupon" }); await a.click("button:has-text('Give coupon')"); await a.waitForTimeout(1500);
ok(sql(`select source from user_coupon where user_id='${uid}' and coupon_id=(select id from coupon where code='E2EMEM1')`) === "admin", "coupon is in the wallet with source admin");
ok((await a.locator("#coupon option", { hasText: "E2EMEM1" }).count()) === 0 && (await a.textContent("main")).includes("Given by the team"), "no longer offered, and the wallet card says who gave it");
sql(`update coupon set active=false where code='E2EMEM1'; delete from user_coupon where coupon_id=(select id from coupon where code='E2EMEM1')`);
await a.reload(); ok((await a.locator("#coupon option", { hasText: "E2EMEM1" }).count()) === 0, "a switched-off coupon is not offered");

// a customer is not an admin
const c = await b.newPage(); await c.goto(B + "/login"); await c.waitForTimeout(800); sql("delete from rate_limit; delete from sms_log");
await c.fill("#phone", "0987 654 321"); await c.click("text=Continue"); await c.waitForSelector("#code"); await c.waitForTimeout(300);
await c.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await c.click("text=Verify"); await c.waitForURL((u) => u.pathname !== "/login");
await c.goto(B + "/admin/members"); ok(c.url().includes("/admin/login"), "a signed-in customer cannot open the members page");

clean(); console.log("errors:", errs); console.log(`pass ${pass} fail ${fail}`); await b.close();
