import { asc } from "drizzle-orm";
import { db } from "@/db";
import { homeBlock } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { parseBlock, type Block } from "@/lib/content-core";
import { BlocksManager } from "./blocks-manager";

const summary = (b: Block): string => {
  switch (b.type) {
    case "slides": return `${b.config.items.length} slide${b.config.items.length === 1 ? "" : "s"}`;
    case "tiles": return `${b.config.items.length} tile${b.config.items.length === 1 ? "" : "s"}, ${b.config.columns} columns`;
    case "products": return b.config.mode === "newest" ? `Newest ${b.config.limit} products` : `${b.config.productIds.length} chosen products`;
    case "feature": return b.config.title;
    case "categories": return b.config.title;
    case "trust": return `${b.config.items.length} point${b.config.items.length === 1 ? "" : "s"}`;
  }
};

export default async function HomeAdminPage() {
  await requireAdmin();
  const rows = await db.select().from(homeBlock).orderBy(asc(homeBlock.sort), asc(homeBlock.id));
  return (
    <BlocksManager rows={rows.map((r) => {
      const b = parseBlock(r);
      return { id: r.id, type: r.type, label: r.label, active: r.active, summary: b ? summary(b) : null }; // null = broken settings (the home page skips it)
    })} />
  );
}
