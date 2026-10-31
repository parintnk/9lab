"use server";
import { lineTotal } from "@/lib/addon-core";
import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { cartItem, coupon, userCoupon } from "@/db/schema";
import { priceLines } from "@/lib/cart-actions";
import { findUnused, giftInfo } from "@/lib/coupon-db";
import { evaluateCoupon, normalizeCode } from "@/lib/coupons";
import { currentUserId } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import type { ShippingMethod } from "@/lib/shop";

type Err = { error: string };
const Code = z.string().max(40).transform(normalizeCode);

/** Typing a valid code puts the coupon in the user's wallet (idempotent). */
export async function redeemCode(raw: unknown): Promise<{ ok: true; code: string } | Err> {
  const uid = await currentUserId();
  if (!uid) return { error: "Sign in to use a coupon" };
  const code = Code.safeParse(raw);
  if (!code.success || !code.data) return { error: "Enter a coupon code" };

  const [c] = await db.select().from(coupon).where(eq(coupon.code, code.data));
  const now = new Date();
  if (!c || !c.active || (c.startsAt && c.startsAt > now) || (c.endsAt && c.endsAt < now)) return { error: "This code isn't valid or has expired" };

  await db.insert(userCoupon).values({ userId: uid, couponId: c.id, source: "code" }).onConflictDoNothing();
  if (!(await findUnused(uid, c.code))) return { error: "You've already used this coupon" };
  refresh();
  return { ok: true, code: c.code };
}

/** "Claim" button on an Unclaimed card: only coupons flagged claimable. */
export async function claimCoupon(raw: unknown): Promise<{ ok: true } | Err> {
  const uid = await currentUserId();
  if (!uid) return { error: "Sign in first" };
  const id = z.number().int().positive().safeParse(raw);
  if (!id.success) return { error: "Invalid coupon" };

  const [c] = await db.select().from(coupon).where(and(eq(coupon.id, id.data), eq(coupon.claimable, true), eq(coupon.active, true)));
  if (!c || (c.endsAt && c.endsAt < new Date())) return { error: "This coupon can't be claimed any more" };
  await db.insert(userCoupon).values({ userId: uid, couponId: c.id, source: "claimed" }).onConflictDoNothing();
  refresh();
  return { ok: true };
}

export type Preview = { ok: true; code: string; title: string; discount: number; shippingFee: number; gift: string | null; freeShipping: boolean } | Err;

/**
 * Cart / checkout preview. The subtotal comes from the user's DB cart, never from the browser. The cart doesn't know
 * the shipping method yet (opts.shipping unset), so a method-specific coupon (e.g. 7-ELEVEN only) is checked against
 * its own method there; checkout passes the real one, and placeOrder re-checks everything.
 */
export async function applyCoupon(raw: unknown, opts?: { redeem?: boolean; shipping?: ShippingMethod }): Promise<Preview> {
  const uid = await currentUserId();
  if (!uid) return { error: "Sign in to use a coupon" };
  const code = Code.safeParse(raw);
  if (!code.success || !code.data) return { error: "Enter a coupon code" };
  if (opts?.redeem !== false) { const r = await redeemCode(code.data); if ("error" in r) return r; }

  const owned = await findUnused(uid, code.data);
  if (!owned) return { error: "This coupon isn't in your wallet or was already used" };

  const cart = await db.select({ variantId: cartItem.variantId, qty: cartItem.qty }).from(cartItem).where(eq(cartItem.userId, uid));
  const subtotal = (await priceLines(cart)).reduce((t, l) => t + lineTotal(l), 0);
  const c = owned.coupon;
  const shipping = z.enum(["cvs_711", "home"]).optional().catch(undefined).parse(opts?.shipping);
  const gift = await giftInfo(c.giftVariantId);
  const { rates } = await getSettings();
  const r = evaluateCoupon(c, { subtotal, shipping: shipping ?? (c.shippingOnly as ShippingMethod | null) ?? "cvs_711", giftInStock: gift?.inStock, rates });
  if (!r.ok) return { error: r.error };
  return {
    ok: true, code: c.code, title: c.title, discount: r.discount, shippingFee: r.shippingFee, freeShipping: c.kind === "shipping",
    gift: r.giftVariantId ? gift!.label : null,
  };
}
