"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { loadCart, loadFavorites, saveFavorite, saveLine, type Line } from "@/lib/cart-actions";
import { readGuest, writeGuest } from "@/lib/guest-store";
import { MAX_QTY, type Rates } from "@/lib/shop";

type Cart = {
  lines: Line[]; count: number; setQty: (variantId: number, qty: number) => void; add: (variantId: number, n: number) => void; buyNow: (variantId: number, n: number) => Promise<void>;
  favorites: number[]; toggleFavorite: (productId: number) => void; // product ids
  rates: Rates; // shipping prices as of the last full page load: display only, the server decides at checkout
};
const CartCtx = createContext<Cart | null>(null);
export const useCart = () => useContext(CartCtx)!;

// One cart + favorites API for the whole app: guests → localStorage, members → DB (via server actions).
// userId comes from the server layout, so signing in/out reloads the right cart.
export function CartProvider({ userId, rates, children }: { userId: string | null; rates: Rates; children: React.ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [favorites, setFavorites] = useState<number[]>([]);

  useEffect(() => {
    let alive = true;
    Promise.all(userId ? [loadCart(), loadFavorites()] : [null, null]).then(([cart, favs]) => {
      if (!alive) return;
      setLines(cart ?? readGuest().cart);
      setFavorites(favs ?? readGuest().favorites);
    });
    return () => { alive = false; };
  }, [userId]);

  const toggleFavorite = useCallback((productId: number) => {
    const on = !favorites.includes(productId);
    const next = on ? [...favorites, productId] : favorites.filter((id) => id !== productId);
    setFavorites(next);
    if (userId) saveFavorite({ productId, on });
    else writeGuest({ ...readGuest(), favorites: next });
  }, [favorites, userId]);

  const setQty = useCallback((variantId: number, qty: number) => {
    qty = Math.max(0, Math.min(qty, MAX_QTY));
    setLines((prev) => {
      const next = qty ? [...prev.filter((l) => l.variantId !== variantId), { variantId, qty }] : prev.filter((l) => l.variantId !== variantId);
      // keep original order for existing lines
      next.sort((a, b) => indexOr(prev, a.variantId) - indexOr(prev, b.variantId));
      if (!userId) writeGuest({ ...readGuest(), cart: next });
      return next;
    });
    if (userId) saveLine({ variantId, qty });
  }, [userId]);

  const add = useCallback((variantId: number, n: number) => {
    setQty(variantId, (lines.find((l) => l.variantId === variantId)?.qty ?? 0) + n);
  }, [lines, setQty]);

  // "Buy now": like add, but resolves once a signed-in cart is saved on the server (the checkout page reads it from there)
  const buyNow = useCallback(async (variantId: number, n: number) => {
    const qty = Math.min((lines.find((l) => l.variantId === variantId)?.qty ?? 0) + n, MAX_QTY);
    setQty(variantId, qty);
    if (userId) await saveLine({ variantId, qty });
  }, [lines, setQty, userId]);

  const count = lines.reduce((s, l) => s + l.qty, 0);
  return <CartCtx.Provider value={{ lines, count, setQty, add, buyNow, favorites, toggleFavorite, rates }}>{children}</CartCtx.Provider>;
}

const indexOr = (lines: Line[], id: number) => {
  const i = lines.findIndex((l) => l.variantId === id);
  return i < 0 ? Infinity : i;
};
