import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { order, orderItem, pointsLedger, userCoupon, variant } from "@/db/schema";
import { canCancel, canCancelByCustomer, UNPAID_EXPIRY_HOURS, canDecideReturn, canMove, canReceiveReturn, canRequestReturn, RETURN_REASON } from "./order-flow";

// Back-office order operations. NOT server actions: the actions in admin/(panel)/orders/actions.ts call these
// after requireAdmin(). Each runs in one transaction with the order row locked, so two admins can't collide.
export type Result = { ok: true } | { error: string };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
async function locked(tx: Tx, number: string) {
  const [o] = await tx.select().from(order).where(eq(order.number, number)).for("update");
  return o;
}

type Order = typeof order.$inferSelect;
async function restock(tx: Tx, orderId: number) {
  const items = await tx.select().from(orderItem).where(eq(orderItem.orderId, orderId));
  for (const i of items) if (i.variantId) await tx.update(variant).set({ stock: sql`${variant.stock} + ${i.qty}` }).where(eq(variant.id, i.variantId));
}
/** Take back the points this order earned (never goes below what it earned: redeemed points are not refunded). */
async function reversePoints(tx: Tx, o: Order, reason: string) {
  if (!o.userId) return;
  const [{ net }] = await tx.select({ net: sql<number>`coalesce(sum(${pointsLedger.delta}), 0)::int` }).from(pointsLedger)
    .where(and(eq(pointsLedger.orderId, o.id), eq(pointsLedger.userId, o.userId)));
  if (net > 0) await tx.insert(pointsLedger).values({ userId: o.userId, delta: -net, reason, orderId: o.id });
}

export async function moveOrder(number: string, to: string): Promise<Result> {
  return db.transaction(async (tx) => {
    const o = await locked(tx, number);
    if (!o) return { error: "Order not found" };
    if (!canMove(o.status, to)) return { error: `Can't move an order from "${o.status}" to "${to}"` };
    await tx.update(order).set({ status: to }).where(eq(order.id, o.id));
    return { ok: true } as const;
  });
}

/**
 * Cancel before the parcel leaves. If it was already paid: put the stock back (gift lines too), take the points back,
 * and flag the refund (NewebPay refunds are made by hand). Any coupon tied to the order becomes usable again.
 * `asCustomer` = the signed-in user's id: they can only cancel their own order, and only while `canCancelByCustomer`.
 */
export async function cancelOrder(number: string, asCustomer?: string): Promise<Result> {
  return db.transaction(async (tx) => {
    const o = await locked(tx, number);
    if (!o || (asCustomer !== undefined && o.userId !== asCustomer)) return { error: "Order not found" };
    if (asCustomer !== undefined && !canCancelByCustomer(o.status) && o.status !== "cancelled") return { error: "This order can't be cancelled online. Please contact us on LINE." };
    if (!canCancel(o.status)) return { error: o.status === "cancelled" ? "This order is already cancelled" : "This order has already shipped. It can only be returned." };

    await tx.update(order).set({ status: "cancelled", ...(o.paidAt && { refundStatus: "needed" }) }).where(eq(order.id, o.id));
    await tx.update(userCoupon).set({ usedAt: null, orderId: null }).where(eq(userCoupon.orderId, o.id));

    if (o.paidAt) {
      await restock(tx, o.id);
      await reversePoints(tx, o, `Cancelled ${o.number}`);
    }
    return { ok: true } as const;
  });
}

export async function setTracking(number: string, value: string | null): Promise<Result> {
  const r = await db.update(order).set({ logisticsNo: value }).where(eq(order.number, number)).returning({ id: order.id });
  return r.length ? { ok: true } : { error: "Order not found" };
}

export async function setNote(number: string, text: string | null): Promise<Result> {
  const r = await db.update(order).set({ adminNote: text }).where(eq(order.number, number)).returning({ id: order.id });
  return r.length ? { ok: true } : { error: "Order not found" };
}

export async function markRefundDone(number: string): Promise<Result> {
  const r = await db.update(order).set({ refundStatus: "done" }).where(and(eq(order.number, number), eq(order.refundStatus, "needed"))).returning({ id: order.id });
  return r.length ? { ok: true } : { error: "No refund is waiting on this order" };
}

/** The customer asks to send an order back. Only their own, only once the parcel has left, only once. */
export async function requestReturn(userId: string, number: string, reason: string): Promise<Result> {
  const text = reason.trim();
  if (text.length < RETURN_REASON.min || text.length > RETURN_REASON.max) return { error: `Tell us why in ${RETURN_REASON.min}–${RETURN_REASON.max} characters` };
  return db.transaction(async (tx) => {
    const o = await locked(tx, number);
    if (!o || o.userId !== userId) return { error: "Order not found" };
    if (!canRequestReturn(o.status, o.returnStatus)) return { error: "This order can't be returned online. Please contact us on LINE." };
    await tx.update(order).set({ returnStatus: "requested", returnReason: text, returnRequestedAt: new Date() }).where(eq(order.id, o.id));
    return { ok: true } as const;
  });
}

/** Approve (note = how to send it back, optional) or reject (note = why, required: the customer reads it). */
export async function decideReturn(number: string, approve: boolean, note: string): Promise<Result> {
  const text = note.trim();
  if (!approve && text.length < 3) return { error: "Tell the customer why the return is declined" };
  return db.transaction(async (tx) => {
    const o = await locked(tx, number);
    if (!o) return { error: "Order not found" };
    if (!canDecideReturn(o.returnStatus)) return { error: "There is no return request waiting for an answer" };
    await tx.update(order).set({ returnStatus: approve ? "approved" : "rejected", returnNote: text || null }).where(eq(order.id, o.id));
    return { ok: true } as const;
  });
}

/**
 * The parcel is back. Order becomes `returned`, the refund is flagged (made by hand in NewebPay), the points it earned are taken back,
 * and the stock goes back only if the admin says the goods can be sold again (opened skincare can't).
 * ponytail: a coupon used on the order stays used.
 */
export async function receiveReturn(number: string, putBackInStock: boolean): Promise<Result> {
  return db.transaction(async (tx) => {
    const o = await locked(tx, number);
    if (!o) return { error: "Order not found" };
    if (!canReceiveReturn(o.status, o.returnStatus)) return { error: "Approve the return first (or it was already received)" };
    await tx.update(order).set({ status: "returned", ...(o.paidAt && { refundStatus: "needed" }) }).where(eq(order.id, o.id));
    await reversePoints(tx, o, `Returned ${o.number}`);
    if (putBackInStock) await restock(tx, o.id);
    return { ok: true } as const;
  });
}

/** Cancel unpaid orders older than UNPAID_EXPIRY_HOURS (called by the cron route). Returns how many. */
export async function expireUnpaidOrders(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - UNPAID_EXPIRY_HOURS * 3_600_000);
  const old = await db.select({ number: order.number }).from(order).where(and(eq(order.status, "pending_payment"), lt(order.createdAt, cutoff)));
  let n = 0;
  for (const o of old) if ("ok" in (await cancelOrder(o.number))) n++; // cancelOrder re-checks the status under a row lock
  return n;
}
