"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { nt, SHIPPING, type ShippingMethod } from "@/lib/shop";
import { useCart } from "../../cart-provider";
import { rememberCoupon } from "../../use-coupon";
import { claimCoupon, redeemCode } from "./actions";

export type CouponCard = {
  id: number; code: string; title: string; kind: "amount" | "percent" | "shipping" | "gift"; value: number; maxDiscount: number | null;
  minSpend: number; shippingOnly: string | null; endsAt: string | null; daysLeft: number | null;
  state: "unclaimed" | "claimed" | "history"; usedAt?: string; orderNumber?: string | null; expired?: boolean;
};

const TABS = [["unclaimed", "Unclaimed"], ["claimed", "Claimed"], ["history", "History"]] as const;
const FILTERS = [["all", "All"], ["discount", "Discount"], ["shipping", "Free shipping"], ["gift", "Gift"]] as const;
const group = (k: CouponCard["kind"]) => (k === "amount" || k === "percent" ? "discount" : k);
const headline = (c: CouponCard) => ({ amount: `${nt(c.value)} OFF`, percent: `${c.value}% OFF`, shipping: "FREE SHIPPING", gift: "FREE GIFT" })[c.kind];

export function CouponList({ cards }: { cards: CouponCard[] }) {
  const router = useRouter();
  const { count: cartCount } = useCart();
  const [tab, setTab] = useState<CouponCard["state"]>("claimed");
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const count = (s: CouponCard["state"]) => cards.filter((c) => c.state === s).length;
  const shown = cards.filter((c) => c.state === tab && (filter === "all" || group(c.kind) === filter));

  const redeem = () => start(async () => {
    const r = await redeemCode(code);
    if ("error" in r) return setMsg({ ok: false, text: r.error });
    setMsg({ ok: true, text: "Coupon added to Claimed" }); setCode(""); setTab("claimed");
  });
  const claim = (id: number) => start(async () => {
    const r = await claimCoupon(id);
    setMsg("error" in r ? { ok: false, text: r.error } : { ok: true, text: "Claimed ✓" });
    if ("ok" in r) setTab("claimed");
  });

  return (
    <div className="mt-5">
      <div className="flex gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === "Enter" && code.trim() && redeem()} maxLength={40}
          placeholder="Enter coupon code" aria-label="Coupon code"
          className="min-w-0 flex-1 rounded-none border border-neutral-400 px-3 py-2.5 text-sm uppercase outline-none focus:border-neutral-900 placeholder:normal-case" />
        <button type="button" onClick={redeem} disabled={pending || !code.trim()} className="rounded-lg bg-neutral-900 px-4 text-sm font-medium text-white disabled:opacity-40">Redeem</button>
      </div>
      <p role="status" className={`mt-1.5 min-h-5 text-sm ${msg?.ok ? "text-green-700" : "text-red-600"}`}>{msg?.text}</p>

      <div role="tablist" className="mt-2 flex gap-5 border-b border-neutral-200 text-sm">
        {TABS.map(([s, label]) => (
          <button key={s} role="tab" aria-selected={tab === s} onClick={() => setTab(s)}
            className="border-b-2 border-transparent pb-2 text-neutral-500 aria-selected:border-neutral-900 aria-selected:font-medium aria-selected:text-neutral-900">
            {label} ({count(s)})
          </button>
        ))}
      </div>
      <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 text-sm">
        {FILTERS.map(([f, label]) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
            className="shrink-0 rounded-full border border-neutral-300 px-3 py-1 aria-pressed:border-neutral-900 aria-pressed:bg-neutral-900 aria-pressed:text-white">{label}</button>
        ))}
      </div>

      {!shown.length ? <p className="mt-10 text-center text-neutral-500">No coupons here</p> : (
        <ul className="mt-4 flex flex-col gap-3">
          {shown.map((c) => (
            <li key={`${c.state}-${c.id}`} className={`flex items-center justify-between gap-3 rounded-lg border border-neutral-200 p-4 ${c.state === "history" ? "opacity-50" : ""}`}>
              <div className="text-sm">
                <p className="text-base font-semibold">{headline(c)}</p>
                <p>{c.title}</p>
                <p className="text-xs text-neutral-500">
                  {[
                    c.minSpend ? `Min. spend ${nt(c.minSpend)}` : "Any order",
                    c.maxDiscount != null && `Max. ${nt(c.maxDiscount)} off`,
                    c.shippingOnly && `${SHIPPING[c.shippingOnly as ShippingMethod]?.label ?? c.shippingOnly} only`,
                  ].filter(Boolean).join(" · ")}
                </p>
                <p className={`text-xs ${c.state === "claimed" && c.daysLeft != null && c.daysLeft <= 7 ? "font-bold text-neutral-900" : "text-neutral-500"}`}>
                  {c.state === "unclaimed" && (c.endsAt ? `Claim by ${c.endsAt}` : "Limited offer")}
                  {c.state === "claimed" && (c.endsAt ? `Expires in ${c.daysLeft} days · ${c.endsAt}` : "No expiry")}
                  {c.state === "history" && (c.expired ? `Expired ${c.endsAt}` : `Used ${c.usedAt}${c.orderNumber ? ` · #${c.orderNumber}` : ""}`)}
                </p>
              </div>
              {c.state === "unclaimed" && <button onClick={() => claim(c.id)} disabled={pending} className="shrink-0 rounded-full bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40">Claim</button>}
              {c.state === "claimed" && <button onClick={() => { rememberCoupon(c.code); router.push(cartCount ? "/cart" : "/products"); }} className="shrink-0 rounded-full border border-neutral-900 px-4 py-2 text-sm font-medium">Use now</button>}
              {c.state === "history" && <span className="shrink-0 rounded border border-neutral-400 px-2 py-0.5 text-xs font-medium tracking-wide">{c.expired ? "EXPIRED" : "USED"}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
