// 7-ELEVEN store picker e2e (logistics phase 1): second dev server (:3100, NEWEBPAY_LOGISTICS=1) + a mock NewebPay store map (:3197).
import { execSync, spawn } from "node:child_process";
import { createCipheriv, createDecipheriv } from "node:crypto";
import { cpSync, mkdirSync, openSync, rmSync } from "node:fs";
import { chromium } from "playwright";
const W = process.cwd(); process.loadEnvFile(W + "/.env");
const { sha } = await import(W + "/src/lib/newebpay.ts");
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const K = process.env.NEWEBPAY_HASH_KEY, IV = process.env.NEWEBPAY_HASH_IV;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const enc = (o) => { const c = createCipheriv("aes-256-cbc", K, IV); return c.update(JSON.stringify(o), "utf8", "hex") + c.final("hex"); };
const dec = (h) => { const d = createDecipheriv("aes-256-cbc", K, IV); return Object.fromEntries(new URLSearchParams(d.update(h, "hex", "utf8") + d.final("utf8"))); };

// the shared sandbox (scripts/mock-newebpay.mjs) plays NewebPay's store map: the test clicks a store like a shopper would
const { createMock } = await import(W + "/scripts/mock-newebpay.mjs");
const mock = createMock({ port: 3197, quiet: true }); await mock.listen();
const lastMap = () => mock.state.calls.filter((c) => c.api === "storeMap").at(-1);
const pick = async (p, id, back) => { await p.waitForURL("http://localhost:3197/API/Logistic/storeMap", { timeout: 15000 }); await p.click(`[data-store="${id}"] button`); await p.waitForURL(back, { timeout: 15000 }); await p.waitForTimeout(1200); };

const D = W + "/../.e2e-copy";
rmSync(D, { recursive: true, force: true }); mkdirSync(D, { recursive: true });
for (const x of ["src", "public", "drizzle", "package.json", "next.config.ts", "tsconfig.json", "postcss.config.mjs", "components.json", ".env"]) cpSync(`${W}/${x}`, `${D}/${x}`, { recursive: true });
execSync(`cp -al "${W}/node_modules" "${D}/node_modules"`, { stdio: "ignore" }); mkdirSync(D + "/uploads", { recursive: true });
const srv = spawn("npx", ["next", "dev", "-p", "3100"], { cwd: D, env: { ...process.env, BETTER_AUTH_URL: "http://localhost:3100", NEWEBPAY_LOGISTICS: "1", NEWEBPAY_LOGISTICS_URL: "http://localhost:3197/API/Logistic" }, stdio: ["ignore", openSync(process.env.E2E_LOG ?? "/dev/null", "w"), openSync(process.env.E2E_LOG ?? "/dev/null", "a")] });
const ME = `(select id from "user" where phone_number='+886987654321')`;
const done = async (b) => { await b?.close(); srv.kill("SIGTERM"); await mock.close(); rmSync(D, { recursive: true, force: true });
  sql(`delete from user_coupon where order_id in (select id from "order" where user_id=${ME} and created_at > now() - interval '30 minutes'); delete from order_item where order_id in (select id from "order" where user_id=${ME} and created_at > now() - interval '30 minutes'); delete from "order" where user_id=${ME} and created_at > now() - interval '30 minutes'; delete from cart_item where user_id=${ME}; update "user" set default_store_id=null, default_store_name=null where phone_number='+886987654321'`);
  console.log(`pass ${pass} fail ${fail}`); process.exit(fail ? 1 : 0); };
