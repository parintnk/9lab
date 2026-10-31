import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { coupon, userCoupon, variant } from "@/db/schema";
import { couponProblem, normalizeInput, type CouponInput } from "./coupon-admin";

// Back-office coupon operations. NOT server actions: coupons/actions.ts calls these after requireAdmin() + Zod.
export type Res = { ok: true; id?: number } | { error: string };

async function check(i: CouponInput, exceptId?: number): Promise<{ data: CouponInput } | { error: string }> {
  const bad = couponProblem(i);
  if (bad) return { error: bad };
  const data = normalizeInput(i);
  const [dup] = await db.select({ id: coupon.id }).from(coupon).where(exceptId ? and(eq(coupon.code, data.code), ne(coupon.id, exceptId)) : eq(coupon.code, data.code));
  if (dup) return { error: "Another coupon already uses that code" };
  if (data.giftVariantId !== null) {
    const [v] = await db.select({ id: variant.id }).from(variant).where(eq(variant.id, data.giftVariantId));
    if (!v) return { error: "The gift option doesn't exist any more. Choose another." };
  }
  return { data };
}

export async function createCoupon(i: CouponInput): Promise<Res> {
  const c = await check(i);
  if ("error" in c) return c;
  const [row] = await db.insert(coupon).values(c.data).returning({ id: coupon.id });
  return { ok: true, id: row.id };
}

export async function updateCoupon(id: number, i: CouponInput): Promise<Res> {
  const c = await check(i, id);
  if ("error" in c) return c;
  return db.transaction(async (tx) => {
    const [cur] = await tx.select({ code: coupon.code }).from(coupon).where(eq(coupon.id, id)).for("update");
    if (!cur) return { error: "Coupon not found" };
    if (cur.code !== c.data.code) {
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(userCoupon).where(eq(userCoupon.couponId, id));
      if (n > 0) return { error: "The code can't change once someone has claimed the coupon. Create a new coupon instead." };
    }
    await tx.update(coupon).set(c.data).where(eq(coupon.id, id));
    return { ok: true } as const;
  });
}

/** Only a coupon nobody holds can be deleted; otherwise it is switched off (its history stays). */
export async function deleteCoupon(id: number): Promise<Res> {
  return db.transaction(async (tx) => {
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(userCoupon).where(eq(userCoupon.couponId, id));
    if (n > 0) return { error: `${n} ${n === 1 ? "person holds" : "people hold"} this coupon, so it can't be deleted. Switch it off instead.` };
    await tx.delete(coupon).where(eq(coupon.id, id));
    return { ok: true } as const;
  });
}
