import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { db } from "@/db";
import { order, orderItem } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { nt, SHIPPING, type ShippingMethod } from "@/lib/shop";

const PAID_VIA: Record<string, string> = { CREDIT: "Credit card", LINEPAY: "LINE Pay", APPLEPAY: "Apple Pay", VACC: "ATM transfer" };

// WF 1.10 · order complete (step 3)
export default async function OrderPage({ params }: PageProps<"/orders/[number]">) {
  const { number } = await params;
  const me = await requireUser(`/orders/${number}`);
  const [o] = await db.select().from(order).where(and(eq(order.number, number), eq(order.userId, me.id)));
  if (!o) notFound();
  const items = await db.select().from(orderItem).where(eq(orderItem.orderId, o.id));
  const waiting = o.status === "pending_payment";
  const row = "grid grid-cols-[6rem_1fr] gap-2 text-sm";

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-8">
      {/* notify can land a moment after the customer returns: re-check until it does */}
      {waiting && <meta httpEquiv="refresh" content="5" />}
      <div className="text-center">
        <p className="text-3xl">{waiting ? "…" : "✓"}</p>
        <h1 className="mt-2 text-xl font-semibold">{waiting ? "Confirming your payment" : "Thank you for your order"}</h1>
        <p className="mt-1 text-sm text-neutral-500">Order #{o.number} · sent to {o.email}</p>
        {waiting && o.paymentMethod === "VACC" && (
          <p className="mt-3 text-sm text-neutral-600">Waiting for your ATM transfer. The account number is on NewebPay&apos;s page and in your email.</p>
        )}
      </div>

      {o.shipping === "cvs_711" && !waiting && (
        <p className="mt-6 rounded-lg bg-neutral-100 px-3 py-2.5 text-sm text-neutral-800">
          ! Please pick up within 5 days of the arrival SMS. Unclaimed parcels are returned and the order is cancelled.
        </p>
      )}

      <section className="mt-6 flex flex-col gap-1.5 border-t border-neutral-200 pt-6">
        <h2 className="text-xs font-semibold tracking-wider text-neutral-500">SHIPPING</h2>
        <p className={row}><span className="text-neutral-500">Method</span>{SHIPPING[o.shipping as ShippingMethod].label}</p>
        {o.shipping === "cvs_711"
          ? <p className={row}><span className="text-neutral-500">Store</span>{o.storeName ? `${o.storeName} #${o.storeId}` : "Chosen on the payment page"}</p>
          : <p className={row}><span className="text-neutral-500">Address</span>{o.address}</p>}
        <p className={row}><span className="text-neutral-500">Recipient</span>{o.recipientName} · {parsePhoneNumberFromString(o.recipientPhone)?.formatNational() ?? o.recipientPhone}</p>
      </section>

      <section className="mt-6 flex flex-col gap-1.5 border-t border-neutral-200 pt-6">
        <h2 className="text-xs font-semibold tracking-wider text-neutral-500">ORDER</h2>
        <p className={row}><span className="text-neutral-500">Date</span>{o.createdAt.toLocaleString("sv-SE", { timeZone: "Asia/Taipei" }).slice(0, 16)}</p>
        <p className={row}><span className="text-neutral-500">Payment</span>{PAID_VIA[o.paymentMethod ?? ""] ?? o.paymentMethod}{waiting && " · pending"}</p>
        <p className={row}><span className="text-neutral-500">Items</span>{items.map((i) => `${i.name} ×${i.qty}`).join(", ")}</p>
        <p className={row}><span className="text-neutral-500">Shipping</span>{o.shippingFee ? nt(o.shippingFee) : "Free"}</p>
        <p className={`${row} font-semibold`}><span className="font-normal text-neutral-500">Total</span>{nt(o.total)}</p>
      </section>

      {/* ponytail: LINE add-friend coupon comes with the LINE OA */}
      <Link href="/member/orders" className="mt-8 block rounded-full border border-neutral-900 py-3.5 text-center font-medium">Check order</Link>
      <Link href="/products" className="mt-3 block rounded-full bg-neutral-900 py-3.5 text-center font-medium text-white">Keep shopping</Link>
      <p className="mt-6 text-xs text-neutral-500">
        Scam alert: 9Lab will never call or message you to change payment settings or use an ATM. If in doubt, call the 165 anti-fraud hotline.
      </p>
    </main>
  );
}
