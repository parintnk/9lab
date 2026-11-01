import { getT } from "@/i18n/server";
import Link from "next/link";
import { listReviews, myReview, productRating, reviewAccess } from "@/lib/review-db";
import { stars, type ReviewQuery, REVIEW } from "@/lib/review-core";
import { currentUserId } from "@/lib/session";
import { ReviewFilter } from "./review-filter";
import { DeleteReview, WriteReview } from "./write-review";

const date = (d: Date) => new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 10); // Taipei

// WF 1.3 · reviews. Filter and "View more" are plain GET links/forms: the URL is the state.
export async function Reviews({ productId, slug, q }: { productId: number; slug: string; q: ReviewQuery }) {
  const t = await getT();
  const uid = await currentUserId();
  const [summary, { rows, total }, access, mine] = await Promise.all([productRating(productId), listReviews(productId, q), reviewAccess(uid, productId), myReview(uid, productId)]);
  const more = `/products/${slug}?${new URLSearchParams({ ...(q.stars ? { stars: String(q.stars) } : {}), ...(q.photos ? { photos: "1" } : {}), rsort: q.sort, n: String(q.n + REVIEW.page) })}#reviews`;

  return (
    <section id="reviews" className="flex scroll-mt-20 flex-col gap-3.5 border-t-8 border-[#f2f2f2] px-4 py-7 lg:border-t-0 lg:mx-auto lg:w-full lg:max-w-4xl lg:px-8 lg:py-12">
      <h2 className="sr-only">{t("Reviews")}</h2>
      <div className="flex flex-col items-center gap-0.5">
        <b className="text-[40px] leading-none">{summary.count ? summary.avg.toFixed(1) : "–"}</b>
        <span className="text-[14px]">{stars(Math.round(summary.avg))}</span>
        <span className="text-[12px] text-[#666]">{summary.count === 1 ? t("{n} review", { n: 1 }) : t("{n} reviews", { n: summary.count })}</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {access === "ok" && <WriteReview productId={productId} />}
        {access === "done" && mine && <WriteReview productId={productId} initial={mine} />}
        {access === "login" && <Link href={`/login?next=/products/${slug}`} className="grid h-10 flex-1 place-items-center border border-neutral-900 text-[13px] font-medium hover:bg-neutral-900 hover:text-white">{t("Sign in to write a review")}</Link>}
        {access === "not_bought" && <p className="flex h-10 min-w-0 flex-1 items-center text-[12px] text-neutral-500">{t("Only customers who bought this can write a review.")}</p>}
        {summary.count > 0 && <ReviewFilter slug={slug} q={q} />}
      </div>
      {access === "done" && mine && <DeleteReview productId={productId} />}

      <ul>
        {rows.map((r) => (
          <li key={r.id} className="flex flex-col gap-1.5 border-b border-[#eee] py-3.5">
            <div className="flex justify-between text-[12px]"><span aria-label={r.rating === 1 ? t("1 star") : t("{n} stars", { n: r.rating })}>{stars(r.rating)}</span><span className="text-[#888]">{date(r.createdAt)}</span></div>
            <b className="text-[13px]">{r.name} ✓</b>
            <p className="text-[13px] leading-[1.55] whitespace-pre-line text-[#333]">{r.body}</p>
            {r.photos.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {r.photos.map((u) => <a key={u} href={u} target="_blank" rel="noopener">
{/* eslint-disable-next-line @next/next/no-img-element */}
<img src={u} alt={t("Review photo")} className="size-16 object-cover" /></a>)}
              </div>
            )}
          </li>
        ))}
      </ul>
      {summary.count > 0 && rows.length === 0 && <p className="text-sm text-neutral-500">{t("No reviews match this filter.")}</p>}
      {total > rows.length && <Link href={more} scroll={false} className="grid h-10 place-items-center border border-neutral-900 text-[13px]">{t("View more reviews")}</Link>}
    </section>
  );
}
