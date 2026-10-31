"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { cancelOrder, decideReturn, markRefundDone, moveOrder, receiveReturn, setNote, setTracking, type Result } from "@/lib/order-admin";
import { issueInvoice } from "@/lib/einvoice";
import { createShipment, prepareLabel, prepareLabels } from "@/lib/logistics";
import { db } from "@/db";
import { order } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { FLOW, ORDER_NUMBER } from "@/lib/order-flow";

// Every action: requireAdmin() first (actions can be called directly, the layout guard doesn't cover them), then Zod.
const Number_ = z.string().regex(ORDER_NUMBER);
const done = (r: Result): Result => { if ("ok" in r) revalidatePath("/admin", "layout"); return r; };
const bad: Result = { error: "Invalid request" };

export async function setStatusAction(number: unknown, to: unknown): Promise<Result> {
  await requireAdmin();
  const p = z.object({ n: Number_, to: z.enum(FLOW) }).safeParse({ n: number, to });
  return p.success ? done(await moveOrder(p.data.n, p.data.to)) : bad;
}

export async function cancelOrderAction(number: unknown): Promise<Result> {
  await requireAdmin();
  const n = Number_.safeParse(number);
  return n.success ? done(await cancelOrder(n.data)) : bad;
}

export async function saveTrackingAction(number: unknown, value: unknown): Promise<Result> {
  await requireAdmin();
  const p = z.object({ n: Number_, v: z.string().trim().max(40).regex(/^[A-Za-z0-9 -]*$/, "Use letters, numbers, spaces and dashes only") }).safeParse({ n: number, v: value });
  return p.success ? done(await setTracking(p.data.n, p.data.v || null)) : { error: p.error.issues[0]?.message ?? "Invalid tracking number" };
}

export async function saveNoteAction(number: unknown, text: unknown): Promise<Result> {
  await requireAdmin();
  const p = z.object({ n: Number_, t: z.string().trim().max(2000) }).safeParse({ n: number, t: text });
  return p.success ? done(await setNote(p.data.n, p.data.t || null)) : bad;
}

export async function markRefundDoneAction(number: unknown): Promise<Result> {
  await requireAdmin();
  const n = Number_.safeParse(number);
  return n.success ? done(await markRefundDone(n.data)) : bad;
}

export async function decideReturnAction(number: unknown, approve: unknown, note: unknown): Promise<Result> {
  await requireAdmin();
  const p = z.object({ n: Number_, a: z.boolean(), t: z.string().trim().max(1000) }).safeParse({ n: number, a: approve, t: note });
  return p.success ? done(await decideReturn(p.data.n, p.data.a, p.data.t)) : bad;
}

export async function receiveReturnAction(number: unknown, putBackInStock: unknown): Promise<Result> {
  await requireAdmin();
  const p = z.object({ n: Number_, s: z.boolean() }).safeParse({ n: number, s: putBackInStock });
  return p.success ? done(await receiveReturn(p.data.n, p.data.s)) : bad;
}

/** Retry issuing the e-invoice (it failed, or the order was paid before e-invoice was switched on). */
export async function issueInvoiceAction(number: unknown): Promise<{ ok: true; note?: string } | { error: string }> {
  await requireAdmin();
  const n = Number_.safeParse(number);
  if (!n.success) return bad;
  const [o] = await db.select({ id: order.id }).from(order).where(eq(order.number, n.data));
  if (!o) return { error: "Order not found" };
  const r = await issueInvoice(o.id);
  if ("ok" in r) { revalidatePath("/admin", "layout"); return { ok: true, note: r.number }; }
  revalidatePath("/admin", "layout");
  return r;
}

/** Create the NewebPay shipment (again): e.g. after topping up the prepaid balance. */
export async function createShipmentAction(number: unknown): Promise<{ ok: true } | { error: string }> {
  await requireAdmin();
  const n = Number_.safeParse(number);
  if (!n.success) return bad;
  const [o] = await db.select({ id: order.id }).from(order).where(eq(order.number, n.data));
  if (!o) return { error: "Order not found" };
  const r = await createShipment(o.id);
  revalidatePath("/admin", "layout");
  return r;
}

/** Signed form for the Print label button (the browser posts it to NewebPay in a new tab). */
export async function labelFormAction(number: unknown): Promise<{ action: string; fields: Record<string, string> } | { error: string }> {
  await requireAdmin();
  const n = Number_.safeParse(number);
  if (!n.success) return { error: "Invalid request" };
  const [o] = await db.select({ id: order.id }).from(order).where(eq(order.number, n.data));
  if (!o) return { error: "Order not found" };
  const r = await prepareLabel(o.id);
  revalidatePath("/admin", "layout");
  return r;
}

/** Several labels at once (at most 18: NewebPay's limit for 7-ELEVEN): one signed form for the ones that could be prepared, plus what was skipped. */
export async function labelsFormAction(numbers: unknown): Promise<{ action: string; fields: Record<string, string>; printed: number; skipped: { number: string; error: string }[] } | { error: string }> {
  await requireAdmin();
  const n = z.array(Number_).min(1).max(18).safeParse(numbers);
  if (!n.success) return { error: "Choose between 1 and 18 orders" };
  const list = [...new Set(n.data)];
  const rows = await db.select().from(order).where(inArray(order.number, list));
  const bad = list.filter((x) => { const o = rows.find((r) => r.number === x); return !o || o.shipping !== "cvs_711" || !o.paidAt || ["cancelled", "returned", "pending_payment"].includes(o.status); });
  if (bad.length) return { error: `Not 7-ELEVEN orders that are paid: ${bad.join(", ")}` };
  const r = await prepareLabels(list.map((x) => rows.find((o) => o.number === x)!.id));
  revalidatePath("/admin", "layout");
  return r;
}
