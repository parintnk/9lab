"use client";
import { useT } from "@/i18n/client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Card } from "@/lib/catalog";
import { useCart } from "../../cart-provider";
import { ProductCard } from "../../product-card";

export function FavoritesGrid({ cards }: { cards: Card[] }) {
  const t = useT();
  const { favorites, toggleFavorite, add } = useCart();
  const router = useRouter();
  const [undo, setUndo] = useState<Card | null>(null);
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 5000);
    return () => clearTimeout(t);
  }, [undo]);

  // live heart state: un-hearting hides the card at once, Undo brings it back
  const shown = cards.filter((c) => favorites.includes(c.id));
  const buyable = shown.filter((c) => c.buyVariantId);

  if (!shown.length && !undo) return (
    <div className="flex flex-col items-center gap-3 px-6 py-[60px] text-center">
      <span className="text-[28px]">♡</span>
      <b className="text-[16px]">{t("No favorites yet")}</b>
      <Link href="/products" className="grid h-11 w-[180px] place-items-center rounded-full bg-neutral-900 text-[13px] text-white">{t("Shop now")}</Link>
    </div>
  );

  return (
    <>
      <div className="flex items-center justify-between px-4 pb-4 text-[12px]">
        <span className="text-[#777]">{t("{n} items", { n: shown.length })}</span>
        <button type="button" disabled={!buyable.length} className="underline disabled:opacity-40"
          onClick={() => { buyable.forEach((c) => add(c.buyVariantId!, 1)); router.push("/cart"); }}>
          {t("Add all to cart")}
        </button>
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 px-4 pb-10 md:grid-cols-3">
        {shown.map((c) => <ProductCard key={c.id} p={c} onUnfavorite={() => setUndo(c)} />)}
      </ul>
      {undo && (
        <div role="status" className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-center justify-between rounded-full bg-neutral-900 px-5 py-3 text-sm text-white">
          {t("Removed {name}", { name: undo.name })}
          <button type="button" className="font-medium underline" onClick={() => { toggleFavorite(undo.id); setUndo(null); }}>{t("Undo")}</button>
        </div>
      )}
    </>
  );
}
