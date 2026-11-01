import Link from "next/link";
import { getT } from "@/i18n/server";
import type { Card } from "@/lib/catalog";
import type { SearchQuery } from "@/lib/search-core";
import { Breadcrumb } from "../_chrome/breadcrumb";
import { ProductCard } from "../product-card";
import { FilterForm, FilterSortBar, type CatOption } from "./filter-sort-bar";

// Prototype 2.5 / 2.6: [breadcrumb] · centred title + count · Filter | Sort bar · 2-column grid. Shared by /products and /search.
export async function ListView({ basePath, title, crumbs, uppercaseTitle, cards, sq, cats, popular }: {
  basePath: string; title: string; crumbs?: { label: string; href?: string }[]; uppercaseTitle?: boolean;
  cards: Card[]; sq: SearchQuery; cats: CatOption[]; popular?: string[];
}) {
  const t = await getT();
  return (
    <main className="mx-auto w-full max-w-5xl px-5 pt-3 pb-6 lg:max-w-7xl lg:px-8">
      {crumbs && <Breadcrumb items={crumbs} />}
      <h1 className={`mt-4 text-center font-bold ${uppercaseTitle ? "text-[20px] tracking-[.14em] uppercase" : "text-[18px]"}`}>{title}</h1>
      <p className="mt-1 text-center text-[12px] text-neutral-500">{cards.length === 1 ? t("{n} result", { n: 1 }) : basePath === "/search" ? t("{n} results", { n: cards.length }) : t("{n} products", { n: cards.length })}</p>
      <div className="-mx-5 lg:mx-0"><FilterSortBar basePath={basePath} sq={sq} cats={cats} /></div>
      <div className="lg:flex lg:items-start lg:gap-10">
      <aside className="sticky top-20 hidden w-60 flex-none lg:block"><FilterForm basePath={basePath} sq={sq} cats={cats} className="pt-1" /></aside>
      <div className="min-w-0 flex-1">
      {cards.length > 0 ? (
        <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 lg:gap-x-5">
          {cards.map((p) => <ProductCard key={p.id} p={p} />)}
        </ul>
      ) : (
        <section className="mt-10 text-center">
          <p className="font-medium">{sq.q ? t("No results for “{q}”", { q: sq.q }) : t("No results")}</p>
          <p className="mt-1 text-sm text-neutral-500">{sq.category || sq.skin || sq.min !== null || sq.max !== null || sq.inStock ? t("Check the spelling, try a shorter word, or clear the filters.") : t("Check the spelling, try a shorter word.")}</p>
          {popular && popular.length > 0 && (
            <ul className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
              {popular.map((p) => <li key={p}><Link href={`/search?q=${encodeURIComponent(p)}`} className="rounded-full border border-neutral-300 px-3 py-1.5">{p}</Link></li>)}
            </ul>
          )}
          <Link href="/products" className="mt-5 inline-block text-sm underline">{t("Browse all products")}</Link>
        </section>
      )}
      </div>
      </div>
    </main>
  );
}
