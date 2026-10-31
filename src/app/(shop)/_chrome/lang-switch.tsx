"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocaleAction } from "@/i18n/actions";
import { useLocale } from "@/i18n/client";
import { LOCALE_LABEL, LOCALE_SHORT, LOCALES } from "@/i18n/locales";

// Language switch. "pills" in the drawer; "segmented" (prototype footer) joined boxes. Saves a cookie, then re-renders in that language.
export function LangSwitch({ className = "", variant = "pills" }: { className?: string; variant?: "pills" | "segmented" | "wide" }) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const seg = variant === "segmented";
  const wide = variant === "wide";
  return (
    <ul aria-label="Language" className={`flex ${wide ? "overflow-hidden rounded-full border border-neutral-900 text-[13px]" : seg ? "border border-[#999] text-[11px]" : "gap-2 font-mono text-[11px] tracking-[.06em]"} ${className}`}>
      {LOCALES.map((l) => (
        <li key={l} className={wide ? "flex-1" : undefined}>
          <button type="button" lang={l} disabled={pending} aria-pressed={l === locale} title={LOCALE_LABEL[l]}
            onClick={() => start(async () => { await setLocaleAction(l); router.refresh(); })}
            className={wide
              ? `h-10 w-full ${l === locale ? "bg-neutral-900 text-white" : "text-neutral-900"}`
              : seg
              ? `px-2.5 py-1.5 ${l === locale ? "bg-neutral-900 text-white" : "text-neutral-900"}`
              : `rounded-full border px-2.5 py-1 ${l === locale ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"}`}>
            {seg || wide ? LOCALE_LABEL[l] : LOCALE_SHORT[l]}
          </button>
        </li>
      ))}
    </ul>
  );
}
