"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { BLOCK_TYPES } from "@/lib/content-core";
import * as db from "@/lib/content-db";
import type { Res } from "@/lib/content-db";

// Every action: requireAdmin() first (actions can be called directly), then Zod; block settings are
// checked against the block's own schema in content-db (images must be our uploads, links must be safe).
const Id = z.number().int().positive();
const done = (r: Res): Res => { if ("ok" in r) revalidatePath("/", "layout"); return r; };
const first = (e: z.ZodError): Res => ({ error: e.issues[0]?.message ?? "Invalid request" });

export async function createBlockAction(type: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.enum(BLOCK_TYPES).safeParse(type);
  return p.success ? done(await db.createBlock(p.data)) : { error: "Choose a block type" };
}
export async function updateBlockAction(id: unknown, input: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.object({ id: Id, i: z.object({ label: z.string().trim().max(60), config: z.unknown() }) }).safeParse({ id, i: input });
  return p.success ? done(await db.updateBlock(p.data.id, p.data.i)) : first(p.error);
}
export async function setBlockActiveAction(id: unknown, active: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.object({ id: Id, active: z.boolean() }).safeParse({ id, active });
  return p.success ? done(await db.setBlockActive(p.data.id, p.data.active)) : first(p.error);
}
export async function deleteBlockAction(id: unknown): Promise<Res> {
  await requireAdmin();
  const p = Id.safeParse(id);
  return p.success ? done(await db.deleteBlock(p.data)) : { error: "Invalid request" };
}
export async function reorderBlocksAction(ids: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.array(Id).max(100).safeParse(ids);
  return p.success ? done(await db.reorderBlocks(p.data)) : { error: "Invalid request" };
}
