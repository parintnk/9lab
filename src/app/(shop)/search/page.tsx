import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { category } from "@/db/schema";
import { searchCards } from "@/lib/catalog";
import { parseSearchQuery, SORT_LABEL, SORTS } from "@/lib/search-core";
import { getSettings } from "@/lib/settings";
import { ProductCard } from "../product-card";

// WF 2.6 / 2.7 · results + filter / sort. The filter bar is a plain GET form: the URL is the state.
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const sq = parseSearchQuery(await searchParams);
  const [cards, cats, { popular }] = await Promise.all([
    searchCards(sq),
    db.select().from(category).where(eq(category.active, true)).orderBy(asc(category.sort), asc(category.id)),
    getSettings(),
  ]);
  const top = cats.filter((c) => c.parentId === null);
  const href = (cat: string | null) => {
    const p = new URLSearchParams();
    if (sq.q) p.set("q", sq.q);
    if (cat) p.set("category", cat);
    return `/search?${p}`;
  };
  const filtered = sq.category || sq.min !== null || sq.max !== null || sq.inStock;
  const field = "h-9 rounded border border-neutral-300 px-2 text-sm";

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-6">
      <h1 className="text-center text-[15px] font-semibold tracking-[.16em] uppercase">{sq.q ? <>Results for “{sq.q}”</> : "All products"}</h1>
      <p className="mt-1 text-center font-mono text-[10px] tracking-[.06em] text-neutral-500 uppercase">{cards.length} {cards.length === 1 ? "result" : "results"}</p>

      <nav className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 text-sm">
        {[{ slug: null, name: "All" }, ...top].map((c) => (
          <Link key={c.name} href={href(c.slug)} className={`shrink-0 rounded-full border px-3 py-1.5 ${c.slug === sq.category ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"}`}>{c.name}</Link>
        ))}
      </nav>

      <form method="get" action="/search" className="mt-3 flex flex-wrap items-end gap-3 text-sm">
        <input type="hidden" name="q" value={sq.q} />
        {sq.category && <input type="hidden" name="category" value={sq.category} />}
        <label className="flex flex-col gap-1">Min NT$<input name="min" inputMode="numeric" defaultValue={sq.min ?? ""} className={`${field} w-24`} /></label>
        <label className="flex flex-col gap-1">Max NT$<input name="max" inputMode="numeric" defaultValue={sq.max ?? ""} className={`${field} w-24`} /></label>
        <label className="flex h-9 items-center gap-2"><input type="checkbox" name="stock" value="1" defaultChecked={sq.inStock} />In stock only</label>
        <label className="flex flex-col gap-1">Sort
          <select name="sort" defaultValue={sq.sort} className={field}>{SORTS.map((s) => <option key={s} value={s}>{SORT_LABEL[s]}</option>)}</select>
        </label>
        <button className="h-9 rounded bg-neutral-900 px-4 text-white">Apply</button>
        {filtered && <Link href={href(null)} className="h-9 content-center underline">Clear filters</Link>}
      </form>

      {cards.length > 0 ? (
        <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4">
          {cards.map((p) => <ProductCard key={p.id} p={p} />)}
        </ul>
      ) : (
        <section className="mt-10 text-center">
          <p className="font-medium">No results{sq.q ? <> for “{sq.q}”</> : ""}</p>
          <p className="mt-1 text-sm text-neutral-500">Check the spelling, try a shorter word{filtered ? ", or clear the filters" : ""}.</p>
          {popular.length > 0 && (
            <ul className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
              {popular.map((p) => <li key={p}><Link href={`/search?q=${encodeURIComponent(p)}`} className="rounded-full border border-neutral-300 px-3 py-1.5">{p}</Link></li>)}
            </ul>
          )}
          <Link href="/products" className="mt-5 inline-block text-sm underline">Browse all products</Link>
        </section>
      )}
    </main>
  );
}
