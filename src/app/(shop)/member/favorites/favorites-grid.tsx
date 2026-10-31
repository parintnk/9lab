"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Card } from "@/lib/catalog";
import { useCart } from "../../cart-provider";
import { ProductCard } from "../../product-card";

export function FavoritesGrid({ cards }: { cards: Card[] }) {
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
    <div className="mt-10 text-center">
      <p className="text-neutral-500">No favorites yet</p>
      <Link href="/products" className="mt-4 inline-block rounded-full bg-neutral-900 px-6 py-3 font-medium text-white">Shop now</Link>
    </div>
  );

  return (
    <>
      <div className="mt-5 flex items-center justify-between text-sm">
        <span className="text-neutral-500">{shown.length} items</span>
        <button type="button" disabled={!buyable.length} className="font-medium underline disabled:opacity-40"
          onClick={() => { buyable.forEach((c) => add(c.buyVariantId!, 1)); router.push("/cart"); }}>
          Add all to cart
        </button>
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3">
        {shown.map((c) => <ProductCard key={c.id} p={c} onUnfavorite={() => setUndo(c)} />)}
      </ul>
      {undo && (
        <div role="status" className="fixed inset-x-4 bottom-4 mx-auto flex max-w-md items-center justify-between rounded-lg bg-neutral-900 px-4 py-3 text-sm text-white">
          Removed {undo.name}
          <button type="button" className="font-medium underline" onClick={() => { toggleFavorite(undo.id); setUndo(null); }}>Undo</button>
        </div>
      )}
    </>
  );
}
