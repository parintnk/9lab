import Link from "next/link";
import { getT } from "@/i18n/server";
import { LangSwitch } from "./lang-switch";
import type { Social } from "@/lib/content-core";
import type { NavItem } from "@/lib/content";

// WF "Footer on every page": links the admin edits, IG / LINE, anti-fraud notice (165).
export async function Footer({ links, social }: { links: NavItem[]; social: Social }) {
  const t = await getT();
  const external = [["Instagram", social.instagram], ["LINE", social.line]].filter(([, url]) => url);
  return (
    <footer className="mt-auto border-t border-neutral-200 bg-neutral-50 py-8 text-[13px] text-neutral-600">
      <div className="mx-auto flex max-w-5xl flex-col gap-5 px-5">
        {links.length > 0 && (
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            {links.map((l) => (l.href.startsWith("/") ? <Link key={l.id} href={l.href} className="hover:underline">{l.label}</Link> : <a key={l.id} href={l.href} target="_blank" rel="noopener noreferrer" className="hover:underline">{l.label}</a>))}
          </nav>
        )}
        {external.length > 0 && (
          <p className="flex gap-4">
            {external.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-neutral-900 hover:underline">{name}</a>)}
          </p>
        )}
        <LangSwitch />
        <p className="text-xs leading-relaxed text-neutral-500">
          {t("Anti-fraud: 9Lab never asks you to change payment settings or use an ATM. Hotline 165.")}<br />© {new Date().getFullYear()} 9Lab Taiwan
        </p>
      </div>
    </footer>
  );
}
