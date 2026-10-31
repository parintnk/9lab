"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cancelOrder, requestReturn } from "@/lib/order-admin";
import { ORDER_NUMBER } from "@/lib/order-flow";
import { requireUser } from "@/lib/session";

export type ReturnState = { error?: string; ok?: boolean };

// A customer can only ever act on their own order: requestReturn checks the owner inside its transaction.
export async function requestReturnAction(_: ReturnState, form: FormData): Promise<ReturnState> {
  const me = await requireUser("/member/orders");
  const p = z.object({ number: z.string().regex(ORDER_NUMBER), reason: z.string() }).safeParse({ number: form.get("number"), reason: form.get("reason") });
  if (!p.success) return { error: "Invalid request" };
  const r = await requestReturn(me.id, p.data.number, p.data.reason);
  if ("error" in r) return r;
  revalidatePath("/member/orders");
  return { ok: true };
}

// Cancel is for paid, not-yet-shipped orders; cancelOrder re-checks the owner and the status inside its transaction.
export async function cancelOwnOrderAction(number: unknown): Promise<{ error: string } | { ok: true }> {
  const me = await requireUser("/member/orders");
  const p = z.string().regex(ORDER_NUMBER).safeParse(number);
  if (!p.success) return { error: "Invalid request" };
  const r = await cancelOrder(p.data, me.id);
  if ("error" in r) return r;
  revalidatePath("/member/orders");
  return { ok: true };
}
