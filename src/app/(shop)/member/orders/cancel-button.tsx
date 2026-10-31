"use client";
import { useT } from "@/i18n/client";
import { useState, useTransition } from "react";
import { cancelOwnOrderAction } from "./actions";

export function CancelButton({ number }: { number: string }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="mt-3 text-sm">
      <button type="button" disabled={pending} className="font-medium underline disabled:opacity-40"
        onClick={() => {
          if (!confirm(t("Cancel this order? Your refund is processed by hand and may take a few days."))) return;
          setError("");
          start(async () => { const r = await cancelOwnOrderAction(number); if ("error" in r) setError(r.error); });
        }}>
        {t("Cancel order")}
      </button>
      {error && <p role="alert" className="mt-1 text-red-700">{t(error)}</p>}
    </div>
  );
}
