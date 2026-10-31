import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { coupon, product, userCoupon, variant } from "@/db/schema";

export type CouponRow = typeof coupon.$inferSelect;

/** A coupon the user holds and hasn't used yet, looked up by (already normalised) code. */
export async function findUnused(userId: string, code: string) {
  const [r] = await db.select({ coupon, userCoupon }).from(userCoupon)
    .innerJoin(coupon, eq(coupon.id, userCoupon.couponId))
    .where(and(eq(userCoupon.userId, userId), eq(coupon.code, code), isNull(userCoupon.usedAt)));
  return r ?? null;
}

/** Stock + display name of a gift variant (null when it doesn't exist). */
export async function giftInfo(variantId: number | null) {
  if (!variantId) return null;
  const [g] = await db.select({ stock: variant.stock, name: product.name, variant: variant.name })
    .from(variant).innerJoin(product, eq(product.id, variant.productId))
    .where(and(eq(variant.id, variantId), eq(product.active, true), eq(variant.active, true)));
  return g ? { inStock: g.stock > 0, label: `${g.name} · ${g.variant}` } : null;
}
