"use client";
import { useT } from "@/i18n/client";
import { lineTotal } from "@/lib/addon-core";
import { useEffect, useState } from "react";
import Link from "next/link";
import { priceLines, type PricedLine } from "@/lib/cart-actions";
import { nt, pointsFor, withPrices } from "@/lib/shop";
import { useCart } from "../cart-provider";
import { ProductImage } from "../product-image";
import { Stepper } from "../_chrome/stepper";
import { useCoupon } from "../use-coupon";
import type { DealCard } from "@/lib/addon-db";
import { AddonDeals } from "./addon-deals";
import { CouponBox } from "./coupon-box";
import { loadDeals } from "./deals-action";

// WF 1.5 · cart (step 1)
export default function CartPage() {
  const t = useT();
  const { lines, setQty, rates, favorites, toggleFavorite } = useCart();
  const [fetched, setFetched] = useState<PricedLine[] | null>(null);
  const [deals, setDeals] = useState<DealCard[]>([]);
  const [undo, setUndo] = useState<{ variantId: number; qty: number; name: string } | null>(null);

  const coupon = useCoupon(undefined, lines);
  useEffect(() => { priceLines(lines).then(setFetched); }, [lines]);
  useEffect(() => { loadDeals().then(setDeals); }, []);
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 5000);
    return () => clearTimeout(t);
  }, [undo]);

  if (!fetched) return <main><Stepper step={1} /><p className="p-5 text-sm text-neutral-500">{t("Loading cart…")}</p></main>;
  const priced = withPrices(lines, fetched);

  const buyable = priced.filter((l) => l.qty > 0);
  const subtotal = buyable.reduce((s, l) => s + lineTotal(l), 0);
  const count = buyable.reduce((s, l) => s + l.qty, 0);
  const left = rates.freeMin - subtotal;

  const empty = priced.length === 0;
  const box = "flex flex-col gap-2 p-4 text-[13px]";
  return (
    <main className="mx-auto w-full max-w-2xl lg:max-w-6xl">
      <Stepper step={1} />
      {empty ? (
        <div className="flex flex-col items-center gap-3.5 px-6 py-20 text-center">
          <b className="text-[20px]">{t("Your cart is empty")}</b>
          <span className="text-[13px] text-[#666]">{t("Find something for your skin.")}</span>
          <Link href="/products" className="grid h-12 w-[200px] place-items-center rounded-full bg-neutral-900 text-[14px] text-white">{t("Shop now")}</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-4 p-4 lg:grid lg:grid-cols-[1fr_380px] lg:gap-x-14 lg:px-8 lg:py-8">
          <h1 className="text-[20px] font-bold lg:col-span-2">{t("Cart ({n})", { n: count })}</h1>
          <div className="flex flex-col gap-4">
          <ul className="flex flex-col gap-4">
            {priced.map((l) => (
              <li key={l.variantId} className="flex gap-3 border-b border-[#eee] pb-4">
                <Link href={`/products/${l.slug}`} className="flex-none"><ProductImage src={l.image} alt={l.productName} className="size-[84px] lg:size-28 lg:rounded-xl" /></Link>
                <div className="flex flex-1 flex-col gap-1.5">
                  <Link href={`/products/${l.slug}`} className="text-[13px]">{l.productName}</Link>
                  <span className="text-[12px] text-[#777]">{l.variantName}</span>
                  {l.qty === 0 ? (
                    <p className="text-sm text-red-600">{t("Sold out")}</p>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div className="flex h-8 w-[100px] items-center justify-between border border-neutral-900 text-[13px]">
                        <button type="button" aria-label={t("Decrease")} disabled={l.qty <= 1} onClick={() => setQty(l.variantId, l.qty - 1)} className="grid h-[30px] w-8 place-items-center disabled:text-neutral-300">−</button>
                        <span>{l.qty}</span>
                        <button type="button" aria-label={t("Increase")} disabled={l.qty >= l.stock} onClick={() => setQty(l.variantId, l.qty + 1)} className="grid h-[30px] w-8 place-items-center disabled:text-neutral-300">+</button>
                      </div>
                      <p className="flex items-baseline gap-1.5 text-[13px]">
                        {l.dealOff > 0 && <span className="self-center bg-neutral-900 px-1.5 py-0.5 font-mono text-[10px] tracking-[.06em] whitespace-nowrap text-white">{t("ADD-ON PRICE")}</span>}
                        {(l.compareAtPrice || l.dealOff > 0) && <s className="text-[12px] text-[#999]">{nt((l.compareAtPrice ?? l.price) * l.qty)}</s>}
                        <b className="text-[14px]">{nt(lineTotal(l))}</b>
                      </p>
                    </div>
                  )}
                  <div className="flex gap-3 text-[12px] text-[#777]">
                    <button type="button" className="underline"
                      onClick={() => { setQty(l.variantId, 0); setUndo({ variantId: l.variantId, qty: Math.max(l.qty, 1), name: l.productName }); }}>
                      {t("Remove")}
                    </button>
                    <button type="button" className="underline"
                      onClick={() => { if (!favorites.includes(l.productId)) toggleFavorite(l.productId); setQty(l.variantId, 0); setUndo({ variantId: l.variantId, qty: Math.max(l.qty, 1), name: l.productName }); }}>
                      {t("Move to favorites")}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div>
            <div className="mb-1.5 text-[12px] text-[#555]">{t("Discount code")}</div>
            <CouponBox c={coupon} />
          </div>
          <AddonDeals deals={deals} inCart={buyable.map((l) => l.variantId)} hasOther={buyable.some((l) => !deals.some((d) => d.variantId === l.variantId))} onAdd={(id) => setQty(id, 1)} />

          </div>
          <div className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <dl className="flex flex-col gap-2 bg-[#f6f6f6] p-4 text-[13px] lg:rounded-2xl lg:bg-[var(--shop-card)] lg:p-6 lg:text-sm">
            <div className="flex justify-between"><dt>{t("Subtotal")}</dt><dd>{nt(subtotal)}</dd></div>
            <div className="flex justify-between"><dt>{t("Discount")}</dt><dd>{coupon.ok && coupon.ok.discount > 0 ? `−${nt(coupon.ok.discount)}` : "−NT$0"}</dd></div>
            {coupon.ok?.gift && <div className="flex justify-between"><dt>{t("Free gift")}</dt><dd>{coupon.ok.gift}</dd></div>}
            <div className="flex justify-between text-[#777]"><dt>{t("Shipping")}</dt><dd>{coupon.ok?.freeShipping ? t("Free with coupon") : t("Next step")}</dd></div>
            <i className="h-px bg-[#ddd]" />
            <div className="flex justify-between text-[16px] font-bold"><dt>{t("Total")}</dt><dd>{nt(subtotal - (coupon.ok?.discount ?? 0))}</dd></div>
          </dl>
          <p className={`text-[13px] ${left <= 0 ? "text-neutral-900" : "text-[#555]"}`}>
            {left <= 0 ? `✓ ${t("Free shipping unlocked")}` : t("Add {amount} more for free shipping", { amount: nt(left) })}
          </p>

          <div className={`${box} border border-[#ddd] px-4 py-3.5 lg:rounded-2xl`}>
            <div className="text-[11px] font-semibold tracking-[.14em] text-[#666]">{t("REWARDS FROM THIS ORDER")}</div>
            <div className="flex justify-between"><span>{t("Points")}</span><b>+{pointsFor(subtotal)}</b></div>
            <span className="text-[11px] text-[#777]">{t("Added after the order is completed. Guests: sign in to earn.")}</span>
          </div>

          {/* guests bounce through /login (WF 1.8) and come back with their cart merged */}
          <Link href="/checkout" className="grid h-12 place-items-center rounded-full bg-neutral-900 text-[14px] font-medium tracking-[.04em] text-white hover:bg-neutral-700 lg:h-14 lg:rounded-lg lg:bg-[var(--shop-ink)]">{t("Go to payment")}</Link>
          <Link href="/products" className="mb-6 grid h-12 place-items-center rounded-full border border-neutral-900 text-[14px] font-medium tracking-[.04em] lg:h-14 lg:rounded-lg">{t("Keep shopping")}</Link>
          </div>
        </div>
      )}

      {undo && (
        <div role="status" className="fixed inset-x-5 bottom-5 z-40 mx-auto flex max-w-md items-center justify-between rounded-full bg-neutral-900 px-5 py-3 text-sm text-white">
          <span className="truncate">{t("Removed {name}", { name: undo.name })}</span>
          <button type="button" className="ml-4 font-semibold underline" onClick={() => { setQty(undo.variantId, undo.qty); setUndo(null); }}>{t("Undo")}</button>
        </div>
      )}
    </main>
  );
}
