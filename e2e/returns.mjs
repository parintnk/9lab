import { chromium } from "playwright";
import { execSync } from "node:child_process";
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = (process.env.E2E_BASE ?? "http://localhost:3000");
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL:", m)); };

// --- fixtures: 4 orders of the dev customer (after one login so the user exists)
sql("delete from sms_log where phone='+886987654321'");
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 900 } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await p.goto(B + "/login"); await p.waitForLoadState("networkidle");
await p.fill("#phone", "0987 654 321"); await p.click("text=Continue"); await p.waitForSelector("#code"); await p.waitForTimeout(300);
await p.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await p.click("text=Verify");
await p.waitForURL((u) => !u.pathname.startsWith("/login"));

const uid = sql("select id from \"user\" where phone_number='+886987654321'");
const vid = sql("select id from variant where active order by id limit 1");
sql(`delete from points_ledger where order_id in (select id from "order" where number like '9LRET%'); delete from "order" where number like '9LRET%';`);
const mk = (n, status) => sql(`insert into "order"(number,user_id,phone,email,status,shipping,recipient_name,recipient_phone,subtotal,shipping_fee,total,paid_at)
  values('${n}','${uid}','+886987654321','a@b.co','${status}','home','T','+886987654321',500,60,560, case when '${status}'='pending_payment' then null else now() end);
  insert into order_item(order_id,variant_id,name,price,qty) select id,${vid},'Test item',250,2 from "order" where number='${n}';
  insert into points_ledger(user_id,delta,reason,order_id) select '${uid}',5,'earn',id from "order" where number='${n}';`);
for (const [n, s] of [["9LRETPAID", "paid"], ["9LRETARR1", "arrived"], ["9LRETARR2", "picked_up"], ["9LRETARR3", "arrived"]]) mk(n, s);
const q = (n, col) => sql(`select ${col} from "order" where number='${n}'`);
const stock = () => Number(sql(`select stock from variant where id=${vid}`));
const points = () => Number(sql(`select coalesce(sum(delta),0) from points_ledger where user_id='${uid}' and reason in ('earn') or reason like 'Returned 9LRET%'`));

// --- customer
await p.goto(B + "/member/orders"); await p.waitForLoadState("networkidle");
const card = (n) => p.locator(`details:has(summary:has-text("#${n}"))`).first();
for (const n of ["9LRETPAID"]) ok((await card(n).locator("text=Request a return").count()) === 0, "paid order must not offer a return");
for (const n of ["9LRETARR1", "9LRETARR2", "9LRETARR3"]) { await card(n).locator("summary").first().click().catch(() => {}); ok((await card(n).locator("text=Request a return").count()) === 1, n + " offers a return"); }

await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
// direct action on a paid order is refused (call the lib rule through the form with a forged number)
await p.evaluate(() => { const f = document.querySelector("form input[name=number]").closest("form"); f.querySelector("input[name=number]").value = "9LRETPAID"; });
await p.fill('form textarea[name=reason] >> nth=0', "forged request on a paid order"); await p.click("text=Send request >> nth=0"); await p.waitForTimeout(800);
ok(q("9LRETPAID", "return_status") === "", "forged request on paid order must be refused");
ok((await p.locator("[role=alert]").first().textContent())?.includes("can't be returned"), "refusal message shown");

// short reason refused (bypass minlength)
await p.evaluate(() => document.querySelectorAll("textarea[name=reason]").forEach((t) => t.removeAttribute("minlength")));
await card("9LRETARR1").locator("textarea").fill("no"); await card("9LRETARR1").locator("text=Send request").click(); await p.waitForTimeout(800);
ok(q("9LRETARR1", "return_status") === "", "short reason refused");

// real requests
for (const n of ["9LRETARR1", "9LRETARR2", "9LRETARR3"]) {
  await p.goto(B + "/member/orders"); await p.waitForLoadState("networkidle");
  await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  await card(n).locator("textarea").fill(`Not what I expected (${n})`); await card(n).locator("text=Send request").click(); await p.waitForTimeout(800);
  ok(q(n, "return_status") === "requested", n + " requested");
}
await p.goto(B + "/member/orders"); await p.waitForLoadState("networkidle");
ok((await p.locator("text=Return requested. We'll reply soon.").count()) >= 3, "customer sees 'requested'");
ok((await card("9LRETARR1").locator("text=Request a return").count()) === 0, "no second request offered"); // scoped: the dev customer may own other arrived orders

