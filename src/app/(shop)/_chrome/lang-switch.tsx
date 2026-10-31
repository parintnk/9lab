"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocaleAction } from "@/i18n/actions";
import { useLocale } from "@/i18n/client";
import { LOCALE_LABEL, LOCALE_SHORT, LOCALES } from "@/i18n/locales";

// Language switch (drawer + footer). Saves the choice in a cookie, then re-renders the page in that language.
export function LangSwitch({ className = "" }: { className?: string }) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <ul aria-label="Language" className={`flex gap-2 font-mono text-[11px] tracking-[.06em] ${className}`}>
      {LOCALES.map((l) => (
        <li key={l}>
          <button type="button" lang={l} disabled={pending} aria-pressed={l === locale} title={LOCALE_LABEL[l]}
            onClick={() => start(async () => { await setLocaleAction(l); router.refresh(); })}
            className={`rounded-full border px-2.5 py-1 ${l === locale ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"}`}>
            {LOCALE_SHORT[l]}
          </button>
        </li>
      ))}
    </ul>
  );
}
