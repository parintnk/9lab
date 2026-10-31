import { and, avg, count, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { order, orderItem, product, review, user, variant } from "@/db/schema";
import { COUNTED } from "./admin-stats-core";
import { isUploadUrl } from "./catalog-admin";
import { canReview, reviewerName, reviewProblem, summarize, type ReviewQuery } from "./review-core";

type Res = { ok: true } | { error: string };

const counted = (userId: string) => and(eq(order.userId, userId), inArray(order.status, [...COUNTED]));

/** Any counted order at all (gate for the review photo upload). */
export async function hasAnyPurchase(userId: string) {
  const [r] = await db.select({ id: order.id }).from(order).where(counted(userId)).limit(1);
  return !!r;
}

// ponytail: "bought" = a paid-or-later order has this product; we don't wait for it to arrive.
async function hasBought(userId: string, productId: number) {
  const [r] = await db.select({ id: orderItem.id }).from(orderItem)
    .innerJoin(order, eq(order.id, orderItem.orderId)).innerJoin(variant, eq(variant.id, orderItem.variantId))
    .where(and(counted(userId), eq(variant.productId, productId))).limit(1);
  return !!r;
}

/** Can this customer write a review now, and if not why (for the product page). */
export async function reviewAccess(userId: string | null, productId: number): Promise<"login" | "not_bought" | "done" | "ok"> {
  if (!userId) return "login";
  const [bought, [mine]] = await Promise.all([
    hasBought(userId, productId),
    db.select({ id: review.id }).from(review).where(and(eq(review.userId, userId), eq(review.productId, productId))),
  ]);
  if (mine) return "done";
  return canReview(bought, false) ? "ok" : "not_bought";
}

/** Average + count per product, hidden reviews excluded. */
export async function ratingsFor(ids: number[]): Promise<Map<number, { avg: number; count: number }>> {
  if (!ids.length) return new Map();
  const rows = await db.select({ id: review.productId, avg: avg(review.rating), n: count() }).from(review)
    .where(and(inArray(review.productId, ids), eq(review.hidden, false))).groupBy(review.productId);
  return new Map(rows.map((r) => [r.id, { avg: Math.round(Number(r.avg) * 10) / 10, count: r.n }]));
}

export async function productRating(productId: number) {
  return (await ratingsFor([productId])).get(productId) ?? summarize([]);
}

export type ReviewRow = { id: number; rating: number; body: string; photos: string[]; createdAt: Date; name: string };

/** The visible reviews for the product page: `q.n` of them, plus whether more exist. */
export async function listReviews(productId: number, q: ReviewQuery): Promise<{ rows: ReviewRow[]; total: number }> {
  const where: SQL | undefined = and(
    eq(review.productId, productId), eq(review.hidden, false),
    q.stars ? eq(review.rating, q.stars) : undefined,
    q.photos ? sql`cardinality(${review.photos}) > 0` : undefined,
  );
  const [{ n: total }] = await db.select({ n: count() }).from(review).where(where);
  const rows = await db.select({ id: review.id, rating: review.rating, body: review.body, photos: review.photos, createdAt: review.createdAt, first: user.firstName, last: user.lastName })
    .from(review).innerJoin(user, eq(user.id, review.userId)).where(where)
    .orderBy(...(q.sort === "top" ? [desc(review.rating), desc(review.id)] : [desc(review.id)])).limit(q.n);
  return { total, rows: rows.map((r) => ({ id: r.id, rating: r.rating, body: r.body, photos: r.photos, createdAt: r.createdAt, name: reviewerName(r.first, r.last) })) };
}

export async function createReview(userId: string, productId: number, input: { rating: unknown; body: string; photos: string[] }): Promise<Res> {
  const bad = reviewProblem(input, isUploadUrl);
  if (bad) return { error: bad };
  const [p] = await db.select({ id: product.id }).from(product).where(and(eq(product.id, productId), eq(product.active, true)));
  if (!p) return { error: "Product not found" };
  const access = await reviewAccess(userId, productId);
  if (access === "done") return { error: "You've already reviewed this product" };
  if (access !== "ok") return { error: "Only customers who bought this can review it" };
  // the unique (user, product) constraint is the real guard against a double submit
  const r = await db.insert(review).values({ productId, userId, rating: input.rating as number, body: input.body.trim(), photos: input.photos }).onConflictDoNothing().returning({ id: review.id });
  return r.length ? { ok: true } : { error: "You've already reviewed this product" };
}

export type MyReview = { rating: number; body: string; photos: string[] };
export async function myReview(userId: string | null, productId: number): Promise<MyReview | null> {
  if (!userId) return null;
  const [r] = await db.select({ rating: review.rating, body: review.body, photos: review.photos }).from(review).where(and(eq(review.userId, userId), eq(review.productId, productId)));
  return r ?? null;
}

/** Edit your own review (same rules as writing one). Hidden stays hidden: an edit can't un-hide what the shop hid. */
export async function updateReview(userId: string, productId: number, input: { rating: unknown; body: string; photos: string[] }): Promise<Res> {
  const bad = reviewProblem(input, isUploadUrl);
  if (bad) return { error: bad };
  const r = await db.update(review).set({ rating: input.rating as number, body: input.body.trim(), photos: input.photos })
    .where(and(eq(review.userId, userId), eq(review.productId, productId))).returning({ id: review.id });
  return r.length ? { ok: true } : { error: "Review not found" };
}

/** Delete your own review; you can write a new one afterwards. */
export async function deleteOwnReview(userId: string, productId: number): Promise<Res> {
  const r = await db.delete(review).where(and(eq(review.userId, userId), eq(review.productId, productId))).returning({ id: review.id });
  return r.length ? { ok: true } : { error: "Review not found" };
}

export async function setReviewHidden(id: number, hidden: boolean) {
  await db.update(review).set({ hidden }).where(eq(review.id, id));
}
export async function deleteReview(id: number) {
  await db.delete(review).where(eq(review.id, id));
}
