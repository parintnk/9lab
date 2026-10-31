"use client";
import { createContext, useContext } from "react";
import { type Dict, type Locale, translate } from "./locales";

const Ctx = createContext<{ locale: Locale; dict: Dict | null }>({ locale: "en", dict: null });

// ponytail: the whole dictionary for the active language goes to the browser once (the layout persists across pages);
// trim to the keys client components use if it ever grows past ~100 KB.
export function I18nProvider({ locale, dict, children }: { locale: Locale; dict: Dict | null; children: React.ReactNode }) {
  return <Ctx.Provider value={{ locale, dict }}>{children}</Ctx.Provider>;
}

export function useT() {
  const { dict } = useContext(Ctx);
  return (key: string, vars?: Record<string, string | number>) => translate(dict, key, vars);
}
export const useLocale = () => useContext(Ctx).locale;
