// Storefront languages. English is the source text and the key of every translation (see scripts/i18n.mjs).
export const LOCALES = ["en", "zh-Hant", "zh-Hans"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_LABEL: Record<Locale, string> = { en: "English", "zh-Hant": "繁體中文", "zh-Hans": "简体中文" };
export const LOCALE_SHORT: Record<Locale, string> = { en: "EN", "zh-Hant": "繁中", "zh-Hans": "简中" };
export const HTML_LANG: Record<Locale, string> = { en: "en", "zh-Hant": "zh-Hant-TW", "zh-Hans": "zh-Hans" };
export const isLocale = (v: unknown): v is Locale => (LOCALES as readonly unknown[]).includes(v);

/** Map one browser language tag to ours, or null. Bare "zh" → 繁中 (this is a Taiwan shop). */
function fromTag(tag: string): Locale | null {
  const t = tag.trim().toLowerCase();
  if (t === "en" || t.startsWith("en-")) return "en";
  if (t === "zh-cn" || t === "zh-sg" || t.startsWith("zh-hans")) return "zh-Hans";
  if (t === "zh" || t.startsWith("zh-")) return "zh-Hant"; // zh-tw, zh-hk, zh-mo, zh-hant…
  return null;
}

/** The saved choice wins; otherwise the first supported language the browser asks for (by q, then order); otherwise English. */
export function pickLocale(cookie?: string | null, acceptLanguage?: string | null): Locale {
  if (isLocale(cookie)) return cookie;
  const ranked = (acceptLanguage ?? "").split(",").map((part, i) => {
    const [tag, ...params] = part.split(";");
    const q = Number(params.find((p) => p.trim().startsWith("q="))?.trim().slice(2) ?? 1);
    return { tag, q: Number.isFinite(q) ? q : 0, i };
  }).filter((x) => x.q > 0).sort((a, b) => b.q - a.q || a.i - b.i);
  for (const { tag } of ranked) { const l = fromTag(tag); if (l) return l; }
  return "en";
}

export type Dict = Record<string, string>;
const fill = (s: string, vars?: Record<string, string | number>) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s);

/** Translate an English source string. No dictionary, or no entry → the English text, so a missing translation never breaks a page. `{name}` placeholders are filled from `vars`. */
export function translate(dict: Dict | null | undefined, key: string, vars?: Record<string, string | number>): string {
  return fill(dict?.[key] || key, vars); // "" = not translated yet (scripts/i18n.mjs leaves those empty)
}
