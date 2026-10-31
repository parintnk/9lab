import { and, asc, eq, inArray, max, ne } from "drizzle-orm";
import { db } from "@/db";
import { homeBlock, navLink, page, product } from "@/db/schema";
import { isReorder } from "./catalog-admin";
import { BlockSchemas, BLOCK_TYPES, DEFAULT_CONFIG, type BlockType } from "./content-core";

// Back-office content operations (links now; pages and home blocks join in later steps). NOT server actions:
// the actions under admin/(panel) call these after requireAdmin() + Zod.
export type Res = { ok: true; id?: number } | { error: string };

export const NAV_GROUPS = ["member_menu", "footer"] as const;
export type NavGroup = (typeof NAV_GROUPS)[number];

export async function createLink(group: NavGroup, i: { label: string; href: string }): Promise<Res> {
  const [{ top }] = await db.select({ top: max(navLink.sort) }).from(navLink).where(eq(navLink.navGroup, group));
  const [row] = await db.insert(navLink).values({ navGroup: group, ...i, sort: (top ?? -1) + 1 }).returning({ id: navLink.id });
  return { ok: true, id: row.id };
}

export async function updateLink(id: number, i: { label: string; href: string; active: boolean }): Promise<Res> {
  const r = await db.update(navLink).set(i).where(eq(navLink.id, id)).returning({ id: navLink.id });
  return r.length ? { ok: true } : { error: "Link not found" };
}

export async function deleteLink(id: number): Promise<Res> {
  await db.delete(navLink).where(eq(navLink.id, id));
  return { ok: true };
}

/** New order of one menu's links (ids, top to bottom). Must be exactly that menu's current links. */
export async function reorderLinks(group: NavGroup, ids: number[]): Promise<Res> {
  return db.transaction(async (tx) => {
    const cur = await tx.select({ id: navLink.id }).from(navLink).where(and(eq(navLink.navGroup, group))).orderBy(asc(navLink.sort)).for("update");
    if (!isReorder(cur.map((c) => c.id), ids)) return { error: "The menu changed in the meantime. Reload the page and try again." };
    for (const [i, id] of ids.entries()) await tx.update(navLink).set({ sort: i }).where(eq(navLink.id, id));
    return { ok: true } as const;
  });
}


/* ── content pages ──────────────────────────────────────────────────────────────────────────────── */
export type PageInput = { slug: string; title: string; body: string; active: boolean };

const slugTaken = async (slug: string, exceptId?: number) => {
  const rows = await db.select({ id: page.id }).from(page).where(exceptId ? and(eq(page.slug, slug), ne(page.id, exceptId)) : eq(page.slug, slug));
  return rows.length > 0;
};

export async function createPage(i: PageInput): Promise<Res> {
  if (await slugTaken(i.slug)) return { error: "Another page already uses that slug" };
  const [row] = await db.insert(page).values(i).returning({ id: page.id });
  return { ok: true, id: row.id };
}

export async function updatePage(id: number, i: PageInput): Promise<Res> {
  if (await slugTaken(i.slug, id)) return { error: "Another page already uses that slug" };
  const r = await db.update(page).set({ ...i, updatedAt: new Date() }).where(eq(page.id, id)).returning({ id: page.id });
  return r.length ? { ok: true } : { error: "Page not found" };
}

export async function deletePage(id: number): Promise<Res> {
  await db.delete(page).where(eq(page.id, id)); // a footer link that pointed here simply stops showing (visibleLinks)
  return { ok: true };
}

/* ── home page blocks ───────────────────────────────────────────────────────────────────────────── */
export async function createBlock(type: BlockType): Promise<Res> {
  const [{ top }] = await db.select({ top: max(homeBlock.sort) }).from(homeBlock);
  const [row] = await db.insert(homeBlock).values({ type, label: "", config: DEFAULT_CONFIG[type], sort: (top ?? -1) + 1, active: false }).returning({ id: homeBlock.id }); // starts hidden: an empty block shouldn't go live
  return { ok: true, id: row.id };
}

/** Save a block's settings. They are checked against the block's OWN type, so a block can't be turned into another kind. */
export async function updateBlock(id: number, i: { label: string; config: unknown }): Promise<Res> {
  const [cur] = await db.select({ type: homeBlock.type }).from(homeBlock).where(eq(homeBlock.id, id));
  if (!cur || !(BLOCK_TYPES as readonly string[]).includes(cur.type)) return { error: "Block not found" };
  const parsed = BlockSchemas[cur.type as BlockType].safeParse(i.config);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "These settings aren't valid" };
  const picked = (parsed.data as { productIds?: number[] }).productIds;
  if (picked?.length) {
    const found = await db.select({ id: product.id }).from(product).where(inArray(product.id, picked));
    if (found.length !== new Set(picked).size) return { error: "One of the chosen products no longer exists. Remove it and save again." };
  }
  await db.update(homeBlock).set({ label: i.label, config: parsed.data }).where(eq(homeBlock.id, id));
  return { ok: true };
}

export async function setBlockActive(id: number, active: boolean): Promise<Res> {
  const r = await db.update(homeBlock).set({ active }).where(eq(homeBlock.id, id)).returning({ id: homeBlock.id });
  return r.length ? { ok: true } : { error: "Block not found" };
}

export async function deleteBlock(id: number): Promise<Res> {
  await db.delete(homeBlock).where(eq(homeBlock.id, id));
  return { ok: true };
}

/** New top-to-bottom order of the home page blocks (ids). Must be exactly the current blocks. */
export async function reorderBlocks(ids: number[]): Promise<Res> {
  return db.transaction(async (tx) => {
    const cur = await tx.select({ id: homeBlock.id }).from(homeBlock).for("update");
    if (!isReorder(cur.map((c) => c.id), ids)) return { error: "The home page changed in the meantime. Reload the page and try again." };
    for (const [i, id] of ids.entries()) await tx.update(homeBlock).set({ sort: i }).where(eq(homeBlock.id, id));
    return { ok: true } as const;
  });
}
