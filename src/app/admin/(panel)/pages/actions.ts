"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { PAGE_LIMITS, PAGE_SLUG } from "@/lib/content-core";
import * as db from "@/lib/content-db";
import type { Res } from "@/lib/content-db";

// Every action: requireAdmin() first, then Zod. The body is plain text; the storefront never renders it as HTML.
const Input = z.object({
  slug: z.string().trim().min(1, "Enter a slug").max(60).regex(PAGE_SLUG, "Slug: lowercase letters, numbers and dashes only"),
  title: z.string().trim().min(1, "Enter a title").max(PAGE_LIMITS.title),
  body: z.string().max(PAGE_LIMITS.body),
  active: z.boolean(),
});
const first = (e: z.ZodError): Res => ({ error: e.issues[0]?.message ?? "Invalid request" });
const done = (r: Res): Res => { if ("ok" in r) revalidatePath("/", "layout"); return r; };

export async function createPageAction(input: unknown): Promise<Res> {
  await requireAdmin();
  const p = Input.safeParse(input);
  return p.success ? done(await db.createPage(p.data)) : first(p.error);
}
export async function updatePageAction(id: unknown, input: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.object({ id: z.number().int().positive(), i: Input }).safeParse({ id, i: input });
  return p.success ? done(await db.updatePage(p.data.id, p.data.i)) : first(p.error);
}
export async function deletePageAction(id: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.number().int().positive().safeParse(id);
  return p.success ? done(await db.deletePage(p.data)) : { error: "Invalid request" };
}
