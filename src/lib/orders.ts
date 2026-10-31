import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { cartItem, order, orderItem, pointsLedger, userCoupon, variant } from "@/db/schema";
import type { MpgResult } from "./newebpay";
import { issueInvoice } from "./einvoice";
import { createShipment } from "./logistics";
import { toTwMobile } from "./phone";
import { pointsFor } from "./shop";

// NOT a server action: only the verified NewebPay notify route may call this.
// Stock is taken here (on payment), not at order creation, so abandoned payments never hold stock.
// ponytail: two buyers paying for the last unit at once can oversell by a few; reserve at order time if that bites.
export async function markPaid({ Result: r }: MpgResult) {
  if (r.MerchantID !== process.env.NEWEBPAY_MERCHANT_ID) throw new Error(`wrong merchant ${r.MerchantID}`);
  const [row] = await db.select({ id: order.id }).from(order).where(eq(order.number, r.MerchantOrderNo));
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(order).where(eq(order.number, r.MerchantOrderNo)).for("update");
    if (!o) throw new Error(`unknown order ${r.MerchantOrderNo}`);
    if (o.status === "cancelled") {
      // The customer paid after we cancelled (typically an ATM transfer). Keep the money trail and ask for a refund;
      // don't ship, don't take stock, don't give points. Not an error: NewebPay would keep re-sending it.
      if (!o.paidAt) await tx.update(order).set({
        paidAt: new Date(), paymentTradeNo: r.TradeNo, refundStatus: "needed",
        adminNote: [o.adminNote, `Paid NT$${r.Amt} after the order was cancelled (NewebPay ${r.TradeNo}). Refund needed.`].filter(Boolean).join("\n"),
      }).where(eq(order.id, o.id));
      return;
    }
    if (o.status !== "pending_payment") return; // NewebPay re-sends notify: already handled
    if (Number(r.Amt) !== o.total) throw new Error(`amount mismatch on ${o.number}: ${r.Amt} vs ${o.total}`);

    await tx.update(order).set({
      status: "paid", paidAt: new Date(), paymentTradeNo: r.TradeNo, paymentMethod: r.PaymentType ?? o.paymentMethod,
      // 7-ELEVEN: the store is picked on NewebPay's page (CVSCOM), so it arrives here
      ...(r.StoreCode && { storeId: r.StoreCode, storeName: r.StoreName, address: r.StoreAddr }),
      ...(r.CVSCOMName && { recipientName: r.CVSCOMName }),
      ...(r.CVSCOMPhone && { recipientPhone: toTwMobile(r.CVSCOMPhone) ?? r.CVSCOMPhone }),
      ...(r.LgsNo && { logisticsNo: r.LgsNo }),
    }).where(eq(order.id, o.id));

    // The coupon reserved at checkout is consumed now that the money has arrived.
    // ponytail: two pending orders can reserve the same coupon and both pay; only the first marks it used. Add a unique reservation if it matters.
    await tx.update(userCoupon).set({ usedAt: new Date() }).where(and(eq(userCoupon.orderId, o.id), isNull(userCoupon.usedAt)));

    const items = await tx.select().from(orderItem).where(eq(orderItem.orderId, o.id));
    const ids = items.flatMap((i) => (i.variantId ? [i.variantId] : []));
    for (const i of items) {
      if (i.variantId) await tx.update(variant).set({ stock: sql`greatest(${variant.stock} - ${i.qty}, 0)` }).where(eq(variant.id, i.variantId));
    }
    if (!o.userId) return;
    if (ids.length) await tx.delete(cartItem).where(and(eq(cartItem.userId, o.userId), inArray(cartItem.variantId, ids)));
    const pts = pointsFor(o.total - o.shippingFee);
    if (pts) await tx.insert(pointsLedger).values({ userId: o.userId, delta: pts, reason: `Order ${o.number}`, orderId: o.id });
  });
  // After the money is safely recorded; issueInvoice never throws and skips when off, unpaid or already issued.
  if (row) { await issueInvoice(row.id); await createShipment(row.id); } // each skips itself when off, unpaid or already done
}
