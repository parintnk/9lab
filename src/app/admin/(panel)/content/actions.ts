"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { isSafeLink, LIMITS } from "@/lib/content-core";
import * as db from "@/lib/content-db";
import type { Res } from "@/lib/content-db";
import { saveSetting } from "@/lib/settings-db";

// Every action: requireAdmin() first (actions can be called directly), then Zod, then isSafeLink on every link.
const Id = z.number().int().positive();
const Safe = (what: string) => z.string().trim().refine(isSafeLink, `${what}: use a path like /products or an https:// link`);
const first = (e: z.ZodError): Res => ({ error: e.issues[0]?.message ?? "Invalid request" });
const done = (r: Res): Res => { if ("ok" in r) revalidatePath("/", "layout"); return r; };

export async function saveAnnouncementAction(input: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.array(z.object({
    text: z.string().trim().min(1, "An announcement can't be empty").max(LIMITS.announcementText),
    link: z.string().trim().max(300).transform((s) => s || null).pipe(Safe("Link").nullable()),
  })).max(LIMITS.announcementItems).safeParse(input);
  if (!p.success) return first(p.error);
  await saveSetting("announcement", { items: p.data });
  return { ok: true };
}

export async function savePopupAction(input: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.object({
    enabled: z.boolean(), title: z.string().trim().min(1, "Give the popup a title").max(LIMITS.popupTitle),
    text: z.string().trim().min(1, "Write the popup text").max(LIMITS.popupText), button: z.string().trim().min(1, "Give the button a label").max(LIMITS.popupButton),
    link: Safe("Button link"),
  }).safeParse(input);
  if (!p.success) return first(p.error);
  await saveSetting("popup", p.data);
  return { ok: true };
}

export async function savePopularAction(input: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.array(z.string().trim().min(1).max(LIMITS.popularText)).max(LIMITS.popularItems).safeParse(input);
  if (!p.success) return first(p.error);
  await saveSetting("popular", { items: p.data });
  return { ok: true };
}

export async function saveSocialAction(input: unknown): Promise<Res> {
  await requireAdmin();
  const url = z.string().trim().max(300).refine((s) => s === "" || (isSafeLink(s) && s.startsWith("https://")), "Social links must start with https://");
  const p = z.object({ instagram: url, line: url }).safeParse(input);
  if (!p.success) return first(p.error);
  await saveSetting("social", p.data);
  return { ok: true };
}

const Group = z.enum(db.NAV_GROUPS);
const LinkInput = z.object({ label: z.string().trim().min(1, "Give the link a label").max(LIMITS.label), href: Safe("Link") });

export async function createLinkAction(group: unknown, input: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.object({ g: Group, i: LinkInput }).safeParse({ g: group, i: input });
  return p.success ? done(await db.createLink(p.data.g, p.data.i)) : first(p.error);
}
export async function updateLinkAction(id: unknown, input: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.object({ id: Id, i: LinkInput.extend({ active: z.boolean() }) }).safeParse({ id, i: input });
  return p.success ? done(await db.updateLink(p.data.id, p.data.i)) : first(p.error);
}
export async function deleteLinkAction(id: unknown): Promise<Res> {
  await requireAdmin();
  const p = Id.safeParse(id);
  return p.success ? done(await db.deleteLink(p.data)) : { error: "Invalid request" };
}
export async function reorderLinksAction(group: unknown, ids: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.object({ g: Group, ids: z.array(Id).max(50) }).safeParse({ g: group, ids });
  return p.success ? done(await db.reorderLinks(p.data.g, p.data.ids)) : first(p.error);
}
