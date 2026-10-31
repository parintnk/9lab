import { cookies, headers } from "next/headers";
import { cache } from "react";
import { type Dict, type Locale, pickLocale, translate } from "./locales";
import zhHans from "./zh-Hans.json";
import zhHant from "./zh-Hant.json";

const DICTS: Record<Locale, Dict | null> = { en: null, "zh-Hant": zhHant, "zh-Hans": zhHans };
export const dictFor = (l: Locale) => DICTS[l];

/** This request's language: the saved cookie, else the browser's. */
export const getLocale = cache(async (): Promise<Locale> => pickLocale((await cookies()).get("lang")?.value, (await headers()).get("accept-language")));

/** `const t = await getT()` then `t("English text", { n })`. */
export async function getT() {
  const dict = dictFor(await getLocale());
  return (key: string, vars?: Record<string, string | number>) => translate(dict, key, vars);
}
