import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { category } from "@/db/schema";
import { getT } from "@/i18n/server";
import { searchCards } from "@/lib/catalog";
import { catCrumbs, catOptions } from "@/lib/catalog-admin";
import { parseSearchQuery } from "@/lib/search-core";
import { SKIN_LABEL } from "@/lib/skin-types";
import { ListView } from "../_list/list-view";

// WF 2.5 · product list (?category=slug, plus the same filter / sort as search)
export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const t = await getT();
  const sq = parseSearchQuery(await searchParams);
  const cats = await db.select().from(category).where(eq(category.active, true)).orderBy(asc(category.sort), asc(category.id));
  const cards = await searchCards({ ...sq, q: "" });
  const current = cats.find((c) => c.slug === sq.category);
  const crumbs = [{ label: t("Home"), href: "/" }, { label: t("Shop"), ...(current ? { href: "/products" } : {}) }, ...(current ? catCrumbs(cats, current.id) : [])];
  return <ListView basePath="/products" title={current?.name ?? (sq.skin ? t("{type} skin", { type: t(SKIN_LABEL[sq.skin]) }) : t("All products"))} uppercaseTitle crumbs={crumbs} cards={cards} sq={{ ...sq, q: "" }} cats={catOptions(cats)} />;
}
