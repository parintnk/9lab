"use client";
import { useT } from "@/i18n/client";
import { useCart } from "./cart-provider";

// Prototype heart: white circle with ♡; once saved, a black circle with ♥.
export function HeartButton({ productId, name, className = "", onUnfavorite }: { productId: number; name: string; className?: string; onUnfavorite?: () => void }) {
  const t = useT();
  const { favorites, toggleFavorite } = useCart();
  const on = favorites.includes(productId);
  return (
    <button type="button" aria-pressed={on} aria-label={on ? t("Remove {name} from favorites", { name }) : t("Add {name} to favorites", { name })}
      onClick={() => { toggleFavorite(productId); if (on) onUnfavorite?.(); }}
      className={`flex size-8 items-center justify-center rounded-full text-base transition-colors ${on ? "bg-neutral-900 text-white" : "bg-white text-neutral-900"} ${className}`}>
      {on ? "♥" : "♡"}
    </button>
  );
}
