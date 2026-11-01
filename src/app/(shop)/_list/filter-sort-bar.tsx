"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { SKIN_LABEL, SKIN_TYPES } from "@/lib/skin-types";
import { SORT_LABEL, SORTS, type SearchQuery } from "@/lib/search-core";

export type CatOption = { slug: string; name: string; depth: number };

// Prototype 2.5 bar: [Filter] | [Sort: Best selling ⌄]. The URL is the state; Filter opens a bottom sheet (a plain GET form).
export function FilterSortBar({ basePath, sq, cats }: { basePath: string; sq: SearchQuery; cats: CatOption[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const active = (sq.category ? 1 : 0) + (sq.skin ? 1 : 0) + (sq.min !== null || sq.max !== null ? 1 : 0) + (sq.inStock ? 1 : 0);
  return (
    <>
      <div className="mt-4 flex h-12 border-y border-[#ddd] text-[13px] lg:justify-end lg:border-t-0">
        <button type="button" onClick={() => setOpen(true)} className="flex flex-1 items-center lg:hidden justify-center gap-1.5 border-r border-[#ddd]">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          {t("Filter")}{active > 0 && <span className="grid size-4 place-items-center rounded-full bg-neutral-900 text-[10px] text-white">{active}</span>}
        </button>
        <label className="relative flex flex-1 items-center justify-center">
          {t("Sort")}: {t(SORT_LABEL[sq.sort])} ⌄
          <select aria-label={t("Sort")} value={sq.sort} onChange={(e) => router.push(`${basePath}?${new URLSearchParams({ ...(sq.q && { q: sq.q }), ...(sq.category && { category: sq.category }), ...(sq.skin && { skin: sq.skin }), ...(sq.min !== null && { min: String(sq.min) }), ...(sq.max !== null && { max: String(sq.max) }), ...(sq.inStock && { stock: "1" }), sort: e.target.value })}`)}
            className="absolute inset-0 cursor-pointer opacity-0">
            {SORTS.map((s) => <option key={s} value={s}>{t(SORT_LABEL[s])}</option>)}
          </select>
        </label>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end">
          <button type="button" aria-label={t("Close")} onClick={() => setOpen(false)} className="absolute inset-0 bg-black/45" />
          <FilterForm basePath={basePath} sq={sq} cats={cats} onDone={() => setOpen(false)} className="relative max-h-[85dvh] w-full overflow-y-auto bg-white px-5 pt-5 pb-6" />
        </div>
      )}
    </>
  );
}

// The filter form: a bottom sheet below lg (onDone closes it), a fixed sidebar at lg+.
export function FilterForm({ basePath, sq, cats, className, onDone }: { basePath: string; sq: SearchQuery; cats: CatOption[]; className: string; onDone?: () => void }) {
  const t = useT();
  const router = useRouter();
  const input = "h-11 w-full rounded-none border border-neutral-400 px-3 text-sm outline-none focus:border-neutral-900";
  const keep = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    if (sq.q) p.set("q", sq.q);
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    return `${basePath}?${p}`;
  };
  return (
          <form role={onDone ? "dialog" : undefined} aria-modal={onDone ? true : undefined} aria-label={t("Filter")} method="get" action={basePath} onSubmit={(e) => { e.preventDefault(); const q = new URLSearchParams(); for (const [k, v] of new FormData(e.currentTarget)) if (typeof v === "string" && v) q.set(k, v); onDone?.(); router.push(`${basePath}?${q}`); }}
            className={className}>
            {onDone ? (
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">{t("Filter")}</h2>
                <button type="button" aria-label={t("Close")} onClick={onDone} className="text-2xl leading-none">×</button>
              </div>
            ) : <h2 className="text-base font-bold">{t("Filter")}</h2>}
            {sq.q && <input type="hidden" name="q" value={sq.q} />}
            <input type="hidden" name="sort" value={sq.sort} />
            <fieldset className="mt-5">
              <legend className="mb-2 font-mono text-[11px] font-semibold tracking-[.12em] text-neutral-500">{t("CATEGORY")}</legend>
              <div className="flex flex-col">
                <label className="flex items-center gap-3 border-b border-neutral-100 py-2.5 text-sm"><input type="radio" name="category" value="" defaultChecked={!sq.category} />{t("All")}</label>
                {cats.map((c) => (
                  <label key={c.slug} className="flex items-center gap-3 border-b border-neutral-100 py-2.5 text-sm" style={{ paddingLeft: c.depth * 20 }}>
                    <input type="radio" name="category" value={c.slug} defaultChecked={sq.category === c.slug} />{c.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="mt-5">
              <legend className="mb-2 font-mono text-[11px] font-semibold tracking-[.12em] text-neutral-500">{t("SKIN TYPE")}</legend>
              <div className="flex flex-col">
                <label className="flex items-center gap-3 border-b border-neutral-100 py-2.5 text-sm"><input type="radio" name="skin" value="" defaultChecked={!sq.skin} />{t("All")}</label>
                {SKIN_TYPES.map((s) => (
                  <label key={s} className="flex items-center gap-3 border-b border-neutral-100 py-2.5 text-sm"><input type="radio" name="skin" value={s} defaultChecked={sq.skin === s} />{t(SKIN_LABEL[s])}</label>
                ))}
              </div>
            </fieldset>
            <fieldset className="mt-5">
              <legend className="mb-2 font-mono text-[11px] font-semibold tracking-[.12em] text-neutral-500">{t("PRICE (NT$)")}</legend>
              <div className="flex gap-2">
                <input name="min" inputMode="numeric" defaultValue={sq.min ?? ""} placeholder={t("Min")} aria-label={t("Min NT$")} className={input} />
                <input name="max" inputMode="numeric" defaultValue={sq.max ?? ""} placeholder={t("Max")} aria-label={t("Max NT$")} className={input} />
              </div>
            </fieldset>
            <label className="mt-5 flex items-center gap-3 text-sm"><input type="checkbox" name="stock" value="1" defaultChecked={sq.inStock} />{t("In stock only")}</label>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <a href={keep({ sort: sq.sort })} className="grid h-12 place-items-center rounded-full border border-neutral-900 text-sm font-medium">{t("Clear filters")}</a>
              <button className="h-12 rounded-full bg-neutral-900 text-sm font-medium text-white">{t("Apply")}</button>
            </div>
          </form>
  );
}
