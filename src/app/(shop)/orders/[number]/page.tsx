import { invoiceChoice, invoiceViewUrl } from "@/lib/invoice-view";
import { getT } from "@/i18n/server";
import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { db } from "@/db";
import { order, orderItem } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { Stepper } from "../../_chrome/stepper";
import { nt, SHIPPING, type ShippingMethod } from "@/lib/shop";

const PAID_VIA: Record<string, string> = { CREDIT: "Credit card", LINEPAY: "LINE Pay", APPLEPAY: "Apple Pay", VACC: "ATM transfer" };

// WF 1.10 · order complete (step 3)
export default async function OrderPage({ params }: PageProps<"/orders/[number]">) {
  const t = await getT();
  const { number } = await params;
  const me = await requireUser(`/orders/${number}`);
  const [o] = await db.select().from(order).where(and(eq(order.number, number), eq(order.userId, me.id)));
  if (!o) notFound();
  const items = await db.select().from(orderItem).where(eq(orderItem.orderId, o.id));
  const waiting = o.status === "pending_payment";

  const row = "flex justify-between gap-4 text-[13px]";
  const label = "flex-none text-[#777]";
  const val = "text-right";
  return (
    <main className="mx-auto w-full max-w-2xl">
      <Stepper step={3} />
      {/* notify can land a moment after the customer returns: re-check until it does */}
      {waiting && <meta httpEquiv="refresh" content="5" />}
      <div className="flex flex-col gap-5 px-4 py-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="grid size-14 place-items-center rounded-full border border-neutral-900 text-[24px]">{waiting ? "…" : "✓"}</span>
          <h1 className="text-[20px] font-bold">{waiting ? t("Confirming your payment") : t("Thank you for your order")}</h1>
          <p className="text-[13px] text-[#666]">{t("Order #{number} · sent to {email}", { number: o.number, email: o.email })}</p>
          {waiting && o.paymentMethod === "VACC" && (
            <p className="text-sm text-neutral-600">{t("Waiting for your ATM transfer. The account number is on NewebPay's page and in your email.")}</p>
          )}
        </div>

        {o.shipping === "cvs_711" && !waiting && (
          <p className="border border-neutral-900 p-3 text-[14px] leading-normal"><b>!</b> {t("Please pick up within 5 days of the arrival SMS. Unclaimed parcels are returned and the order is cancelled.")}</p>
        )}

        <section className="flex flex-col gap-2.5 border-b border-[#eee] pb-5">
          <h2 className="text-[11px] font-semibold tracking-[.14em] text-[#666]">{t("SHIPPING")}</h2>
          <p className={row}><span className={label}>{t("Method")}</span><span className={val}>{t(SHIPPING[o.shipping as ShippingMethod].label)}</span></p>
          {o.shipping === "cvs_711"
            ? <p className={row}><span className={label}>{t("Deliver to")}</span><span className={val}>{o.storeName ? `${o.storeName} #${o.storeId}` : t("Chosen on the payment page")}</span></p>
            : <p className={row}><span className={label}>{t("Address")}</span><span className={val}>{o.address}</span></p>}
          <p className={row}><span className={label}>{t("Recipient")}</span><span className={val}>{o.recipientName} · {parsePhoneNumberFromString(o.recipientPhone)?.formatNational() ?? o.recipientPhone}</span></p>
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="text-[11px] font-semibold tracking-[.14em] text-[#666]">{t("ORDER")}</h2>
          <p className={row}><span className={label}>{t("Date")}</span><span className={val}>{o.createdAt.toLocaleString("sv-SE", { timeZone: "Asia/Taipei" }).slice(0, 10)}</span></p>
          <p className={row}><span className={label}>{t("Payment")}</span><span className={val}>{t(PAID_VIA[o.paymentMethod ?? ""] ?? o.paymentMethod ?? "")}{waiting && ` · ${t("pending")}`}</span></p>
          {!waiting && (() => {
            const [choice, detail] = invoiceChoice(o); const url = invoiceViewUrl(o.invoiceNumber);
            return (
              <p className={row}><span className={label}>{t("E-invoice")}</span>
                <span className={val}>{o.invoiceNumber ? <b>{o.invoiceNumber}</b> : t("To be issued")} · {t(choice)}{detail && ` ${detail}`}{url && <> · <a href={url} target="_blank" rel="noreferrer" className="underline">{t("View invoice")}</a></>}</span></p>
            );
          })()}
          <p className={row}><span className={label}>{t("Items")}</span><span className={val}>{items.map((i) => `${i.name} ×${i.qty}`).join(", ")}</span></p>
          <p className={row}><span className={label}>{t("Shipping")}</span><span className={val}>{o.shippingFee ? nt(o.shippingFee) : t("Free")}</span></p>
          <p className={`${row} font-bold`}><span className={label.replace("text-[#777]", "")}>{t("Total")}</span><span className={val}>{nt(o.total)}</span></p>
        </section>

        {/* ponytail: the "Add 9Lab on LINE · NT$100 coupon" card comes with the LINE OA */}
        <Link href="/member/orders" className="grid h-12 place-items-center rounded-full border border-neutral-900 text-[14px] font-medium">{t("Check order")}</Link>
        <Link href="/products" className="grid h-12 place-items-center rounded-full bg-neutral-900 text-[14px] font-medium text-white">{t("Keep shopping")}</Link>
        <p className="border border-dashed border-[#8a8a8a] p-3 text-[12px] leading-normal text-[#444]">
          <b>{t("Scam alert:")}</b> {t("9Lab will never call or message you to change payment settings or use an ATM. If in doubt, call the 165 anti-fraud hotline.")}
        </p>
      </div>
    </main>
  );
}
