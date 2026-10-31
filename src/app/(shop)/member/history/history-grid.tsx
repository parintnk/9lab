"use client";
import { useT } from "@/i18n/client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Card } from "@/lib/catalog";
import { parseHistory } from "@/lib/history-core";
import { ProductCard } from "../../product-card";
import { HISTORY_KEY } from "../../products/[slug]/track-view";

export function HistoryGrid() {
  const t = useT();
  const [cards, setCards] = useState<Card[] | null>(null);

  useEffect(() => {
    const ids = parseHistory(localStorage.getItem(HISTORY_KEY));
    (ids.length ? fetch(`/api/products/cards?ids=${ids.join(",")}`).then((r) => r.json()) : Promise.resolve([])).then(setCards).catch(() => setCards([]));
  }, []);

  if (cards === null) return <p className="py-8 text-center text-sm text-neutral-500">{t("Loading…")}</p>;
  if (!cards.length) return (
    <div className="flex flex-col items-center gap-3 px-6 py-[60px] text-center">
      <span className="text-[28px]">◷</span>
      <b className="text-[16px]">{t("Nothing viewed yet")}</b>
      <Link href="/products" className="grid h-11 w-[180px] place-items-center rounded-full bg-neutral-900 text-[13px] text-white">{t("Shop now")}</Link>
    </div>
  );
  return (
    <>
      <div className="flex items-center justify-between px-4 pb-4 text-[12px]">
        <span className="text-[#777]">{t("{n} recently viewed", { n: cards.length })}</span>
        <button type="button" className="text-neutral-900 underline" onClick={() => { localStorage.removeItem(HISTORY_KEY); setCards([]); }}>{t("Clear")}</button>
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 px-4 pb-10">{cards.map((p) => <ProductCard key={p.id} p={p} />)}</ul>
    </>
  );
}
