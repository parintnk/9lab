// What the shopper sees about their e-invoice on the order pages. English text: translate with t() where shown.
type O = { invoiceType: string | null; invoiceValue: string | null; invoiceNumber: string | null };
const CHOICE: Record<string, string> = { member: "Member carrier", mobile_barcode: "Mobile barcode", tax_id: "Company Tax ID", donate: "Donate" };

/** [choice label, detail] e.g. ["Mobile barcode", "/ABC1234"]; no carrier / donation = paper. */
export const invoiceChoice = (o: O): [string, string] => [o.invoiceType ? CHOICE[o.invoiceType] ?? o.invoiceType : "Paper invoice", o.invoiceType && o.invoiceType !== "member" ? o.invoiceValue ?? "" : ""];

/** Link to look at the issued invoice: only when EZPAY_INVOICE_VIEW_URL is set (the sandbox's /invoice, ezPay's own page once confirmed). */
export const invoiceViewUrl = (number: string | null) => (number && process.env.EZPAY_INVOICE_VIEW_URL ? `${process.env.EZPAY_INVOICE_VIEW_URL.replace(/\/$/, "")}/${encodeURIComponent(number)}` : null);
