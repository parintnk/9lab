import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { category } from "@/db/schema";
import { getT } from "@/i18n/server";
import { searchCards } from "@/lib/catalog";
import { catOptions } from "@/lib/catalog-admin";
import { parseSearchQuery } from "@/lib/search-core";
import { getSettings } from "@/lib/settings";
import { ListView } from "../_list/list-view";

// WF 2.6 / 2.7 · results + filter / sort. The URL is the state.
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const t = await getT();
  const sq = parseSearchQuery(await searchParams);
  const [cards, cats, { popular }] = await Promise.all([
    searchCards(sq),
    db.select().from(category).where(eq(category.active, true)).orderBy(asc(category.sort), asc(category.id)),
    getSettings(),
  ]);
  return <ListView basePath="/search" title={sq.q ? t("Results for “{q}”", { q: sq.q }) : t("All products")} cards={cards} sq={sq} cats={catOptions(cats)} popular={popular} />;
}
