"use server";
import { headers } from "next/headers";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cartItem, favorite, product, variant } from "@/db/schema";
import { auth } from "./auth";

const Input = z.object({
  cart: z.array(z.object({ variantId: z.number().int().positive(), qty: z.number().int().min(1).max(99) })).max(100),
  favorites: z.array(z.number().int().positive()).max(500),
});

// Called once right after sign-in with the guest's localStorage data.
export async function mergeGuest(raw: unknown) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { ok: false as const };
  const { cart, favorites } = Input.parse(raw);
  const userId = session.user.id;

  // Drop ids that no longer exist instead of failing the whole merge on an FK error.
  const okVariants = new Set(cart.length
    ? (await db.select({ id: variant.id }).from(variant).where(and(inArray(variant.id, cart.map((c) => c.variantId)), eq(variant.active, true)))).map((r) => r.id)
    : []);
  const okProducts = new Set(favorites.length
    ? (await db.select({ id: product.id }).from(product).where(inArray(product.id, favorites))).map((r) => r.id)
    : []);

  await db.transaction(async (tx) => {
    for (const c of cart.filter((c) => okVariants.has(c.variantId)))
      await tx.insert(cartItem).values({ userId, ...c })
        .onConflictDoUpdate({ target: [cartItem.userId, cartItem.variantId], set: { qty: sql`least(${cartItem.qty} + ${c.qty}, 99)` } });
    const favs = [...okProducts].map((productId) => ({ userId, productId }));
    if (favs.length) await tx.insert(favorite).values(favs).onConflictDoNothing();
  });
  return { ok: true as const };
}
