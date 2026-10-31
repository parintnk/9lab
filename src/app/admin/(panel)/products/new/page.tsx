import { asc } from "drizzle-orm";
import { db } from "@/db";
import { category } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { categoryTree } from "@/lib/catalog-admin";
import { NewProductForm } from "./new-product-form";

export default async function NewProductPage() {
  await requireAdmin();
  const cats = await db.select().from(category).orderBy(asc(category.sort), asc(category.id));
  return <NewProductForm categories={categoryTree(cats).map((c) => ({ id: c.id, name: c.name, depth: c.depth }))} />;
}
