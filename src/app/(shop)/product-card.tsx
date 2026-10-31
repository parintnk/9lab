import Link from "next/link";
import type { Card } from "@/lib/catalog";
import { nt } from "@/lib/shop";
import { HeartButton } from "./heart-button";
import { ProductImage } from "./product-image";

export function ProductCard({ p, onUnfavorite }: { p: Card; onUnfavorite?: () => void }) {
  return (
    <li className="relative">
      <Link href={`/products/${p.slug}`} className="block">
        <div className="relative">
          <ProductImage src={p.image} alt={p.name} className={`aspect-square w-full ${p.soldOut ? "opacity-50" : ""}`} />
          {p.compareAtPrice && !p.soldOut && <span className="absolute top-2 left-2 bg-[#b00020] px-1.5 py-0.5 font-mono text-[10px] tracking-[.06em] text-white">SALE</span>}
          {p.soldOut && <span className="absolute top-2 left-2 bg-neutral-700 px-1.5 py-0.5 font-mono text-[10px] tracking-[.06em] text-white">Sold out</span>}
        </div>
        <p className="mt-2 text-[13px] leading-snug">{p.name}</p>
        <p className="text-[13px] font-semibold">
          {nt(p.price)}
          {p.compareAtPrice && <s className="ml-1.5 font-normal text-neutral-400">{nt(p.compareAtPrice)}</s>}
        </p>
      </Link>
      {/* sibling of the link, not inside it: no button nested in <a> */}
      <HeartButton productId={p.id} name={p.name} onUnfavorite={onUnfavorite} className="absolute top-2 right-2" />
    </li>
  );
}
