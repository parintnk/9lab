"use client";
import { useCart } from "./cart-provider";

export function HeartButton({ productId, name, className = "", onUnfavorite }: { productId: number; name: string; className?: string; onUnfavorite?: () => void }) {
  const { favorites, toggleFavorite } = useCart();
  const on = favorites.includes(productId);
  return (
    <button type="button" aria-pressed={on} aria-label={`${on ? "Remove" : "Add"} ${name} ${on ? "from" : "to"} favorites`}
      onClick={() => { toggleFavorite(productId); if (on) onUnfavorite?.(); }}
      className={`flex size-9 items-center justify-center rounded-full bg-white/90 text-lg shadow-sm ${on ? "text-red-600" : "text-neutral-500"} ${className}`}>
      {on ? "♥" : "♡"}
    </button>
  );
}
