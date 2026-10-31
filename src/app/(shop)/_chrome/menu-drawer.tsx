"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";
import { LangSwitch } from "./lang-switch";
import { ChevronLeft, ChevronRight, CloseIcon, MenuIcon } from "./icons";

export type DrawerCat = { id: number; parentId: number | null; name: string; slug: string };

// Prototype hamburger: a left drawer with the category tree. Tap a parent to step in, "Back" to step out.
export function MenuDrawer({ cats, signedIn }: { cats: DrawerCat[]; signedIn: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [path, setPath] = useState<DrawerCat[]>([]); // the parents we've stepped into
  const close = () => { setOpen(false); setPath([]); };

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);

  const here = path.at(-1) ?? null;
  const rows = cats.filter((c) => c.parentId === (here?.id ?? null));
  const hasKids = (c: DrawerCat) => cats.some((x) => x.parentId === c.id);
  const row = "flex h-12 w-full items-center justify-between px-5 text-left text-sm tracking-wide uppercase";

  return (
    <>
      <button type="button" aria-label={t("Menu")} onClick={() => setOpen(true)} className="grid size-10 place-items-center"><MenuIcon /></button>
      {open && (
        <div className="fixed inset-0 z-50">
          <button type="button" aria-label={t("Close menu")} onClick={close} className="absolute inset-0 bg-black/45" />
          <nav role="dialog" aria-modal="true" aria-label={t("Menu")} className="absolute inset-y-0 left-0 flex w-[84%] max-w-sm flex-col bg-white">
            <div className="flex h-14 flex-none items-center border-b border-neutral-200 px-2">
              <button type="button" aria-label={t("Close menu")} onClick={close} className="grid size-10 place-items-center"><CloseIcon /></button>
              <span className="flex-1 pr-10 text-center text-lg font-extrabold tracking-wide">9LAB</span>
            </div>
            {here && (
              <button type="button" onClick={() => setPath((p) => p.slice(0, -1))} className="flex h-11 items-center gap-2 bg-neutral-100 px-5 font-mono text-xs tracking-wider uppercase"><ChevronLeft />{here.name}</button>
            )}
            <ul className="flex-1 overflow-y-auto">
              {here && <li><Link href={`/products?category=${here.slug}`} onClick={close} className={`${row} border-b border-neutral-100 font-semibold`}>{t("All {name}", { name: here.name })}</Link></li>}
              {!here && <li><Link href="/products" onClick={close} className={`${row} border-b border-neutral-100 font-semibold`}>{t("Shop all")}</Link></li>}
              {rows.map((c) => (
                <li key={c.id} className="border-b border-neutral-100">
                  {hasKids(c)
                    ? <button type="button" onClick={() => setPath((p) => [...p, c])} className={row}>{c.name}<ChevronRight /></button>
                    : <Link href={`/products?category=${c.slug}`} onClick={close} className={row}>{c.name}</Link>}
                </li>
              ))}
            </ul>
            <div className="flex-none border-t border-neutral-200 px-5 py-4 text-sm">
              {signedIn ? <Link href="/member" onClick={close} className="flex items-center gap-2">{t("My account")}</Link> : <Link href="/login" onClick={close} className="flex items-center gap-2">{t("Sign in / up")}</Link>}
              <LangSwitch className="mt-4" />
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
