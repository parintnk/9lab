import { chromium } from "playwright";
const B = (process.env.E2E_BASE ?? "http://localhost:3000");
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL:", m)); };
const b = await chromium.launch();
const errs = [];
const ctx = async (opts = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...opts }); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !m.text().includes("hydrat") && errs.push(m.text().slice(0, 160))); return [c, p]; };
const lang = (p) => p.locator("div[lang]").first().getAttribute("lang");

// default by browser language
for (const [loc, want, heading] of [["zh-TW", "zh-Hant-TW", "歡迎回來"], ["zh-CN", "zh-Hans", "欢迎回来"], ["en-US", "en", "Welcome back"], ["th-TH", "en", "Welcome back"], ["fr-FR", "en", "Welcome back"]]) {
  const [c, p] = await ctx({ locale: loc, extraHTTPHeaders: { "accept-language": loc } });
  await p.goto(B + "/login"); await p.waitForLoadState("networkidle");
  ok((await lang(p)) === want, `${loc}: lang ${await lang(p)} want ${want}`);
  ok((await p.textContent("h1")) === heading, `${loc}: heading "${await p.textContent("h1")}"`);
  if (loc.startsWith("zh")) { const lb = await p.locator("body").innerText(); ok(!/Sign up|NEXT: SMS|Scam alert|Mobile number|By continuing/.test(lb), `${loc}: login page has no English UI left`); }
  await c.close();
}
// switch with the drawer buttons, remembered across pages and reloads
const [c, p] = await ctx({ extraHTTPHeaders: { "accept-language": "en-US" } });
await p.goto(B + "/"); await p.waitForLoadState("networkidle"); await p.keyboard.press("Escape"); // the welcome popup
await p.click("button[aria-label=Menu]");
ok((await p.locator("nav[role=dialog] >> text=Shop all").count()) === 1, "drawer in English");
await p.click("nav[role=dialog] button[lang=zh-Hant]"); await p.waitForTimeout(1500);
ok((await lang(p)) === "zh-Hant-TW", "switched to 繁中");
ok((await p.locator("nav[role=dialog] >> text=所有商品").count()) === 1, "drawer in 繁中");
ok((await p.locator("nav[role=dialog] button[aria-pressed=true]").textContent()) === "繁體中文", "current language marked");
await p.keyboard.press("Escape");
await p.goto(B + "/login"); await p.waitForLoadState("networkidle"); ok((await p.textContent("h1")) === "歡迎回來", "still 繁中 on another page");
ok((await p.locator("b:has-text(\"防詐騙提醒\")").count()) === 1 && (await p.locator("input#phone").count()) === 1, "scam alert translated");
await p.reload(); ok((await lang(p)) === "zh-Hant-TW", "remembered after reload");
// footer switcher → 简中
await p.locator("footer ul[aria-label=Language]:visible button:has-text('简体中文')").click(); await p.waitForTimeout(1500);
ok((await p.textContent("h1")) === "欢迎回来" && (await lang(p)) === "zh-Hans", "footer switch to 简中");
await p.locator("footer ul[aria-label=Language]:visible button:has-text('English')").click(); await p.waitForTimeout(1500);
ok((await p.textContent("h1")) === "Welcome back", "back to English");
// search overlay + header labels in 繁中
await p.locator("footer ul[aria-label=Language]:visible button:has-text('繁體中文')").click(); await p.waitForTimeout(1500);
await p.goto(B + "/"); await p.waitForLoadState("networkidle"); await p.keyboard.press("Escape"); // the welcome popup
ok((await p.locator("text=每一滴都是科學").count()) === 1, "tagline translated");
await p.click("button[aria-label=搜尋]"); ok((await p.locator("input[placeholder^=搜尋商品]").count()) === 1, "search overlay translated");
await p.fill("input[type=search]", "serum"); await p.waitForSelector("[role=dialog] a[href^='/products/']"); ok((await p.locator("text=查看「serum」的所有結果").count()) === 1, "placeholder filled");
await p.screenshot({ path: "e2e/out/i18n-zh-search.png", caret: "initial" });
await p.keyboard.press("Escape");
// junk cookie and junk action input ignored
await c.addCookies([{ name: "lang", value: "klingon", url: B }]);
await p.goto(B + "/login"); ok((await lang(p)) === "en", "junk cookie → falls back to the browser's language (en)");
await p.screenshot({ path: "e2e/out/i18n-en-login.png", caret: "initial" });
const [c2, p2] = await ctx({ extraHTTPHeaders: { "accept-language": "zh-TW" } });
await p2.goto(B + "/"); await p2.waitForLoadState("networkidle"); await p2.screenshot({ path: "e2e/out/i18n-zh-home.png", caret: "initial" });
console.log("errors:", JSON.stringify(errs)); console.log(`pass ${pass} fail ${fail}`);
await b.close();
