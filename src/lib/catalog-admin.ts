import { isUploadName } from "./upload-name.ts";

// Catalog rules for the back office (pure: unit-tested, shared by pages and server actions).

export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** "Ceramide Barrier Cream!" → "ceramide-barrier-cream". Chinese / Thai-only names give "" (the admin types a slug). */
export const slugify = (name: string) =>
  name.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

export const MAX_IMAGES = 12;
/** Only files this system stored itself (/uploads/<uuid>.webp). External URLs never reach an <img src>. */
export const isUploadUrl = (u: unknown): u is string => typeof u === "string" && u.startsWith("/uploads/") && isUploadName(u.slice("/uploads/".length));

export const MAX_PRICE = 1_000_000;
export const MAX_STOCK = 100_000;
export type VariantInput = { name: string; price: number; compareAtPrice: number | null; stock: number };

/** Returns an error message, or null when the option is fine. */
export function variantProblem(v: VariantInput): string | null {
  if (!v.name.trim()) return "Give the option a name";
  if (!Number.isInteger(v.price) || v.price < 1 || v.price > MAX_PRICE) return `Price must be a whole number from 1 to ${MAX_PRICE.toLocaleString("en-US")}`;
  if (!Number.isInteger(v.stock) || v.stock < 0 || v.stock > MAX_STOCK) return `Stock must be a whole number from 0 to ${MAX_STOCK.toLocaleString("en-US")}`;
  if (v.compareAtPrice !== null && (!Number.isInteger(v.compareAtPrice) || v.compareAtPrice <= v.price)) return "The compare-at price must be higher than the price";
  return null;
}

/** Is `next` the same items as `current`, only in a different order? (A reorder must never add or drop anything.) */
export function isReorder<T>(current: readonly T[], next: readonly T[]): boolean {
  if (current.length !== next.length) return false;
  const seen = new Set(next);
  return seen.size === next.length && current.every((x) => seen.has(x));
}

type Cat = { id: number; parentId: number | null };
/** Every child, grandchild… of a category (cycle-safe). Does not include `id` itself. */
export function descendantIds(cats: readonly Cat[], id: number): number[] {
  const out = new Set<number>(), queue = [id];
  while (queue.length) {
    const cur = queue.pop()!;
    for (const c of cats) if (c.parentId === cur && c.id !== id && !out.has(c.id)) { out.add(c.id); queue.push(c.id); }
  }
  return [...out];
}
/** Would making `parentId` the parent of `id` create a loop (itself or one of its own descendants)? */
export const wouldCycle = (cats: readonly Cat[], id: number, parentId: number | null) =>
  parentId !== null && (parentId === id || descendantIds(cats, id).includes(parentId));

/** Depth-first order with indentation level, siblings by `sort` then id. Orphans/cycles can't hide categories. */
export function categoryTree<T extends Cat & { sort: number }>(cats: readonly T[]): (T & { depth: number })[] {
  const byParent = new Map<number | null, T[]>();
  for (const c of [...cats].sort((a, b) => a.sort - b.sort || a.id - b.id)) byParent.set(c.parentId, [...(byParent.get(c.parentId) ?? []), c]);
  const seen = new Set<number>(), out: (T & { depth: number })[] = [];
  const walk = (p: number | null, depth: number) => { for (const c of byParent.get(p) ?? []) if (!seen.has(c.id)) { seen.add(c.id); out.push({ ...c, depth }); walk(c.id, depth + 1); } };
  walk(null, 0);
  for (const c of cats) if (!seen.has(c.id)) out.push({ ...c, depth: 0 }); // parent missing: show at the top rather than lose it
  return out;
}

export const PRODUCT_TABS = ["all", "active", "hidden", "low_stock"] as const;
export type ProductTab = (typeof PRODUCT_TABS)[number];
export const PRODUCT_TAB_LABEL: Record<ProductTab, string> = { all: "All", active: "Active", hidden: "Hidden", low_stock: "Low stock" };
export const LOW_STOCK = 5;
const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);

export function parseProductQuery(sp: Record<string, unknown>) {
  const tab = PRODUCT_TABS.find((t) => t === first(sp.status)) ?? "all";
  const raw = first(sp.q);
  const n = Number(first(sp.page));
  return { tab, q: typeof raw === "string" ? raw.trim().slice(0, 60) : "", page: Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1 };
}

/** Filter-sheet rows: the category tree flattened, with how deep each one sits. */
export const catOptions = (cats: readonly (Cat & { sort: number; slug: string; name: string })[]) =>
  categoryTree(cats).map((c) => ({ slug: c.slug, name: c.name, depth: c.depth }));

/** Breadcrumb tail for a category: its ancestors (linked) then itself (no link). Cycle-safe. */
export function catCrumbs(cats: readonly (Cat & { slug: string; name: string })[], id: number): { label: string; href?: string }[] {
  const chain: (typeof cats)[number][] = [];
  for (let cur = cats.find((c) => c.id === id); cur && chain.length < 20 && !chain.includes(cur); cur = cats.find((c) => c.id === cur!.parentId)) chain.unshift(cur);
  return chain.map((c, i) => (i < chain.length - 1 ? { label: c.name, href: `/products?category=${c.slug}` } : { label: c.name }));
}
