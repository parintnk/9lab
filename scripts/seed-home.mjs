// Dev only: fills the storefront chrome and home page like the prototype (grey placeholder pictures with their labels),
// so there's something to look at before 9Lab uploads real banners. Re-runnable: it replaces the home blocks.
//   node scripts/seed-home.mjs         (from website/, with the dev db container and ./uploads)
import { execSync } from "node:child_process";
import { mkdirSync, readdirSync, unlinkSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

const dir = process.env.UPLOAD_DIR || "./uploads";
mkdirSync(dir, { recursive: true });
const sql = (q) => execSync(`docker exec -i $(docker ps -qf name=db) psql -U app -v ON_ERROR_STOP=1 -tA`, { input: q }).toString().trim();
const esc = (v) => `'${JSON.stringify(v).replaceAll("'", "''")}'::jsonb`;

// remove placeholder pictures from an earlier run (the ones this script wrote are listed in the db blocks)
for (const b of sql("select config::text from home_block").split("\n").filter(Boolean)) for (const m of b.matchAll(/\/uploads\/([0-9a-f-]+\.webp)/g)) { try { unlinkSync(`${dir}/${m[1]}`); } catch { /* already gone */ } }

async function ph(w, h, bg, lines) {
  const text = lines.map((l, i) => {
    const font = i === 0 ? `font-family="monospace" font-size="${Math.max(w / 40, 26)}" fill="#777" letter-spacing="1"` : `font-family="sans-serif" font-weight="600" font-size="${Math.max(w / 22, 36)}" fill="#333"`;
    return `<text x="50%" y="${50 + (i - (lines.length - 1) / 2) * 6}%" text-anchor="middle" ${font}>${l.replace(/&/g, "&amp;")}</text>`;
  }).join("");
  const name = `${randomUUID()}.webp`;
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${bg}"/>${text}</svg>`)).webp({ quality: 80 }).toFile(`${dir}/${name}`);
  return `/uploads/${name}`;
}

const heroes = ["Autumn barrier care", "New: Oil-Control Gel Cream", "Gift sets", "Sensitive skin edit"];
const slides = await Promise.all(heroes.map(async (t, i) => ({ image: await ph(780, 975, ["#e6e6e6", "#e2e2e2", "#e9e9e9", "#e4e4e4"][i], [`HERO BANNER · ${i + 1} / 4`, t]), alt: t, link: "/products" })));
const small = await Promise.all([["Sensitive skin edit", "serum"], ["Gift sets", "cream"]].map(async ([t, c]) => ({ image: await ph(600, 750, "#e8e8e8", ["SMALL BANNER", t]), title: t, link: `/products?category=${c}` })));
const promo = await ph(780, 585, "#e8e8e8", ["PROMO BANNER", "Autumn barrier care"]);
const story = await ph(780, 585, "#e8e8e8", ["BRAND STORY IMAGE", "lab / founder"]);
const info = await Promise.all([["CORPORATE PURCHASE", "customer-info"], ["WEDDING GIFT", "customer-info"], ["STORE", "about"]].map(async ([t, p]) => ({ image: await ph(400, 400, "#e8e8e8", ["IMG"]), title: t, link: `/pages/${p}` })));

const blocks = [
  ["slides", { items: slides }],
  ["tiles", { heading: "", columns: 2, items: small }],
  ["products", { title: "New arrivals", mode: "newest", limit: 4, productIds: [], viewAll: "/products" }],
  ["feature", { heading: "Promotion", image: promo, title: "Buy 2, get 15% off", text: "All barrier-care products · until 10/31", button: "Shop the offer", link: "/products" }],
  ["categories", { title: "Shop by category" }],
  ["feature", { heading: "Our story", image: story, title: "Made in Taipei", text: "Formulated in Taipei for humid-climate skin. Nine active ingredients, tested on sensitive skin, nothing you don't need.", button: "Read our story", link: "/pages/about" }],
  ["tiles", { heading: "More info", columns: 3, items: info }],
];
sql(`delete from home_block;
${blocks.map(([type, c], i) => `insert into home_block(type,label,config,sort,active) values('${type}','',${esc(c)},${i},true);`).join("\n")}
insert into setting(key,value) values
 ('announcement', ${esc({ items: [{ text: "Free shipping on orders over NT$1,500", link: null }, { text: "Review any product, get NT$15 off next order", link: null }, { text: "Add us on LINE for a NT$100 coupon", link: null }] })}),
 ('social', ${esc({ instagram: "https://www.instagram.com/", line: "https://line.me/" })}),
 ('popup', ${esc({ enabled: true, title: "Join 9Lab Rewards", text: "Earn points on every order and get NT$100 off your first purchase.", button: "Join now", link: "/login" })}),
 ('popular', ${esc({ items: ["toner", "vitamin c", "sunscreen", "ceramide"] })})
 on conflict (key) do update set value = excluded.value;
update page set active = true where slug in ('about','customer-info','shipping-returns','faq');`);
console.log(`home: ${blocks.length} blocks, announcement, Instagram/LINE, popup, popular searches, 4 footer pages live`);
