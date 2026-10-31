// Review rules: pure (shared by the product page, the write form, the admin list and tests).
export const REVIEW = { min: 5, max: 1000, photos: 4, page: 5 } as const;
export const REVIEW_SORTS = ["latest", "top"] as const;
export type ReviewSort = (typeof REVIEW_SORTS)[number];

export type ReviewQuery = { stars: number | null; photos: boolean; sort: ReviewSort; n: number };

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v);

/** URL params → a clean review query. `n` = how many reviews are shown (grows 5 at a time, capped). */
export function parseReviewQuery(sp: Record<string, unknown>): ReviewQuery {
  const stars = Number(one(sp.stars));
  const n = Number(one(sp.n));
  return {
    stars: Number.isInteger(stars) && stars >= 1 && stars <= 5 ? stars : null,
    photos: one(sp.photos) === "1",
    sort: REVIEW_SORTS.find((s) => s === one(sp.rsort)) ?? "latest",
    n: Number.isInteger(n) && n > REVIEW.page ? Math.min(n, 500) : REVIEW.page,
  };
}

/** Average to one decimal + count. */
export function summarize(ratings: number[]): { avg: number; count: number } {
  if (!ratings.length) return { avg: 0, count: 0 };
  return { avg: Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10, count: ratings.length };
}

/** "Mei L." — first name and the first letter of the last name, never the phone or the full name. */
export function reviewerName(first: string | null, last: string | null): string {
  const f = first?.trim() || "Customer";
  const l = last?.trim()?.[0];
  return l ? `${f} ${l.toUpperCase()}.` : f;
}

/** Only buyers (counted order with this product) may review, and only once per product. */
export const canReview = (hasPurchase: boolean, hasReview: boolean) => hasPurchase && !hasReview;

export const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

/** Error for a proposed review, or null. `isPhoto` = our own /uploads/<uuid>.webp check. */
export function reviewProblem(r: { rating: unknown; body: string; photos: string[] }, isPhoto: (u: string) => boolean): string | null {
  if (typeof r.rating !== "number" || !Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5) return "Choose 1 to 5 stars";
  const len = r.body.trim().length;
  if (len < REVIEW.min) return `Write at least ${REVIEW.min} characters`;
  if (len > REVIEW.max) return `Keep it under ${REVIEW.max} characters`;
  if (r.photos.length > REVIEW.photos) return `Up to ${REVIEW.photos} photos`;
  if (!r.photos.every(isPhoto)) return "Invalid photo";
  return null;
}
