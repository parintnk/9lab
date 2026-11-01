import { and, eq, max, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { category, orderItem, product, productSection, variant } from "@/db/schema";
import { descendantIds, isReorder, MAX_IMAGES, variantProblem, wouldCycle, type VariantInput } from "./catalog-admin";

// Back-office catalog operations. NOT server actions: admin/(panel)/products|categories/actions.ts call these after
// requireAdmin() + Zod. Multi-step changes run in one transaction.
export type Res = { ok: true; id?: number; note?: string } | { error: string };
const ok = (extra?: { id?: number; note?: string }): Res => ({ ok: true, ...extra });
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const slugTaken = async (tx: Tx | typeof db, table: typeof product | typeof category, slug: string, exceptId?: number) => {
  const rows = await tx.select({ id: table.id }).from(table).where(exceptId ? and(eq(table.slug, slug), ne(table.id, exceptId)) : eq(table.slug, slug));
  return rows.length > 0;
};

/* ── products ───────────────────────────────────────────────────────────────────────────────── */
export async function createProduct(i: { name: string; slug: string; categoryId: number | null }): Promise<Res> {
  if (await slugTaken(db, product, i.slug)) return { error: "That slug is already used by another product" };
  const [p] = await db.insert(product).values({ ...i, active: false }).returning({ id: product.id }); // always starts as a hidden draft
  return ok({ id: p.id });
}

export async function updateProduct(id: number, i: { name: string; slug: string; description: string | null; categoryId: number | null; skinTypes: string[]; active: boolean }): Promise<Res> {
  return db.transaction(async (tx) => {
    if (await slugTaken(tx, product, i.slug, id)) return { error: "That slug is already used by another product" };
    if (i.active) {
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(variant).where(and(eq(variant.productId, id), eq(variant.active, true)));
      if (n === 0) return { error: "Add at least one option before making the product visible" };
    }
    const r = await tx.update(product).set(i).where(eq(product.id, id)).returning({ id: product.id });
    return r.length ? ok() : { error: "Product not found" };
  });
}

/** Hard delete only if nobody ever ordered it (order_item has no cascade); otherwise the admin archives it. */
export async function deleteProduct(id: number): Promise<Res> {
  return db.transaction(async (tx) => {
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(orderItem).innerJoin(variant, eq(variant.id, orderItem.variantId)).where(eq(variant.productId, id));
    if (n > 0) return { error: "This product has been ordered, so it can't be deleted. Hide it instead." };
    await tx.delete(product).where(eq(product.id, id)); // variants, sections, favorites cascade
    return ok();
  });
}

/* ── images (product.images, first = cover) ─────────────────────────────────────────────────── */
async function withImages(id: number, fn: (imgs: string[]) => string[] | { error: string }): Promise<Res> {
  return db.transaction(async (tx) => {
    const [p] = await tx.select({ images: product.images }).from(product).where(eq(product.id, id)).for("update");
    if (!p) return { error: "Product not found" };
    const next = fn(p.images);
    if (!Array.isArray(next)) return next;
    await tx.update(product).set({ images: next }).where(eq(product.id, id));
    return ok();
  });
}
export const addImages = (id: number, urls: string[]) => withImages(id, (cur) => {
  const next = [...cur, ...urls.filter((u) => !cur.includes(u))];
  return next.length > MAX_IMAGES ? { error: `A product can have up to ${MAX_IMAGES} photos` } : next;
});
/** New order of the photos (drag and drop). Must be exactly the current photos: a stale screen can't add or drop any. */
export const reorderImages = (id: number, urls: string[]) => withImages(id, (cur) => (isReorder(cur, urls) ? urls : { error: "The photos changed in the meantime. Reload the page and try again." }));
// ponytail: the file stays on disk after its photo is removed (no GC). Sweep /data/uploads for unreferenced files if it ever matters.
export const removeImage = (id: number, index: number) => withImages(id, (cur) => cur.filter((_, i) => i !== index));

/* ── options (variants) ─────────────────────────────────────────────────────────────────────── */
export async function createVariant(productId: number, v: VariantInput): Promise<Res> {
  const bad = variantProblem(v);
  if (bad) return { error: bad };
  const [row] = await db.insert(variant).values({ productId, ...v, name: v.name.trim() }).returning({ id: variant.id });
  return ok({ id: row.id });
}

export async function updateVariant(id: number, v: VariantInput): Promise<Res> {
  const bad = variantProblem(v);
  if (bad) return { error: bad };
  // ponytail: stock is set as an absolute number; an order paid at the same instant can be overwritten.
  const r = await db.update(variant).set({ ...v, name: v.name.trim() }).where(eq(variant.id, id)).returning({ id: variant.id });
  return r.length ? ok() : { error: "Option not found" };
}

export async function setVariantActive(id: number, active: boolean): Promise<Res> {
  const r = await db.update(variant).set({ active }).where(eq(variant.id, id)).returning({ id: variant.id });
  return r.length ? ok() : { error: "Option not found" };
}

/** Delete an option nobody ordered; hide one that was (its order history must keep pointing at it). */
export async function removeVariant(id: number): Promise<Res> {
  return db.transaction(async (tx) => {
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(orderItem).where(eq(orderItem.variantId, id));
    if (n > 0) {
      await tx.update(variant).set({ active: false }).where(eq(variant.id, id));
      return ok({ note: "This option was ordered before, so it was hidden instead of deleted." });
    }
    await tx.delete(variant).where(eq(variant.id, id)); // carts and stock alerts cascade; a coupon gift falls back to "none"
    return ok();
  });
}

/* ── accordion sections ─────────────────────────────────────────────────────────────────────── */
export async function createSection(productId: number, s: { title: string; body: string; kind: string }): Promise<Res> {
  const [{ top }] = await db.select({ top: max(productSection.sort) }).from(productSection).where(eq(productSection.productId, productId));
  const [row] = await db.insert(productSection).values({ productId, ...s, sort: (top ?? -1) + 1 }).returning({ id: productSection.id });
  return ok({ id: row.id });
}
export async function updateSection(id: number, s: { title: string; body: string; kind: string }): Promise<Res> {
  const r = await db.update(productSection).set(s).where(eq(productSection.id, id)).returning({ id: productSection.id });
  return r.length ? ok() : { error: "Section not found" };
}
export async function deleteSection(id: number): Promise<Res> {
  await db.delete(productSection).where(eq(productSection.id, id));
  return ok();
}
/** New order of a product's sections (ids, top to bottom). Must be exactly its current sections. */
export async function reorderSections(productId: number, ids: number[]): Promise<Res> {
  return db.transaction(async (tx) => {
    const cur = await tx.select({ id: productSection.id }).from(productSection).where(eq(productSection.productId, productId)).for("update");
    if (!isReorder(cur.map((s) => s.id), ids)) return { error: "The sections changed in the meantime. Reload the page and try again." };
    for (const [i, id] of ids.entries()) await tx.update(productSection).set({ sort: i }).where(eq(productSection.id, id));
    return ok();
  });
}

/* ── categories ─────────────────────────────────────────────────────────────────────────────── */
type CatInput = { name: string; slug: string; parentId: number | null };

export async function createCategory(i: CatInput): Promise<Res> {
  return db.transaction(async (tx) => {
    if (await slugTaken(tx, category, i.slug)) return { error: "That slug is already used by another category" };
    const [{ top }] = await tx.select({ top: max(category.sort) }).from(category);
    const [c] = await tx.insert(category).values({ ...i, sort: (top ?? -1) + 1 }).returning({ id: category.id });
    return ok({ id: c.id });
  });
}

export async function updateCategory(id: number, i: CatInput): Promise<Res> {
  return db.transaction(async (tx) => {
    const all = await tx.select({ id: category.id, parentId: category.parentId }).from(category);
    if (wouldCycle(all, id, i.parentId)) return { error: "A category can't be placed inside itself or one of its own sub-categories" };
    if (await slugTaken(tx, category, i.slug, id)) return { error: "That slug is already used by another category" };
    const r = await tx.update(category).set(i).where(eq(category.id, id)).returning({ id: category.id });
    return r.length ? ok() : { error: "Category not found" };
  });
}

export async function setCategoryActive(id: number, active: boolean): Promise<Res> {
  const r = await db.update(category).set({ active }).where(eq(category.id, id)).returning({ id: category.id });
  return r.length ? ok() : { error: "Category not found" };
}

/** New order of the categories under one parent (null = top level). Must be exactly that parent's current children. */
export async function reorderCategories(parentId: number | null, ids: number[]): Promise<Res> {
  return db.transaction(async (tx) => {
    const cur = await tx.select({ id: category.id }).from(category).where(parentId === null ? sql`${category.parentId} is null` : eq(category.parentId, parentId)).for("update");
    if (!isReorder(cur.map((c) => c.id), ids)) return { error: "The categories changed in the meantime. Reload the page and try again." };
    for (const [i, id] of ids.entries()) await tx.update(category).set({ sort: i }).where(eq(category.id, id));
    return ok();
  });
}

export async function deleteCategory(id: number): Promise<Res> {
  return db.transaction(async (tx) => {
    const all = await tx.select({ id: category.id, parentId: category.parentId }).from(category);
    if (descendantIds(all, id).length) return { error: "This category has sub-categories. Move or delete them first." };
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(product).where(eq(product.categoryId, id));
    if (n > 0) return { error: `${n} product${n === 1 ? " is" : "s are"} in this category. Move them first, or hide the category instead.` };
    await tx.delete(category).where(eq(category.id, id));
    return ok();
  });
}

