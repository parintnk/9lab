"use client";
import { useT } from "@/i18n/client";
import { lineTotal } from "@/lib/addon-core";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { priceLines, type PricedLine } from "@/lib/cart-actions";
import { nt, withPrices } from "@/lib/shop";
import { useCart } from "../../cart-provider";
import { ProductImage } from "../../product-image";

type V = { id: number; name: string; price: number; compareAtPrice: number | null; stock: number };

export function BuyBox({ variants, name, image }: { variants: V[]; name: string; image: string | null }) {
  const t = useT();
  const router = useRouter();
  const addBtn = useRef<HTMLButtonElement>(null);
  const { lines, add, buyNow, rates } = useCart();
  const [selected, setSelected] = useState(variants.find((v) => v.stock > 0) ?? variants[0]);
  const [qty, setQty] = useState(1);
  const [sheetOpen, setSheetOpen] = useState(false);
  const inCart = lines.find((l) => l.variantId === selected.id)?.qty ?? 0;
  const max = Math.max(0, selected.stock - inCart);
  const off = selected.compareAtPrice && selected.compareAtPrice > selected.price ? Math.round((1 - selected.price / selected.compareAtPrice) * 100) : 0;
  const addNow = () => { add(selected.id, Math.min(qty, max)); setQty(1); setSheetOpen(true); };

  return (
    <>
      <p className="flex items-baseline gap-2.5">
        <b className="text-[20px] lg:text-3xl">{nt(selected.price)}</b>
        {selected.compareAtPrice && <>
          <s className="text-[13px] text-[#999]">{nt(selected.compareAtPrice)}</s>
          <span className="rounded-[10px] border border-neutral-900 px-[7px] py-0.5 text-[10px] tracking-[.08em] lg:hidden">{t("SALE")}</span>
          {off > 0 && <span className="hidden rounded-full bg-[var(--shop-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--shop-ink)] lg:inline">{t("{n}% OFF", { n: off })}</span>}
        </>}
      </p>
      <p className="-mt-2 text-[11px] text-[#777]">{t("Tax included · Free shipping over {amount}", { amount: nt(rates.freeMin) })}</p>

      {variants.length > 1 && (
        <fieldset>
          <legend className="mb-2 text-[12px] text-[#555]">{t("Option")}</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <button key={v.id} type="button" disabled={v.stock === 0} aria-pressed={v.id === selected.id}
                onClick={() => { setSelected(v); setQty(1); }}
                className={`h-[38px] rounded-full border px-[18px] text-[13px] ${v.id === selected.id ? "border-neutral-900 bg-neutral-900 text-white" : "border-[#bbb]"} disabled:border-dashed disabled:text-neutral-400`}>
                {v.name}{v.stock === 0 && ` · ${t("Sold out")}`}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div>
        <div className="mb-2 text-[12px] text-[#555]">{t("Quantity")}</div>
        <div className="flex items-center gap-3">
          <div className="flex h-[46px] w-[136px] items-center justify-between border border-neutral-900 text-base lg:h-12 lg:rounded-lg">
            <button type="button" aria-label={t("Decrease")} onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid size-11 place-items-center">−</button>
            <span aria-live="polite">{qty}</span>
            <button type="button" aria-label={t("Increase")} disabled={qty >= max} onClick={() => setQty((q) => q + 1)} className="grid size-11 place-items-center disabled:text-neutral-300">+</button>
          </div>
          {selected.stock > 0 && selected.stock <= 5 && <span className="text-xs text-red-600">{t("Only {n} left", { n: selected.stock })}</span>}
        </div>
      </div>

      <button ref={addBtn} type="button" disabled={max === 0} onClick={addNow}
        className="h-[50px] w-full bg-neutral-900 text-[14px] font-medium tracking-[.06em] text-white hover:bg-neutral-700 disabled:bg-neutral-300 lg:h-14 lg:rounded-lg lg:bg-[var(--shop-accent)] lg:text-[15px] lg:transition-colors lg:hover:bg-[var(--shop-ink)] lg:disabled:bg-neutral-300">
        {selected.stock === 0 ? t("SOLD OUT") : max === 0 ? t("ALL STOCK IN YOUR CART") : t("ADD TO CART")}
      </button>
      {/* desktop only: straight to checkout, then the reassurance row */}
      <button type="button" disabled={selected.stock === 0 || (max === 0 && inCart === 0)}
        onClick={async () => { if (max > 0) await buyNow(selected.id, Math.min(qty, max)); router.push("/checkout"); }}
        className="hidden h-14 w-full rounded-lg border border-[var(--shop-ink)] text-[15px] font-medium tracking-[.06em] uppercase transition-colors hover:bg-[var(--shop-ink)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:border-neutral-300 disabled:text-neutral-400 disabled:hover:bg-transparent lg:block">
        {t("BUY NOW")}
      </button>
      <ul className="mt-2 hidden grid-cols-3 divide-x divide-neutral-300 text-center text-[13px] lg:grid">
        {([["M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a1.5 1.5 0 1 0 0-.01M17 19a1.5 1.5 0 1 0 0-.01", t("Free shipping"), t("over {amount}", { amount: nt(rates.freeMin) })], ["M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3ZM9 12l2 2 4-4", t("Secure payment"), t("via NewebPay")], ["M20 4C9 4 4 9 4 15a5 5 0 0 0 5 5c6 0 11-5 11-16ZM4 20c3-6 6-9 11-12", t("Authentic products"), t("Official store")]] as const).map(([d, title, sub]) => (
          <li key={title} className="flex flex-col items-center gap-1 px-2">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--shop-accent)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
            <span className="font-semibold">{title}</span><span className="text-xs text-neutral-600">{sub}</span>
          </li>
        ))}
      </ul>

      <StickyBar target={addBtn} name={name} image={image} variant={selected.name} price={selected.price} compare={selected.compareAtPrice} off={off} disabled={max === 0} onAdd={addNow} label={selected.stock === 0 ? t("SOLD OUT") : max === 0 ? t("ALL STOCK IN YOUR CART") : t("ADD TO CART")} />

      {sheetOpen && <MiniCart variantId={selected.id} onClose={() => setSheetOpen(false)} />}
    </>
  );
}

// Desktop only: a bar at the bottom that appears once the real Add to cart button has scrolled out above the screen.
function StickyBar({ target, name, image, variant, price, compare, off, disabled, onAdd, label }: { target: React.RefObject<HTMLButtonElement | null>; name: string; image: string | null; variant: string; price: number; compare: number | null; off: number; disabled: boolean; onAdd: () => void; label: string }) {
  const t = useT();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, [target]);
  return (
    <div role="region" aria-label={t("Add to cart")} aria-hidden={!show} className={`fixed inset-x-0 bottom-0 z-30 hidden border-t border-neutral-200 bg-[var(--shop-bg)] shadow-[0_-4px_16px_rgba(0,0,0,.06)] transition-transform duration-200 motion-reduce:transition-none lg:block ${show ? "translate-y-0" : "invisible translate-y-full"}`}>
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-8 py-3">
        <ProductImage src={image} alt="" label="" className="size-14 flex-none rounded-lg" />
        <div className="min-w-0 flex-1"><p className="truncate font-medium">{name}</p><p className="truncate text-xs text-neutral-600">{variant}</p></div>
        <p className="flex items-baseline gap-2"><b className="text-lg">{nt(price)}</b>{compare && <s className="text-xs text-neutral-500">{nt(compare)}</s>}{off > 0 && <span className="rounded-full bg-[var(--shop-accent-soft)] px-2.5 py-0.5 text-xs font-semibold">{t("{n}% OFF", { n: off })}</span>}</p>
        <button type="button" disabled={disabled} onClick={onAdd} className="h-12 w-56 flex-none rounded-lg bg-[var(--shop-accent)] text-sm font-medium tracking-[.06em] text-white transition-colors hover:bg-[var(--shop-ink)] disabled:bg-neutral-300">{label}</button>
      </div>
    </div>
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
        className="w-full rounded-t-[20px] bg-white px-5 pt-2 pb-5 md:max-w-sm md:rounded-2xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-300 md:hidden" />
        <div className="flex items-center justify-between">
          <p className="font-semibold">✓ {t("Added to cart")}</p>
          <button type="button" aria-label={t("Close")} onClick={onClose} className="grid size-8 place-items-center text-xl leading-none">×</button>
        </div>
        {added && (
          <div className="mt-3 flex gap-3 text-sm">
            <ProductImage src={added.image} alt="" className="size-[72px] flex-none" />
            <div className="min-w-0">
              <p>{added.productName}</p>
              <p className="mt-1 text-xs text-neutral-500">{added.variantName} · {t("Qty {qty}", { qty: added.qty })}</p>
              <p className="mt-2 font-bold">{nt(added.price)}</p>
            </div>
          </div>
        )}
        <div className="mt-4 bg-neutral-100 px-3 py-2.5 text-xs">
          <p>{left <= 0 ? `✓ ${t("Free shipping unlocked")}` : t("Add {amount} more for free shipping", { amount: nt(left) })}</p>
          <div className="mt-1.5 h-[3px] bg-neutral-300"><div className="h-full bg-neutral-900" style={{ width: `${Math.min(100, Math.max(0, (subtotal / rates.freeMin) * 100))}%` }} /></div>
        </div>
        <p className="mt-4 flex justify-between text-sm">
          <span>{t("Cart subtotal ({n} items)", { n: count })}</span><b>{nt(subtotal)}</b>
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link href="/cart" className="rounded-full border border-neutral-900 py-3 text-center text-sm font-semibold">{t("View cart")}</Link>
          <Link href="/cart" className="rounded-full bg-neutral-900 py-3 text-center text-sm font-semibold text-white">{t("Checkout")}</Link>
        </div>
      </div>
    </div>
  );
}
