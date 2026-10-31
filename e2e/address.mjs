import { chromium } from "playwright";
import { execSync } from "node:child_process";
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = (process.env.E2E_BASE ?? "http://localhost:3000"); let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const ME = `(select id from "user" where phone_number='+886987654321')`;
sql(`delete from rate_limit; delete from sms_log; delete from cart_item where user_id=${ME}; delete from "order" where number like '9LADR%'`);
const b = await chromium.launch(); const errs = [];
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on("pageerror", (e) => errs.push(e.message));
await p.route("https://ccore.newebpay.com/**", (r) => r.fulfill({ body: "<h1>fake NewebPay</h1>", contentType: "text/html" }));
await p.goto(B + "/login"); await p.waitForTimeout(500); await p.fill("#phone", "0987 654 321"); await p.click("text=Continue"); await p.waitForSelector("#code"); await p.waitForTimeout(300);
await p.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await p.click("text=Verify"); await p.waitForURL((u) => u.pathname !== "/login");

// legacy free-text district in the profile → shown empty, not kept
sql(`update "user" set city='Taipei City', district='Daan (typed by hand)', street='Old road 1' where phone_number='+886987654321'`);
await p.goto(B + "/member"); await p.waitForTimeout(800);
ok((await p.inputValue("select[name=district]")) === "", "legacy free-text district starts empty");
ok((await p.locator("select[name=district] option").count()) === 13, "Taipei has 12 districts (+ placeholder): " + await p.locator("select[name=district] option").count());
await p.selectOption("select[name=city]", "Kaohsiung City"); ok((await p.locator("select[name=district] option").count()) === 39, "Kaohsiung has 38 (+ placeholder)");
await p.selectOption("select[name=district]", "苓雅區");
await p.selectOption("select[name=city]", "Taichung City"); ok((await p.inputValue("select[name=district]")) === "", "district resets when the city changes");
await p.selectOption("select[name=district]", "西屯區");
await p.fill("[name=lastName]", "Chen"); await p.fill("[name=firstName]", "Mei-Ling"); await p.click("button:has-text('Save changes')"); await p.waitForTimeout(1200);
ok(sql(`select city||'|'||coalesce(district,'') from "user" where phone_number='+886987654321'`) === "Taichung City|西屯區", "profile saved: " + sql(`select city||'|'||coalesce(district,'') from "user" where phone_number='+886987654321'`));
await p.reload(); await p.waitForTimeout(600); ok((await p.inputValue("select[name=district]")) === "西屯區", "profile reloads with the district");

// checkout, home delivery
const cartAdd = async () => { await p.goto(`${B}/products/ceramide-barrier-repair-cream`); await p.click("button:has-text('30 ml')"); await p.click("text=ADD TO CART"); await p.click("[aria-label=Close]"); await p.waitForTimeout(500); };
await cartAdd(); await p.goto(B + "/checkout"); await p.waitForTimeout(1200);
await p.click("text=Home delivery"); await p.fill("#recipientName", "Chen Mei-Ling");
ok(await p.locator("select[name=district]").isEnabled(), "district enabled (city remembered from the profile)");
await p.selectOption("select[name=city]", ""); ok(await p.locator("select[name=district]").isDisabled(), "district disabled until a city is chosen");
await p.selectOption("select[name=city]", "Taipei City"); await p.selectOption("select[name=district]", "大安區"); await p.fill("input[name=street]", "Xinyi Rd. Sec. 4 No. 1");
// a forged mismatch (district of another city) must be refused by the server
await p.evaluate(() => { const s = document.querySelector("select[name=district]"); const o = document.createElement("option"); o.value = "苓雅區"; o.textContent = "x"; s.appendChild(o); s.value = "苓雅區"; s.dispatchEvent(new Event("change", { bubbles: true })); });
await p.click("button:has-text('Continue')"); await p.waitForURL(/step=info/); await p.fill("#email", "mei@example.com"); await p.check("[name=terms]");
await p.click("button:has-text('Place order')"); await p.waitForTimeout(2000);
ok((await p.locator("text=fake NewebPay").count()) === 0, "mismatched district is not accepted");
ok(sql(`select count(*) from "order" where user_id=${ME} and shipping='home' and created_at > now() - interval '2 minutes'`) === "0", "no order created for the forged address");
// now the real choice
await p.goto(B + "/checkout"); await p.waitForTimeout(1200);
await p.click("text=Home delivery"); await p.fill("#recipientName", "Chen Mei-Ling");
await p.selectOption("select[name=city]", "Taipei City"); await p.selectOption("select[name=district]", "大安區"); await p.fill("input[name=street]", "忠孝東路四段1號");
await p.click("button:has-text('Continue')"); await p.waitForURL(/step=info/);
ok((await p.textContent("main")).includes("臺北市大安區忠孝東路四段1號") || (await p.textContent("main")).includes("Taipei"), "summary shows the address");
await p.fill("#email", "mei@example.com"); await p.check("[name=terms]"); await p.click("button:has-text('Place order')"); await p.waitForSelector("text=fake NewebPay");
const addr = sql(`select address from "order" where user_id=${ME} order by id desc limit 1`);
ok(addr === "臺北市大安區忠孝東路四段1號", "order address is Chinese: " + addr);
// English labels in EN, Chinese in 繁中
await p.goto(B + "/checkout"); await p.waitForTimeout(800); await p.click("text=Home delivery"); await p.selectOption("select[name=city]", "Taipei City");
ok((await p.locator("select[name=district] option").nth(1).textContent()).includes("Dist."), "EN labels: " + await p.locator("select[name=district] option").nth(1).textContent());
sql(`delete from "order" where user_id=${ME} and created_at > now() - interval '10 minutes' and shipping='home'; delete from cart_item where user_id=${ME}; update "user" set city=null, district=null, street=null where phone_number='+886987654321'`);
console.log("errors:", errs); console.log(`pass ${pass} fail ${fail}`); await b.close();
