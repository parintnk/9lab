"use client";
import Link from "next/link";
import { useT } from "@/i18n/client";
import type { Card } from "@/lib/catalog";
import { stars } from "@/lib/review-core";
import { nt } from "@/lib/shop";
import { HeartButton } from "./heart-button";
import { ProductImage } from "./product-image";

// Prototype ProtoCard: square image, SALE / NEW pill (white, black outline), round heart, centred name, ★★★★★ (n), price, Notify me when sold out.
export function ProductCard({ p, onUnfavorite, badge }: { p: Card; onUnfavorite?: () => void; badge?: string }) {
  const t = useT();
  const tag = badge ?? (p.soldOut ? null : p.compareAtPrice ? t("SALE") : p.isNew ? t("NEW") : null);
  return (
    <li className="flex flex-col gap-1.5 text-center text-neutral-900">
      <div className="relative">
        <Link href={`/products/${p.slug}`} aria-label={p.name} className="group block">
          <ProductImage src={p.image} alt={p.name} label="PRODUCT IMAGE" className="aspect-square w-full lg:rounded-2xl lg:transition-opacity lg:duration-200 lg:group-hover:opacity-85" />
          {p.soldOut && (
            <span className="absolute inset-0 grid place-items-center bg-white/60">
              <span className="bg-neutral-900 px-2.5 py-[5px] text-[10px] font-semibold tracking-[.12em] text-white">{t("SOLD OUT")}</span>
            </span>
          )}
        </Link>
        {tag && <span className="pointer-events-none absolute top-2 left-2 rounded-[10px] border border-neutral-900 bg-white px-[7px] py-[3px] text-[9px] font-semibold tracking-[.08em]">{tag}</span>}
        {/* sibling of the link, not inside it: no button nested in <a> */}
        <HeartButton productId={p.id} name={p.name} onUnfavorite={onUnfavorite} className="absolute top-2 right-2" />
      </div>
      <Link href={`/products/${p.slug}`} className="flex flex-col gap-1.5">
        <span className="min-h-[34px] text-[12px] leading-[1.4] lg:text-[14px] text-pretty">{p.name}</span>
        <span className="min-h-4 text-[11px] tracking-[.04em] text-neutral-600" aria-label={p.rating ? t("Rated {avg} out of 5 from {n} reviews", { avg: p.rating.avg, n: p.rating.count }) : undefined}>
          {p.rating && <>{stars(Math.round(p.rating.avg))} ({p.rating.count})</>}
        </span>
        <span className="flex items-baseline justify-center gap-1.5 text-[13px] font-semibold lg:text-[15px]">
          {p.compareAtPrice && <s className="text-[11px] font-normal text-[#999]">{nt(p.compareAtPrice)}</s>}
          <span>{nt(p.price)}</span>
        </span>
      </Link>
      {p.soldOut && <Link href={`/products/${p.slug}`} className="grid h-[34px] place-items-center rounded-full border border-neutral-900 text-[12px] font-medium">{t("Notify me")}</Link>}
    </li>
  );
}