process.on("uncaughtException", (e) => { console.log("CRASH:", String(e.message).split("\n")[0]); done(); }); // never leave the second server running
for (let i = 0; i < 90; i++) { try { if ((await fetch("http://localhost:3100/login")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 1000)); }

sql(`delete from rate_limit; delete from sms_log; delete from cart_item where user_id=${ME}; update "user" set default_store_id=null, default_store_name=null where phone_number='+886987654321'`);
const b = await chromium.launch(); const errs = [];
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on("pageerror", (e) => errs.push(e.message));
let gw = null;
await p.route("https://ccore.newebpay.com/**", (r) => { gw = new URLSearchParams(r.request().postData()); r.fulfill({ body: "<h1>fake NewebPay</h1>", contentType: "text/html" }); });
const B = "http://localhost:3100";
await p.goto(B + "/login"); await p.waitForTimeout(800); await p.fill("#phone", "0987 654 321"); await p.click("text=Continue"); await p.waitForSelector("#code"); await p.waitForTimeout(300);
await p.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await p.click("text=Verify"); await p.waitForURL((u) => u.pathname !== "/login");
const addCream = async () => { await p.goto(`${B}/products/ceramide-barrier-repair-cream`); await p.click("button:has-text('30 ml')"); await p.click("text=ADD TO CART"); await p.click("[aria-label=Close]"); await p.waitForTimeout(500); };
await addCream(); await p.goto(B + "/checkout"); await p.waitForTimeout(1200);

await p.click("text=7-ELEVEN store pickup"); await p.fill("#recipientName", "Chen Mei-Ling");
ok((await p.textContent("main")).includes("not selected"), "strip says not selected");
if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/store-1.png` });
ok(await p.locator("button:has-text('Continue')").isDisabled(), "Continue disabled without a store");
await p.click("text=Choose store →"); await pick(p, "131386", `${B}/checkout`);
ok(lastMap()?.plain.LgsType === "C2C" && lastMap()?.plain.ShipType === "1" && lastMap()?.plain.ReturnURL === `${B}/api/newebpay/store`, "store map request fields: " + JSON.stringify(lastMap()?.plain));
ok(lastMap()?.fields.UID_ === process.env.NEWEBPAY_MERCHANT_ID && lastMap()?.hashOk, "UID and hash on the request");
ok((await p.textContent("main")).includes("示範忠孝門市 #131386"), "strip shows the chosen store");
if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/store-2.png` });
ok((await p.inputValue("#recipientName")) === "Chen Mei-Ling", "typed name restored after the trip");
ok(await p.locator("button:has-text('Continue')").isEnabled(), "Continue enabled with a store");

// tampered cookie → store forgotten
const ck = (await p.context().cookies()).find((c) => c.name === "9lab_store");
ok(!!ck && ck.httpOnly, "signed store cookie, HttpOnly");
await p.context().addCookies([{ ...ck, value: ck.value.replace(/.$/, ck.value.endsWith("A") ? "B" : "A") }]); await p.reload(); await p.waitForTimeout(800);
await p.click("text=7-ELEVEN store pickup").catch(() => {}); await p.waitForTimeout(300);
ok((await p.textContent("main")).includes("not selected"), "tampered cookie is ignored");
await p.context().addCookies([ck]); // restore the real one

// forged return (wrong hash) → no store
const r = await fetch(`${B}/api/newebpay/store`, { method: "POST", redirect: "manual", body: new URLSearchParams({ Status: "SUCCESS", EncryptData: enc({ StoreID: "1", StoreName: "Evil" }), HashData: "0".repeat(64) }) });
ok(r.status === 303 && r.headers.get("location")?.includes("store=failed") && !r.headers.get("set-cookie"), "forged return rejected: " + r.status + " " + r.headers.get("location"));

