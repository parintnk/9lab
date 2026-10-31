"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";
import { SearchIcon } from "./_chrome/icons";
import { nt } from "@/lib/shop";
import { Q_MAX, SUGGEST_MIN } from "@/lib/search-core";
import type { Suggestion } from "@/lib/catalog";

const RECENT_KEY = "9lab:recent";

// WF 2.4 · full-screen search: Popular searches before typing, suggestions after 2 characters.
export function SearchOverlay({ popular }: { popular: string[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Suggestion[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const saveRecent = (r: string[]) => { setRecent(r); try { localStorage.setItem(RECENT_KEY, JSON.stringify(r)); } catch { /* private mode: not remembered */ } };
  const close = () => { setOpen(false); setQ(""); setHits([]); };

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);

  useEffect(() => {
    const t = q.trim();
    if (t.length < SUGGEST_MIN) return;
    const ctl = new AbortController();
    const id = setTimeout(() => {
      fetch(`/api/search/suggest?q=${encodeURIComponent(t)}`, { signal: ctl.signal })
        .then((r) => r.json()).then(setHits).catch(() => {});
    }, 250);
    return () => { clearTimeout(id); ctl.abort(); };
  }, [q]);

  const go = (term: string) => {
    const t = term.trim();
    if (!t) return;
    saveRecent([t, ...recent.filter((r) => r.toLowerCase() !== t.toLowerCase())].slice(0, 5));
    close();
    router.push(`/search?q=${encodeURIComponent(t)}`);
  };
  const typed = q.trim().length >= SUGGEST_MIN;

  return (
    <>
      <button type="button" aria-label={t("Search")} onClick={() => { try { setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]")); } catch { /* broken value = no history */ } setOpen(true); }} className="grid size-10 place-items-center"><SearchIcon /></button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={t("Search")} className="fixed inset-0 z-50 overflow-y-auto bg-white">
          <div className="mx-auto max-w-xl">
            <form onSubmit={(e) => { e.preventDefault(); go(q); }} className="flex items-center gap-4 border-b border-neutral-200 px-4 py-3">
              <label className="relative min-w-0 flex-1">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 !size-[18px] -translate-y-1/2" />
              <input autoFocus type="search" value={q} maxLength={Q_MAX} onChange={(e) => setQ(e.target.value)} placeholder={t("Search products, ingredients…")}
                  className="h-[42px] w-full rounded-full border border-neutral-900 pr-4 pl-10 text-sm outline-none" />
              </label>
              <button type="button" onClick={close} className="text-sm underline">{t("Cancel")}</button>
            </form>
            {!typed && popular.length > 0 && (
              <section className="mt-6 px-4">
                <h2 className="text-xs font-bold tracking-[.14em] text-neutral-600 uppercase">{t("Popular searches")}</h2>
                <ul className="mt-2 flex flex-wrap gap-2 text-sm">
                  {popular.map((p) => <li key={p}><button type="button" onClick={() => go(p)} className="rounded-full border border-neutral-300 px-4 py-2 text-[13px]">{p}</button></li>)}
                </ul>
              </section>
            )}
            {!typed && recent.length > 0 && (
              <section className="mt-6 px-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold tracking-[.14em] text-neutral-600 uppercase">{t("Recent")}</h2>
                  <button type="button" onClick={() => saveRecent([])} className="text-xs text-neutral-500 underline">{t("Clear")}</button>
                </div>
                <ul className="mt-2">
                  {recent.map((r) => (
                    <li key={r} className="flex items-center justify-between">
                      <button type="button" onClick={() => go(r)} className="flex-1 py-2.5 text-left text-sm">{r}</button>
                      <button type="button" aria-label={t("Remove")} onClick={() => saveRecent(recent.filter((x) => x !== r))} className="px-2 text-neutral-400">×</button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {typed && (
              <ul className="mt-2 divide-y divide-neutral-100 px-4">
                {hits.map((h) => (
                  <li key={h.slug}>
                    <Link href={`/products/${h.slug}`} onClick={close} className="flex items-center gap-3 py-2.5 text-sm">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {h.image ? <img src={h.image} alt="" className="size-12 rounded object-cover" /> : <span className="size-12 rounded bg-neutral-100" />}
                      <span className="min-w-0 flex-1 truncate">{h.name}</span>
                      <span className="font-semibold">{nt(h.price)}</span>
                    </Link>
                  </li>
                ))}
                <li className="py-3"><button type="button" onClick={() => go(q)} className="text-sm underline">{t("See all results for “{q}”", { q: q.trim() })}</button></li>
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  );
}
