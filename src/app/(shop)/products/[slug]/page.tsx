import { getT } from "@/i18n/server";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { product, productSection, variant } from "@/db/schema";
import { nt } from "@/lib/shop";
import { parseReviewQuery } from "@/lib/review-core";
import { productRating } from "@/lib/review-db";
import { alertedProductIds } from "@/lib/stock-alert";
import { currentUserId } from "@/lib/session";
import { HeartButton } from "../../heart-button";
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

  return (
    <main className="mx-auto w-full max-w-5xl md:grid md:grid-cols-2 md:gap-10 md:px-5 md:py-8">
      <TrackView productId={p.id} />
      <ProductGallery images={p.images} alt={p.name} />
      <div className="px-5 py-5 md:px-0">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-xl font-semibold">{p.name}</h1>
          <HeartButton productId={p.id} name={p.name} className="shrink-0 border border-neutral-200" />
        </div>
        {rating.count > 0 && <a href="#reviews" className="mt-1 inline-block text-sm">★ {rating.avg.toFixed(1)} · <span className="underline">{rating.count === 1 ? t("{n} review", { n: 1 }) : t("{n} reviews", { n: rating.count })}</span></a>}
        {p.description && <p className="mt-1 text-sm text-neutral-500">{p.description}</p>}

        {variants.length === 0
          ? <p className="mt-5 rounded-lg bg-neutral-100 px-4 py-3 text-sm text-neutral-600">{t("Currently unavailable.")}</p>
          : soldOut
            ? <>
                <p className="mt-4 text-2xl font-semibold">{nt(variants[0].price)}</p>
                <NotifyMe productId={p.id} slug={p.slug} signedIn={!!uid} subscribed={alerted.includes(p.id)} />
              </>
            : <BuyBox variants={variants.map(({ id, name, price, compareAtPrice, stock }) => ({ id, name, price, compareAtPrice, stock }))} />}

        <div className="mt-8 divide-y divide-neutral-200 border-y border-neutral-200">
          {sections.map((sec) => (
            <details key={sec.id} className="group py-3">
              <summary className="flex cursor-pointer list-none justify-between font-medium">
                {sec.title}<span className="transition group-open:rotate-180">⌄</span>
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-neutral-600">
                {sec.body.split("\n").filter((l) => l.trim()).map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </details>
          ))}
        </div>
        <Reviews productId={p.id} slug={p.slug} q={rq} />
      </div>
    </main>
  );
}
