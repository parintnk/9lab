"use client";
import { useT } from "@/i18n/client";
import { lineTotal } from "@/lib/addon-core";
import { useEffect, useState } from "react";
import Link from "next/link";
import { priceLines, type PricedLine } from "@/lib/cart-actions";
import { nt, pointsFor, withPrices } from "@/lib/shop";
import { useCart } from "../cart-provider";
import { ProductImage } from "../product-image";
import { useCoupon } from "../use-coupon";
import type { DealCard } from "@/lib/addon-db";
import { AddonDeals } from "./addon-deals";
import { CouponBox } from "./coupon-box";
import { loadDeals } from "./deals-action";

// WF 1.5 · cart (step 1)
export default function CartPage() {
  const t = useT();
  const { lines, setQty, rates } = useCart();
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

  if (!fetched) return <main className="p-5 text-sm text-neutral-500">{t("Loading cart…")}</main>;
  const priced = withPrices(lines, fetched);

  const buyable = priced.filter((l) => l.qty > 0);
  const subtotal = buyable.reduce((s, l) => s + lineTotal(l), 0);
  const count = buyable.reduce((s, l) => s + l.qty, 0);
  const left = rates.freeMin - subtotal;

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-6">
      <h1 className="text-center text-[15px] font-semibold tracking-[.16em] uppercase">{t("Cart ({n})", { n: count })}</h1>

      {priced.length === 0 ? (
        <div className="mt-10 text-center">
          <p className="text-neutral-500">{t("Your cart is empty")}</p>
          <Link href="/products" className="mt-4 inline-block rounded-full bg-neutral-900 px-6 py-3 font-medium text-white">{t("Shop now")}</Link>
        </div>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-neutral-200">
            {priced.map((l) => (
              <li key={l.variantId} className="flex gap-3 py-4">
                <Link href={`/products/${l.slug}`}><ProductImage src={l.image} alt={l.productName} className="size-20 rounded-lg" /></Link>
                <div className="flex-1">
                  <Link href={`/products/${l.slug}`} className="text-sm leading-snug">{l.productName}</Link>
                  <p className="text-xs text-neutral-500">{t("Size: {size}", { size: l.variantName })}</p>
                  {l.qty === 0 ? (
                    <p className="mt-2 text-sm text-red-600">{t("Sold out")}</p>
                  ) : (
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-full border border-neutral-300 text-sm">
                        <button type="button" aria-label={t("Decrease")} disabled={l.qty <= 1} onClick={() => setQty(l.variantId, l.qty - 1)} className="px-3 py-1 disabled:text-neutral-300">−</button>
                        <span className="w-6 text-center">{l.qty}</span>
                        <button type="button" aria-label={t("Increase")} disabled={l.qty >= l.stock} onClick={() => setQty(l.variantId, l.qty + 1)} className="px-3 py-1 disabled:text-neutral-300">+</button>
                      </div>
                      <p className="text-sm font-semibold">
                        {l.dealOff > 0 && <span className="mr-1.5 inline-block whitespace-nowrap bg-neutral-900 px-1.5 py-0.5 align-middle font-mono text-[10px] font-normal tracking-[.06em] text-white">{t("ADD-ON PRICE")}</span>}
                        {(l.compareAtPrice || l.dealOff > 0) && <s className="mr-1.5 font-normal text-neutral-400">{nt((l.compareAtPrice ?? l.price) * l.qty)}</s>}
                        {nt(lineTotal(l))}
                      </p>
                    </div>
                  )}
                  <button type="button" className="mt-2 text-xs text-neutral-500 underline"
                    onClick={() => { setQty(l.variantId, 0); setUndo({ variantId: l.variantId, qty: Math.max(l.qty, 1), name: l.productName }); }}>
                    {t("Remove")}
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <CouponBox c={coupon} />
          <AddonDeals deals={deals} inCart={buyable.map((l) => l.variantId)} hasOther={buyable.some((l) => !deals.some((d) => d.variantId === l.variantId))} onAdd={(id) => setQty(id, 1)} />

          <dl className="mt-4 space-y-1.5 border-t border-neutral-200 pt-4 text-sm">
            <div className="flex justify-between"><dt>{t("Subtotal")}</dt><dd>{nt(subtotal)}</dd></div>
            {coupon.ok && coupon.ok.discount > 0 && <div className="flex justify-between text-green-700"><dt>{t("Coupon {code}", { code: coupon.code ?? "" })}</dt><dd>−{nt(coupon.ok.discount)}</dd></div>}
            {coupon.ok?.gift && <div className="flex justify-between text-green-700"><dt>{t("Free gift")}</dt><dd>{coupon.ok.gift}</dd></div>}
            <div className="flex justify-between"><dt>{t("Shipping")}</dt><dd className={coupon.ok?.freeShipping ? "text-green-700" : "text-neutral-500"}>{coupon.ok?.freeShipping ? t("Free with coupon") : t("Next step")}</dd></div>
            <div className="flex justify-between text-base font-semibold"><dt>{t("Total")}</dt><dd>{nt(subtotal - (coupon.ok?.discount ?? 0))}</dd></div>
          </dl>
          <p className={`mt-2 text-sm ${left <= 0 ? "text-green-700" : "text-neutral-600"}`}>
            {left <= 0 ? `✓ ${t("Free shipping unlocked")}` : t("Add {amount} more for free shipping", { amount: nt(left) })}
          </p>

          <div className="mt-4 rounded-lg bg-neutral-50 p-3 text-sm">
            <p className="text-xs font-medium tracking-wide text-neutral-500">{t("REWARDS FROM THIS ORDER")}</p>
            <p className="mt-1 flex justify-between"><span>{t("Points")}</span><b>+{pointsFor(subtotal)}</b></p>
            <p className="text-xs text-neutral-500">{t("Added after the order is completed. Guests: sign in to earn.")}</p>
          </div>

          {/* guests bounce through /login (WF 1.8) and come back with their cart merged */}
          <Link href="/checkout" className="mt-6 block w-full rounded-full bg-neutral-900 py-3.5 text-center font-medium text-white">
            {t("Go to payment")}
          </Link>
          <Link href="/products" className="mt-3 block text-center text-sm text-neutral-500 underline">{t("Keep shopping")}</Link>
        </>
      )}

      {undo && (
        <div role="status" className="fixed inset-x-5 bottom-5 z-30 mx-auto flex max-w-md items-center justify-between rounded-full bg-neutral-900 px-5 py-3 text-sm text-white">
          <span className="truncate">{t("Removed {name}", { name: undo.name })}</span>
          <button type="button" className="ml-4 font-semibold underline" onClick={() => { setQty(undo.variantId, undo.qty); setUndo(null); }}>{t("Undo")}</button>
        </div>
      )}
    </main>
  );
}
