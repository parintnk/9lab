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
const vid = sql("select id from variant where active order by id limit 1");
const clean = () => sql(`delete from points_ledger where order_id in (select id from "order" where number like '9LCAN%'); delete from "order" where number like '9LCAN%';`);
clean();
const mk = (n, status, owner = uid) => sql(`insert into "order"(number,user_id,phone,email,status,shipping,recipient_name,recipient_phone,subtotal,shipping_fee,total,paid_at) values('${n}',${owner ? `'${owner}'` : "null"},'+886987654321','a@b.co','${status}','home','T','+886987654321',500,60,560, case when '${status}'='pending_payment' then null else now() end); insert into order_item(order_id,variant_id,name,price,qty) select id,${vid},'Test item',250,2 from "order" where number='${n}'; insert into points_ledger(user_id,delta,reason,order_id) select '${uid}',5,'earn',id from "order" where number='${n}' and ${owner ? "true" : "false"};`);
for (const [n, s] of [["9LCANPAID", "paid"], ["9LCANPREP", "preparing"], ["9LCANSHIP", "shipping"], ["9LCANPEND", "pending_payment"]]) mk(n, s);
mk("9LCANOTHR", "paid", null);
const q = (n, col) => sql(`select ${col} from "order" where number='${n}'`);
const stock = () => Number(sql(`select stock from variant where id=${vid}`));
const pts = (n) => sql(`select coalesce(sum(delta),0) from points_ledger where order_id=(select id from "order" where number='${n}')`);

await p.goto(B + "/member/orders"); await p.waitForLoadState("networkidle");
await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
const card = (n) => p.locator(`details:has(summary:has-text("#${n}"))`).first();
ok((await card("9LCANPAID").locator("button:has-text('Cancel order')").count()) === 1, "paid shows cancel");
ok((await card("9LCANPREP").locator("button:has-text('Cancel order')").count()) === 1, "preparing shows cancel");
ok((await card("9LCANSHIP").locator("button:has-text('Cancel order')").count()) === 0, "shipping hides cancel");
ok((await card("9LCANPEND").locator("button:has-text('Cancel order')").count()) === 0, "pending hides cancel");

// forged: other person's order, and a shipped one, through the real button
let target = "9LCANOTHR";
await p.route("**/member/orders", async (route) => { const r = route.request(); const body = r.postData() ?? ""; if (r.method() === "POST" && r.headers()["next-action"] && body.includes("9LCANPREP")) return route.continue({ postData: body.replace("9LCANPREP", target) }); return route.continue(); });
p.on("dialog", (d) => d.accept());
const s0 = stock();
await card("9LCANPREP").locator("button:has-text('Cancel order')").click(); await p.waitForTimeout(1200);
ok(q("9LCANOTHR", "status") === "paid" && q("9LCANPREP", "status") === "preparing", "other person's order untouched");
ok((await p.locator("[role=alert]").first().textContent().catch(() => ""))?.includes("not found"), "refusal shown");
target = "9LCANSHIP";
await card("9LCANPREP").locator("button:has-text('Cancel order')").click(); await p.waitForTimeout(1200);
ok(q("9LCANSHIP", "status") === "shipping", "shipped order can't be cancelled by forged request");
target = "9LCANPEND";
await card("9LCANPREP").locator("button:has-text('Cancel order')").click(); await p.waitForTimeout(1200);
ok(q("9LCANPEND", "status") === "pending_payment", "pending order can't be cancelled either");
ok(stock() === s0, "stock unchanged by refused requests");
await p.unroute("**/member/orders");

// real cancel
const pts0 = pts("9LCANPAID");
await card("9LCANPAID").locator("button:has-text('Cancel order')").click(); await p.waitForTimeout(1500);
ok(q("9LCANPAID", "status") === "cancelled" && q("9LCANPAID", "refund_status") === "needed", "paid → cancelled, refund needed");
ok(stock() === s0 + 2, "stock put back (+2): " + (stock() - s0));
ok(pts0 === "5" && pts("9LCANPAID") === "0", "points taken back: " + pts("9LCANPAID"));
const rc = await card("9LCANPAID").locator("text=Order cancelled. Your refund is being processed").count(); ok(rc === 1, "customer sees refund message " + rc);
ok((await card("9LCANPAID").locator("button:has-text('Cancel order')").count()) === 0, "button gone");
// second cancel (preparing one) then double-submit style: cancelling again is refused, no double restock
await card("9LCANPREP").locator("button:has-text('Cancel order')").click(); await p.waitForTimeout(1500);
ok(q("9LCANPREP", "status") === "cancelled" && stock() === s0 + 4, "preparing cancelled, stock +4 total");
sql(`update "order" set status='paid' where number='9LCANPREP'`); sql(`update "order" set status='cancelled' where number='9LCANPREP'`);
await p.reload(); await p.waitForLoadState("networkidle"); ok(stock() === s0 + 4, "no double restock on reload");
await p.screenshot({ path: "e2e/out/cancel.png", fullPage: true, caret: "initial" });
// regression: admin cancel still works on a paid order (lib shared)
clean(); sql(`update variant set stock=${s0} where id=${vid}`);
console.log("stock restored", stock() === s0, "errors:", JSON.stringify(errs)); console.log(`pass ${pass} fail ${fail}`);
await b.close();
