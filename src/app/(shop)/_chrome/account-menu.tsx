"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/client";
import { authClient } from "@/lib/auth-client";
import { UserIcon } from "./icons";
import type { NavItem } from "@/lib/content";

// WF 3.1: tap the member icon → "Hi, name · tier · N points" + the menu items (the admin edits them) + Sign out.
export function AccountMenu({ member, items }: { member: { name: string; tier: string; points: number; coupons: number } | null; items: NavItem[] }) {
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
        <div className="absolute right-0 z-30 mt-1 w-[230px] border border-neutral-200 bg-white text-sm shadow-lg">
          <p className="px-4 py-3.5">
            <span className="block text-[13px] font-bold">{t("Hi, {name}", { name: member.name })}</span>
            <span className="block text-xs font-normal text-neutral-500 first-letter:uppercase">{member.tier} · {member.points} {member.points === 1 ? t("point") : t("points")}</span>
          </p>
          <ul className="border-t border-neutral-200">
            {items.map((l) => (
              <li key={l.id}><Link href={l.href} onClick={() => setOpen(false)} className="flex items-center justify-between px-4 py-3.5 hover:bg-neutral-50">{l.label}{l.href === "/member/coupons" && member.coupons > 0 && <span className="grid size-5 place-items-center rounded-full bg-neutral-900 text-[11px] text-white">{member.coupons}</span>}</Link></li>
            ))}
          </ul>
          <button type="button" className="block w-full border-t border-neutral-200 px-4 py-3.5 text-left text-neutral-500 hover:bg-neutral-50"
            onClick={async () => { await authClient.signOut(); setOpen(false); router.replace("/"); router.refresh(); }}>
            {t("Sign out")}
          </button>
        </div>
      )}
    </div>
  );
}
