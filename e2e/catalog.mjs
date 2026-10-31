import { chromium } from "playwright";
import { execSync } from "node:child_process";
import { createCipheriv, createDecipheriv } from "node:crypto";
import { createRequire } from "node:module";
const W = process.cwd();
process.loadEnvFile(W + "/.env");
const sharp = createRequire(W + "/package.json")("sharp");
const { sha } = await import(W + "/src/lib/newebpay.ts");
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -tA`, { input: q }).toString().trim();
const B = (process.env.E2E_BASE ?? "http://localhost:3000"), K = process.env.NEWEBPAY_HASH_KEY, IV = process.env.NEWEBPAY_HASH_IV;
const ME = `(select id from "user" where phone_number='+886987654321')`;
let last = "(start)";
const check = (label, got, want) => (last = label, console.log(`${got === want ? "PASS" : "FAIL"}  ${label}: ${got}${got === want ? "" : `  (wanted ${want})`}`));
// Real pointer drag: press, move past dnd-kit's 5px activation distance, glide to the target, release.
async function drag(page, from, to) {
  const f = await from.boundingBox(), t = await to.boundingBox();
  const fx = f.x + f.width / 2, fy = f.y + f.height / 2;
  await page.mouse.move(fx, fy); await page.mouse.down();
  await page.mouse.move(fx + 8, fy + 8, { steps: 4 });
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 15 });
  await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(1200);
}
const png = (r, g, b) => sharp({ create: { width: 1200, height: 900, channels: 3, background: { r, g, b } } }).png().toBuffer();
const file = async (name, r, g, b) => ({ name, mimeType: "image/png", buffer: await png(r, g, b) });

// ── clean slate: earlier e2e leftovers
sql(`delete from points_ledger where order_id in (select o.id from "order" o join order_item oi on oi.order_id=o.id join variant v on v.id=oi.variant_id join product p on p.id=v.product_id where p.slug like 'e2e-%');
     delete from "order" where id in (select oi.order_id from order_item oi join variant v on v.id=oi.variant_id join product p on p.id=v.product_id where p.slug like 'e2e-%');
     delete from product where slug like 'e2e-%'; delete from category where slug='e2e-child'; delete from category where slug in ('e2e-parent','e2e-sibling');
     delete from admin_login_attempt; delete from admin_session; delete from rate_limit; delete from sms_log where phone='+886987654321'; delete from cart_item where user_id=${ME}`);

const b = await chromium.launch();
const errs = []; const watch = (p) => { p.on("pageerror", (e) => errs.push(new URL(p.url()).pathname + " :: " + e.message.slice(0, 300))); p.on("console", (m) => m.type() === "error" && !/Failed to load resource|favicon/.test(m.text()) && errs.push("after[" + last + "] " + p.url().replace(B, "") + " :: " + m.text().slice(0, 7000).replace(/\n+/g, " ⏎ "))); };
const actx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const a = await actx.newPage(); watch(a);
const toastOf = async (p, text) => p.waitForSelector(`text=${text}`, { timeout: 15000 });

// ── admin login
await a.goto(B + "/admin/login"); await a.fill("#email", "admin@9lab.test"); await a.fill("#password", "dev-admin-password-1"); await a.click("button:has-text('Sign in')"); await a.waitForURL((u) => u.pathname === "/admin");

// ── products list: counts vs SQL, search
await a.goto(B + "/admin/products", { timeout: 90000 }); await a.waitForSelector("[role=tab]");
const tabs = Object.fromEntries((await a.locator("[role=tab]").allTextContents()).map((t) => { const m = t.match(/^(.*?)(\d+)$/); return [m[1], +m[2]]; }));
check("products: All", tabs["All"], +sql(`select count(*) from product`)); check("products: Hidden", tabs["Hidden"], +sql(`select count(*) from product where not active`));
check("products: Low stock", tabs["Low stock"], +sql(`select count(*) from product p where active and exists (select 1 from variant v where v.product_id=p.id and v.active and v.stock<=5)`));
await a.goto(B + "/admin/products?q=" + encodeURIComponent("ceramide")); await a.waitForSelector("tbody tr"); check("search 'ceramide'", await a.locator("tbody tr").count(), 1);
await a.goto(B + "/admin/products?q=%25"); await a.waitForSelector("h1"); await a.waitForTimeout(500);
check("search '%' matches the literal % (Niacinamide 10%), not everything", (await a.locator("tbody tr").allTextContents()).map((t) => t.startsWith("Niacinamide")).join(), "true");
await a.goto(B + "/admin/products?q=_"); await a.waitForSelector("h1"); await a.waitForTimeout(500); check("search '_' is literal", await a.locator("tbody tr").count(), 0);
await a.goto(B + "/admin/products"); await a.waitForSelector("tbody tr"); await a.waitForTimeout(500); await a.screenshot({ path: "e2e/out/products-list.png", caret: "initial" });

// ── categories: parent + child, cycle rejected
await a.goto(B + "/admin/categories"); await a.waitForSelector("h1:has-text('Categories')");
await a.click("button:has-text('New category')"); await a.fill("#cat-name", "E2E Parent");
check("slug auto-filled from the name", await a.inputValue("#cat-slug"), "e2e-parent");
await a.click("[role=dialog] button:has-text('Save')"); await toastOf(a, "Category added");
await a.click("button:has-text('New category')"); await a.fill("#cat-name", "E2E Child");
await a.click("#cat-parent"); await a.click("[role=option]:has-text('E2E Parent')"); await a.click("[role=dialog] button:has-text('Save')"); await toastOf(a, "Category added");
check("child category's parent", sql(`select p.slug from category c join category p on p.id=c.parent_id where c.slug='e2e-child'`), "e2e-parent");
await a.waitForTimeout(800);
await a.click("button:has-text('New category')"); await a.fill("#cat-name", "E2E Sibling"); await a.click("[role=dialog] button:has-text('Save')"); await toastOf(a, "Category added"); await a.waitForTimeout(1200);
const sortOf = (slug) => +sql(`select sort from category where slug='${slug}'`);
check("sibling starts after the parent", sortOf("e2e-sibling") > sortOf("e2e-parent"), true);
await drag(a, a.locator("tr:has-text('E2E Sibling') button[aria-label^='Drag']"), a.locator("tr:has-text('E2E Parent') button[aria-label^='Drag']"));
check("drag a category above its sibling", sortOf("e2e-sibling") < sortOf("e2e-parent"), true);
const snap = () => sql(`select string_agg(slug || ':' || coalesce(parent_id::text,'-') || ':' || sort, ',' order by id) from category where slug like 'e2e-%'`);
const catBefore = snap();
await drag(a, a.locator("tr:has-text('E2E Child') button[aria-label^='Drag']"), a.locator("tr:has-text('E2E Sibling') button[aria-label^='Drag']"));
check("dropping a sub-category onto another family changes nothing", snap(), catBefore);
await a.reload(); await a.waitForSelector("h1:has-text('Categories')");
check("order survives a reload (parent still shown above its child)", (await a.locator("tbody tr").allTextContents()).map((t) => t.match(/E2E (Parent|Child|Sibling)/)?.[0]).filter(Boolean).join(), "E2E Sibling,E2E Parent,E2E Child");
await a.locator("tr:has-text('E2E Parent') button[aria-label=Edit]").click();
check("parent can't be chosen among its own children (option missing)", (await (await a.click("#cat-parent"), a.locator("[role=option]:has-text('E2E Child')")).count()), 0);
await a.keyboard.press("Escape"); await a.keyboard.press("Escape");
await a.screenshot({ path: "e2e/out/categories.png" });

// ── new product → draft
await a.goto(B + "/admin/products/new"); await a.fill("#name", "E2E Glow Serum");
check("new product slug auto", await a.inputValue("#slug"), "e2e-glow-serum");
await a.click("#category"); await a.click("[role=option]:has-text('E2E Child')");
await a.click("button:has-text('Create product')"); await a.waitForURL(/\/admin\/products\/\d+$/); await a.waitForSelector("text=Basics");
const pid = +new URL(a.url()).pathname.split("/").pop();
check("new product starts hidden", sql(`select active from product where id=${pid}`), "f");
check("'Visible' switch is disabled while there are no options", await a.locator("#active").isDisabled(), true);

// ── photos: 2 valid + 1 fake in one go
const fake = { name: "shell.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<?php system($_GET['c']); ?>") };
await a.setInputFiles("input[type=file]", [await file("red.png", 220, 60, 60), fake, await file("blue.png", 60, 80, 220)]);
await toastOf(a, "2 photos added"); await toastOf(a, "Couldn't upload shell.jpg");
await a.waitForTimeout(800);
check("2 valid photos stored, fake refused", +sql(`select cardinality(images) from product where id=${pid}`), 2);
await a.setInputFiles("input[type=file]", [await file("green.png", 60, 200, 90)]); await a.waitForFunction(() => document.querySelectorAll("main ul li img").length === 3, null, { timeout: 15000 });
const imgs = () => sql(`select array_to_string(images, ',') from product where id=${pid}`).split(",");
const [i1, i2, i3] = imgs();
const handle = (n) => a.locator("main ul li").nth(n).locator("button[aria-label^='Drag photo']");
await drag(a, handle(2), handle(0));
check("drag photo 3 to the front (mouse)", imgs().join(), [i3, i1, i2].join());
check("first photo is the cover", (await a.locator("main ul li").nth(0).locator("text=Cover").count()), 1);
await handle(0).focus(); await a.keyboard.press("Space"); await a.waitForTimeout(250); await a.keyboard.press("ArrowRight"); await a.waitForTimeout(250); await a.keyboard.press("Space"); await a.waitForTimeout(1500);
check("move photo with the keyboard (Space, →, Space)", imgs().join(), [i1, i3, i2].join());
await a.locator("main ul li").nth(1).locator("button:has-text('Remove')").click(); await a.click("[role=alertdialog] button:has-text('Remove')"); await toastOf(a, "Photo removed"); await a.waitForTimeout(700);
check("remove photo leaves 2", imgs().length, 2);
check("remaining photos keep their order", imgs().join(), [i1, i2].join());
// an image URL from outside must be refused by the server action (rewrite the request in flight)
let tampered = false;
await a.route("**/admin/products/*", async (route) => {
  const req = route.request(); const body = req.postData() ?? "";
  if (req.method() === "POST" && req.headers()["next-action"] && body.includes("/uploads/")) { tampered = true; return route.continue({ postData: body.replace(/\/uploads\/[0-9a-f-]+\.webp/, "https://evil.example/x.png") }); }
  return route.continue();
});
const before = imgs().join();
await a.setInputFiles("input[type=file]", [await file("tamper.png", 10, 10, 10)]); await toastOf(a, "Only images uploaded here can be used");
check("request was rewritten to an external URL", tampered, true); check("external image URL refused, photos unchanged", imgs().join(), before);
await a.unroute("**/admin/products/*");

// ── options
const addRow = () => a.locator("tbody tr").last();
const fillRow = async (row, v) => { const ins = row.locator("input"); await ins.nth(0).fill(v.name); await ins.nth(1).fill(v.price); await ins.nth(2).fill(v.compare ?? ""); await ins.nth(3).fill(v.stock); };
await fillRow(addRow(), { name: "30 ml", price: "500", compare: "400", stock: "20" }); await addRow().locator("button:has-text('Add')").click(); await toastOf(a, "The compare-at price must be higher");
check("compare-at below the price refused", +sql(`select count(*) from variant where product_id=${pid}`), 0);
await fillRow(addRow(), { name: "30 ml", price: "500", compare: "650", stock: "20" }); await addRow().locator("button:has-text('Add')").click(); await toastOf(a, "Option added"); await a.waitForTimeout(800);
await fillRow(addRow(), { name: "100 ml", price: "900", stock: "3" }); await addRow().locator("button:has-text('Add')").click(); await a.waitForFunction(() => document.querySelectorAll("tbody tr").length === 3, null, { timeout: 15000 }); await a.waitForTimeout(500);
check("2 options saved", +sql(`select count(*) from variant where product_id=${pid}`), 2);
await a.locator("tbody tr").first().locator("input").nth(1).fill("520"); await a.locator("tbody tr").first().locator("button:has-text('Save')").click(); await toastOf(a, "Option saved");
check("option price edited", +sql(`select price from variant where product_id=${pid} and name='30 ml'`), 520);
await fillRow(a.locator("tbody tr").first(), { name: "30 ml", price: "abc", compare: "", stock: "20" }); await a.locator("tbody tr").first().locator("button:has-text('Save')").click(); await a.waitForFunction(() => document.body.textContent.includes("Price must be a whole number"), null, { timeout: 15000 });
check("bad price refused, DB unchanged", +sql(`select price from variant where product_id=${pid} and name='30 ml'`), 520);
await a.reload(); await a.waitForSelector("text=Options");

// ── sections
await a.fill("#new-title", "How to use"); await a.fill("#new-body", "Apply 2-3 drops\nMorning and night"); await a.click("button:has-text('Add section')"); await toastOf(a, "Section added"); await a.waitForTimeout(800);
await a.fill("#new-title", "Notes"); await a.fill("#new-body", "Patch test first"); await a.click("button:has-text('Add section')"); await a.waitForFunction(() => document.querySelectorAll("input[id^='t']").length === 2, null, { timeout: 15000 }); await a.waitForTimeout(500);
await drag(a, a.locator("button[aria-label^='Drag “']").nth(1), a.locator("button[aria-label^='Drag “']").nth(0));
check("sections reordered", sql(`select string_agg(title, ',' order by sort) from product_section where product_id=${pid}`), "Notes,How to use");

// ── visible: stale-tab check first (server must refuse "visible" with no active option)
const b2 = await actx.newPage(); watch(b2); await b2.goto(B + "/admin/products/" + pid); await b2.waitForSelector("text=Basics");
sql(`update variant set active=false where product_id=${pid}`);   // as if the options vanished while tab B was open
await b2.locator("[role=switch]").click(); await b2.locator("form button:has-text('Save')").first().click(); await toastOf(b2, "Add at least one option before making the product visible");
check("server refuses 'visible' without an active option", sql(`select active from product where id=${pid}`), "f");
sql(`update variant set active=true where product_id=${pid}`);
await b2.close();
await a.reload(); await a.waitForSelector("text=Basics"); await a.locator("[role=switch]").click(); await a.locator("form button:has-text('Save')").first().click();
for (let i = 0; i < 30 && sql(`select active from product where id=${pid}`) !== "t"; i++) await a.waitForTimeout(250); // wait for the save itself, not for a toast that might be an older one
check("product is now visible", sql(`select active from product where id=${pid}`), "t");

// ── storefront (anonymous visitor)
const vctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const v = await vctx.newPage(); watch(v);
await v.goto(B + "/products?category=e2e-parent"); await v.waitForSelector("h1");
check("parent category lists the child's product", await v.locator("main ul li:has-text('E2E Glow Serum')").count(), 1);
check("sub-category chips appear under the parent", await v.locator("nav[aria-label='Sub-categories'] a:has-text('E2E Child')").count(), 1);
await v.goto(B + "/products/e2e-glow-serum"); await v.waitForSelector("h1");
check("gallery thumbnails", await v.locator("[role=tab][aria-label^='Photo']").count(), 2);
check("options on the PDP", (await v.locator("fieldset button").allTextContents()).map((t) => t.trim()).join("|"), "30 ml|100 ml");
check("accordion order from the admin", (await v.locator("details summary").allTextContents()).map((t) => t.replace("⌄", "").trim()).join("|"), "Notes|How to use");
await v.screenshot({ path: "e2e/out/pdp-new.png", fullPage: true });

// ── customer buys → price edits flow through to cart, checkout and NewebPay
const c = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); watch(c);
let gw = null;
await c.route("https://ccore.newebpay.com/**", (r) => { gw = new URLSearchParams(r.request().postData()); r.fulfill({ body: "<h1>fake NewebPay</h1>", contentType: "text/html" }); });
await c.goto(B + "/login"); await c.waitForLoadState("networkidle"); await c.waitForTimeout(500); await c.fill("#phone", "0987 654 321"); await c.click("text=Continue"); await c.waitForSelector("#code"); await c.waitForTimeout(300);
await c.fill("#code", sql("select split_part(value, chr(58), 1) from verification order by created_at desc limit 1")); await c.click("text=Verify"); await c.waitForURL((u) => u.pathname !== "/login"); await c.waitForTimeout(500);
await c.goto(B + "/products/e2e-glow-serum"); await c.click("button:has-text('30 ml')"); await c.click("text=ADD TO CART"); await c.click("[aria-label=Close]"); await c.waitForTimeout(800);
sql(`update variant set price=480 where product_id=${pid} and name='30 ml'`);          // admin lowers the price (same effect as the edit form, which was tested above)
await c.goto(B + "/cart"); await c.waitForSelector("text=Subtotal"); check("cart uses the new price", (await c.textContent("dl")).replace(/\s+/g, " ").includes("NT$480"), true);
await c.goto(B + "/checkout"); await c.waitForTimeout(1000); await c.click("text=7-ELEVEN store pickup"); await c.fill("#recipientName", "Chen"); await c.click("button:has-text('Continue')"); await c.waitForURL(/step=info/); await c.fill("#email", "mei@example.com"); await c.check("[name=terms]");
await c.click("button:has-text('Place order')"); await c.waitForSelector("text=fake NewebPay");
const d = createDecipheriv("aes-256-cbc", K, IV); const mpg = Object.fromEntries(new URLSearchParams(d.update(gw.get("TradeInfo"), "hex", "utf8") + d.final("utf8")));
check("NewebPay Amt = new price + NT$60 shipping", +mpg.Amt, 540);
const seal = (o) => { const ci = createCipheriv("aes-256-cbc", K, IV); const t = ci.update(JSON.stringify(o), "utf8", "hex") + ci.final("hex"); return { TradeInfo: t, TradeSha: sha(t), Status: o.Status }; };
await fetch(B + "/api/newebpay/notify", { method: "POST", body: new URLSearchParams(seal({ Status: "SUCCESS", Message: "ok", Result: { MerchantID: process.env.NEWEBPAY_MERCHANT_ID, Amt: 540, TradeNo: "TE2E" + Date.now(), MerchantOrderNo: mpg.MerchantOrderNo, PaymentType: "CREDIT", StoreCode: "1", StoreName: "S", StoreAddr: "A", CVSCOMName: "C", CVSCOMPhone: "0987654321" } })) });
check("the 30 ml option now appears on an order", +sql(`select count(*) from order_item oi join variant v on v.id=oi.variant_id where v.product_id=${pid} and v.name='30 ml'`), 1);

// ── removing options: ordered → hidden, never ordered → deleted
await a.goto(B + "/admin/products/" + pid); await a.waitForSelector("text=Options");
check("Delete product is disabled once it has orders", await a.locator("button:has-text('Delete product')").isDisabled(), true);
await a.locator("tbody tr").first().locator("button[aria-label='Remove option']").click();
check("dialog explains it will be hidden", (await a.textContent("[role=alertdialog]")).includes("hidden rather than deleted"), true);
await a.click("[role=alertdialog] button:has-text('Hide')"); await toastOf(a, "Option removed"); await a.waitForTimeout(800);
check("ordered option hidden, not deleted", sql(`select active::text from variant where product_id=${pid} and name='30 ml'`), "false");
await v.goto(B + "/products/e2e-glow-serum"); await v.waitForSelector("h1"); check("hidden option gone from the PDP", (await v.locator("fieldset button").allTextContents()).map((t) => t.trim()).join("|"), "");
await a.reload(); await a.waitForSelector("text=Options");
await a.locator("tbody tr").nth(1).locator("button[aria-label='Remove option']").click(); await a.click("[role=alertdialog] button:has-text('Delete')"); await toastOf(a, "Option removed"); await a.waitForTimeout(800);
check("never-ordered option deleted", +sql(`select count(*) from variant where product_id=${pid} and name='100 ml'`), 0);
await v.reload(); await v.waitForSelector("h1"); check("no active option → 'Currently unavailable'", await v.locator("text=Currently unavailable").count(), 1);
await a.goto(B + "/admin/products?q=e2e-glow"); await a.waitForSelector("tbody tr"); check("list flags it 'No options'", await a.locator("tbody tr:has-text('No options')").count(), 1);
// the customer's cart no longer holds the hidden option
await c.goto(B + "/cart"); await c.waitForTimeout(1500); check("hidden option not purchasable via cart", (await c.textContent("main")).includes("E2E Glow Serum"), false);

// ── categories: hide, delete rules
await a.goto(B + "/admin/categories"); await a.waitForSelector("h1:has-text('Categories')");
await a.locator("tr:has-text('E2E Parent') [role=switch]").click(); await toastOf(a, "Category hidden"); await a.waitForTimeout(600);
await v.goto(B + "/products"); await v.waitForSelector("h1"); check("hidden category's chip is gone", await v.locator("nav a:has-text('E2E Parent')").count(), 0);
await a.locator("tr:has-text('E2E Parent') [role=switch]").click(); await toastOf(a, "Category is visible"); await a.waitForTimeout(500);
check("category with a sub-category can't be deleted", await a.locator("tr:has-text('E2E Parent') button[aria-label=Delete]").isDisabled(), true);
check("category holding a product can't be deleted", await a.locator("tr:has-text('E2E Child') button[aria-label=Delete]").isDisabled(), true);
await a.screenshot({ path: "e2e/out/categories.png" });

// ── dashboard low-stock links to the product editor
sql(`update variant set active=true, stock=2 where product_id=${pid} and name='30 ml'`);
await a.goto(B + "/admin"); await a.waitForSelector("text=Low stock"); const link = a.locator(`a[href='/admin/products/${pid}']`).first(); check("low-stock row links to the product", await link.count(), 1);
await link.click(); await a.waitForURL(new RegExp(`/admin/products/${pid}$`)); await a.waitForSelector("text=Basics");
await a.setViewportSize({ width: 1440, height: 1100 }); await a.screenshot({ path: "e2e/out/product-edit.png", fullPage: true });
await a.setViewportSize({ width: 390, height: 844 }); await a.goto(B + "/admin/products"); await a.waitForSelector("tbody tr"); await a.screenshot({ path: "e2e/out/products-mobile.png", caret: "initial" });

// ── access control
const anon = await fetch(B + "/admin/products", { redirect: "manual" }); check("anonymous /admin/products", anon.status + " " + new URL(anon.headers.get("location") ?? "x:/", B).pathname, "307 /admin/login");
await c.goto(B + "/admin/products"); check("signed-in CUSTOMER can't open /admin/products", new URL(c.url()).pathname, "/admin/login");
// leave the dev data as we found it: the product and categories this script made
const mine = "(select v.id from variant v join product p on p.id=v.product_id where p.slug like 'e2e%')";
const orders = `(select order_id from order_item where variant_id in ${mine})`; // the orders this script placed for its own product
sql(`delete from cart_item where variant_id in ${mine}; update user_coupon set order_id = null, used_at = null where order_id in ${orders}; delete from points_ledger where order_id in ${orders}; delete from "order" where id in ${orders}; delete from product where slug like 'e2e%'; delete from category where name like 'E2E%' and parent_id is not null; delete from category where name like 'E2E%';`);
console.log("browser errors:", errs);
await b.close();
