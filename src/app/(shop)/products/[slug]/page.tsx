import { getT } from "@/i18n/server";
import { notFound } from "next/navigation";
import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { category, product, productSection, variant } from "@/db/schema";
import { nt } from "@/lib/shop";
import { productCards } from "@/lib/catalog";
import { parseReviewQuery, stars } from "@/lib/review-core";
import { productRating } from "@/lib/review-db";
import { alertedProductIds } from "@/lib/stock-alert";
import { currentUserId } from "@/lib/session";
import { Breadcrumb } from "../../_chrome/breadcrumb";
import { HeartButton } from "../../heart-button";
import { ProductCard } from "../../product-card";
import { SectionBands } from "./bands";
import { BuyBox } from "./buy-box";
import { NotifyMe } from "./notify-me";
import { ProductGallery } from "./product-gallery";
import { Reviews } from "./reviews";
import { TrackView } from "./track-view";

// WF 1.3 · product page
export default async function ProductPage({ params, searchParams }: PageProps<"/products/[slug]">) {
  const t = await getT();
  const { slug } = await params;
  const rq = parseReviewQuery(await searchParams);
  const [p] = await db.select().from(product).where(and(eq(product.slug, slug), eq(product.active, true)));
  if (!p) notFound();
  const variants = await db.select().from(variant).where(and(eq(variant.productId, p.id), eq(variant.active, true))).orderBy(asc(variant.price));
  const uid = await currentUserId();
  const [rating, alerted] = await Promise.all([productRating(p.id), alertedProductIds(uid)]);
  const soldOut = variants.length > 0 && variants.every((v) => v.stock === 0);
  const sections = await db.select().from(productSection).where(eq(productSection.productId, p.id)).orderBy(asc(productSection.sort), asc(productSection.id));

  const [cat] = p.categoryId ? await db.select({ name: category.name, slug: category.slug }).from(category).where(eq(category.id, p.categoryId)) : [];
  const recs = await productCards(p.categoryId ? and(eq(product.categoryId, p.categoryId), ne(product.id, p.id)) : ne(product.id, p.id), { limit: 4 });

  return (
    <main className="mx-auto w-full max-w-5xl lg:max-w-7xl">
      <TrackView productId={p.id} />
      <div className="hidden px-8 pt-6 lg:block"><Breadcrumb items={[{ label: t("Home"), href: "/" }, { label: t("Shop"), href: "/products" }, ...(cat ? [{ label: cat.name, href: `/products?category=${cat.slug}` }] : []), { label: p.name }]} /></div>
      <div className="md:grid md:grid-cols-2 md:gap-10 md:px-5 md:py-8 lg:gap-16 lg:px-8 lg:pt-6 lg:pb-12">
        <ProductGallery images={p.images} alt={p.name} />
        <div className="flex flex-col gap-3.5 px-4 pt-3.5 pb-4 md:px-0 md:pt-0 lg:max-w-xl">
          {cat && <a href={`/products?category=${cat.slug}`} className="hidden w-fit rounded-full bg-[var(--shop-accent)] px-4 py-1.5 text-xs font-semibold text-white lg:block">{cat.name}</a>}
          <div className="mt-1.5 flex items-start gap-3">
            <h1 className="flex-1 text-[22px] leading-[1.3] font-semibold lg:text-4xl">{p.name}</h1>
            <HeartButton productId={p.id} name={p.name} className="!size-[42px] shrink-0 border border-[#ccc] !text-[18px]" />
          </div>
          {rating.count > 0 && <a href="#reviews" className="text-[13px]">{stars(Math.round(rating.avg))} <span className="text-[#444] underline">{rating.avg.toFixed(1)} · {rating.count === 1 ? t("{n} review", { n: 1 }) : t("{n} reviews", { n: rating.count })}</span></a>}
          {p.description && <p className="text-[13px] leading-[1.55] text-[#555]">{p.description}</p>}

          {variants.length === 0
            ? <p className="bg-neutral-100 px-4 py-3 text-sm text-neutral-600">{t("Currently unavailable.")}</p>
            : soldOut
              ? <>
                  <p className="flex items-baseline gap-2.5"><b className="text-[20px]">{nt(variants[0].price)}</b></p>
                  <NotifyMe productId={p.id} slug={p.slug} signedIn={!!uid} subscribed={alerted.includes(p.id)} />
                </>
              : <BuyBox name={p.name} image={p.images[0] ?? null} variants={variants.map(({ id, name, price, compareAtPrice, stock }) => ({ id, name, price, compareAtPrice, stock }))} />}

          <div className="mt-1 flex flex-col">
            {sections.map((sec) => (
              <details key={sec.id} className={`group border-b border-[#ddd] ${sec.kind === "text" ? "" : "lg:hidden"} lg:mb-3 lg:rounded-xl lg:border-0 lg:bg-[var(--shop-card)] lg:px-5`}>
                <summary className="flex h-[52px] cursor-pointer list-none items-center justify-between text-[14px]">
                  {sec.title}<span className="inline-block font-normal transition-transform group-open:rotate-180">⌄</span>
                </summary>
                <div className="flex flex-col gap-1.5 pb-4 text-[13px] leading-[1.55] text-[#333]">
                  {sec.body.split("\n").filter((l) => l.trim()).map((line, i) => <span key={i}>{line}</span>)}
                </div>
              </details>
            ))}
          </div>
        </div>
      </div>
      <SectionBands sections={sections} />
      <Reviews productId={p.id} slug={p.slug} q={rq} />
      {recs.length > 0 && (
        <section>
          <h2 className="px-4 pt-8 pb-4 text-[16px] font-medium lg:flex lg:items-center lg:justify-center lg:gap-4 lg:px-8 lg:pt-4 lg:pb-8 lg:text-[15px] lg:font-semibold lg:tracking-[.16em] lg:uppercase lg:before:h-px lg:before:w-8 lg:before:bg-neutral-400 lg:after:h-px lg:after:w-8 lg:after:bg-neutral-400">{t("You may also like")}</h2>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6 px-4 pb-10 md:grid-cols-4 lg:gap-x-6 lg:px-8 lg:pb-16">{recs.map((c) => <ProductCard key={c.id} p={c} />)}</ul>
        </section>
      )}
    </main>
  );
}
