// Builds the client review PDF from the PNGs of shots-client-mobile.mjs. Usage: node e2e/build-client-pdf.mjs <shotsDir> <out.pdf>
import { chromium } from "playwright";
import { readdirSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
const [D, OUT] = process.argv.slice(2);
const TITLE = { "home-welcome-popup": ["Home · welcome popup", "首頁・歡迎彈窗"], home: ["Home", "首頁"], "menu-drawer": ["Menu drawer", "選單抽屜"], "search-overlay": ["Search", "搜尋"], "search-typing": ["Search · typing", "搜尋・輸入中"], "product-list": ["Product list", "商品列表"], "search-results": ["Search results", "搜尋結果"], "product-detail": ["Product page", "商品頁"], "sign-in": ["Sign in", "登入"], "sign-up": ["Sign up", "註冊"], "page-about": ["About us", "關於我們"], "page-shipping-returns": ["Shipping & returns", "運送與退換貨"], "page-faq": ["FAQ", "常見問題"], "cart-empty": ["Cart · empty", "購物車・空"], "member-profile": ["Member · profile", "會員・個人資料"], "account-menu": ["Account menu", "會員選單"], "my-coupon": ["Member · coupons", "會員・優惠券"], "my-favorite": ["Member · favorites", "會員・收藏"], "browsing-history": ["Member · browsing history", "會員・瀏覽紀錄"], "back-in-stock": ["Member · back in stock", "會員・到貨通知"], "my-orders": ["Member · orders", "會員・訂單"], "mini-cart": ["Mini cart", "迷你購物車"], cart: ["Cart", "購物車"], "checkout-1-shipping": ["Checkout 1 · shipping method", "結帳 1・運送方式"], "checkout-2-info-payment": ["Checkout 2 · info & payment", "結帳 2・資料與付款"], "order-tracking": ["Order confirmation / tracking", "訂單確認／追蹤"] };
const files = readdirSync(`${D}/en`).filter((f) => f.endsWith(".png")).sort();
const SLICE = 2080; // px of a 780px-wide image per A4 page (about 229 mm at 86 mm width)
const pages = []; let k = 0;
for (const f of files) {
  const key = f.replace(/^\d+-|\.png$/g, ""); const [en, zh] = TITLE[key] ?? [key, key];
  const h = Math.max(...["en", "zh-Hant"].map((l) => +execSync(`python3 -c "from PIL import Image;print(Image.open('${D}/${l}/${f}').size[1])"`).toString()));
  const n = Math.ceil(h / SLICE);
  for (let i = 0; i < n; i++) pages.push(`<section><h2>${++k}. ${en} <small>${zh}${n > 1 ? ` · ${i + 1}/${n}` : ""}</small></h2><div class="row">${["en", "zh-Hant"].map((l) => `<figure><div class="ph" style="height:${(Math.min(SLICE, h - i * SLICE) * 86 / 780).toFixed(1)}mm;background-image:url('file://${D}/${l}/${f}');background-position:0 -${i * SLICE * 86 / 780}mm"></div><figcaption>${l === "en" ? "English" : "繁體中文"}</figcaption></figure>`).join("")}</div></section>`);
}
const cover = `<section class="cover"><h1>9Lab website · mobile screens</h1><p class="sub">For brand (CI) review · 網站手機版畫面，供品牌識別（CI）確認 · 2026-10-31</p>
<h3>What can follow your brand identity / 可依品牌識別調整的項目</h3><table>
<tr><td><b>Logo</b></td><td>Header shows the text wordmark "9LAB". A logo file (SVG) can replace it, in the header, footer and sign-in pages. / 目前以文字「9LAB」呈現，可換成品牌標誌檔（SVG）。</td></tr>
<tr><td><b>Colors</b></td><td>Black and white with greys. Primary buttons are black; sale / new tags are outlined. One accent color (brand color) can be added to buttons, tags and links. / 目前為黑白灰；可加入一個品牌主色。</td></tr>
<tr><td><b>Fonts</b></td><td>IBM Plex Sans for text, IBM Plex Mono for small capital labels. Chinese uses the device font. Brand fonts can replace both. / 英文使用 IBM Plex；中文使用裝置字體，可換成品牌字體。</td></tr>
<tr><td><b>Photography</b></td><td>All images are grey placeholders: hero (4:5), two small banners, product (square), category circles, story and info blocks. Your photos set the real mood. / 所有圖片均為灰色佔位，實際氛圍取決於品牌照片。</td></tr>
<tr><td><b>Shapes</b></td><td>Pill-shaped secondary buttons, square primary buttons and inputs, thin lines. Radius and line weight can be changed globally. / 圓角、線條粗細可全站統一調整。</td></tr>
<tr><td><b>Top strips</b></td><td>Announcement bar and the "SCIENCE IN EVERY DROP" strip: text and colors are editable in the admin. / 公告列與標語列可在後台編輯文字與顏色。</td></tr>
<tr><td><b>Wording</b></td><td>All text is a draft in English, 繁體中文 and 简体中文; tone of voice can follow your brand guide. / 文案為草稿，可依品牌語氣調整。</td></tr></table>
<p class="sub">Desktop screens are a separate design and not shown here. / 桌面版另行設計，不在此份文件中。</p></section>`;
const html = `<!doctype html><meta charset="utf-8"><style>@page{size:A4;margin:12mm}body{font-family:"Noto Sans CJK TC",sans-serif;margin:0;color:#111}section{break-after:page;height:268mm;overflow:hidden}section:last-child{break-after:auto}
h1{font-size:22pt;margin:10mm 0 4px}h2{font-size:12pt;margin:0 0 4mm}h2 small{color:#666;font-weight:400}h3{margin-top:10mm}.sub{color:#555;font-size:10pt}
.row{display:flex;gap:8mm;justify-content:center}figure{margin:0;text-align:center}.ph{width:86mm;height:230mm;background-size:86mm auto;background-repeat:no-repeat;border:1px solid #ccc}figcaption{font-size:9pt;color:#666;margin-top:2mm}
table{border-collapse:collapse;font-size:9.5pt;width:100%}td{border:1px solid #bbb;padding:5px 8px;vertical-align:top}td:first-child{width:26mm}</style>${cover}${pages.join("")}`;
writeFileSync(`${OUT}.html`, html);
const b = await chromium.launch(); const p = await b.newPage(); await p.goto(`file://${OUT}.html`); await p.waitForTimeout(1500);
await p.pdf({ path: OUT, format: "A4", printBackground: true, preferCSSPageSize: true }); await b.close(); console.log(pages.length + 1, "pages");
