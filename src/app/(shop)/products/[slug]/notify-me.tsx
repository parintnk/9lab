"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { notifyAction } from "./actions";

// WF 2.6 / 1.3: Notify me replaces Add to cart when a product is sold out.
export function NotifyMe({ productId, slug, signedIn, subscribed }: { productId: number; slug: string; signedIn: boolean; subscribed: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const set = (on: boolean) => start(async () => { setError(""); const r = await notifyAction(productId, on); if (r.error) setError(r.error); });
  const pill = "mt-5 flex h-12 w-full items-center justify-center rounded-full border border-neutral-900 text-sm font-semibold tracking-wide";

  if (!signedIn) return <Link href={`/login?next=/products/${slug}`} className={pill}>NOTIFY ME WHEN IT&apos;S BACK</Link>;
  return (
    <div className="mt-5">
      {subscribed ? (
        <>
          <p role="status" className="rounded-lg bg-neutral-100 px-4 py-3 text-sm">We&apos;ll mark it <b>Back!</b> in <Link href="/member/back-in-stock" className="underline">Back in stock</Link> when it&apos;s available again.</p>
          <button type="button" disabled={pending} onClick={() => set(false)} className="mt-2 text-sm underline disabled:opacity-40">Stop notifying me</button>
        </>
      ) : (
        <button type="button" disabled={pending} onClick={() => set(true)} className={`${pill} mt-0 disabled:opacity-40`}>NOTIFY ME WHEN IT&apos;S BACK</button>
      )}
      {error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}
