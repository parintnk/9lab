import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { product, stockAlert, variant } from "@/db/schema";

type Res = { ok: true } | { error: string };

/** Products this member asked to hear about (a request is one row per variant of the product). */
export async function alertedProductIds(userId: string | null): Promise<number[]> {
  if (!userId) return [];
  const rows = await db.selectDistinct({ id: variant.productId }).from(stockAlert).innerJoin(variant, eq(variant.id, stockAlert.variantId)).where(eq(stockAlert.userId, userId));
  return rows.map((r) => r.id);
}

/** Only for an active product that is really sold out right now (otherwise there's nothing to wait for). */
export async function subscribe(userId: string, productId: number): Promise<Res> {
  const [p] = await db.select({ id: product.id }).from(product).where(and(eq(product.id, productId), eq(product.active, true)));
  if (!p) return { error: "Product not found" };
  const vs = await db.select({ id: variant.id, stock: variant.stock }).from(variant).where(and(eq(variant.productId, productId), eq(variant.active, true)));
  if (!vs.length) return { error: "Product not found" };
  if (vs.some((v) => v.stock > 0)) return { error: "This product is in stock" };
  await db.insert(stockAlert).values(vs.map((v) => ({ userId, variantId: v.id, channel: "app" }))).onConflictDoNothing();
  return { ok: true };
}

export async function unsubscribe(userId: string, productId: number): Promise<Res> {
  const ids = db.select({ id: variant.id }).from(variant).where(eq(variant.productId, productId));
  await db.delete(stockAlert).where(and(eq(stockAlert.userId, userId), inArray(stockAlert.variantId, ids)));
  return { ok: true };
}
