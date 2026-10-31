// Keeps the storefront dictionaries in step with the code. English text is the key: `t("English text")`.
//   1. finds every t("…") in src/app/(shop) (+ shared files)
//   2. zh-Hant: keeps the keys in use, fills new ones from the prototype's dictionary, lists the rest in i18n-missing.json (exit 1)
//   3. zh-Hans: converted from zh-Hant, characters only (wording stays Taiwanese, like the prototype)
// Run: npm run i18n   (writes src/i18n/zh-Hant.json and zh-Hans.json; add the missing translations to zh-Hant.json and run again)
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import * as OpenCC from "opencc-js";

const ROOTS = ["src/app/(shop)"];
const PROTO = "../prototype/i18n/zh-Hant.json";
const files = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : []; });
const keys = new Set();
for (const r of ROOTS) for (const f of files(r)) for (const m of readFileSync(f, "utf8").matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${m[1]}"`));

for (const m of readFileSync("src/i18n/dynamic.ts", "utf8").matchAll(/"((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${m[1]}"`));

const read = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : {});
const mine = read("src/i18n/zh-Hant.json"), proto = read(PROTO);
const out = {}, missing = [];
for (const k of [...keys].sort()) { const v = mine[k] ?? proto[k]; if (v) out[k] = v; else missing.push(k); }
const toCn = OpenCC.Converter({ from: "tw", to: "cn" });
const write = (p, o) => writeFileSync(p, JSON.stringify(o, null, 1) + "\n");
write("src/i18n/zh-Hant.json", { ...out, ...Object.fromEntries(missing.map((k) => [k, ""])) }); // empty = to translate
write("src/i18n/zh-Hans.json", Object.fromEntries(Object.entries(out).map(([k, v]) => [k, toCn(v)])));
const empty = Object.entries(read("src/i18n/zh-Hant.json")).filter(([, v]) => !v).map(([k]) => k);
console.log(`keys in code: ${keys.size} · translated: ${Object.keys(out).length} · missing: ${empty.length}`);
if (empty.length) { writeFileSync("i18n-missing.json", JSON.stringify(empty, null, 1) + "\n"); console.log("fill the empty values in src/i18n/zh-Hant.json, then run again"); process.exit(1); }
