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
    <footer className="mt-auto bg-[#f2f2f2] px-5 pt-7 pb-[100px] lg:px-8 lg:pt-12 lg:pb-16 text-[12px] tracking-[.06em] text-neutral-900">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 lg:max-w-7xl lg:grid lg:grid-cols-[1fr_auto] lg:gap-x-12 lg:gap-y-8">
        {links.length > 0 && (
          <nav aria-label="Footer" className="flex flex-col gap-3 lg:flex-row lg:gap-8">
            {links.map((l) => (l.href.startsWith("/") ? <Link key={l.id} href={l.href} className="uppercase hover:underline">{l.label}</Link> : <a key={l.id} href={l.href} target="_blank" rel="noopener noreferrer" className="uppercase hover:underline">{l.label}</a>))}
          </nav>
        )}
        <div className="mt-2 flex items-center justify-between lg:mt-0 lg:gap-6">
          <div className="flex gap-2.5">
            {social.instagram && <a href={social.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className={circle}>IG</a>}
            {social.line && <a href={social.line} target="_blank" rel="noopener noreferrer" aria-label="LINE" className={circle}>LINE</a>}
          </div>
          <LangSwitch variant="segmented" />
        </div>
        <p className="text-[11px] lg:col-span-2 lg:border-t lg:border-neutral-300 lg:pt-6 leading-relaxed tracking-normal text-neutral-500">
          {t("Anti-fraud: 9Lab never asks you to change payment settings or use an ATM. Hotline 165.")}<br />© {new Date().getFullYear()} 9Lab Taiwan
        </p>
      </div>
    </footer>
  );
}
