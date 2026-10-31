import { eq } from "drizzle-orm";
import { db } from "@/db";
import { order, orderItem } from "@/db/schema";
import { buildInvoice, checkCode } from "./einvoice-core";
import { encrypt } from "./newebpay";
import { record } from "./record";

// ezPay e-invoice issuing. OFF unless EZPAY_INVOICE_MERCHANT_ID / _HASH_KEY / _HASH_IV are set (9Lab has no account yet).
// Test host: https://cinv.pay2go.com/API/invoice_issue (the manual still uses the old pay2go hosts: confirm with ezPay).
const enabled = () => !!(process.env.EZPAY_INVOICE_MERCHANT_ID && process.env.EZPAY_INVOICE_HASH_KEY && process.env.EZPAY_INVOICE_HASH_IV);
export const invoiceEnabled = enabled;
const URL_ = () => process.env.EZPAY_INVOICE_URL ?? "https://inv.pay2go.com/API/invoice_issue";

/** Issue the invoice for a paid order. Idempotent, never throws: failures are saved on the order for the admin. */
export async function issueInvoice(orderId: number): Promise<{ ok: true; number: string } | { error: string }> {
  if (!enabled()) return { error: "E-invoice is not set up" };
  try {
    const [o] = await db.select().from(order).where(eq(order.id, orderId));
    if (!o) return { error: "Order not found" };
    if (o.invoiceNumber) return { ok: true, number: o.invoiceNumber };
    if (!o.paidAt || o.status === "cancelled" || o.status === "pending_payment") return { error: "The order is not paid" };
    const items = await db.select().from(orderItem).where(eq(orderItem.orderId, o.id));
    const built = buildInvoice(o, items, Math.floor(Date.now() / 1000));
    if (!built.ok) return fail(o.id, built.error);

    const keys = { key: process.env.EZPAY_INVOICE_HASH_KEY!, iv: process.env.EZPAY_INVOICE_HASH_IV! };
    const mid = process.env.EZPAY_INVOICE_MERCHANT_ID!;
    const res = await fetch(URL_(), {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(15_000),
      body: new URLSearchParams({ MerchantID_: mid, PostData_: encrypt(built.fields, keys) }),
    });
    const j = (await res.json()) as { Status: string; Message?: string; Result?: string };
    record("invoice", "invoice_issue", built.fields, j);
    if (j.Status !== "SUCCESS") return fail(o.id, `${j.Status}: ${j.Message ?? ""}`);
    const r = JSON.parse(j.Result ?? "{}") as { InvoiceNumber?: string; CheckCode?: string; InvoiceTransNo: string; MerchantID: string; MerchantOrderNo: string; RandomNum: string; TotalAmt: number };
    if (!r.InvoiceNumber) return fail(o.id, "ezPay returned no invoice number");
    if (r.CheckCode !== checkCode(r, keys)) return fail(o.id, "ezPay response failed the CheckCode check");
    await db.update(order).set({ invoiceNumber: r.InvoiceNumber, invoiceError: null }).where(eq(order.id, o.id));
    return { ok: true, number: r.InvoiceNumber };
  } catch (e) {
    return fail(orderId, e instanceof Error ? e.message : "ezPay request failed");
  }
}

async function fail(orderId: number, error: string) {
  await db.update(order).set({ invoiceError: error.slice(0, 300) }).where(eq(order.id, orderId)).catch(() => {});
  return { error };
}
