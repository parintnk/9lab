"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { KINDS, taipeiInputToDate, type CouponInput } from "@/lib/coupon-admin";
import * as db from "@/lib/coupon-admin-db";
import type { Res } from "@/lib/coupon-admin-db";
import { normalizeCode } from "@/lib/coupons";

// Every action: requireAdmin() first (actions can be called directly), then Zod, then the same rules the form uses.
const Input = z.object({
  code: z.string().max(60), title: z.string().max(200), kind: z.enum(KINDS),
  value: z.number(), maxDiscount: z.number().nullable(), minSpend: z.number(),
  shippingOnly: z.enum(["cvs_711", "home"]).nullable(), giftVariantId: z.number().nullable(), claimable: z.boolean(),
  starts: z.string().max(20), ends: z.string().max(20), active: z.boolean(),
});

function toCoupon(raw: unknown): { data: CouponInput } | { error: string } {
  const p = Input.safeParse(raw);
  if (!p.success) return { error: "Please check the highlighted fields" };
  const { starts, ends, ...rest } = p.data;
  const startsAt = starts.trim() ? taipeiInputToDate(starts) : null, endsAt = ends.trim() ? taipeiInputToDate(ends) : null;
  if ((starts.trim() && !startsAt) || (ends.trim() && !endsAt)) return { error: "That date isn't valid" };
  return { data: { ...rest, code: normalizeCode(rest.code), startsAt, endsAt } };
}
const done = (r: Res): Res => { if ("ok" in r) revalidatePath("/admin", "layout"); return r; };

export async function createCouponAction(input: unknown): Promise<Res> {
  await requireAdmin();
  const c = toCoupon(input);
  return "error" in c ? c : done(await db.createCoupon(c.data));
}
export async function updateCouponAction(id: unknown, input: unknown): Promise<Res> {
  await requireAdmin();
  const n = z.number().int().positive().safeParse(id);
  const c = toCoupon(input);
  if (!n.success) return { error: "Invalid request" };
  return "error" in c ? c : done(await db.updateCoupon(n.data, c.data));
}
export async function deleteCouponAction(id: unknown): Promise<Res> {
  await requireAdmin();
  const n = z.number().int().positive().safeParse(id);
  return n.success ? done(await db.deleteCoupon(n.data)) : { error: "Invalid request" };
}
