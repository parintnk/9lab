"use client";
import { useT } from "@/i18n/client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { notifyAction } from "./actions";

// WF 2.6 / 1.3: Notify me replaces Add to cart when a product is sold out.
export function NotifyMe({ productId, slug, signedIn, subscribed }: { productId: number; slug: string; signedIn: boolean; subscribed: boolean }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const set = (on: boolean) => start(async () => { setError(""); const r = await notifyAction(productId, on); if (r.error) setError(r.error); });
  const pill = "mt-5 flex h-12 w-full items-center justify-center rounded-full border border-neutral-900 text-sm font-semibold tracking-wide";

  if (!signedIn) return <Link href={`/login?next=/products/${slug}`} className={pill}>{t("NOTIFY ME WHEN IT'S BACK")}</Link>;
  return (
    <div className="mt-5">
      {subscribed ? (
        <>
          <p role="status" className="rounded-lg bg-neutral-100 px-4 py-3 text-sm">{t("We'll mark it Back! in Back in stock when it's available again.")}</p>
          <button type="button" disabled={pending} onClick={() => set(false)} className="mt-2 text-sm underline disabled:opacity-40">{t("Stop notifying me")}</button>
        </>
      ) : (
        <button type="button" disabled={pending} onClick={() => set(true)} className={`${pill} mt-0 disabled:opacity-40`}>{t("NOTIFY ME WHEN IT'S BACK")}</button>
      )}
      {error && <p role="alert" className="mt-1 text-sm text-red-700">{t(error)}</p>}
    </div>
  );
}
