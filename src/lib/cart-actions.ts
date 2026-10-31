"use server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { addonDeal, cartItem, favorite, product, variant } from "@/db/schema";
import { dealOffs } from "./addon-core";
import { currentUserId } from "./session";
import { MAX_QTY } from "./shop";

export type Line = { variantId: number; qty: number };
export type PricedLine = Line & {
  productId: number; slug: string; productName: string; variantName: string;
  price: number; compareAtPrice: number | null; stock: number; image: string | null;
  dealOff: number; // add-on deal: NT$ off for one unit of this line (0 = none); see addon-core.ts
};

const LineSchema = z.object({ variantId: z.number().int().positive(), qty: z.number().int().min(0).max(MAX_QTY) });
const LinesSchema = z.array(LineSchema).max(100);

const userId = currentUserId;

/** Signed-in cart from DB, or null for guests (their cart lives in localStorage). */
export async function loadCart(): Promise<Line[] | null> {
  const uid = await userId();
  if (!uid) return null;
  return db.select({ variantId: cartItem.variantId, qty: cartItem.qty }).from(cartItem).where(eq(cartItem.userId, uid));
}

/** Set one line's quantity for the signed-in user (0 removes it). */
export async function saveLine(raw: unknown) {
  const uid = await userId();
  if (!uid) throw new Error("Not signed in");
  const { variantId, qty } = LineSchema.parse(raw);
  if (qty === 0) {
    await db.delete(cartItem).where(and(eq(cartItem.userId, uid), eq(cartItem.variantId, variantId)));
  } else {
    await db.insert(cartItem).values({ userId: uid, variantId, qty })
      .onConflictDoUpdate({ target: [cartItem.userId, cartItem.variantId], set: { qty } });
  }
}

/** Prices + names from the DB for any cart (guest or member). Display only: checkout recalculates. */
export async function priceLines(raw: unknown): Promise<PricedLine[]> {
  const lines = LinesSchema.parse(raw).filter((l) => l.qty > 0);
  if (!lines.length) return [];
  const rows = await db
    .select({
      variantId: variant.id, productId: product.id, variantName: variant.name, price: variant.price, compareAtPrice: variant.compareAtPrice,
      stock: variant.stock, slug: product.slug, productName: product.name, images: product.images,
    })
    .from(variant).innerJoin(product, eq(variant.productId, product.id))
    .where(and(inArray(variant.id, lines.map((l) => l.variantId)), eq(product.active, true), eq(variant.active, true)));
  const byId = new Map(rows.map((r) => [r.variantId, r]));
  const kept = lines.flatMap((l) => {
    const r = byId.get(l.variantId);
    if (!r) return []; // deleted / deactivated product: drop silently
    const { images, ...rest } = r;
    return [{ ...rest, image: images[0] ?? null, qty: Math.min(l.qty, r.stock) }];
  });
  // add-on deals: decided here, on the server, from what's really in the cart
  const deals = new Map((await db.select({ id: addonDeal.variantId, price: addonDeal.price }).from(addonDeal)
    .where(and(eq(addonDeal.active, true), inArray(addonDeal.variantId, kept.map((l) => l.variantId))))).map((d) => [d.id, d.price]));
  const off = dealOffs(kept, deals);
  return kept.map((l) => ({ ...l, dealOff: off.get(l.variantId) ?? 0 }));
}

/** Signed-in favorites (product ids), or null for guests. */
export async function loadFavorites(): Promise<number[] | null> {
  const uid = await userId();
  if (!uid) return null;
  return (await db.select({ id: favorite.productId }).from(favorite).where(eq(favorite.userId, uid))).map((r) => r.id);
}

export async function saveFavorite(raw: unknown) {
  const uid = await userId();
  if (!uid) throw new Error("Not signed in");
  const { productId, on } = z.object({ productId: z.number().int().positive(), on: z.boolean() }).parse(raw);
  if (on) await db.insert(favorite).values({ userId: uid, productId }).onConflictDoNothing(); // FK rejects unknown ids
  else await db.delete(favorite).where(and(eq(favorite.userId, uid), eq(favorite.productId, productId)));
}
