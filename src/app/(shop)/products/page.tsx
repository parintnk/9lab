import { getT } from "@/i18n/server";
import Link from "next/link";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { category, product } from "@/db/schema";
import { productCards } from "@/lib/catalog";
import { descendantIds } from "@/lib/catalog-admin";
import { ProductCard } from "../product-card";

// WF 2.5 · product list (optionally ?category=slug)
export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const t = await getT();
  const slug = (await searchParams).category;
  const cats = await db.select().from(category).where(eq(category.active, true)).orderBy(asc(category.sort), asc(category.id));
  const current = cats.find((c) => c.slug === slug);

  // A parent shows its sub-categories' products too. The second chip row lists the current category's children
  // (or, when it has none, its siblings), so shoppers can narrow down and step back out.
  const ids = current ? [current.id, ...descendantIds(cats, current.id)] : null;
  const cards = await productCards(ids ? inArray(product.categoryId, ids) : undefined);
  const top = cats.filter((c) => c.parentId === null);
  const children = current ? cats.filter((c) => c.parentId === current.id) : [];
  const sub = children.length ? children : current?.parentId ? cats.filter((c) => c.parentId === current.parentId) : [];

  const chip = (c: { slug: string | undefined; name: string }, on: boolean) => (
    <Link key={c.name} href={c.slug ? `/products?category=${c.slug}` : "/products"}
      className={`shrink-0 rounded-full border px-3.5 py-1.5 ${on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"}`}>
      {c.name}
    </Link>
  );
  // the highlighted top-level chip is the current category's root
  const root = current ? (cats.find((c) => c.id === current.parentId) ?? current) : null;

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-6">
      <h1 className="text-center text-[15px] font-semibold tracking-[.16em] uppercase">{current?.name ?? t("All products")}</h1>
      <p className="mt-1 text-center font-mono text-[10px] tracking-[.06em] text-neutral-500 uppercase">{t("{n} products", { n: cards.length })}</p>

      <nav className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 text-[13px]">
        {[{ slug: undefined, name: t("All") }, ...top].map((c) => chip(c, c.slug === (root?.slug ?? undefined)))}
      </nav>
      {sub.length > 0 && (
        <nav aria-label={t("Sub-categories")} className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 text-sm">
          {sub.map((c) => chip(c, c.slug === current?.slug))}
        </nav>
      )}

      <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4">
        {cards.map((p) => <ProductCard key={p.id} p={p} />)}
      </ul>
    </main>
  );
}
