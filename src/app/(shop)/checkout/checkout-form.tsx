"use client";
import { useT } from "@/i18n/client";
import { lineTotal } from "@/lib/addon-core";
import { startTransition, useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import type { PricedLine } from "@/lib/cart-actions";
import { nt, pointsFor, SHIPPING, shippingFee, type Rates, type ShippingMethod } from "@/lib/shop";
import { TW_CITIES } from "@/lib/tw";
import { LegalLink, type Legal } from "../_chrome/legal-link";
import { CouponBox } from "../cart/coupon-box";
import { useCoupon } from "../use-coupon";
import { placeOrder, type PlaceState } from "./actions";

type Me = { email: string; name: string; phone: string; city: string; district: string; street: string; newsOptIn: boolean; termsAccepted: boolean };

const field = "w-full rounded-none border border-neutral-400 px-3 py-2.5 outline-none focus:border-neutral-900 user-invalid:border-red-500";
const label = "mb-1 block text-sm font-medium";
const section = "mt-6 flex flex-col gap-3 border-t border-neutral-200 pt-6";
const h2 = "text-xs font-semibold tracking-wider text-neutral-500";

const INVOICE = [["member", "Member carrier"], ["mobile_barcode", "Mobile barcode"], ["tax_id", "Company Tax ID"], ["donate", "Donate"]] as const;
const PAYMENT = [["CREDIT", "Credit card"], ["LINEPAY", "LINE Pay"], ["APPLEPAY", "Apple Pay"], ["VACC", "ATM transfer · pay within 24 hrs"]] as const;

const noop = () => () => {};

export function CheckoutForm({ lines, me, rates, notice, legal }: { lines: PricedLine[]; me: Me; rates: Rates; notice: string; legal: Legal }) {
  const t = useT();
  const [state, action, pending] = useActionState<PlaceState, FormData>(placeOrder, null);
  const [shipping, setShipping] = useState<ShippingMethod>("cvs_711");
  const [invoice, setInvoice] = useState<string>("member");
  const gatewayForm = useRef<HTMLFormElement>(null);

  // WF 1.9: Apple Pay only on Safari / iOS (false during SSR, real value after hydration)
  const applePay = useSyncExternalStore(noop, () => "ApplePaySession" in window, () => false);
  useEffect(() => { if (state?.fields) gatewayForm.current?.submit(); }, [state]);

  const subtotal = lines.reduce((t, l) => t + lineTotal(l), 0);
  const coupon = useCoupon(shipping, subtotal); // the server recomputes all of this in placeOrder
  const discount = coupon.ok?.discount ?? 0;
  const fee = coupon.ok?.shippingFee ?? shippingFee(shipping, subtotal, rates);
  const busy = pending || !!state?.fields;

  return (
    <>
      {/* onSubmit, not action=: React resets the form after an action, which would wipe it on a validation error */}
      <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}>
        {/* WF 1.6 · shipping method */}
        <fieldset className={section}>
          <legend className={h2}>{t("SHIPPING METHOD")}</legend>
          {(Object.keys(SHIPPING) as ShippingMethod[]).map((m) => (
            <label key={m} className="flex items-start gap-3 rounded-none border border-neutral-400 p-3 has-checked:border-neutral-900">
              <input type="radio" name="shipping" value={m} checked={shipping === m} onChange={() => setShipping(m)} className="mt-1" />
              <span className="text-sm">
                <b className="font-medium">{t(SHIPPING[m].label)}</b>
                <span className="block text-neutral-500">{t("{fee} · free over {min} · {days} days", { fee: nt(rates.fee[m]), min: nt(rates.freeMin), days: m === "home" ? "1–3" : "2–4" })}</span>
                {m === "cvs_711" && <span className="block text-neutral-500">{t("You pick the store on the payment page.")}</span>}
              </span>
            </label>
          ))}
          <p className="text-sm text-neutral-500">ⓘ {t("All orders are prepaid. Cash on delivery is not available.")}</p>
        </fieldset>

        {/* WF 1.7 recipient · home address */}
        <fieldset className={section}>
          <legend className={h2}>{t("RECIPIENT")}</legend>
          <div>
            <label htmlFor="recipientName" className={label}>{t("Recipient name")} *</label>
            <input id="recipientName" name="recipientName" defaultValue={me.name} required maxLength={30} autoComplete="name" className={field} />
            {shipping === "cvs_711" && <p className="mt-1 text-xs text-neutral-500">{t("Name must match the ID shown at pickup.")}</p>}
          </div>
          <div>
            <label htmlFor="recipientPhone" className={label}>{t("Recipient mobile")} *</label>
            <input id="recipientPhone" name="recipientPhone" type="tel" defaultValue={me.phone} required pattern="0?9[\d ]{8,10}" autoComplete="tel-national" className={field} />
          </div>
          {shipping === "home" && (
            <>
              <select name="city" defaultValue={me.city} required className={field} aria-label={t("City")}>
                <option value="">{t("City / County")}</option>
                {TW_CITIES.map((c) => <option key={c}>{c}</option>)}
              </select>
              <input name="district" defaultValue={me.district} required placeholder={t("District")} maxLength={50} aria-label={t("District")} className={field} />
              <input name="street" defaultValue={me.street} required placeholder={t("Street address")} maxLength={200} autoComplete="street-address" aria-label={t("Street address")} className={field} />
            </>
          )}
        </fieldset>

        {/* WF 1.9 · contact, e-invoice, payment */}
        <div className={section}>
          <h2 className={h2}>{t("CONTACT")}</h2>
          <div>
            <label htmlFor="email" className={label}>{t("Email")} *</label>
            <input id="email" name="email" type="email" defaultValue={me.email} required autoComplete="email" className={field} />
            <p className="mt-1 text-xs text-neutral-500">{t("Order confirmation and e-invoice are sent here.")}</p>
          </div>
        </div>

        <fieldset className={section}>
          <legend className={h2}>{t("E-INVOICE")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {INVOICE.map(([v, lab]) => (
              <label key={v} className="flex items-center gap-2 rounded-none border border-neutral-400 p-2.5 text-sm has-checked:border-neutral-900">
                <input type="radio" name="invoiceType" value={v} checked={invoice === v} onChange={() => setInvoice(v)} /> {t(lab)}
              </label>
            ))}
          </div>
          {invoice === "mobile_barcode" && (
            <input key={invoice} name="invoiceValue" required pattern="/[0-9A-Za-z.+\-]{7}" placeholder={t("Barcode e.g. /ABC+123")} aria-label={t("Mobile barcode")} className={field} />
          )}
          {invoice === "tax_id" && (
            <div className="grid grid-cols-2 gap-2">
              <input key={invoice} name="invoiceValue" required pattern="\d{8}" inputMode="numeric" placeholder={t("Tax ID (8 digits)")} aria-label={t("Company tax ID")} className={field} />
              <input name="invoiceTitle" required maxLength={60} placeholder={t("Company name")} aria-label={t("Company name")} className={field} />
            </div>
          )}
          {invoice === "donate" && (
            <input key={invoice} name="invoiceValue" required pattern="\d{3,7}" inputMode="numeric" placeholder={t("Love code (3–7 digits)")} aria-label={t("Love code")} className={field} />
          )}
        </fieldset>

        <fieldset className={section}>
          <legend className={h2}>{t("PAYMENT")}</legend>
          {PAYMENT.filter(([v]) => v !== "APPLEPAY" || applePay).map(([v, lab], i) => (
            <label key={v} className="flex items-center gap-3 rounded-none border border-neutral-400 p-3 text-sm has-checked:border-neutral-900">
              <input type="radio" name="payment" value={v} defaultChecked={i === 0} required /> {t(lab)}
            </label>
          ))}
          <p className="text-xs text-neutral-500">{t("Card details are entered on NewebPay's secure page, never on 9Lab.")}</p>
        </fieldset>

        <div className={section}>
          <h2 className={h2}>{t("ORDER SUMMARY")}</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {lines.map((l) => (
              <li key={l.variantId} className="flex justify-between gap-3">
                <span>{l.productName} · {l.variantName} × {l.qty}{l.dealOff > 0 && ` · ${t("ADD-ON PRICE")}`}</span><span>{nt(lineTotal(l))}</span>
              </li>
            ))}
          </ul>
          <CouponBox c={coupon} />
          {coupon.ok && <input type="hidden" name="coupon" value={coupon.code ?? ""} />}
          {/* what the customer is looking at; if prices moved since, the server refuses instead of charging a different amount */}
          <input type="hidden" name="expectedTotal" value={subtotal - discount + fee} />
          <dl className="grid grid-cols-2 gap-y-1 text-sm">
            <dt>{t("Subtotal")}</dt><dd className="text-right">{nt(subtotal)}</dd>
            {discount > 0 && <><dt className="text-green-700">{t("Coupon {code}", { code: coupon.code ?? "" })}</dt><dd className="text-right text-green-700">−{nt(discount)}</dd></>}
            {coupon.ok?.gift && <><dt className="text-green-700">{t("Free gift")}</dt><dd className="text-right text-green-700">{coupon.ok.gift}</dd></>}
            <dt>{t("Shipping")}</dt><dd className="text-right">{fee ? nt(fee) : t("Free")}</dd>
            <dt className="font-semibold">{t("Total")}</dt><dd className="text-right font-semibold">{nt(subtotal - discount + fee)}</dd>
          </dl>
          <p className="text-sm text-neutral-500">{t("You'll earn {n} points.", { n: pointsFor(subtotal) })}</p>
        </div>

        <div className={section}>
          <h2 className={h2}>{t("PURCHASE NOTICE")}</h2>
          <p className="text-sm whitespace-pre-line text-neutral-600">{notice}</p>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="newsOptIn" defaultChecked={me.newsOptIn} className="mt-1" /> {t("Send me news and offers (optional)")}
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="terms" defaultChecked={me.termsAccepted} required className="mt-1" /> <span>{t("I agree to the {terms} and {privacy}.").split(/(\{terms\}|\{privacy\})/).map((part, i) => part === "{terms}" ? <LegalLink key={i} live={legal.terms} slug="terms-of-service">{t("Terms of Service")}</LegalLink> : part === "{privacy}" ? <LegalLink key={i} live={legal.privacy} slug="privacy-policy">{t("Privacy Policy")}</LegalLink> : part)} *</span>
          </label>
        </div>

        <button disabled={busy} className="mt-6 w-full rounded-full bg-neutral-900 py-3.5 font-medium text-white disabled:opacity-40">
          {busy ? t("Going to payment…") : t("Place order · {amount}", { amount: nt(subtotal - discount + fee) })}
        </button>
        <p role="alert" className="mt-2 text-center text-sm text-red-600">{state?.error ? t(state.error) : null}</p>
        <Link href="/cart" className="mt-3 block text-center text-sm text-neutral-500 underline">← {t("Back to cart")}</Link>
      </form>

      {state?.fields && (
        <form ref={gatewayForm} method="post" action={state.gateway} hidden>
          {Object.entries(state.fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        </form>
      )}
    </>
  );
}
