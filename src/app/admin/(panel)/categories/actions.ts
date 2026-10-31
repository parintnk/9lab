"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { SLUG } from "@/lib/catalog-admin";
import * as db from "@/lib/catalog-db";
import type { Res } from "@/lib/catalog-db";

const Id = z.number().int().positive();
const Input = z.object({
  name: z.string().trim().min(1, "Enter a name").max(80),
  slug: z.string().trim().max(80).regex(SLUG, "Slug: lowercase letters, numbers and dashes only"),
  parentId: Id.nullable(),
});
const done = (r: Res): Res => { if ("ok" in r) revalidatePath("/admin", "layout"); return r; };
const bad = (e: z.ZodError): Res => ({ error: e.issues[0]?.message ?? "Invalid request" });

export async function createCategoryAction(input: unknown): Promise<Res> {
  await requireAdmin();
  const p = Input.safeParse(input);
  return p.success ? done(await db.createCategory(p.data)) : bad(p.error);
}
export async function updateCategoryAction(id: unknown, input: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.object({ id: Id, i: Input }).safeParse({ id, i: input });
  return p.success ? done(await db.updateCategory(p.data.id, p.data.i)) : bad(p.error);
}
export async function setCategoryActiveAction(id: unknown, active: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.object({ id: Id, active: z.boolean() }).safeParse({ id, active });
  return p.success ? done(await db.setCategoryActive(p.data.id, p.data.active)) : bad(p.error);
}
export async function reorderCategoriesAction(parentId: unknown, ids: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.object({ parentId: Id.nullable(), ids: z.array(Id).max(500) }).safeParse({ parentId, ids });
  return p.success ? done(await db.reorderCategories(p.data.parentId, p.data.ids)) : bad(p.error);
}
export async function deleteCategoryAction(id: unknown): Promise<Res> {
  await requireAdmin();
  const p = Id.safeParse(id);
  return p.success ? done(await db.deleteCategory(p.data)) : bad(p.error);
}
