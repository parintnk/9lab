"use client";
import { useT } from "@/i18n/client";
import { lineTotal } from "@/lib/addon-core";
import { useEffect, useState } from "react";
import Link from "next/link";
import { priceLines, type PricedLine } from "@/lib/cart-actions";
import { nt, withPrices } from "@/lib/shop";
import { useCart } from "../../cart-provider";

type V = { id: number; name: string; price: number; compareAtPrice: number | null; stock: number };

export function BuyBox({ variants }: { variants: V[] }) {
  const t = useT();
  const { lines, add, rates } = useCart();
  const [selected, setSelected] = useState(variants.find((v) => v.stock > 0) ?? variants[0]);
  const [qty, setQty] = useState(1);
  const [sheetOpen, setSheetOpen] = useState(false);
  const inCart = lines.find((l) => l.variantId === selected.id)?.qty ?? 0;
  const max = Math.max(0, selected.stock - inCart);

  return (
    <>
      <p className="mt-4 text-2xl font-semibold">
        {nt(selected.price)}
        {selected.compareAtPrice && <>
          <s className="ml-2 text-base font-normal text-neutral-400">{nt(selected.compareAtPrice)}</s>
          <span className="ml-2 bg-[#b00020] px-1.5 py-0.5 align-middle font-mono text-[10px] tracking-[.06em] text-white">{t("SALE")}</span>
        </>}
      </p>
      <p className="text-xs text-neutral-500">{t("Tax included · Free shipping over {amount}", { amount: nt(rates.freeMin) })}</p>

      {variants.length > 1 && (
        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-medium">{t("Size")}</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <button key={v.id} type="button" disabled={v.stock === 0} aria-pressed={v.id === selected.id}
                onClick={() => { setSelected(v); setQty(1); }}
                className={`rounded-full border px-4 py-2 text-sm ${v.id === selected.id ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"} disabled:border-dashed disabled:text-neutral-400`}>
                {v.name}{v.stock === 0 && ` · ${t("Sold out")}`}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-5 flex items-center gap-4">
        <span className="text-sm font-medium">{t("Quantity")}</span>
        <div className="flex items-center rounded-full border border-neutral-300">
          <button type="button" aria-label={t("Decrease")} onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-4 py-2">−</button>
          <span className="w-6 text-center" aria-live="polite">{qty}</span>
          <button type="button" aria-label={t("Increase")} disabled={qty >= max} onClick={() => setQty((q) => q + 1)} className="px-4 py-2 disabled:text-neutral-300">+</button>
        </div>
        {selected.stock > 0 && selected.stock <= 5 && <span className="text-xs text-red-600">{t("Only {n} left", { n: selected.stock })}</span>}
      </div>

      <button type="button" disabled={max === 0}
        onClick={() => { add(selected.id, Math.min(qty, max)); setQty(1); setSheetOpen(true); }}
        className="mt-6 w-full rounded-full bg-neutral-900 py-3.5 font-medium text-white disabled:bg-neutral-300">
        {selected.stock === 0 ? t("SOLD OUT") : max === 0 ? t("ALL STOCK IN YOUR CART") : t("ADD TO CART")}
      </button>

      {sheetOpen && <MiniCart variantId={selected.id} onClose={() => setSheetOpen(false)} />}
    </>
  );
}

// WF 1.4 · mini cart sheet after ADD TO CART
function MiniCart({ variantId, onClose }: { variantId: number; onClose: () => void }) {
  const t = useT();
  const { lines, rates } = useCart();
  const [fetched, setFetched] = useState<PricedLine[]>([]);
  useEffect(() => { priceLines(lines).then(setFetched); }, [lines]);
  const priced = withPrices(lines, fetched);

  const added = priced.find((l) => l.variantId === variantId);
  const subtotal = priced.reduce((s, l) => s + lineTotal(l), 0);
  const count = priced.reduce((s, l) => s + l.qty, 0);
  const left = rates.freeMin - subtotal;

  return (
    <div className="fixed inset-0 z-30 flex items-end bg-black/40 md:items-center md:justify-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={t("Added to cart")} onClick={(e) => e.stopPropagation()}
        className="w-full rounded-t-2xl bg-white p-5 md:max-w-sm md:rounded-2xl">
        <div className="flex justify-between">
          <p className="font-medium">✓ {t("Added to cart")}</p>
          <button type="button" aria-label={t("Close")} onClick={onClose} className="text-xl leading-none">×</button>
        </div>
        {added && (
          <p className="mt-3 text-sm">
            {added.productName}<br />
            <span className="text-neutral-500">{t("Size: {size} · Qty {qty}", { size: added.variantName, qty: added.qty })}</span>
          </p>
        )}
        <p className={`mt-3 text-sm ${left <= 0 ? "text-green-700" : "text-neutral-600"}`}>
          {left <= 0 ? `✓ ${t("Free shipping unlocked")}` : t("Add {amount} more for free shipping", { amount: nt(left) })}
        </p>
        <p className="mt-2 flex justify-between text-sm">
          <span>{t("Cart subtotal ({n} items)", { n: count })}</span><b>{nt(subtotal)}</b>
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link href="/cart" className="rounded-full border border-neutral-900 py-3 text-center font-medium">{t("View cart")}</Link>
          <Link href="/cart" className="rounded-full bg-neutral-900 py-3 text-center font-medium text-white">{t("Checkout")}</Link>
        </div>
      </div>
    </div>
  );
}
