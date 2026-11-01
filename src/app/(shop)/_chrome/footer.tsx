import Link from "next/link";
import { getT } from "@/i18n/server";
import { LangSwitch } from "./lang-switch";
import type { Social } from "@/lib/content-core";
import type { NavItem } from "@/lib/content";

// Prototype footer: grey block, upper-case links (the admin edits them), round IG / LINE buttons, language switch, ©. Room at the bottom for the floating + button.
export async function Footer({ links, social }: { links: NavItem[]; social: Social }) {
  const t = await getT();
  const circle = "grid size-[34px] place-items-center rounded-full border border-[#999] text-[9px]";
  return (
    <>
    <footer className="mt-auto bg-[#f2f2f2] px-5 pt-7 pb-[100px] text-[12px] tracking-[.06em] text-neutral-900 lg:hidden">
      <div className="mx-auto flex max-w-5xl flex-col gap-3">
        {links.length > 0 && (
          <nav aria-label="Footer" className="flex flex-col gap-3">
            {links.map((l) => (l.href.startsWith("/") ? <Link key={l.id} href={l.href} className="uppercase hover:underline">{l.label}</Link> : <a key={l.id} href={l.href} target="_blank" rel="noopener noreferrer" className="uppercase hover:underline">{l.label}</a>))}
          </nav>
        )}
        <div className="mt-2 flex items-center justify-between">
          <div className="flex gap-2.5">
            {social.instagram && <a href={social.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className={circle}>IG</a>}
            {social.line && <a href={social.line} target="_blank" rel="noopener noreferrer" aria-label="LINE" className={circle}>LINE</a>}
          </div>
          <LangSwitch variant="segmented" />
        </div>
        <p className="text-[11px] leading-relaxed tracking-normal text-neutral-500">
          {t("Anti-fraud: 9Lab never asks you to change payment settings or use an ATM. Hotline 165.")}<br />© {new Date().getFullYear()} 9Lab Taiwan
        </p>
      </div>
    </footer>
    <footer className="mt-auto hidden bg-[var(--shop-card)] px-8 pt-14 pb-10 text-[var(--shop-ink)] lg:block">
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-[1.2fr_2fr] gap-12">
          <div>
            <p className="text-3xl font-extrabold tracking-wide">9LAB</p>
            <p className="mt-2 font-mono text-[11px] tracking-[.2em] text-neutral-500">{t("SCIENCE IN EVERY DROP")}</p>
            <div className="mt-6 flex gap-3">
              {social.instagram && <a href={social.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="grid size-10 place-items-center rounded-full border border-neutral-400 transition-colors hover:bg-[var(--shop-ink)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".6" fill="currentColor" /></svg></a>}
              {social.line && <a href={social.line} target="_blank" rel="noopener noreferrer" aria-label="LINE" className="grid size-10 place-items-center rounded-full border border-neutral-400 text-[10px] font-semibold transition-colors hover:bg-[var(--shop-ink)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2">LINE</a>}
            </div>
          </div>
          {links.length > 0 && (
            <nav aria-label="Footer" className="grid grid-cols-3 gap-8 text-sm">
              {[0, 1, 2].map((c) => (
                <ul key={c} className="flex flex-col gap-3">
                  {links.filter((_, k) => k % 3 === c).map((l) => (
                    <li key={l.id}>{l.href.startsWith("/") ? <Link href={l.href} className="hover:underline">{l.label}</Link> : <a href={l.href} target="_blank" rel="noopener noreferrer" className="hover:underline">{l.label}</a>}</li>
                  ))}
                </ul>
              ))}
            </nav>
          )}
        </div>
        <div className="mt-10 flex items-center justify-between gap-8 border-t border-neutral-300 pt-6 text-xs text-neutral-500">
          <p className="max-w-2xl leading-relaxed">{t("Anti-fraud: 9Lab never asks you to change payment settings or use an ATM. Hotline 165.")}<br />© {new Date().getFullYear()} 9Lab Taiwan</p>
          <LangSwitch variant="segmented" />
        </div>
      </div>
    </footer>
    </>
  );
}
