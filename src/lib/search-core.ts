// Search rules: pure (shared by the search page, the suggest route and tests).
import { parseSkin, type SkinType } from "./skin-types.ts";
export const SORTS = ["best", "top", "newest", "price_asc", "price_desc"] as const;
export type Sort = (typeof SORTS)[number];
export const SORT_LABEL: Record<Sort, string> = { best: "Best selling", top: "Top rated", newest: "Newest", price_asc: "Price: low to high", price_desc: "Price: high to low" };
export const Q_MAX = 100;
export const SUGGEST_MIN = 2;

export type SearchQuery = { q: string; sort: Sort; category: string | null; skin: SkinType | null; min: number | null; max: number | null; inStock: boolean };

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v);
const money = (v: unknown) => {
  const n = typeof one(v) === "string" && /^\d{1,7}$/.test(one(v) as string) ? Number(one(v)) : NaN;
  return Number.isInteger(n) ? n : null;
};

/** URL search params → a clean query. Anything malformed is dropped, never thrown. */
export function parseSearchQuery(sp: Record<string, unknown>): SearchQuery {
  const q = typeof one(sp.q) === "string" ? (one(sp.q) as string).trim().slice(0, Q_MAX) : "";
  const sort = SORTS.find((s) => s === one(sp.sort)) ?? "best";
  const category = typeof one(sp.category) === "string" && one(sp.category) ? (one(sp.category) as string).slice(0, 80) : null;
  return { q, sort, category, skin: parseSkin(sp.skin), min: money(sp.min), max: money(sp.max), inStock: one(sp.stock) === "1" };
}

/** `%q%` for ILIKE with the user's own `%`, `_` and `\` taken literally. */
export const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

/** Sort cards; `sold` = units sold per product id (counted orders only), `rated` = review average + count. Ties keep the incoming order. */
export function sortCards<T extends { id: number; price: number }>(cards: T[], sort: Sort, sold: Map<number, number>, rated: Map<number, { avg: number; count: number }> = new Map()): T[] {
  const by: Record<Sort, (a: T, b: T) => number> = {
    best: (a, b) => (sold.get(b.id) ?? 0) - (sold.get(a.id) ?? 0),
    top: (a, b) => (rated.get(b.id)?.avg ?? 0) - (rated.get(a.id)?.avg ?? 0) || (rated.get(b.id)?.count ?? 0) - (rated.get(a.id)?.count ?? 0),
    newest: (a, b) => b.id - a.id, // ponytail: id order ≈ created order; use createdAt if products are ever imported out of order
    price_asc: (a, b) => a.price - b.price,
    price_desc: (a, b) => b.price - a.price,
  };
  return [...cards].sort(by[sort]);
}
