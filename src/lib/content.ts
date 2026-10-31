import { and, asc, eq, inArray, sum } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { navLink, page, pointsLedger } from "@/db/schema";
import { visibleLinks } from "./content-core";

export type NavItem = { id: number; label: string; href: string };

/** Footer + member-menu links for the storefront. Links to content pages that aren't switched on are left out (they'd 404). */
export const getChrome = cache(async () => {
  const [links, pages] = await Promise.all([
    db.select().from(navLink).where(eq(navLink.active, true)).orderBy(asc(navLink.sort), asc(navLink.id)),
    db.select({ slug: page.slug }).from(page).where(eq(page.active, true)),
  ]);
  const live = new Set(pages.map((p) => p.slug));
  const pick = (group: string): NavItem[] => visibleLinks(links.filter((l) => l.navGroup === group), live).map(({ id, label, href }) => ({ id, label, href }));
  return { footer: pick("footer"), member: pick("member_menu") };
});

export async function pointsOf(userId: string): Promise<number> {
  const [{ n }] = await db.select({ n: sum(pointsLedger.delta).mapWith(Number) }).from(pointsLedger).where(and(eq(pointsLedger.userId, userId)));
  return n ?? 0;
}

/** Which legal pages are switched on, so sign-up/checkout only link to pages that exist. */
export async function liveLegal(): Promise<{ terms: boolean; privacy: boolean }> {
  const rows = await db.select({ slug: page.slug }).from(page).where(and(eq(page.active, true), inArray(page.slug, ["terms-of-service", "privacy-policy"])));
  const s = new Set(rows.map((r) => r.slug));
  return { terms: s.has("terms-of-service"), privacy: s.has("privacy-policy") };
}