// place the order: store comes from the cookie, payment request has no CVSCOM
await p.goto(B + "/checkout"); await p.waitForTimeout(1200); await p.click("text=7-ELEVEN store pickup"); await p.fill("#recipientName", "Chen Mei-Ling");
await p.click("button:has-text('Continue')"); await p.waitForURL(/step=info/); await p.fill("#email", "mei@example.com"); await p.check("[name=terms]");
await p.click("button:has-text('Place order')"); await p.waitForSelector("text=fake NewebPay");
const row = sql(`select store_id||'|'||store_name||'|'||address from "order" where user_id=${ME} order by id desc limit 1`);
ok(row === "131386|示範忠孝門市|臺北市中正區忠孝東路一段1號", "order has the store: " + row);
const mpg = (() => { const d = createDecipheriv("aes-256-cbc", K, IV); return Object.fromEntries(new URLSearchParams(d.update(gw.get("TradeInfo"), "hex", "utf8") + d.final("utf8"))); })();
ok(!("CVSCOM" in mpg), "payment request has no CVSCOM when the picker is on");
ok(sql(`select default_store_name from "user" where phone_number='+886987654321'`) === "示範忠孝門市", "first store saved as the member's default");
ok(!(await p.context().cookies()).some((c) => c.name === "9lab_store"), "store cookie cleared after the order");
// default store: next visit has it preselected, and an order without a fresh pick uses it (address included)
await addCream(); await p.goto(B + "/checkout"); await p.waitForTimeout(1200); await p.click("text=7-ELEVEN store pickup");
ok((await p.textContent("main")).includes("示範忠孝門市 #131386") && !(await p.textContent("main")).includes("not selected"), "default store is preselected at checkout");
ok(await p.locator("button:has-text('Continue')").isEnabled(), "Continue enabled with the default store");
await p.fill("#recipientName", "Chen Mei-Ling"); await p.click("button:has-text('Continue')"); await p.waitForURL(/step=info/); await p.fill("#email", "mei@example.com"); await p.check("[name=terms]");
await p.click("button:has-text('Place order')"); await p.waitForSelector("text=fake NewebPay");
ok(sql(`select store_id||'|'||address from "order" where user_id=${ME} order by id desc limit 1`) === "131386|臺北市中正區忠孝東路一段1號", "second order used the default store and its address");
// profile: Change store
await p.goto(B + "/member"); await p.waitForTimeout(1000);
ok((await p.textContent("main")).includes("示範忠孝門市 #131386"), "profile shows the default store");
await p.fill("[name=street]", "Kept Road 99"); await p.fill("[name=firstName]", "Keepme"); await p.selectOption("select[name=city]", "Taichung City"); await p.selectOption("select[name=district]", "西屯區");
await p.click("text=Change store →"); await pick(p, "420987", `${B}/member`);
ok((await p.inputValue("[name=street]")) === "Kept Road 99" && (await p.inputValue("[name=firstName]")) === "Keepme" && (await p.inputValue("select[name=city]")) === "Taichung City" && (await p.inputValue("select[name=district]")) === "西屯區", "unsaved profile edits survive the store map");
ok(/^M/.test(lastMap()?.plain.MerchantOrderNo ?? ""), "profile flow uses a member token: " + lastMap()?.plain.MerchantOrderNo);
ok(sql(`select default_store_id||'|'||default_store_name||'|'||default_store_addr from "user" where phone_number='+886987654321'`) === "420987|示範高雄中正門市|高雄市苓雅區中正一路400號", "default store changed from the profile");
ok((await p.textContent("main")).includes("示範高雄中正門市 #420987"), "profile shows the new default store");
ok(!(await p.context().cookies()).some((c) => c.name === "9lab_store"), "store cookie cleared after saving the default");
ok(sql(`select coalesce(street,'')||'|'||coalesce(first_name,'') from "user" where phone_number='+886987654321'`) !== "Kept Road 99|Keepme", "the kept edits were not saved on their own (still unsaved)");
// the auth library's update-user endpoint must not be able to forge a default store (placeOrder trusts it)
const forged = await p.request.post(`${B}/api/auth/update-user`, { data: { defaultStoreId: "999999", defaultStoreName: "FORGED", defaultStoreAddr: "Nowhere 1" }, headers: { origin: B } });
ok(forged.status() >= 400 && sql(`select coalesce(default_store_name,'') from "user" where phone_number='+886987654321'`) !== "FORGED", "update-user cannot forge the default store: " + forged.status());
// the default-store route needs a signed-in member and a signed cookie
const anon = await fetch(`${B}/api/member/default-store`, { redirect: "manual" });
ok(anon.status >= 300 && anon.status < 400 && (anon.headers.get("location") ?? "").includes("/login"), "signed-out visitor is sent to login");
const before = sql(`select default_store_name from "user" where phone_number='+886987654321'`);
await p.goto(`${B}/api/member/default-store`); await p.waitForTimeout(800);
ok(sql(`select default_store_name from "user" where phone_number='+886987654321'`) === before && p.url().includes("store=failed"), "without a signed store cookie nothing is saved");

// cap: more than NT$20,000 of goods with store pickup is blocked
sql(`delete from cart_item where user_id=${ME}; insert into cart_item(user_id, variant_id, qty) select ${ME}, v.id, least(v.stock, 99) from variant v where v.stock > 0 and v.price * least(v.stock, 99) >= 5000 order by v.id limit 6`);
const total = +sql(`select sum(v.price*c.qty) from cart_item c join variant v on v.id=c.variant_id where c.user_id=${ME}`);
await p.goto(B + "/checkout"); await p.waitForTimeout(1500);
if (!(await p.locator("text=7-ELEVEN store pickup").count())) console.log("DEBUG url:", p.url(), "|", (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 400));
await p.click("text=7-ELEVEN store pickup");
ok(total > 20000 ? (await p.textContent("main")).includes("limited to") && (await p.locator("button:has-text('Continue')").isDisabled()) : true, `over NT$20,000 (cart ${total}) is blocked`);
await p.click("text=Home delivery"); ok(!(await p.textContent("main")).includes("limited to"), "home delivery has no cap");
console.log("errors:", errs); await done(b);