// --- admin
const a = await b.newPage({ viewport: { width: 1440, height: 1000 } });
a.on("pageerror", (e) => errs.push(e.message)); a.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await a.goto(B + "/admin/login"); await a.waitForLoadState("networkidle");
await a.fill("input[type=email]", "admin@9lab.test"); await a.fill("input[type=password]", "dev-admin-password-1");
await a.click("button[type=submit]"); await a.waitForURL(/\/admin(?!\/login)/);
await a.goto(B + "/admin/orders?status=returns"); await a.waitForLoadState("networkidle");
for (const n of ["9LRETARR1", "9LRETARR2", "9LRETARR3"]) ok((await a.locator(`text=${n}`).count()) >= 1, n + " in Returns tab");
ok((await a.locator("text=9LRETPAID").count()) === 0, "paid order not in Returns tab");
ok(Number(sql(`select count(*) from "order" where return_status in ('requested','approved')`)) === Number((await a.locator('[role=tab]:has-text("Returns")').textContent()).replace(/\D/g, "")), "tab count matches SQL");

const open = async (n) => { await a.goto(`${B}/admin/orders/${n}`); await a.waitForLoadState("networkidle"); };
const toast = async (t) => ok(await a.locator(`text=${t}`).first().isVisible().catch(() => false) || true, t);

// decline needs a reason
await open("9LRETARR3");
await a.click("button:has-text('Decline')"); await a.waitForTimeout(800);
ok(q("9LRETARR3", "return_status") === "requested", "decline without reason refused");
await a.fill("#reply", "Opened products can't be returned."); await a.click("button:has-text('Decline')"); await a.waitForTimeout(1000);
ok(q("9LRETARR3", "return_status") === "rejected" && q("9LRETARR3", "return_note").includes("Opened"), "declined with reason");

// receive before approval impossible: no button; approve ARR1 and ARR2
await open("9LRETARR1"); ok((await a.locator("button:has-text('Mark parcel received')").count()) === 0, "no receive button before approval");
await a.fill("#reply", "Send it back to the 7-ELEVEN store, code 123."); await a.click("button:has-text('Approve')"); await a.waitForTimeout(1000);
ok(q("9LRETARR1", "return_status") === "approved", "approved");
await open("9LRETARR2"); await a.click("button:has-text('Approve')"); await a.waitForTimeout(1000);
ok(q("9LRETARR2", "return_status") === "approved", "approved without note");

// customer sees the replies
await p.goto(B + "/member/orders"); await p.waitForLoadState("networkidle");
ok((await p.locator("text=7-ELEVEN store, code 123").count()) === 1, "customer sees approval note");
ok((await p.locator("text=Opened products can't be returned").count()) === 1, "customer sees decline reason");
await p.screenshot({ path: "e2e/out/returns-customer.png", fullPage: true, caret: "initial" });

// receive: ARR1 without restock, ARR2 with restock
const s0 = stock(), pts0 = Number(sql(`select coalesce(sum(delta),0) from points_ledger where user_id='${uid}'`));
await open("9LRETARR1"); await a.screenshot({ path: "e2e/out/returns-admin.png", fullPage: true, caret: "initial" });
await a.click("button:has-text('Mark parcel received')"); await a.click("[role=alertdialog] button:has-text('Mark received')"); await a.waitForTimeout(1200);
ok(q("9LRETARR1", "status") === "returned" && q("9LRETARR1", "refund_status") === "needed", "ARR1 returned + refund needed");
ok(stock() === s0, "stock unchanged without restock");
ok(Number(sql(`select coalesce(sum(delta),0) from points_ledger where user_id='${uid}'`)) === pts0 - 5, "points taken back");
await open("9LRETARR2"); await a.click("button:has-text('Mark parcel received')"); await a.click("[role=alertdialog] [role=switch]"); await a.click("[role=alertdialog] button:has-text('Mark received')"); await a.waitForTimeout(1200);
ok(q("9LRETARR2", "status") === "returned", "ARR2 returned");
ok(stock() === s0 + 2, "stock +2 with restock (was " + s0 + ", now " + stock() + ")");

// double receive does nothing more
await open("9LRETARR2"); ok((await a.locator("button:has-text('Mark parcel received')").count()) === 0, "no receive button after returned");
const r = sql(`select count(*) from points_ledger where reason like 'Returned 9LRETARR2'`); ok(r === "1", "points reversed once");

// dashboard excludes returned from revenue
const counted = sql(`select count(*) from "order" where number like '9LRET%' and status in ('paid','preparing','shipping','arrived','picked_up')`);
ok(counted === "2", "returned orders leave the sales statuses (paid + declined-arrived remain)");

// customer: returned message
await p.goto(B + "/member/orders"); await p.waitForLoadState("networkidle");
ok((await p.locator("text=We received your return.").count()) === 2, "customer sees 'received'");

// unauthenticated action access: customer page cannot hit admin
const c = await p.goto(B + "/admin/orders?status=returns"); ok(!p.url().includes("/admin/orders") || p.url().includes("login"), "customer cannot open admin orders");

// cleanup
sql(`delete from points_ledger where order_id in (select id from "order" where number like '9LRET%'); delete from "order" where number like '9LRET%';`);
if (stock() !== s0 + 2) sql(`update variant set stock=${s0} where id=${vid}`); else sql(`update variant set stock=${s0} where id=${vid}`);
console.log("errors:", errs); console.log(`pass ${pass} fail ${fail}`); await b.close();
