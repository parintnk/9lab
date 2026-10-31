"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { adjustPoints, giveCoupon } from "@/lib/member-admin-db";

// Every action: requireAdmin() first (actions can be called directly), then Zod, then the database function (which re-checks the rules).
type Res = { ok: true; note?: string } | { error: string };
const Id = z.string().min(1).max(64);
const done = (r: Res): Res => { if ("ok" in r) revalidatePath("/admin", "layout"); return r; };

export async function adjustPointsAction(userId: unknown, delta: unknown, reason: unknown): Promise<Res> {
  const admin = await requireAdmin();
  const p = z.object({ id: Id, delta: z.number(), reason: z.string() }).safeParse({ id: userId, delta, reason });
  if (!p.success) return { error: "Check the points and the reason" };
  return done(await adjustPoints(p.data.id, p.data.delta, p.data.reason, admin.email));
}

export async function giveCouponAction(userId: unknown, couponId: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.object({ id: Id, couponId: z.number().int().positive() }).safeParse({ id: userId, couponId });
  if (!p.success) return { error: "Choose a coupon" };
  return done(await giveCoupon(p.data.id, p.data.couponId));
}
