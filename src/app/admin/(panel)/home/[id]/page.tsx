import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { homeBlock, product } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { BLOCK_TYPES, DEFAULT_CONFIG, parseBlock, type BlockType } from "@/lib/content-core";
import { BlockEditor } from "./block-editor";

export default async function EditBlockPage({ params }: PageProps<"/admin/home/[id]">) {
  await requireAdmin();
  const { id: raw } = await params;
  if (!/^\d{1,9}$/.test(raw)) notFound();
  const [row] = await db.select().from(homeBlock).where(eq(homeBlock.id, Number(raw)));
  if (!row || !(BLOCK_TYPES as readonly string[]).includes(row.type)) notFound();
  const type = row.type as BlockType;
  const valid = parseBlock(row);
  const products = await db.select({ id: product.id, name: product.name }).from(product).orderBy(asc(product.name));
  return (
    <BlockEditor
      id={row.id} type={type} label={row.label} active={row.active} products={products}
      config={valid ? valid.config : DEFAULT_CONFIG[type]} broken={!valid}
    />
  );
}
