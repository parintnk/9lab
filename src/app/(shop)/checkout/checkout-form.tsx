"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useT } from "@/i18n/client";
import { lineTotal } from "@/lib/addon-core";
import type { PricedLine } from "@/lib/cart-actions";
import { nt, pointsFor, SHIPPING, shippingFee, type Rates, type ShippingMethod } from "@/lib/shop";
import { addressLine } from "@/lib/tw";
import { CityDistrict } from "../_chrome/city-district";
import { LegalLink, type Legal } from "../_chrome/legal-link";
import { Stepper } from "../_chrome/stepper";
import { CouponBox } from "../cart/coupon-box";
import { useCoupon } from "../use-coupon";
import { CVS_MAX, type Store } from "@/lib/logistics-core";
import { placeOrder, type PlaceState } from "./actions";
import { StoreStrip } from "./store-strip";

type Me = { email: string; name: string; phone: string; city: string; district: string; street: string; newsOptIn: boolean; termsAccepted: boolean };

const field = "h-11 w-full rounded-none border border-[#bdbdbd] px-3 text-[13px] outline-none focus:border-neutral-900 user-invalid:border-red-500";
const lab = "mb-1.5 block text-[12px] text-[#555]";
const h2 = "text-[11px] font-semibold tracking-[.14em] text-[#666]";
const pill = "grid h-12 w-full place-items-center rounded-full text-[14px] font-medium tracking-[.04em]";

const INVOICE = [["member", "Member carrier"], ["mobile_barcode", "Mobile barcode"], ["tax_id", "Company Tax ID"], ["donate", "Donate"]] as const;
const PAYMENT = [["LINEPAY", "LINE Pay"], ["CREDIT", "Credit card"], ["APPLEPAY", "Apple Pay"], ["VACC", "ATM transfer · pay within 24 hrs"]] as const;

const noop = () => () => {};
const dot = (on: boolean) => `grid size-[18px] flex-none place-items-center rounded-full border ${on ? "border-[5px] border-neutral-900" : "border-[#999]"}`;

