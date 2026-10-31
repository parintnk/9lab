import { and, eq, gte, isNull, lte, notInArray, or } from "drizzle-orm";
import { db } from "@/db";
import { coupon, order, userCoupon } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { CouponList, type CouponCard } from "./coupon-list";

// WF 3.5 · My coupon. Unclaimed = offered (claimable) but not in the wallet yet; Claimed = ready to use;
// History = used or expired. ponytail: birthday / LINE-friend coupons are rows with those `source`s, handed out by a later job.
export default async function CouponsPage() {
  const me = await requireUser("/member/coupons");
  const now = new Date();
  const days = (d: Date | null) => (d ? Math.ceil((d.getTime() - now.getTime()) / 86_400_000) : null);

  const mine = await db
    .select({ c: coupon, u: userCoupon, orderNumber: order.number })
    .from(userCoupon).innerJoin(coupon, eq(coupon.id, userCoupon.couponId))
    .leftJoin(order, eq(order.id, userCoupon.orderId))
    .where(eq(userCoupon.userId, me.id));
  const heldIds = mine.map((m) => m.c.id);

  const offered = await db.select().from(coupon).where(and(
    eq(coupon.claimable, true), eq(coupon.active, true),
    or(isNull(coupon.startsAt), lte(coupon.startsAt, now)), or(isNull(coupon.endsAt), gte(coupon.endsAt, now)),
    heldIds.length ? notInArray(coupon.id, heldIds) : undefined,
  ));

  const card = (c: typeof coupon.$inferSelect, state: CouponCard["state"], extra: Partial<CouponCard> = {}): CouponCard => ({
    id: c.id, code: c.code, title: c.title, kind: c.kind as CouponCard["kind"], value: c.value, maxDiscount: c.maxDiscount,
    minSpend: c.minSpend, shippingOnly: c.shippingOnly, endsAt: c.endsAt?.toISOString().slice(0, 10) ?? null, daysLeft: days(c.endsAt), state, ...extra,
  });
  const cards = [
    ...offered.map((c) => card(c, "unclaimed")),
    ...mine.map(({ c, u, orderNumber }) => {
      if (u.usedAt) return card(c, "history", { usedAt: u.usedAt.toISOString().slice(0, 10), orderNumber });
      if (!c.active || (c.endsAt && c.endsAt < now)) return card(c, "history", { expired: true });
      return card(c, "claimed");
    }),
  ];
  return <CouponList cards={cards} />;
}
