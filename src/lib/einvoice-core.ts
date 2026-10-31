// ezPay e-invoice (電子發票加值服務平台) issue rules: pure, no I/O. Spec: docs/ezpay-invoice/ (P2G_INVI_1.1.8, chapter 4).
// ponytail: tax split is the simple one (everything taxable at 5%, lines sum to what the customer paid). The accountant
// may want another split for coupons / points / shipping; it is all in buildInvoice.
import { createHash } from "node:crypto";

export const INVOICE_VERSION = "1.4";
export const TAX_RATE = 5;
export const MOBILE_BARCODE = /^\/[0-9A-Z+\-.]{7}$/;
export const LOVE_CODE = /^\d{3,7}$/;
export const TAX_ID = /^\d{8}$/;

export type InvoiceOrder = {
  number: string; total: number; shippingFee: number; discount: number; email: string; recipientName: string; userId: string | null;
  invoiceType: string | null; invoiceValue: string | null; invoiceTitle: string | null;
};
export type InvoiceItem = { name: string; price: number; qty: number };
export type Line = { name: string; qty: number; price: number };
export type Built = { ok: true; fields: Record<string, string | number> } | { ok: false; error: string };

/** Spread `discount` over line totals in proportion (integers; the last line takes the remainder). */
export function spreadDiscount(totals: number[], discount: number): number[] {
  const sum = totals.reduce((a, b) => a + b, 0);
  if (!discount || !sum) return totals;
  let left = discount;
  return totals.map((t, i) => {
    const cut = i === totals.length - 1 ? left : Math.min(left, Math.floor((discount * t) / sum));
    left -= cut;
    return t - cut;
  });
}

/** A line total that isn't divisible by qty becomes two rows, so qty × price = subtotal holds exactly (the manual checks it). */
export function splitLine(name: string, qty: number, total: number): Line[] {
  const f = Math.floor(total / qty), r = total - f * qty;
  return r === 0 ? [{ name, qty, price: f }] : [{ name, qty: qty - r, price: f }, { name, qty: r, price: f + 1 }].filter((l) => l.qty > 0);
}

export function buildInvoice(o: InvoiceOrder, items: InvoiceItem[], timeStamp: number): Built {
  if (o.total <= 0) return { ok: false, error: "Nothing to invoice" };
  const b2b = o.invoiceType === "tax_id";
  if (b2b && !TAX_ID.test(o.invoiceValue ?? "")) return { ok: false, error: "Invalid company tax ID" };
  if (o.invoiceType === "mobile_barcode" && !MOBILE_BARCODE.test(o.invoiceValue ?? "")) return { ok: false, error: "Invalid mobile barcode" };
  if (o.invoiceType === "donate" && !LOVE_CODE.test(o.invoiceValue ?? "")) return { ok: false, error: "Invalid donation code" };

  // Gross (tax-included) line totals: goods with the coupon spread over them, then shipping.
  const gross = spreadDiscount(items.map((i) => i.price * i.qty), o.discount);
  const rows = items.map((i, n) => ({ name: i.name, qty: i.qty, total: gross[n] }));
  if (o.shippingFee > 0) rows.push({ name: "Shipping", qty: 1, total: o.shippingFee });
  const paid = rows.reduce((s, r) => s + r.total, 0);
  if (paid !== o.total) return { ok: false, error: `Lines (${paid}) do not add up to the order total (${o.total})` };

  // B2C lists tax-included prices, B2B pre-tax ones.
  const lines = rows.flatMap((r) => splitLine(r.name.replaceAll("|", " ").slice(0, 30), r.qty, b2b ? Math.round(r.total / (1 + TAX_RATE / 100)) : r.total));
  const amt = Math.round(o.total / (1 + TAX_RATE / 100));
  const hasCarrier = o.invoiceType === "member" || o.invoiceType === "mobile_barcode";
  const fields: Record<string, string | number> = {
    RespondType: "JSON", Version: INVOICE_VERSION, TimeStamp: timeStamp, MerchantOrderNo: o.number, Status: 1,
    Category: b2b ? "B2B" : "B2C", BuyerName: (b2b ? o.invoiceTitle : o.recipientName) || o.recipientName, BuyerEmail: o.email,
    ...(b2b && { BuyerUBN: o.invoiceValue! }),
    CarrierType: o.invoiceType === "member" ? 2 : o.invoiceType === "mobile_barcode" ? 0 : "",
    CarrierNum: o.invoiceType === "member" ? o.userId ?? o.email : o.invoiceType === "mobile_barcode" ? o.invoiceValue! : "",
    LoveCode: o.invoiceType === "donate" ? o.invoiceValue! : "",
    PrintFlag: b2b || (!hasCarrier && o.invoiceType !== "donate") ? "Y" : "N",
    TaxType: 1, TaxRate: TAX_RATE, Amt: amt, TaxAmt: o.total - amt, TotalAmt: o.total,
    ItemName: lines.map((l) => l.name).join("|"), ItemCount: lines.map((l) => l.qty).join("|"), ItemUnit: lines.map(() => "件").join("|"),
    ItemPrice: lines.map((l) => l.price).join("|"), ItemAmt: lines.map((l) => l.qty * l.price).join("|"),
  };
  return { ok: true, fields };
}

/** Manual appendix 2: SHA256 (upper) of HashIV=..&<five fields sorted A–Z>&HashKey=.. over the response, to prove it came from ezPay. */
export function checkCode(r: { InvoiceTransNo: string; MerchantID: string; MerchantOrderNo: string; RandomNum: string; TotalAmt: string | number }, k: { key: string; iv: string }) {
  const s = `InvoiceTransNo=${r.InvoiceTransNo}&MerchantID=${r.MerchantID}&MerchantOrderNo=${r.MerchantOrderNo}&RandomNum=${r.RandomNum}&TotalAmt=${r.TotalAmt}`;
  return createHash("sha256").update(`HashIV=${k.iv}&${s}&HashKey=${k.key}`).digest("hex").toUpperCase();
}
