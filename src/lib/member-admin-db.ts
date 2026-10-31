import { and, desc, eq, gt, ilike, isNull, notInArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { coupon, favorite, order, pointsLedger, review, user, userCoupon } from "@/db/schema";
import { COUNTED } from "./admin-stats-core";
import { adjustmentReason, checkAdjustment, MEMBERS_PAGE } from "./member-admin";
import { escapeLike } from "./order-flow";
import { toTwMobile } from "./phone";

type Result = { ok: true; note?: string } | { error: string };
const counted = sql.join(COUNTED.map((s) => sql`${s}`), sql`, `);

// ponytail: the subqueries name "user"."id" themselves: drizzle drops the table name from a column in a single-table select, and a bare "id" would mean order.id.
/** Members, newest first, with their order count, spend and points balance (one query, no per-row lookups). */
export async function listMembers(q: string, page: number) {
  const like = `%${escapeLike(q)}%`;
  const phone = q ? toTwMobile(q) : null; // "0912 345 678" → "+886912345678", how phones are stored
  const where = q ? or(ilike(user.name, like), ilike(user.contactEmail, like), ilike(user.email, like), ilike(user.phoneNumber, like), phone ? eq(user.phoneNumber, phone) : undefined) : undefined;
  const [rows, total] = await Promise.all([
    db.select({
      id: user.id, name: user.name, firstName: user.firstName, lastName: user.lastName, phone: user.phoneNumber, tier: user.tier, createdVia: user.createdVia, createdAt: user.createdAt,
      orders: sql<number>`(select count(*) from "order" o where o.user_id = "user"."id" and o.status in (${counted}))::int`,
      spent: sql<number>`(select coalesce(sum(o.total), 0) from "order" o where o.user_id = "user"."id" and o.status in (${counted}))::int`,
      points: sql<number>`(select coalesce(sum(p.delta), 0) from points_ledger p where p.user_id = "user"."id")::int`,
    }).from(user).where(where).orderBy(desc(user.createdAt), desc(user.id)).limit(MEMBERS_PAGE).offset((page - 1) * MEMBERS_PAGE),
    db.$count(user, where),
  ]);
  return { rows, total };
}

/** Everything the detail page shows (read-only). Null for an unknown id. */
export async function memberDetail(id: string) {
  const [u] = await db.select().from(user).where(eq(user.id, id));
  if (!u) return null;
  const [ledger, wallet, orders, [fav], [rev]] = await Promise.all([
    db.select({ id: pointsLedger.id, delta: pointsLedger.delta, reason: pointsLedger.reason, at: pointsLedger.createdAt, orderNumber: order.number })
      .from(pointsLedger).leftJoin(order, eq(order.id, pointsLedger.orderId)).where(eq(pointsLedger.userId, id)).orderBy(desc(pointsLedger.createdAt), desc(pointsLedger.id)).limit(100),
    db.select({ code: coupon.code, title: coupon.title, source: userCoupon.source, claimedAt: userCoupon.claimedAt, usedAt: userCoupon.usedAt, endsAt: coupon.endsAt, active: coupon.active, orderNumber: order.number })
      .from(userCoupon).innerJoin(coupon, eq(coupon.id, userCoupon.couponId)).leftJoin(order, eq(order.id, userCoupon.orderId)).where(eq(userCoupon.userId, id)).orderBy(desc(userCoupon.claimedAt)),
    db.select({ number: order.number, status: order.status, total: order.total, createdAt: order.createdAt, shipping: order.shipping }).from(order).where(eq(order.userId, id)).orderBy(desc(order.createdAt)).limit(20),
    db.select({ n: sql<number>`count(*)::int` }).from(favorite).where(eq(favorite.userId, id)),
    db.select({ n: sql<number>`count(*)::int` }).from(review).where(eq(review.userId, id)),
  ]);
  return { u, ledger, wallet, orders, balance: await balanceOf(id), favorites: fav.n, reviews: rev.n };
}

const balanceOf = async (userId: string) => {
  const [r] = await db.select({ n: sql<number>`coalesce(sum(${pointsLedger.delta}), 0)::int` }).from(pointsLedger).where(eq(pointsLedger.userId, userId));
  return r.n;
};

/** Add or take points by hand. The member row is locked so two admins (or a purchase) cannot race the balance below 0. */
export async function adjustPoints(userId: string, delta: unknown, reason: unknown, adminEmail: string): Promise<Result> {
  return db.transaction(async (tx) => {
    const [u] = await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
    if (!u) return { error: "Member not found" };
    const [{ n }] = await tx.select({ n: sql<number>`coalesce(sum(${pointsLedger.delta}), 0)::int` }).from(pointsLedger).where(eq(pointsLedger.userId, userId));
    const c = checkAdjustment(n, delta, reason);
    if ("error" in c) return c;
    await tx.insert(pointsLedger).values({ userId, delta: c.delta, reason: adjustmentReason(c.reason, adminEmail) });
    return { ok: true, note: `Balance is now ${n + c.delta}` } as const;
  });
}

/** Coupons that can be given to this member: switched on, not ended, not already in their wallet. */
export async function givableCoupons(userId: string) {
  const held = db.select({ id: userCoupon.couponId }).from(userCoupon).where(eq(userCoupon.userId, userId));
  return db.select({ id: coupon.id, code: coupon.code, title: coupon.title }).from(coupon)
    .where(and(eq(coupon.active, true), or(isNull(coupon.endsAt), gt(coupon.endsAt, new Date())), notInArray(coupon.id, held))).orderBy(coupon.code);
}

/** Put one coupon into a member's wallet (source "admin"). One per member: the wallet key is member + coupon. */
export async function giveCoupon(userId: string, couponId: number): Promise<Result> {
  const [u] = await db.select({ id: user.id }).from(user).where(eq(user.id, userId));
  if (!u) return { error: "Member not found" };
  const [c] = await db.select().from(coupon).where(eq(coupon.id, couponId));
  if (!c || !c.active || (c.endsAt && c.endsAt < new Date())) return { error: "That coupon is not available any more" };
  const added = await db.insert(userCoupon).values({ userId, couponId, source: "admin" }).onConflictDoNothing().returning({ id: userCoupon.couponId });
  return added.length ? { ok: true, note: `${c.code} is in their wallet` } : { error: "The member already has this coupon" };
}
