"use client";
import { useT } from "@/i18n/client";
import { useState } from "react";
import Link from "next/link";
import type { useCoupon } from "../use-coupon";

// WF 1.5 item 4: Discount code + Apply. Used in the cart; checkout only shows the result.
export function CouponBox({ c }: { c: ReturnType<typeof useCoupon> }) {
  const t = useT();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const message = err ?? c.error;
  // not a <form>: checkout renders this inside its own form
  const submit = async () => {
    if (!text.trim() || busy) return;
    setBusy(true); setErr(null);
    const r = await c.apply(text);
    setBusy(false);
    if ("error" in r) setErr(r.error); else setText("");
  };

  return (
    <div className="mt-4">
      {c.ok ? (
        <p className="flex items-center justify-between rounded-lg bg-neutral-100 px-3 py-2.5 text-sm text-neutral-800">
          <span>✓ {c.ok.title} <b className="font-semibold">{c.code}</b></span>
          <button type="button" onClick={c.clear} className="underline">{t("Remove")}</button>
        </p>
      ) : (
        <div className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } }} maxLength={40} placeholder={t("Discount code")} aria-label={t("Discount code")}
            className="min-w-0 flex-1 rounded-none border border-neutral-400 px-3 py-2.5 text-sm uppercase outline-none focus:border-neutral-900 placeholder:normal-case" />
          <button type="button" onClick={submit} disabled={busy || !text.trim()} className="rounded-lg border border-neutral-900 px-4 text-sm font-medium disabled:opacity-40">{t("Apply")}</button>
        </div>
      )}
      {message && (
        <p role="alert" className="mt-1.5 text-sm text-red-600">
          {t(message)}{message.startsWith("Sign in") && <> · <Link href="/login?next=/cart" className="underline">{t("Sign in")}</Link></>}
        </p>
      )}
      {c.code && c.error && <button type="button" onClick={c.clear} className="mt-1 text-xs text-neutral-500 underline">{t("Remove coupon")}</button>}
    </div>
  );
}
