"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";
import { SearchIcon } from "./_chrome/icons";
import { nt } from "@/lib/shop";
import { Q_MAX, SUGGEST_MIN } from "@/lib/search-core";
import type { Suggestion } from "@/lib/catalog";

// WF 2.4 · full-screen search: Popular searches before typing, suggestions after 2 characters.
export function SearchOverlay({ popular }: { popular: string[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Suggestion[]>([]);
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
    close();
    router.push(`/search?q=${encodeURIComponent(t)}`);
  };
  const typed = q.trim().length >= SUGGEST_MIN;

  return (
    <>
      <button type="button" aria-label={t("Search")} onClick={() => setOpen(true)} className="grid size-10 place-items-center"><SearchIcon /></button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={t("Search")} className="fixed inset-0 z-50 overflow-y-auto bg-white px-5 py-4">
          <div className="mx-auto max-w-xl">
            <form onSubmit={(e) => { e.preventDefault(); go(q); }} className="flex items-center gap-3">
              <input autoFocus type="search" value={q} maxLength={Q_MAX} onChange={(e) => setQ(e.target.value)} placeholder={t("Search products")}
                className="h-11 min-w-0 flex-1 rounded-full border border-neutral-300 px-4 text-sm outline-none focus:border-neutral-900" />
              <button type="button" onClick={close} className="text-sm">{t("Cancel")}</button>
            </form>
            {!typed && popular.length > 0 && (
              <section className="mt-6">
                <h2 className="text-xs font-medium tracking-wide text-neutral-500 uppercase">{t("Popular searches")}</h2>
                <ul className="mt-2 flex flex-wrap gap-2 text-sm">
                  {popular.map((p) => <li key={p}><button type="button" onClick={() => go(p)} className="rounded-full border border-neutral-300 px-3 py-1.5">{p}</button></li>)}
                </ul>
              </section>
            )}
            {typed && (
              <ul className="mt-4 divide-y divide-neutral-100">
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
