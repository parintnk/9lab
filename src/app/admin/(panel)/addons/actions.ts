"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { deleteDeal, saveDeal, setDealActive } from "@/lib/addon-db";

// requireAdmin() first (actions can be called directly), then Zod, then the lib function (which checks price < normal price).
const Id = z.number().int().positive();
const Price = z.number().int().min(1).max(1_000_000);
const done = <T extends { ok: true } | { error: string }>(r: T): T => { if ("ok" in r) { revalidatePath("/admin/addons"); revalidatePath("/cart"); } return r; };

export async function saveDealAction(variantId: unknown, price: unknown) {
  await requireAdmin();
  const p = z.object({ variantId: Id, price: Price }).safeParse({ variantId, price });
  return p.success ? done(await saveDeal(p.data.variantId, p.data.price)) : { error: "Enter a whole NT$ price" };
}
export async function setDealActiveAction(variantId: unknown, active: unknown) {
  await requireAdmin();
  const p = z.object({ variantId: Id, active: z.boolean() }).safeParse({ variantId, active });
  return p.success ? done(await setDealActive(p.data.variantId, p.data.active)) : { error: "Invalid request" };
}
export async function deleteDealAction(variantId: unknown) {
  await requireAdmin();
  const p = Id.safeParse(variantId);
  return p.success ? done(await deleteDeal(p.data)) : { error: "Invalid request" };
}
