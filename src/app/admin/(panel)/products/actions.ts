"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { SECTION_KINDS } from "@/lib/section-kind";
import { SKIN_TYPES } from "@/lib/skin-types";
import { isUploadUrl, MAX_IMAGES, SLUG } from "@/lib/catalog-admin";
import * as db from "@/lib/catalog-db";
import type { Res } from "@/lib/catalog-db";

// Every action: requireAdmin() first (actions can be called directly), then Zod, then the catalog-db operation.
const Id = z.number().int().positive();
const Name = z.string().trim().min(1, "Enter a name").max(120);
const Slug = z.string().trim().max(80).regex(SLUG, "Slug: lowercase letters, numbers and dashes only");
const CategoryId = Id.nullable();
const Variant = z.object({ name: z.string().trim().max(60), price: z.number(), compareAtPrice: z.number().nullable(), stock: z.number() });
const Section = z.object({ title: z.string().trim().min(1, "Give the section a title").max(80), body: z.string().trim().min(1, "Write something in the section").max(4000), kind: z.enum(SECTION_KINDS).default("text") });

const invalid = (e: z.ZodError): Res => ({ error: e.issues[0]?.message ?? "Invalid request" });
const parse = <T extends z.ZodType>(schema: T, v: unknown) => { const p = schema.safeParse(v); return p.success ? { data: p.data } : { err: invalid(p.error) }; };
const done = (r: Res): Res => { if ("ok" in r) revalidatePath("/admin", "layout"); return r; };

export async function createProductAction(input: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(z.object({ name: Name, slug: Slug, categoryId: CategoryId }), input);
  return p.err ?? done(await db.createProduct(p.data));
}

export async function updateProductAction(id: unknown, input: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(z.object({ id: Id, i: z.object({ name: Name, slug: Slug, description: z.string().trim().max(500).transform((s) => s || null), categoryId: CategoryId, skinTypes: z.array(z.enum(SKIN_TYPES)).max(SKIN_TYPES.length), active: z.boolean() }) }), { id, i: input });
  return p.err ?? done(await db.updateProduct(p.data.id, p.data.i));
}

export async function deleteProductAction(id: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(Id, id);
  return p.err ?? done(await db.deleteProduct(p.data));
}

export async function addImagesAction(id: unknown, urls: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(z.object({ id: Id, urls: z.array(z.string()).min(1).max(MAX_IMAGES) }), { id, urls });
  if (p.err) return p.err;
  if (!p.data.urls.every(isUploadUrl)) return { error: "Only images uploaded here can be used" };
  return done(await db.addImages(p.data.id, p.data.urls));
}
export async function reorderImagesAction(id: unknown, urls: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(z.object({ id: Id, urls: z.array(z.string()).max(MAX_IMAGES) }), { id, urls });
  if (p.err) return p.err;
  if (!p.data.urls.every(isUploadUrl)) return { error: "Only images uploaded here can be used" };
  return done(await db.reorderImages(p.data.id, p.data.urls));
}
export async function removeImageAction(id: unknown, index: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(z.object({ id: Id, index: z.number().int().min(0) }), { id, index });
  return p.err ?? done(await db.removeImage(p.data.id, p.data.index));
}

export async function createVariantAction(productId: unknown, v: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(z.object({ id: Id, v: Variant }), { id: productId, v });
  return p.err ?? done(await db.createVariant(p.data.id, p.data.v));
}
export async function updateVariantAction(id: unknown, v: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(z.object({ id: Id, v: Variant }), { id, v });
  return p.err ?? done(await db.updateVariant(p.data.id, p.data.v));
}
export async function setVariantActiveAction(id: unknown, active: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(z.object({ id: Id, active: z.boolean() }), { id, active });
  return p.err ?? done(await db.setVariantActive(p.data.id, p.data.active));
}
export async function removeVariantAction(id: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(Id, id);
  return p.err ?? done(await db.removeVariant(p.data));
}

export async function createSectionAction(productId: unknown, s: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(z.object({ id: Id, s: Section }), { id: productId, s });
  return p.err ?? done(await db.createSection(p.data.id, p.data.s));
}
export async function updateSectionAction(id: unknown, s: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(z.object({ id: Id, s: Section }), { id, s });
  return p.err ?? done(await db.updateSection(p.data.id, p.data.s));
}
export async function deleteSectionAction(id: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(Id, id);
  return p.err ?? done(await db.deleteSection(p.data));
}
export async function reorderSectionsAction(productId: unknown, ids: unknown): Promise<Res> {
  await requireAdmin();
  const p = parse(z.object({ id: Id, ids: z.array(Id).max(100) }), { id: productId, ids });
  return p.err ?? done(await db.reorderSections(p.data.id, p.data.ids));
}
