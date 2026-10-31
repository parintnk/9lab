import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { PAYMENT_LABEL } from "@/lib/admin-stats-core";
import { taipeiDateTime } from "@/lib/format";
import { nt } from "@/lib/shop";
import { PrintButton } from "./print-button";

type Item = { id: number; name: string; price: number; qty: number };
type Props = {
  number: string; createdAt: Date; paidAt: Date | null; payment: string; recipient: string; phone: string;
  shippingLabel: string; deliverTo: string; items: Item[]; subtotal: number; discount: number; couponCode: string | null; shippingFee: number; total: number;
  invoiceNumber: string | null; trackingNo: string | null;
};

// A printable order sheet to put in the parcel. Customer-facing facts only: the internal note and the refund / return state stay out.
// "Print slip" prints only #packing-slip (see print-button.tsx).
export type SlipProps = Props;

type OrderRow = { number: string; createdAt: Date; paidAt: Date | null; paymentMethod: string | null; recipientName: string; recipientPhone: string; shipping: string; storeId: string | null; storeName: string | null; address: string | null; subtotal: number; discount: number; couponCode: string | null; shippingFee: number; total: number; invoiceNumber: string | null; logisticsNo: string | null };
/** Slip fields from an order row and its items (one place, so the order page and the multi-order print page agree). */
export const slipProps = (o: OrderRow, items: Item[]): Props => ({
  number: o.number, createdAt: o.createdAt, paidAt: o.paidAt, payment: PAYMENT_LABEL[o.paymentMethod ?? ""] ?? o.paymentMethod ?? "—",
  recipient: o.recipientName, phone: parsePhoneNumberFromString(o.recipientPhone)?.formatNational() ?? o.recipientPhone,
  shippingLabel: o.shipping === "cvs_711" ? "7-ELEVEN store pickup" : "Home delivery",
  deliverTo: o.shipping === "cvs_711" ? (o.storeName ? `${o.storeName} #${o.storeId}${o.address ? ` · ${o.address}` : ""}` : "Store chosen on the payment page") : o.address ?? "—",
  items, subtotal: o.subtotal, discount: o.discount, couponCode: o.couponCode, shippingFee: o.shippingFee, total: o.total, invoiceNumber: o.invoiceNumber, trackingNo: o.logisticsNo,
});

/** The paper itself: used in the order page card and on the multi-order print page. */
export function SlipSheet({ id, ...p }: Props & { id?: string }) {
  const line = "flex justify-between gap-6";
  return (
    <div id={id} className="mx-auto flex max-w-2xl flex-col gap-5 rounded-md border bg-white p-6 text-sm text-neutral-900">
          <div className="flex items-start justify-between gap-4 border-b pb-4">
            <div><p className="text-2xl font-extrabold tracking-wide">9LAB</p><p className="text-xs text-neutral-500">Packing slip</p></div>
            <div className="text-right"><p className="font-semibold">Order #{p.number}</p><p className="text-xs text-neutral-500">{taipeiDateTime(p.createdAt)}</p></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1"><p className="text-xs font-semibold tracking-wider text-neutral-500">DELIVER TO</p><p className="font-medium">{p.recipient}</p><p>{p.phone}</p><p className="break-words">{p.deliverTo}</p></div>
            <div className="flex flex-col gap-1"><p className="text-xs font-semibold tracking-wider text-neutral-500">ORDER</p><p>{p.shippingLabel}</p><p>Payment: {p.payment}{p.paidAt ? ` · paid ${taipeiDateTime(p.paidAt)}` : ""}</p>{p.trackingNo && <p>Shipping no. {p.trackingNo}</p>}{p.invoiceNumber && <p>E-invoice {p.invoiceNumber}</p>}</div>
          </div>
          <table className="w-full border-collapse">
            <thead><tr className="border-b text-left text-xs text-neutral-500"><th className="py-2 font-medium">Item</th><th className="py-2 text-right font-medium">Qty</th><th className="py-2 text-right font-medium">Price</th><th className="py-2 text-right font-medium">Total</th></tr></thead>
            <tbody>{p.items.map((i) => (
              <tr key={i.id} className="border-b align-top"><td className="py-2 pr-3">{i.name}{i.price === 0 && " (free gift)"}</td><td className="py-2 text-right tabular-nums">{i.qty}</td><td className="py-2 text-right tabular-nums">{nt(i.price)}</td><td className="py-2 text-right tabular-nums">{nt(i.price * i.qty)}</td></tr>
            ))}</tbody>
          </table>
          <div className="ml-auto flex w-full max-w-60 flex-col gap-1.5">
            <p className={line}><span className="text-neutral-500">Subtotal</span><span className="tabular-nums">{nt(p.subtotal)}</span></p>
            {p.discount > 0 && <p className={line}><span className="text-neutral-500">Discount{p.couponCode ? ` (${p.couponCode})` : ""}</span><span className="tabular-nums">−{nt(p.discount)}</span></p>}
            <p className={line}><span className="text-neutral-500">Shipping</span><span className="tabular-nums">{p.shippingFee ? nt(p.shippingFee) : "Free"}</span></p>
            <p className={`${line} border-t pt-1.5 text-base font-semibold`}><span>Total</span><span className="tabular-nums">{nt(p.total)}</span></p>
          </div>
          <p className="border-t pt-3 text-center text-xs text-neutral-500">Thank you for shopping with 9Lab. Questions? Message us on LINE.</p>
        </div>
  );
}

export function PackingSlip(p: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Packing slip</CardTitle>
        <CardDescription>A printable summary to put in the parcel.</CardDescription>
        <CardAction><PrintButton target="packing-slip" label="Print slip" /></CardAction>
      </CardHeader>
      <CardContent>
        <SlipSheet id="packing-slip" {...p} />
      </CardContent>
    </Card>
  );
}
