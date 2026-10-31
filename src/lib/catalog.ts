import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { category, order, orderItem, product, variant } from "@/db/schema";
import { COUNTED } from "./admin-stats-core";
import { descendantIds } from "./catalog-admin";
import { ratingsFor } from "./review-db";
import { likePattern, sortCards, SUGGEST_MIN, type SearchQuery } from "./search-core";

export type Card = {
  id: number; slug: string; name: string; image: string | null; price: number; compareAtPrice: number | null;
  soldOut: boolean; buyVariantId: number | null; // cheapest in-stock variant, for "Add all to cart"
  rating: { avg: number; count: number } | null; // visible reviews only; null = none yet
  isNew: boolean; // added in the last 30 days (the NEW badge)
};

/**
 * One card per active product: cheapest variant's price, sold out only if every variant is.
 * `newest` lists the latest products first; `limit` keeps the first N cards.
 */
export async function productCards(where?: SQL, opts: { newest?: boolean; limit?: number } = {}): Promise<Card[]> {
  const rows = await db
    .select({ id: product.id, createdAt: product.createdAt, slug: product.slug, name: product.name, images: product.images, variantId: variant.id, price: variant.price, compareAtPrice: variant.compareAtPrice, stock: variant.stock })
    .from(product).innerJoin(variant, eq(variant.productId, product.id))
    .where(and(eq(product.active, true), eq(variant.active, true), where))
    .orderBy(...(opts.newest ? [desc(product.createdAt), desc(product.id), asc(variant.price)] : [asc(product.id), asc(variant.price)]));
  const groups = [...Map.groupBy(rows, (r) => r.id).values()];
  const rated = await ratingsFor(groups.map((g) => g[0].id)); // one query for the whole list
  const cards = groups.map((vs) => ({
    id: vs[0].id, slug: vs[0].slug, name: vs[0].name, image: vs[0].images[0] ?? null,
    price: vs[0].price, compareAtPrice: vs[0].compareAtPrice,
    soldOut: vs.every((v) => v.stock === 0), buyVariantId: vs.find((v) => v.stock > 0)?.variantId ?? null,
    rating: rated.get(vs[0].id) ?? null,
    isNew: Date.now() - vs[0].createdAt.getTime() < 30 * 86_400_000,
  }));
  return opts.limit ? cards.slice(0, opts.limit) : cards;
}


/** Units sold per product (counted orders only), for "Best selling". */
async function soldByProduct(): Promise<Map<number, number>> {
  const rows = await db
    .select({ id: variant.productId, n: sql<number>`sum(${orderItem.qty})::int` })
    .from(orderItem).innerJoin(order, eq(order.id, orderItem.orderId)).innerJoin(variant, eq(variant.id, orderItem.variantId))
    .where(inArray(order.status, [...COUNTED])).groupBy(variant.productId);
  return new Map(rows.map((r) => [r.id, r.n]));
}

/** Product ids whose name, description or category name contains q. */
function matches(q: string): SQL | undefined {
  if (!q) return undefined;
  const p = likePattern(q);
  return or(ilike(product.name, p), ilike(product.description, p), inArray(product.categoryId, sql`(select id from category where active and name ilike ${p})`));
}

// ponytail: ILIKE scans every product; add pg_trgm / tsvector when the catalog reaches the thousands.
export async function searchCards(sq: SearchQuery): Promise<Card[]> {
  let where = matches(sq.q);
  if (sq.category) {
    const cats = await db.select().from(category).where(eq(category.active, true));
    const c = cats.find((x) => x.slug === sq.category);
    where = and(where, c ? inArray(product.categoryId, [c.id, ...descendantIds(cats, c.id)]) : sql`false`);
  }
  if (sq.skin) where = and(where, sql`${product.skinTypes} @> ARRAY[${sq.skin}]::text[]`);
  const cards = (await productCards(where)).filter((c) =>
    (sq.min === null || c.price >= sq.min) && (sq.max === null || c.price <= sq.max) && (!sq.inStock || !c.soldOut));
  return sortCards(cards, sq.sort, sq.sort === "best" ? await soldByProduct() : new Map(), sq.sort === "top" ? await ratingsFor(cards.map((c) => c.id)) : undefined);
}

export type Suggestion = { slug: string; name: string; image: string | null; price: number };
export async function suggest(q: string): Promise<Suggestion[]> {
  if (q.trim().length < SUGGEST_MIN) return [];
  const cards = await productCards(matches(q.trim()), { limit: 5 });
  return cards.map((c) => ({ slug: c.slug, name: c.name, image: c.image, price: c.price }));
}
