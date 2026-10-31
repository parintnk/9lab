import { getT } from "@/i18n/server";
import Link from "next/link";
import { listReviews, myReview, productRating, reviewAccess } from "@/lib/review-db";
import { stars, type ReviewQuery, REVIEW } from "@/lib/review-core";
import { currentUserId } from "@/lib/session";
import { DeleteReview, WriteReview } from "./write-review";

const date = (d: Date) => new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 10); // Taipei

// WF 1.3 · reviews. Filter and "View more" are plain GET links/forms: the URL is the state.
export async function Reviews({ productId, slug, q }: { productId: number; slug: string; q: ReviewQuery }) {
  const t = await getT();
  const uid = await currentUserId();
  const [summary, { rows, total }, access, mine] = await Promise.all([productRating(productId), listReviews(productId, q), reviewAccess(uid, productId), myReview(uid, productId)]);
  const more = `/products/${slug}?${new URLSearchParams({ ...(q.stars ? { stars: String(q.stars) } : {}), ...(q.photos ? { photos: "1" } : {}), rsort: q.sort, n: String(q.n + REVIEW.page) })}#reviews`;
  const field = "h-9 rounded border border-neutral-300 px-2 text-sm";

  return (
    <section id="reviews" className="mt-8 scroll-mt-20">
      <h2 className="text-center text-[15px] font-semibold tracking-[.16em] uppercase">{t("Reviews")}</h2>
      <div className="mt-3 flex items-center gap-4">
        <div className="flex flex-col items-center">
          <b className="text-4xl leading-none">{summary.count ? summary.avg.toFixed(1) : "–"}</b>
          <span className="text-sm">{stars(Math.round(summary.avg))}</span>
          <span className="text-xs text-neutral-500">{summary.count === 1 ? t("{n} review", { n: 1 }) : t("{n} reviews", { n: summary.count })}</span>
        </div>
        <div className="flex-1 text-sm">
          {access === "ok" && <WriteReview productId={productId} />}
          {access === "login" && <Link href={`/login?next=/products/${slug}`} className="underline">{t("Sign in to write a review")}</Link>}
          {access === "not_bought" && <p className="text-neutral-500">{t("Only customers who bought this can write a review.")}</p>}
          {access === "done" && mine && <><WriteReview productId={productId} initial={mine} /><DeleteReview productId={productId} /></>}
        </div>
      </div>

      {summary.count > 0 && (
        <form method="get" action={`/products/${slug}#reviews`} className="mt-4 flex flex-wrap items-end gap-3 text-sm">
          <label className="flex flex-col gap-1">{t("Stars")}
            <select name="stars" defaultValue={q.stars ?? ""} className={field}><option value="">{t("All")}</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}</select>
          </label>
          <label className="flex flex-col gap-1">{t("Sort")}
            <select name="rsort" defaultValue={q.sort} className={field}><option value="latest">{t("Latest")}</option><option value="top">{t("Highest rated")}</option></select>
          </label>
          <label className="flex h-9 items-center gap-2"><input type="checkbox" name="photos" value="1" defaultChecked={q.photos} />{t("With photos")}</label>
          <button className="h-9 rounded bg-neutral-900 px-4 text-white">{t("Filter")}</button>
        </form>
      )}

      <ul className="mt-4 divide-y divide-neutral-200">
        {rows.map((r) => (
          <li key={r.id} className="py-4 text-sm">
            <div className="flex items-center justify-between"><span aria-label={r.rating === 1 ? t("1 star") : t("{n} stars", { n: r.rating })}>{stars(r.rating)}</span><span className="text-xs text-neutral-500">{date(r.createdAt)}</span></div>
            <p className="mt-1 text-neutral-500">{r.name}</p>
            <p className="mt-1 whitespace-pre-line">{r.body}</p>
            {r.photos.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {r.photos.map((u) => <a key={u} href={u} target="_blank" rel="noopener">
{/* eslint-disable-next-line @next/next/no-img-element */}
<img src={u} alt={t("Review photo")} className="size-20 rounded object-cover" /></a>)}
              </div>
            )}
          </li>
        ))}
      </ul>
      {summary.count > 0 && rows.length === 0 && <p className="mt-4 text-sm text-neutral-500">{t("No reviews match this filter.")}</p>}
      {total > rows.length && <Link href={more} scroll={false} className="mt-2 flex h-10 items-center justify-center border border-neutral-900 text-sm">{t("View more reviews")}</Link>}
    </section>
  );
}
