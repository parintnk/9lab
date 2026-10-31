"use client";
import { useT } from "@/i18n/client";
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
// the ticket stub: big line + small line ("NT$100" / "OFF", "FREE" / "SHIPPING")
const stub = (c: CouponCard, t: ReturnType<typeof useT>): [string, string] => ({
  amount: [nt(c.value), t("OFF")], percent: [`${c.value}%`, t("OFF")], shipping: [t("FREE"), t("SHIPPING")], gift: [t("FREE"), t("GIFT")],
} as Record<CouponCard["kind"], [string, string]>)[c.kind];

export function CouponList({ cards }: { cards: CouponCard[] }) {
  const t = useT();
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
    if ("error" in r) return setMsg({ ok: false, text: t(r.error) });
    setMsg({ ok: true, text: t("Coupon added to Claimed") }); setCode(""); setTab("claimed");
  });
  const claim = (id: number) => start(async () => {
    const r = await claimCoupon(id);
    setMsg("error" in r ? { ok: false, text: t(r.error) } : { ok: true, text: `${t("Claimed")} ✓` });
    if ("ok" in r) setTab("claimed");
  });

  const tabBar = "flex-1 border-b-2 border-transparent px-1 py-3 text-center text-[#888] aria-selected:border-neutral-900 aria-selected:font-semibold aria-selected:text-neutral-900";
  return (
    <div>
      <h1 className="px-4 pt-5 pb-3 text-[20px] font-bold">{t("My coupon")}</h1>
      <div className="px-4 pb-4">
        <div className="flex gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === "Enter" && code.trim() && redeem()} maxLength={40}
            placeholder={t("Enter coupon code")} aria-label={t("Coupon code")}
            className="h-11 min-w-0 flex-1 rounded-none border border-[#bdbdbd] px-3 text-[13px] uppercase outline-none focus:border-neutral-900 placeholder:normal-case" />
          <button type="button" onClick={redeem} disabled={pending || !code.trim()} className="h-11 w-[84px] bg-neutral-900 text-[13px] text-white disabled:opacity-40">{t("Redeem")}</button>
        </div>
        <p role="status" className={`mt-1.5 min-h-4 text-[12px] ${msg?.ok ? "text-neutral-900" : "text-[#b00020]"}`}>{msg?.text}</p>
      </div>

      <div role="tablist" className="flex border-b border-[#ddd] text-[13px]">
        {TABS.map(([s, label]) => (
          <button key={s} role="tab" aria-selected={tab === s} onClick={() => setTab(s)} className={tabBar}>{t(label)} ({count(s)})</button>
        ))}
      </div>
      <div className="flex gap-2 overflow-x-auto px-4 py-3.5 text-[12px] [scrollbar-width:none]">
        {FILTERS.map(([f, label]) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
            className="flex-none rounded-[14px] border border-[#bdbdbd] px-3 py-1.5 aria-pressed:border-neutral-900 aria-pressed:bg-neutral-900 aria-pressed:text-white">{t(label)}</button>
        ))}
      </div>

      {!shown.length ? <p className="py-10 text-center text-[13px] text-[#777]">{t("No coupons here")}</p> : (
        <ul className="flex flex-col gap-3 px-4 pb-8">
          {shown.map((c) => {
            const [big, small] = stub(c, t);
            return (
              <li key={`${c.state}-${c.id}`} className={`relative flex border border-[#ddd] ${c.state === "history" ? "opacity-60" : ""}`}>
                <div className="flex w-24 flex-none flex-col items-center justify-center border-r-[1.5px] border-dashed border-[#bbb] py-3.5">
                  <b className="text-[20px]">{big}</b><span className="text-[10px] tracking-[.12em]">{small}</span>
                </div>
                <div className="flex flex-1 flex-col gap-[3px] p-3 text-[12px]">
                  <b className="text-[13px]">{c.title}</b>
                  <span className="text-[#666]">
                    {[
                      c.minSpend ? t("Min. spend {amount}", { amount: nt(c.minSpend) }) : t("Any order"),
                      c.maxDiscount != null && t("Max. {amount} off", { amount: nt(c.maxDiscount) }),
                      c.shippingOnly && t("{method} only", { method: t(SHIPPING[c.shippingOnly as ShippingMethod]?.label ?? c.shippingOnly) }),
                    ].filter(Boolean).join(" · ")}
                  </span>
                  <span className={`text-[#666] ${c.state === "claimed" && c.daysLeft != null && c.daysLeft <= 7 ? "font-bold text-neutral-900" : ""}`}>
                    {c.state === "unclaimed" && (c.endsAt ? t("Claim by {date}", { date: c.endsAt }) : t("Limited offer"))}
                    {c.state === "claimed" && (c.endsAt ? t("Expires in {n} days · {date}", { n: c.daysLeft ?? 0, date: c.endsAt }) : t("No expiry"))}
                    {c.state === "history" && (c.expired ? t("Expired {date}", { date: c.endsAt ?? "" }) : `${t("Used {date}", { date: c.usedAt ?? "" })}${c.orderNumber ? ` · #${c.orderNumber}` : ""}`)}
                  </span>
                </div>
                {c.state === "unclaimed" && <div className="flex items-center pr-3"><button onClick={() => claim(c.id)} disabled={pending} className="h-8 rounded-2xl border border-neutral-900 bg-neutral-900 px-3.5 text-[12px] whitespace-nowrap text-white disabled:opacity-40">{t("Claim")}</button></div>}
                {c.state === "claimed" && <div className="flex items-center pr-3"><button onClick={() => { rememberCoupon(c.code); router.push(cartCount ? "/cart" : "/products"); }} className="h-8 rounded-2xl border border-neutral-900 px-3.5 text-[12px] whitespace-nowrap">{t("Use now")}</button></div>}
                {c.state === "history" && <span className="absolute top-1/2 right-3 -translate-y-1/2 -rotate-[8deg] border-[1.5px] border-neutral-900 px-2 py-0.5 text-[11px] font-bold tracking-[.1em]">{c.expired ? t("EXPIRED") : t("USED")}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
