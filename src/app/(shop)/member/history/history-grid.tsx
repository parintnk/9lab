"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Card } from "@/lib/catalog";
import { parseHistory } from "@/lib/history-core";
import { ProductCard } from "../../product-card";
import { HISTORY_KEY } from "../../products/[slug]/track-view";

export function HistoryGrid() {
  const [cards, setCards] = useState<Card[] | null>(null);

  useEffect(() => {
    const ids = parseHistory(localStorage.getItem(HISTORY_KEY));
    (ids.length ? fetch(`/api/products/cards?ids=${ids.join(",")}`).then((r) => r.json()) : Promise.resolve([])).then(setCards).catch(() => setCards([]));
  }, []);

  if (cards === null) return <p className="mt-8 text-center text-sm text-neutral-500">Loading…</p>;
  if (!cards.length) return (
    <div className="mt-10 text-center">
      <p className="text-neutral-500">Nothing viewed yet</p>
      <Link href="/products" className="mt-4 inline-block rounded-full bg-neutral-900 px-6 py-3 font-medium text-white">Shop now</Link>
    </div>
  );
  return (
    <>
      <div className="mt-5 flex items-center justify-between text-sm">
        <span className="text-neutral-500">{cards.length} recently viewed</span>
        <button type="button" className="underline" onClick={() => { localStorage.removeItem(HISTORY_KEY); setCards([]); }}>Clear</button>
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6">{cards.map((p) => <ProductCard key={p.id} p={p} />)}</ul>
    </>
  );
}