// Prototype 1.6 + 1.9, two screens under step ② "Shipping info" (?step=shipping | info). Both live in ONE form, so nothing
// typed is lost between them; the server still gets everything in a single placeOrder call.
const KEEP = "9lab:checkout"; // survives the trip to NewebPay's store map and back
export function CheckoutForm({ lines, me, rates, notice, legal, pickup, store, storeFailed }: { lines: PricedLine[]; me: Me; rates: Rates; notice: string; legal: Legal; pickup: boolean; store: Store | null; storeFailed: boolean }) {
  const t = useT();
  const router = useRouter();
  const step = useSearchParams().get("step") === "info" ? "info" : "shipping";
  const [state, action, pending] = useActionState<PlaceState, FormData>(placeOrder, null);
  const [shipping, setShipping] = useState<ShippingMethod | null>(null);
  const [name, setName] = useState(me.name);
  const [phone, setPhone] = useState(me.phone);
  const [city, setCity] = useState(me.city);
  const [district, setDistrict] = useState(me.district);
  const [street, setStreet] = useState(me.street);
  const [invoice, setInvoice] = useState<string>("member");
  const [payment, setPayment] = useState<string>("CREDIT");
  const [sumOpen, setSumOpen] = useState(false);
  useEffect(() => { // coming back from the store map: put back what was typed (sessionStorage is only readable after hydration)
    let k: { shipping: ShippingMethod; name: string; phone: string } | null = null;
    try { k = JSON.parse(sessionStorage.getItem(KEEP) ?? "null"); sessionStorage.removeItem(KEEP); } catch { /* nothing kept */ }
    if (!k) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setShipping(k.shipping); setName(k.name); setPhone(k.phone);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  const form = useRef<HTMLFormElement>(null);
  const gatewayForm = useRef<HTMLFormElement>(null);
  // WF 1.9: Apple Pay only on Safari / iOS (false during SSR, real value after hydration)
  const applePay = useSyncExternalStore(noop, () => "ApplePaySession" in window, () => false);
  useEffect(() => { if (state?.fields) gatewayForm.current?.submit(); }, [state]);
  useEffect(() => { if (step === "info" && !shipping) router.replace("/checkout"); }, [step, shipping, router]); // a reload on screen 2 starts again at screen 1

  const subtotal = lines.reduce((s, l) => s + lineTotal(l), 0);
  const coupon = useCoupon(shipping ?? undefined, subtotal); // the server recomputes all of this in placeOrder
  const discount = coupon.ok?.discount ?? 0;
  const fee = shipping ? (coupon.ok?.shippingFee ?? shippingFee(shipping, subtotal, rates)) : 0;
  const total = subtotal - discount + fee;
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const busy = pending || !!state?.fields;
  const needStore = shipping === "cvs_711" && pickup && !store; // store picker on: a store must be chosen first
  const overCap = shipping === "cvs_711" && total > CVS_MAX; // NewebPay limit for store pickup

  // "Continue": check only the screen-1 fields (the screen-2 ones are still empty), then go on.
  const next = () => {
    const mine = form.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-step=shipping]") ?? [];
    for (const el of mine) if (el.offsetParent !== null && !el.reportValidity()) return;
    if (needStore || overCap) return;
    router.push("/checkout?step=info");
  };

  const summary = (
    <>
      <ul className="flex flex-col gap-2 text-[13px]">
        {lines.map((l) => (
          <li key={l.variantId} className="flex justify-between gap-3">
            <span className="text-[#555]">{l.productName} · {l.variantName} × {l.qty}{l.dealOff > 0 && ` · ${t("ADD-ON PRICE")}`}</span><span>{nt(lineTotal(l))}</span>
          </li>
        ))}
      </ul>
    </>
  );

  return (
    <>
      <Stepper step={2} />
      {/* onSubmit, not action=: React resets the form after an action, which would wipe it on a validation error */}
      <form ref={form} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }} className="px-4 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-x-14 lg:px-8">
        {shipping && <input type="hidden" name="shipping" value={shipping} />}

        {/* ── screen 1 · Shipping method ─────────────────────────────── */}
        <div hidden={step !== "shipping"} className="flex flex-col gap-3.5 py-5 lg:col-start-1 lg:py-8">
          <h1 className="text-[20px] font-bold">{t("Shipping method")}</h1>
          {(Object.keys(SHIPPING) as ShippingMethod[]).map((m) => {
            const on = shipping === m;
            return (
              <div key={m} className={`flex cursor-pointer flex-col gap-3 p-3.5 ${on ? "border border-neutral-900" : "border border-[#ddd]"}`} onClick={() => setShipping(m)}>
                <label className="flex cursor-pointer gap-2.5">
                  <input type="radio" name="shippingChoice" checked={on} onChange={() => setShipping(m)} className="sr-only" />
                  <i className={`${dot(on)} mt-0.5`} />
                  <span className="flex flex-1 flex-col gap-[3px]">
                    <b className="text-[14px]">{t(SHIPPING[m].label)}</b>
                    <span className="text-[12px] text-[#666]">{t("{fee} · free over {min} · {days} days", { fee: nt(rates.fee[m]), min: nt(rates.freeMin), days: m === "home" ? "1–3" : "2–4" })}</span>
                  </span>
                </label>
                {on && m === "cvs_711" && (pickup
                  ? <StoreStrip store={store} beforeLeave={() => sessionStorage.setItem(KEEP, JSON.stringify({ shipping, name, phone }))} />
                  : <div className="bg-[#f3f3f3] px-3 py-2.5 text-[13px] text-[#777]">{t("Pickup store: you choose it on the payment page")}</div>)}
              </div>
            );
          })}

          {shipping && (
            <div className="flex flex-col gap-3.5">
              <div className={h2}>{t("RECIPIENT")}</div>
              <div>
                <label htmlFor="recipientName" className={lab}>{t("Recipient name")}</label>
                <input id="recipientName" name="recipientName" data-step="shipping" value={name} onChange={(e) => setName(e.target.value)} required maxLength={30} autoComplete="name" placeholder={t("Full name as on ID")} className={field} />
                {shipping === "cvs_711" && <p className="mt-1.5 text-[11px] text-[#777]">{t("Name must match the ID shown at pickup.")}</p>}
              </div>
              <div>
                <label htmlFor="recipientPhone" className={lab}>{t("Recipient mobile")}</label>
                <input id="recipientPhone" name="recipientPhone" data-step="shipping" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required pattern="0?9[\d ]{8,10}" autoComplete="tel-national" placeholder="09xx xxx xxx" className={field} />
              </div>
              {shipping === "home" && (
                <>
                  <CityDistrict city={city} district={district} step="shipping" required className={`${field} bg-white`} onChange={(c, d) => { setCity(c); setDistrict(d); }} />
                  <input name="street" data-step="shipping" value={street} onChange={(e) => setStreet(e.target.value)} required placeholder={t("Street address")} maxLength={200} autoComplete="street-address" aria-label={t("Street address")} className={field} />
                </>
              )}
            </div>
          )}

          <div className="flex gap-2 bg-[#f3f3f3] p-3 text-[12px] leading-normal">
            <span className="grid size-4 flex-none place-items-center rounded-full border border-[#555] text-[10px] leading-none">i</span>
            <span>{t("All orders are prepaid. Cash on delivery is not available.")}</span>
          </div>
          <button type="button" onClick={() => setSumOpen((o) => !o)} aria-expanded={sumOpen} className="flex h-[52px] items-center justify-between border-y border-[#ddd] text-[13px] lg:hidden">
            <span>{t("Order summary · {n} items", { n: count })} {sumOpen ? "⌃" : "⌄"}</span><b>{nt(total)}</b>
          </button>
          {sumOpen && <div className="-mt-1.5 flex flex-col gap-2 lg:hidden">{summary}<div className="flex justify-between text-[13px]"><span className="text-[#555]">{t("Shipping")}</span><span>{fee ? nt(fee) : t("Free")}</span></div></div>}
          {storeFailed && !store && <p role="alert" className="text-[12px] text-red-700">{t("We couldn't read the store you picked. Please try again.")}</p>}
          {overCap && <p role="alert" className="text-[12px] text-red-700">{t("Store pickup is limited to {max} per order. Choose home delivery or split the order.", { max: nt(CVS_MAX) })}</p>}
          <button type="button" disabled={!shipping || needStore || overCap} onClick={next} className={`${pill} mt-2 ${shipping && !needStore && !overCap ? "bg-neutral-900 text-white hover:bg-neutral-700" : "bg-[#e3e3e3] text-[#999]"}`}>{t("Continue")}</button>
          <Link href="/cart" className="mb-4 text-center text-[13px] underline">← {t("Back to cart")}</Link>
        </div>

        {/* ── screen 2 · Info & payment ──────────────────────────────── */}
        <div hidden={step !== "info"} className="flex flex-col gap-5 py-5 lg:col-start-1 lg:py-8">
          <div>
            <div className={`${h2} mb-2`}>{t("CONTACT")}</div>
            <input id="email" name="email" type="email" defaultValue={me.email} required autoComplete="email" placeholder={t("Email address")} aria-label={t("Email")} className={field} />
            <p className="mt-2 text-[12px] text-[#777]">{t("Order confirmation and e-invoice are sent here.")}</p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between"><span className={h2}>{t("SHIP TO")}</span><Link href="/checkout" className="text-[12px] underline">{t("Edit")}</Link></div>
            <div className="flex flex-col gap-1 bg-[#f3f3f3] p-3 text-[13px] leading-snug">
              <span>{shipping === "home" ? addressLine(city, district, street) : t("7-ELEVEN · store chosen on the payment page")}</span>
              <span className="text-[#555]">{name} · {phone}</span>
            </div>
          </div>

          <fieldset>
            <legend className={`${h2} mb-2`}>{t("E-INVOICE")}</legend>
            <div className="grid grid-cols-2 gap-2">
              {INVOICE.map(([v, text]) => (
                <label key={v} className="cursor-pointer">
                  <input type="radio" name="invoiceType" value={v} checked={invoice === v} onChange={() => setInvoice(v)} className="peer sr-only" />
                  <span className="grid h-10 place-items-center border border-[#bdbdbd] text-[12px] peer-checked:border-neutral-900 peer-checked:bg-neutral-900 peer-checked:text-white">{t(text)}</span>
                </label>
              ))}
            </div>
            {invoice === "mobile_barcode" && <input key={invoice} name="invoiceValue" required pattern="/[0-9A-Za-z.+\-]{7}" placeholder={t("Mobile barcode e.g. /ABC+123")} aria-label={t("Mobile barcode")} className={`${field} mt-2`} />}
            {invoice === "tax_id" && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input key={invoice} name="invoiceValue" required pattern="\d{8}" inputMode="numeric" placeholder={t("Tax ID (8 digits)")} aria-label={t("Company tax ID")} className={field} />
                <input name="invoiceTitle" required maxLength={60} placeholder={t("Company name")} aria-label={t("Company name")} className={field} />
              </div>
            )}
            {invoice === "donate" && <input key={invoice} name="invoiceValue" required pattern="\d{3,7}" inputMode="numeric" placeholder={t("Love code (3–7 digits)")} aria-label={t("Love code")} className={`${field} mt-2`} />}
          </fieldset>

          <fieldset>
            <legend className={`${h2} mb-2`}>{t("PAYMENT")}</legend>
            <div className="border border-[#ddd]">
              {PAYMENT.filter(([v]) => v !== "APPLEPAY" || applePay).map(([v, text]) => (
                <label key={v} className={`block cursor-pointer border-b border-[#eee] px-3.5 py-3 text-[14px] last:border-b-0 ${payment === v ? "bg-[#f6f6f6]" : ""}`}>
                  <input type="radio" name="payment" value={v} checked={payment === v} onChange={() => setPayment(v)} required className="sr-only" />
                  <span className="flex items-center gap-3"><i className={dot(payment === v)} /><span className={payment === v ? "font-bold" : ""}>{t(text)}</span></span>
                  {payment === v && v === "CREDIT" && <span className="mt-2 block pl-[30px] text-[12px] font-normal text-[#777]">{t("Card details are entered on NewebPay's secure page, never on 9Lab.")}</span>}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-3">
            <div className={`${h2} lg:hidden`}>{t("ORDER SUMMARY")}</div>
            <div className="lg:hidden">{summary}</div>
            <div>
              <div className="mb-1.5 text-[12px] text-[#555]">{t("Discount code")}</div>
              <CouponBox c={coupon} />
            </div>
            {coupon.ok && <input type="hidden" name="coupon" value={coupon.code ?? ""} />}
            {/* what the customer is looking at; if prices moved since, the server refuses instead of charging a different amount */}
            <input type="hidden" name="expectedTotal" value={total} />
            <dl className="flex flex-col gap-2 bg-[#f6f6f6] p-4 text-[13px] lg:hidden">
              <div className="flex justify-between"><dt>{t("Subtotal")}</dt><dd>{nt(subtotal)}</dd></div>
              {discount > 0 && <div className="flex justify-between"><dt>{t("Coupon {code}", { code: coupon.code ?? "" })}</dt><dd>−{nt(discount)}</dd></div>}
              {coupon.ok?.gift && <div className="flex justify-between"><dt>{t("Free gift")}</dt><dd>{coupon.ok.gift}</dd></div>}
              <div className="flex justify-between"><dt>{t("Shipping")}</dt><dd>{fee ? nt(fee) : t("Free")}</dd></div>
              <i className="h-px bg-[#ddd]" />
              <div className="flex justify-between text-[16px] font-bold"><dt>{t("Total")}</dt><dd>{nt(total)}</dd></div>
            </dl>
            <p className="text-[13px] text-[#555] lg:hidden">{t("You'll earn {n} points.", { n: pointsFor(subtotal) })}</p>
          </div>

          <div className="flex flex-col gap-3">
            <div className={h2}>{t("PURCHASE NOTICE")}</div>
            <p className="text-[13px] leading-[1.55] whitespace-pre-line text-[#444]">{notice}</p>
            <label className="flex items-start gap-2 text-[13px]">
              <input type="checkbox" name="newsOptIn" defaultChecked={me.newsOptIn} className="mt-1" /> {t("Send me news and offers (optional)")}
            </label>
            <label className="flex items-start gap-2 text-[13px]">
              <input type="checkbox" name="terms" defaultChecked={me.termsAccepted} required className="mt-1" /> <span>{t("I agree to the {terms} and {privacy}.").split(/(\{terms\}|\{privacy\})/).map((part, i) => part === "{terms}" ? <LegalLink key={i} live={legal.terms} slug="terms-of-service">{t("Terms of Service")}</LegalLink> : part === "{privacy}" ? <LegalLink key={i} live={legal.privacy} slug="privacy-policy">{t("Privacy Policy")}</LegalLink> : part)} *</span>
            </label>
          </div>

          <div>
            <button disabled={busy} className={`${pill} bg-neutral-900 text-white hover:bg-neutral-700 disabled:opacity-40`}>
              {busy ? t("Going to payment…") : t("Place order · {amount}", { amount: nt(total) })}
            </button>
            <p role="alert" className="mt-2 text-center text-[13px] text-red-600">{state?.error ? t(state.error) : null}</p>
            <Link href="/checkout" className="mt-2 mb-4 block text-center text-[13px] underline">← {t("Back")}</Link>
          </div>
        </div>
        {/* desktop: the order summary stays beside both screens (mobile keeps its own collapsible / inline summary) */}
        <aside aria-label={t("ORDER SUMMARY")} className="sticky top-24 hidden self-start rounded-2xl bg-[var(--shop-card)] p-6 lg:col-start-2 lg:row-start-1 lg:mt-8 lg:flex lg:flex-col lg:gap-4">
          <div className={h2}>{t("ORDER SUMMARY")}</div>
          {summary}
          <dl className="flex flex-col gap-2 border-t border-neutral-300 pt-4 text-[13px]">
            <div className="flex justify-between"><dt>{t("Subtotal")}</dt><dd>{nt(subtotal)}</dd></div>
            {discount > 0 && <div className="flex justify-between"><dt>{t("Coupon {code}", { code: coupon.code ?? "" })}</dt><dd>−{nt(discount)}</dd></div>}
            {coupon.ok?.gift && <div className="flex justify-between"><dt>{t("Free gift")}</dt><dd>{coupon.ok.gift}</dd></div>}
            <div className="flex justify-between"><dt>{t("Shipping")}</dt><dd>{!shipping ? t("Next step") : fee ? nt(fee) : t("Free")}</dd></div>
            <div className="mt-1 flex justify-between border-t border-neutral-300 pt-3 text-[17px] font-bold"><dt>{t("Total")}</dt><dd>{nt(total)}</dd></div>
          </dl>
          <p className="text-[13px] text-neutral-600">{t("You'll earn {n} points.", { n: pointsFor(subtotal) })}</p>
        </aside>
      </form>

      {state?.fields && (
        <form ref={gatewayForm} method="post" action={state.gateway} hidden>
          {Object.entries(state.fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        </form>
      )}
    </>
  );
}
