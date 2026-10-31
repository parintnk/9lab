import { and, asc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { addonDeal, product, variant } from "@/db/schema";

type Res = { ok: true } | { error: string };

export type DealCard = { variantId: number; slug: string; name: string; image: string | null; price: number; dealPrice: number };

/** Deals the cart can offer: switched on, real saving, variant and product live, in stock. */
export async function activeDeals(): Promise<DealCard[]> {
  const rows = await db.select({
    variantId: variant.id, slug: product.slug, product: product.name, variant: variant.name, images: product.images, price: variant.price, dealPrice: addonDeal.price,
  }).from(addonDeal).innerJoin(variant, eq(variant.id, addonDeal.variantId)).innerJoin(product, eq(product.id, variant.productId))
    .where(and(eq(addonDeal.active, true), eq(variant.active, true), eq(product.active, true), gt(variant.stock, 0)))
    .orderBy(asc(addonDeal.sort), asc(addonDeal.variantId));
  return rows.filter((r) => r.dealPrice < r.price).map((r) => ({ variantId: r.variantId, slug: r.slug, name: `${r.product} · ${r.variant}`, image: r.images[0] ?? null, price: r.price, dealPrice: r.dealPrice }));
}

// ── back office
export async function saveDeal(variantId: number, price: number): Promise<Res> {
  const [v] = await db.select({ price: variant.price }).from(variant).where(eq(variant.id, variantId));
  if (!v) return { error: "Option not found" };
  if (price >= v.price) return { error: `The deal price must be below the normal price (NT$${v.price})` };
  await db.insert(addonDeal).values({ variantId, price }).onConflictDoUpdate({ target: addonDeal.variantId, set: { price } });
  return { ok: true };
}
export async function setDealActive(variantId: number, active: boolean): Promise<Res> {
  const r = await db.update(addonDeal).set({ active }).where(eq(addonDeal.variantId, variantId)).returning({ id: addonDeal.variantId });
  return r.length ? { ok: true } : { error: "Deal not found" };
}
export async function deleteDeal(variantId: number): Promise<Res> {
  await db.delete(addonDeal).where(eq(addonDeal.variantId, variantId));
  return { ok: true };
}
