import { asc, sql } from "drizzle-orm";
import { db } from "@/db";
import { category, product } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { categoryTree, descendantIds } from "@/lib/catalog-admin";
import { CategoriesManager } from "./categories-manager";

export default async function CategoriesPage() {
  await requireAdmin();
  const cats = await db.select().from(category).orderBy(asc(category.sort), asc(category.id));
  const counts = new Map((await db.select({ id: product.categoryId, n: sql<number>`count(*)::int` }).from(product).groupBy(product.categoryId)).map((r) => [r.id, r.n]));

  const rows = categoryTree(cats).map((c) => ({
    id: c.id, name: c.name, slug: c.slug, parentId: c.parentId, sort: c.sort, active: c.active, depth: c.depth,
    products: counts.get(c.id) ?? 0,
    children: descendantIds(cats, c.id).length,
    below: descendantIds(cats, c.id), // can't become its own parent
  }));
  return <CategoriesManager rows={rows} />;
}
