import { and, eq, sql } from "drizzle-orm";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/db";
import { order, orderItem, pointsLedger } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { PAYMENT_LABEL } from "@/lib/admin-stats-core";
import { taipeiDateTime } from "@/lib/format";
import { canCancel, nextStatuses, ORDER_NUMBER } from "@/lib/order-flow";
import { nt } from "@/lib/shop";
import { RefundBadge, ReturnBadge, StatusBadge } from "../../_components/status-badge";
import { invoiceEnabled } from "@/lib/einvoice";
import { logisticsOn } from "@/lib/logistics";
import { LogisticsCard } from "./logistics-card";
import { PackingSlip } from "./packing-slip";
import { InvoiceRetry } from "./invoice-retry";
import { OrderActions } from "./order-actions";

const INVOICE: Record<string, string> = { member: "Member carrier", mobile_barcode: "Mobile barcode", tax_id: "Company tax ID", donate: "Donation" };
const phone = (p: string) => parsePhoneNumberFromString(p)?.formatNational() ?? p;

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="grid grid-cols-[8rem_1fr] gap-2 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 break-words">{children ?? "—"}</dd></div>;
}

export default async function OrderDetailPage({ params }: PageProps<"/admin/orders/[number]">) {
  await requireAdmin();
  const { number } = await params;
  if (!ORDER_NUMBER.test(number)) notFound();
  const [o] = await db.select().from(order).where(eq(order.number, number));
  if (!o) notFound();

  const items = await db.select().from(orderItem).where(eq(orderItem.orderId, o.id));
  const [{ points }] = o.userId
    ? await db.select({ points: sql<number>`coalesce(sum(${pointsLedger.delta}), 0)::int` }).from(pointsLedger).where(and(eq(pointsLedger.orderId, o.id), eq(pointsLedger.userId, o.userId)))
    : [{ points: 0 }];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Order #{o.number}</h1>
        <StatusBadge status={o.status} />
        <ReturnBadge ret={o.status === "returned" ? null : o.returnStatus} />
        <RefundBadge refund={o.refundStatus} />
        <span className="text-sm text-muted-foreground">{taipeiDateTime(o.createdAt)}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Items</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Price</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Subtotal</TableHead></TableRow></TableHeader>
                <TableBody>
                  {items.map((i) => (
                    <TableRow key={i.id}>
                      <TableCell>{i.name}{i.price === 0 && <Badge variant="secondary" className="ml-2">Free gift</Badge>}</TableCell>
                      <TableCell className="text-right tabular-nums">{nt(i.price)}</TableCell>
                      <TableCell className="text-right tabular-nums">{i.qty}</TableCell>
                      <TableCell className="text-right tabular-nums">{nt(i.price * i.qty)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <dl className="mt-4 ml-auto flex max-w-xs flex-col gap-1.5 text-sm">
                <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="tabular-nums">{nt(o.subtotal)}</dd></div>
                {o.discount > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">Coupon {o.couponCode}</dt><dd className="tabular-nums">−{nt(o.discount)}</dd></div>}
                {o.discount === 0 && o.couponCode && <div className="flex justify-between"><dt className="text-muted-foreground">Coupon</dt><dd>{o.couponCode}</dd></div>}
                <div className="flex justify-between"><dt className="text-muted-foreground">Shipping</dt><dd className="tabular-nums">{o.shippingFee ? nt(o.shippingFee) : "Free"}</dd></div>
                <div className="flex justify-between font-semibold"><dt>Total</dt><dd className="tabular-nums">{nt(o.total)}</dd></div>
              </dl>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Shipping</CardTitle><CardDescription>{o.shipping === "cvs_711" ? "7-ELEVEN store pickup" : "Home delivery"}</CardDescription></CardHeader>
              <CardContent>
                <dl className="flex flex-col gap-2">
                  <Row k="Recipient">{o.recipientName}</Row>
                  <Row k="Mobile">{phone(o.recipientPhone)}</Row>
                  {o.shipping === "cvs_711"
                    ? <Row k="Store">{o.storeName ? `${o.storeName} #${o.storeId}` : "Chosen on the payment page; shows up once paid"}</Row>
                    : <Row k="Address">{o.address}</Row>}
                  {o.shipping === "cvs_711" && o.address && <Row k="Store address">{o.address}</Row>}
                  <Row k="Tracking no.">{o.logisticsNo}</Row>
                </dl>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Customer</CardTitle><CardDescription>Account phone {phone(o.phone)}</CardDescription></CardHeader>
              <CardContent>
                <dl className="flex flex-col gap-2">
                  <Row k="Email">{o.email}</Row>
                  <Row k="Points earned">{points}</Row>
                </dl>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Payment</CardTitle></CardHeader>
              <CardContent>
                <dl className="flex flex-col gap-2">
                  <Row k="Method">{PAYMENT_LABEL[o.paymentMethod ?? ""] ?? o.paymentMethod}</Row>
                  <Row k="Paid at">{o.paidAt ? taipeiDateTime(o.paidAt) : "Not paid"}</Row>
                  <Row k="NewebPay no.">{o.paymentTradeNo}</Row>
                </dl>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>E-invoice</CardTitle></CardHeader>
              <CardContent>
                <dl className="flex flex-col gap-2">
                  <Row k="Type">{INVOICE[o.invoiceType ?? ""] ?? o.invoiceType}</Row>
                  {o.invoiceValue && <Row k="Value">{o.invoiceValue}</Row>}
                  {o.invoiceTitle && <Row k="Company">{o.invoiceTitle}</Row>}
                  {o.invoiceNumber && <Row k="Invoice no.">{o.invoiceNumber}</Row>}
                  {o.invoiceError && <Row k="Last error">{o.invoiceError}</Row>}
                  {!invoiceEnabled() && <Row k="Issuing">Off (no ezPay e-invoice account yet)</Row>}
                  {invoiceEnabled() && !o.invoiceNumber && o.paidAt && o.status !== "cancelled" && <div><InvoiceRetry number={o.number} /></div>}
                </dl>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <OrderActions
            number={o.number} status={o.status} next={nextStatuses(o.status)} cancellable={canCancel(o.status)} refund={o.refundStatus}
            total={o.total} tradeNo={o.paymentTradeNo} tracking={o.logisticsNo ?? ""} note={o.adminNote ?? ""}
            ret={o.returnStatus ? { status: o.returnStatus, reason: o.returnReason ?? "", note: o.returnNote ?? "", at: o.returnRequestedAt ? taipeiDateTime(o.returnRequestedAt) : "" } : null}
          />
          {logisticsOn() && o.shipping === "cvs_711" && (
            <LogisticsCard number={o.number} paid={!!o.paidAt && o.status !== "cancelled"} created={!!o.logisticsStatus} status={o.logisticsStatus} error={o.logisticsError} lgsNo={o.logisticsNo} printNo={o.logisticsPrintNo} store={o.storeName ? `${o.storeName} #${o.storeId}` : null} />
          )}
        </div>
      </div>

      <PackingSlip
        number={o.number} createdAt={o.createdAt} paidAt={o.paidAt} payment={PAYMENT_LABEL[o.paymentMethod ?? ""] ?? o.paymentMethod ?? "—"}
        recipient={o.recipientName} phone={phone(o.recipientPhone)} shippingLabel={o.shipping === "cvs_711" ? "7-ELEVEN store pickup" : "Home delivery"}
        deliverTo={o.shipping === "cvs_711" ? (o.storeName ? `${o.storeName} #${o.storeId}${o.address ? ` · ${o.address}` : ""}` : "Store chosen on the payment page") : o.address ?? "—"}
        items={items} subtotal={o.subtotal} discount={o.discount} couponCode={o.couponCode} shippingFee={o.shippingFee} total={o.total}
        invoiceNumber={o.invoiceNumber} trackingNo={o.logisticsNo}
      />
    </div>
  );
}
