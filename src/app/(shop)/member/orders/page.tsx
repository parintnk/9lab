import { getT } from "@/i18n/server";
import { desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { order, orderItem } from "@/db/schema";
import { canCancelByCustomer, canRequestReturn } from "@/lib/order-flow";
import { requireUser } from "@/lib/session";
import { nt, SHIPPING, type ShippingMethod } from "@/lib/shop";
import { CancelButton } from "./cancel-button";
import { ReturnForm } from "./return-form";

const STEPS = ["paid", "preparing", "shipping", "arrived", "picked_up"] as const;
const STEP_LABEL = { paid: "Ordered", preparing: "Preparing", shipping: "In transit", arrived: "Arrived", picked_up: "Picked up" };
const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Awaiting payment", ...STEP_LABEL, cancelled: "Cancelled", returned: "Returned",
};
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

  if (!orders.length) return (
    <div className="mt-10 text-center">
      <p className="text-neutral-500">{t("No orders yet")}</p>
      <Link href="/products" className="mt-4 inline-block rounded-full bg-neutral-900 px-6 py-3 font-medium text-white">{t("Shop now")}</Link>
    </div>
  );

  return (
    <div className="mt-5 flex flex-col gap-3">
      {orders.map((o, i) => {
        const step = STEPS.indexOf(o.status as (typeof STEPS)[number]);
        return (
          <details key={o.id} open={i === 0} className="group rounded-lg border border-neutral-200 p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm">
              <span><b className="font-semibold">#{o.number}</b> <span className="text-neutral-500">· {date(o.createdAt)}</span></span>
              <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium">{t(STATUS_LABEL[o.status] ?? o.status)}</span>
            </summary>

            {step >= 0 && (
              <ol className="mt-4 grid grid-cols-5 gap-1 text-center text-xs">
                {STEPS.map((s, n) => (
                  <li key={s} className={n <= step ? "font-medium text-neutral-900" : "text-neutral-400"}>
                    <span className={`mx-auto mb-1 block h-1 rounded-full ${n <= step ? "bg-neutral-900" : "bg-neutral-200"}`} />
                    {s === "arrived" && o.shipping === "home" ? t("Delivered") : t(STEP_LABEL[s])}
                  </li>
                ))}
              </ol>
            )}
            {o.status === "pending_payment" && (
              <p className="mt-3 text-sm"><Link href={`/orders/${o.number}`} className="underline">{t("Check payment status")}</Link></p>
            )}

            <dl className="mt-4 grid grid-cols-[6rem_1fr] gap-x-2 gap-y-1 text-sm">
              <dt className="text-neutral-500">{t("Shipping")}</dt>
              <dd>{t(SHIPPING[o.shipping as ShippingMethod].label)}{o.storeName && ` · ${o.storeName} #${o.storeId}`}{o.address && o.shipping === "home" && ` · ${o.address}`}</dd>
              {o.logisticsNo && <><dt className="text-neutral-500">{t("Tracking no.")}</dt><dd>{o.logisticsNo}</dd></>}
              <dt className="text-neutral-500">{t("Total")}</dt><dd className="font-semibold">{nt(o.total)}</dd>
            </dl>
            {o.shipping === "cvs_711" && o.status === "arrived" && <p className="mt-2 text-sm text-neutral-800">{t("Pick up within 5 days after the arrival SMS.")}</p>}

            {canCancelByCustomer(o.status) && <CancelButton number={o.number} />}
            {o.status === "cancelled" && o.refundStatus === "needed" && <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-sm">{t("Order cancelled. Your refund is being processed.")}</p>}
            {o.status === "cancelled" && o.refundStatus === "done" && <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-sm">{t("Order cancelled. Your refund has been sent.")}</p>}
            {canRequestReturn(o.status, o.returnStatus) && <ReturnForm number={o.number} />}
            {o.returnStatus === "requested" && <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-sm">{t("Return requested. We'll reply soon.")}</p>}
            {o.returnStatus === "approved" && o.status !== "returned" && (
              <p className="mt-3 rounded-lg bg-neutral-100 px-3 py-2 text-sm text-neutral-800"><b>{t("Return approved.")}</b>{o.returnNote && <span className="whitespace-pre-line"> {o.returnNote}</span>}</p>
            )}
            {o.returnStatus === "rejected" && (
              <p className="mt-3 rounded-lg bg-neutral-100 px-3 py-2 text-sm text-neutral-800"><b>{t("Return declined.")}</b>{o.returnNote && <span className="whitespace-pre-line"> {o.returnNote}</span>} {t("Questions? Contact us on LINE.")}</p>
            )}
            {o.status === "returned" && (
              <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-sm">{t("We received your return.")}{o.refundStatus === "needed" && ` ${t("Your refund is being processed.")}`}{o.refundStatus === "done" && ` ${t("Your refund has been sent.")}`}</p>
            )}

            <ul className="mt-3 flex flex-col gap-1 border-t border-neutral-100 pt-3 text-sm">
              {itemsOf.get(o.id)?.map((it) => (
                <li key={it.id} className="flex justify-between gap-3"><span>{it.name} × {it.qty}</span><span>{nt(it.price * it.qty)}</span></li>
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
