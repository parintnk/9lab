"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/client";
import { authClient } from "@/lib/auth-client";
import { UserIcon } from "./icons";
import type { NavItem } from "@/lib/content";

// WF 3.1: tap the member icon → "Hi, name · tier · N points" + the menu items (the admin edits them) + Sign out.
export function AccountMenu({ member, items }: { member: { name: string; tier: string; points: number } | null; items: NavItem[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  if (!member) return <Link href="/login" aria-label={t("Sign in")} className="grid size-10 place-items-center"><UserIcon /></Link>;
  return (
    <div ref={box} className="relative">
      <button type="button" aria-label={t("Account")} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)} className="grid size-10 place-items-center"><UserIcon /></button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-60 rounded-lg border border-neutral-200 bg-white p-2 shadow-lg">
          <p className="px-3 py-2">
            <span className="block font-medium">{t("Hi, {name}", { name: member.name })}</span>
            <span className="block text-xs text-neutral-500 first-letter:uppercase">{member.tier} · {member.points} {member.points === 1 ? t("point") : t("points")}</span>
          </p>
          <ul className="border-t border-neutral-100 py-1">
            {items.map((l) => (
              <li key={l.id}><Link href={l.href} onClick={() => setOpen(false)} className="block rounded px-3 py-2 hover:bg-neutral-100">{l.label}</Link></li>
            ))}
          </ul>
          <button type="button" className="block w-full rounded border-t border-neutral-100 px-3 py-2 text-left hover:bg-neutral-100"
            onClick={async () => { await authClient.signOut(); setOpen(false); router.replace("/"); router.refresh(); }}>
            {t("Sign out")}
          </button>
        </div>
      )}
    </div>
  );
}
