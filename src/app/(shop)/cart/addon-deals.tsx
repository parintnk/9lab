"use client";
import { useT } from "@/i18n/client";
import Link from "next/link";
import type { DealCard } from "@/lib/addon-db";
import { nt } from "@/lib/shop";
import { ProductImage } from "../product-image";

// WF 1.5 · Add-on deals: swipe sideways, "+ Add" puts one in the cart right here. The price itself is decided by the server (addon-core.ts).
export function AddonDeals({ deals, inCart, hasOther, onAdd }: { deals: DealCard[]; inCart: number[]; hasOther: boolean; onAdd: (variantId: number) => void }) {
  const t = useT();
  const shown = deals.filter((d) => !inCart.includes(d.variantId));
  if (!hasOther || !shown.length) return null;
  return (
    <section aria-label={t("Add-on deals")} className="mt-6">
      <div className="mb-2.5 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">{t("Add-on deals")}</h2>
        <span className="text-[11px] text-neutral-500">{t("Special price with this order")}</span>
      </div>
      <ul className="-mr-5 flex snap-x gap-2.5 overflow-x-auto pr-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {shown.map((d) => (
          <li key={d.variantId} className="flex w-36 shrink-0 snap-start flex-col gap-1.5 text-xs">
            <Link href={`/products/${d.slug}`}><ProductImage src={d.image} alt={d.name} className="aspect-square w-full" /></Link>
            <span className="leading-snug">{d.name}</span>
            <span className="flex items-baseline gap-1.5"><b>{nt(d.dealPrice)}</b><s className="text-[11px] text-neutral-400">{nt(d.price)}</s></span>
            <button type="button" onClick={() => onAdd(d.variantId)} className="h-8 rounded-full border border-neutral-900 text-xs font-medium hover:bg-neutral-900 hover:text-white">{t("+ Add")}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
