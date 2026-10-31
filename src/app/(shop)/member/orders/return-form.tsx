"use client";
import { useT } from "@/i18n/client";
import { useActionState } from "react";
import { RETURN_REASON } from "@/lib/order-flow";
import { requestReturnAction, type ReturnState } from "./actions";

export function ReturnForm({ number }: { number: string }) {
  const t = useT();
  const [state, action, busy] = useActionState<ReturnState, FormData>(requestReturnAction, {});
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-medium underline">{t("Request a return")}</summary>
      <form action={action} className="mt-2 flex flex-col gap-2">
        <input type="hidden" name="number" value={number} />
        <label htmlFor={`reason-${number}`} className="text-neutral-600">{t("Why do you want to return it?")}</label>
        <textarea id={`reason-${number}`} name="reason" required minLength={RETURN_REASON.min} maxLength={RETURN_REASON.max} rows={3} className="rounded-none border border-neutral-400 px-3 py-2" />
        {state.error && <p role="alert" className="text-red-700">{t(state.error)}</p>}
        <button disabled={busy} className="self-start rounded-full bg-neutral-900 px-5 py-2 font-medium text-white disabled:opacity-40">{t("Send request")}</button>
      </form>
    </details>
  );
}
