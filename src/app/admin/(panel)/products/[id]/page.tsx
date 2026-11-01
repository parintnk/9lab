import { asc, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { category, orderItem, product, productSection, variant } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { categoryTree } from "@/lib/catalog-admin";
import type { SkinType } from "@/lib/skin-types";
import { BasicsCard } from "./basics-card";
import { ImagesCard } from "./images-card";
import { SectionsCard } from "./sections-card";
import { VariantsCard } from "./variants-card";

export default async function ProductEditPage({ params }: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const { id: raw } = await params;
  if (!/^\d{1,9}$/.test(raw)) notFound();
  const id = Number(raw);
  const [p] = await db.select().from(product).where(eq(product.id, id));
  if (!p) notFound();

  const [cats, variants, sections] = await Promise.all([
    db.select().from(category).orderBy(asc(category.sort), asc(category.id)),
    db.select().from(variant).where(eq(variant.productId, id)).orderBy(asc(variant.id)),
    db.select().from(productSection).where(eq(productSection.productId, id)).orderBy(asc(productSection.sort), asc(productSection.id)),
  ]);
  const ordered = variants.length
    ? new Set((await db.selectDistinct({ v: orderItem.variantId }).from(orderItem).where(inArray(orderItem.variantId, variants.map((v) => v.id)))).map((r) => r.v))
    : new Set<number | null>();

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">{p.name}</h1>
        <p className="text-sm text-muted-foreground">Each card below saves on its own.</p>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="">
      <BasicsCard
        p={{ id: p.id, name: p.name, slug: p.slug, description: p.description ?? "", categoryId: p.categoryId, skinTypes: p.skinTypes as SkinType[], active: p.active }}
        categories={categoryTree(cats).map((c) => ({ id: c.id, name: c.name, depth: c.depth }))}
        activeOptions={variants.filter((v) => v.active).length} hasOrders={variants.some((v) => ordered.has(v.id))}
      />
        </div>
        <div className="">
      <ImagesCard productId={p.id} name={p.name} images={p.images} />
        </div>
        <div className="lg:col-span-2">
      <VariantsCard productId={p.id} variants={variants.map((v) => ({ id: v.id, name: v.name, price: v.price, compareAtPrice: v.compareAtPrice, stock: v.stock, active: v.active, ordered: ordered.has(v.id) }))} />
        </div>
        <div className="lg:col-span-2">
      <SectionsCard productId={p.id} sections={sections.map((s) => ({ id: s.id, title: s.title, body: s.body, kind: s.kind }))} />
        </div>
      </div>
    </div>
  );
}
