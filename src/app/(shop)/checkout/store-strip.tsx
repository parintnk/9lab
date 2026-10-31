"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";
import type { Store } from "@/lib/logistics-core";
import { startStoreMap } from "./store-actions";

// Prototype 1.7: "Pickup store: not selected | Choose store →". The shopper picks the store on NewebPay's map and comes back here.
export function StoreStrip({ store, beforeLeave, kind = "checkout", empty }: { store: Store | null; beforeLeave: () => void; kind?: "checkout" | "member"; empty?: string }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    beforeLeave(); // the page is left: keep what was typed
    const { action, fields } = await startStoreMap(kind);
    const f = document.createElement("form"); f.method = "POST"; f.action = action;
    for (const [k, v] of Object.entries(fields)) { const i = document.createElement("input"); i.type = "hidden"; i.name = k; i.value = v; f.appendChild(i); }
    document.body.appendChild(f); f.submit();
  };
  return (
    <div className="flex items-center justify-between gap-3 bg-[#f3f3f3] px-3 py-2.5 text-[13px]">
      <span className="min-w-0 text-[#555]">
        {store ? <><b className="block text-neutral-900">{store.name} #{store.id}</b><span className="block truncate text-[12px]">{store.addr}</span></> : empty ?? t("Pickup store: not selected")}
      </span>
      <button type="button" onClick={go} disabled={busy} className="flex-none font-semibold underline underline-offset-2 disabled:opacity-40">{store ? t("Change store →") : t("Choose store →")}</button>
    </div>
  );
}
