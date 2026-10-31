"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";
import type { ReviewQuery } from "@/lib/review-core";

// Prototype: a "With photos / filter" button beside "Write a review". Opens the stars / sort / photos panel (a plain GET form: the URL is the state).
export function ReviewFilter({ slug, q }: { slug: string; q: ReviewQuery }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const field = "h-10 w-full border border-neutral-400 px-2 text-sm";
  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`flex h-10 items-center gap-1.5 border border-neutral-900 px-3 text-[12px] ${q.photos || q.stars ? "bg-neutral-900 text-white" : ""}`}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        {t("Filter")}
      </button>
      {open && (
        <form method="get" action={`/products/${slug}#reviews`} className="order-last mt-2 grid basis-full grid-cols-2 items-end gap-3 text-sm">
          <label className="flex flex-col gap-1">{t("Stars")}
            <select name="stars" defaultValue={q.stars ?? ""} className={field}><option value="">{t("All")}</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}</select>
          </label>
          <label className="flex flex-col gap-1">{t("Sort")}
            <select name="rsort" defaultValue={q.sort} className={field}><option value="latest">{t("Latest")}</option><option value="top">{t("Highest rated")}</option></select>
          </label>
          <label className="flex h-10 items-center gap-2"><input type="checkbox" name="photos" value="1" defaultChecked={q.photos} />{t("With photos")}</label>
          <button className="h-10 bg-neutral-900 text-white">{t("Apply")}</button>
        </form>
      )}
    </>
  );
}
