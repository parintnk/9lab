"use client";
import { useActionState, useState, useTransition } from "react";
import { REVIEW } from "@/lib/review-core";
import { createReviewAction, deleteReviewAction, updateReviewAction, type ReviewState } from "./actions";

// WF 1.3 · Write a review: stars, text, up to 4 photos (uploaded one by one to /api/review-upload).
export function WriteReview({ productId, initial }: { productId: number; initial?: { rating: number; body: string; photos: string[] } }) {
  const [state, action, busy] = useActionState<ReviewState, FormData>(initial ? updateReviewAction : createReviewAction, {});
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [photos, setPhotos] = useState<string[]>(initial?.photos ?? []);
  const [err, setErr] = useState("");
  const [up, setUp] = useState(false);

  async function add(files: FileList | null) {
    setErr("");
    for (const file of Array.from(files ?? []).slice(0, REVIEW.photos - photos.length)) {
      setUp(true);
      const fd = new FormData(); fd.append("file", file);
      const r = await fetch("/api/review-upload", { method: "POST", body: fd }).then((x) => x.json()).catch(() => ({ error: "Upload failed" }));
      setUp(false);
      if (r.url) setPhotos((p) => [...p, r.url]); else setErr(r.error ?? "Upload failed");
    }
  }

  if (state.ok && !initial) return <p role="status" className="rounded-lg bg-neutral-100 px-4 py-3 text-sm">Thank you! Your review is up.</p>;
  return (
    <details className="text-sm">
      <summary className="flex h-10 cursor-pointer list-none items-center justify-center border border-neutral-900 font-medium">{initial ? "Edit your review" : "Write a review"}</summary>
      <form action={action} className="mt-3 flex flex-col gap-3">
        <input type="hidden" name="productId" value={productId} />
        <input type="hidden" name="rating" value={rating} />
        {photos.map((u) => <input key={u} type="hidden" name="photo" value={u} />)}
        <div role="radiogroup" aria-label="Rating" className="flex gap-1 text-2xl">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setRating(n)} className={n <= rating ? "text-neutral-900" : "text-neutral-300"}>★</button>
          ))}
        </div>
        <textarea name="body" defaultValue={initial?.body} required minLength={REVIEW.min} maxLength={REVIEW.max} rows={4} placeholder="Tell others what you think" aria-label="Your review" className="rounded-none border border-neutral-400 px-3 py-2" />
        <div className="flex flex-wrap items-center gap-2">
          {photos.map((u) => (
            <span key={u} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="" className="size-16 rounded object-cover" />
              <button type="button" aria-label="Remove photo" onClick={() => setPhotos((p) => p.filter((x) => x !== u))} className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-neutral-900 text-xs text-white">×</button>
            </span>
          ))}
          {photos.length < REVIEW.photos && (
            <label className="grid size-16 cursor-pointer place-items-center rounded border border-dashed border-neutral-400 text-center text-xs text-neutral-500">
              {up ? "…" : "+ Photo"}
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={up} onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
            </label>
          )}
        </div>
        {(err || state.error) && <p role="alert" className="text-red-700">{err || state.error}</p>}
        <button disabled={busy || up || rating === 0} className="self-start rounded-full bg-neutral-900 px-5 py-2 font-medium text-white disabled:opacity-40">{initial ? "Save changes" : "Submit review"}</button>
      </form>
    </details>
  );
}

export function DeleteReview({ productId }: { productId: number }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className="mt-2 text-sm underline disabled:opacity-40"
      onClick={() => { if (confirm("Delete your review? You can write a new one afterwards.")) start(async () => { await deleteReviewAction(productId); }); }}>
      Delete my review
    </button>
  );
}
