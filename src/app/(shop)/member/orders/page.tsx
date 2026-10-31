import { invoiceViewUrl } from "@/lib/invoice-view";
import { getT } from "@/i18n/server";
import { desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { order, orderItem } from "@/db/schema";
import { canCancelByCustomer, canRequestReturn } from "@/lib/order-flow";
import { getSettings } from "@/lib/settings";
import { requireUser } from "@/lib/session";
import { nt, SHIPPING, type ShippingMethod } from "@/lib/shop";
import { CancelButton } from "./cancel-button";
import { ReturnForm } from "./return-form";

const STEPS = ["paid", "preparing", "shipping", "arrived", "picked_up"] as const;
const STEP_LABEL = { paid: "Ordered", preparing: "Preparing", shipping: "In transit", arrived: "Arrived", picked_up: "Picked up" };
const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Awaiting payment", ...STEP_LABEL, cancelled: "Cancelled", returned: "Returned",
};
const PAID_VIA: Record<string, string> = { CREDIT: "Credit card", LINEPAY: "LINE Pay", APPLEPAY: "Apple Pay", VACC: "ATM transfer" };
const date = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });

// WF 3.6 · Track my order. Latest order open, older ones collapsed.
// ponytail: Cancel and "Ask on LINE" wait on the NewebPay refund API and the LINE OA. Returns: the customer asks, the team answers in /admin/orders.
// Per-step dates come with logistics status updates; only the order date is known today.
export default async function OrdersPage() {
  const t = await getT();
  const me = await requireUser("/member/orders");
  const orders = await db.select().from(order).where(eq(order.userId, me.id)).orderBy(desc(order.createdAt)).limit(50);
  const items = orders.length ? await db.select().from(orderItem).where(inArray(orderItem.orderId, orders.map((o) => o.id))) : [];
  const itemsOf = Map.groupBy(items, (i) => i.orderId);

  const social = (await getSettings()).social;
  const title = <h1 className="px-4 pt-5 pb-3 text-[20px] font-bold">{t("Track my order")}</h1>;
  const note = "bg-[#f3f3f3] px-3.5 py-2.5 text-[13px]";

  if (!orders.length) return (
    <>
      {title}
      <div className="flex flex-col items-center gap-3 px-6 py-[60px] text-center">
        <b className="text-[16px]">{t("No orders yet")}</b>
        <Link href="/products" className="grid h-11 w-[180px] place-items-center rounded-full bg-neutral-900 text-[13px] text-white">{t("Shop now")}</Link>
      </div>
    </>
  );

  return (
    <>
      {title}
      <div className="flex flex-col gap-3 px-4 pb-4">
        {orders.map((o, i) => {
          const step = STEPS.indexOf(o.status as (typeof STEPS)[number]);
          return (
            <details key={o.id} open={i === 0} className="group border border-[#ddd] open:border-neutral-900">
              <summary className="flex cursor-pointer list-none items-center justify-between p-3.5">
                <span className="flex flex-col gap-0.5"><b className="text-[14px]">#{o.number}</b><span className="text-[12px] text-[#777]">{date(o.createdAt)}</span></span>
                <span className="flex items-center gap-2.5">
                  <span className="rounded-[10px] border border-neutral-900 px-2 py-0.5 text-[10px] tracking-[.08em] uppercase">{t(STATUS_LABEL[o.status] ?? o.status)}</span>
                  <span className="inline-block transition-transform group-open:rotate-180">⌄</span>
                </span>
              </summary>

              <div className="flex flex-col border-t border-[#eee]">
                <div className="flex flex-col gap-1.5 border-b border-[#eee] p-3.5 text-[13px]">
                  <p className="flex justify-between"><span className="text-[#777]">{t("Payment")}</span><span>{t(PAID_VIA[o.paymentMethod ?? ""] ?? o.paymentMethod ?? "–")}</span></p>
                  {o.invoiceNumber && <p className="flex justify-between"><span className="text-[#777]">{t("E-invoice")}</span><span>{o.invoiceNumber}{invoiceViewUrl(o.invoiceNumber) && <> · <a href={invoiceViewUrl(o.invoiceNumber)!} target="_blank" rel="noreferrer" className="underline">{t("View invoice")}</a></>}</span></p>}
                  <p className="flex justify-between"><span className="text-[#777]">{t("Total")}</span><b>{nt(o.total)}</b></p>
                  {o.logisticsNo && <p className="flex justify-between"><span className="text-[#777]">{t("Tracking no.")}</span><span>{o.logisticsNo}</span></p>}
                </div>

                {step >= 0 && (
                  <div className="relative border-b border-[#eee] px-2 pt-5 pb-4">
                    <i className="absolute top-[27px] right-[10%] left-[10%] h-0.5 bg-[#ccc]" />
                    <i className="absolute top-[27px] left-[10%] h-0.5 bg-neutral-900" style={{ width: `${(step / (STEPS.length - 1)) * 80}%` }} />
                    <ol className="relative grid grid-cols-5 text-center text-[11px] leading-[1.35]">
                      {STEPS.map((s, n) => (
                        <li key={s} className="flex flex-col items-center gap-1.5">
                          <i className={`size-4 rounded-full border ${n < step ? "border-neutral-900 bg-neutral-900" : n === step ? "border-[5px] border-neutral-900 bg-white" : "border-[#bbb] bg-white"}`} />
                          <span className={n === step ? "font-bold" : n < step ? "" : "text-[#999]"}>{s === "arrived" && o.shipping === "home" ? t("Delivered") : t(STEP_LABEL[s])}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
                {o.status === "pending_payment" && <p className="border-b border-[#eee] p-3.5 text-[13px]"><Link href={`/orders/${o.number}`} className="underline">{t("Check payment status")}</Link></p>}

                <div className="border-b border-[#eee] p-3.5 text-[13px] leading-normal">
                  <span className="text-[12px] text-[#777]">{t("Deliver to")}</span><br />
                  {o.shipping === "home" ? o.address : `${t(SHIPPING[o.shipping as ShippingMethod].label)}${o.storeName ? ` · ${o.storeName} #${o.storeId}` : ""}`}
                </div>
                <div className="p-3.5 text-[13px] leading-normal">
                  <span className="text-[12px] text-[#777]">{t("Items")}</span>
                  <ul className="mt-1 flex flex-col gap-1">
                    {itemsOf.get(o.id)?.map((it) => <li key={it.id} className="flex justify-between gap-3"><span>{it.name} × {it.qty}</span><span>{nt(it.price * it.qty)}</span></li>)}
                  </ul>
                </div>

                {(canCancelByCustomer(o.status) || canRequestReturn(o.status, o.returnStatus) || o.status === "cancelled" || o.returnStatus || o.status === "returned" || (o.shipping === "cvs_711" && o.status === "arrived")) && (
                  <div className="flex flex-col gap-2 border-t border-[#eee] p-3.5 text-[13px]">
                    {o.shipping === "cvs_711" && o.status === "arrived" && <p className={note}>{t("Pick up within 5 days after the arrival SMS.")}</p>}
                    {canCancelByCustomer(o.status) && <CancelButton number={o.number} />}
                    {o.status === "cancelled" && o.refundStatus === "needed" && <p className={note}>{t("Order cancelled. Your refund is being processed.")}</p>}
                    {o.status === "cancelled" && o.refundStatus === "done" && <p className={note}>{t("Order cancelled. Your refund has been sent.")}</p>}
                    {canRequestReturn(o.status, o.returnStatus) && <ReturnForm number={o.number} />}
                    {o.returnStatus === "requested" && <p className={note}>{t("Return requested. We'll reply soon.")}</p>}
                    {o.returnStatus === "approved" && o.status !== "returned" && (
                      <p className={note}><b>{t("Return approved.")}</b>{o.returnNote && <span className="whitespace-pre-line"> {o.returnNote}</span>}</p>
                    )}
                    {o.returnStatus === "rejected" && (
                      <p className={note}><b>{t("Return declined.")}</b>{o.returnNote && <span className="whitespace-pre-line"> {o.returnNote}</span>} {t("Questions? Contact us on LINE.")}</p>
                    )}
                    {o.status === "returned" && (
                      <p className={note}>{t("We received your return.")}{o.refundStatus === "needed" && ` ${t("Your refund is being processed.")}`}{o.refundStatus === "done" && ` ${t("Your refund has been sent.")}`}</p>
                    )}
                  </div>
                )}
              </div>
            </details>
          );
        })}
        {social.line && <a href={social.line} target="_blank" rel="noopener noreferrer" className="mt-2 grid h-[46px] place-items-center rounded-full border border-neutral-900 text-[13px] font-medium">{t("Ask about an order on LINE")}</a>}
      </div>
    </>
  );
}
