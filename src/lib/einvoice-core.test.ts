import { test } from "node:test";
import assert from "node:assert/strict";
import { buildInvoice, checkCode, LOVE_CODE, MOBILE_BARCODE, spreadDiscount, splitLine, type InvoiceOrder } from "./einvoice-core.ts";

const order = (o: Partial<InvoiceOrder> = {}): InvoiceOrder => ({ number: "9L26100401", total: 1000, shippingFee: 0, discount: 0, email: "a@b.co", recipientName: "Mei", userId: "u1", invoiceType: null, invoiceValue: null, invoiceTitle: null, ...o });
const sum = (f: Record<string, string | number>) => String(f.ItemAmt).split("|").reduce((a, b) => a + Number(b), 0);

test("checkCode matches the manual's own example", () => {
  assert.equal(checkCode({ InvoiceTransNo: "14061313541640927", MerchantID: "3622183", MerchantOrderNo: "201409170000001", RandomNum: "0142", TotalAmt: 500 }, { key: "abcdefg", iv: "1234567" }),
    "C4156CA208897278C84D929DE48F4A2BCD1FF3ED4B97D09A14E2E2143E3EFD2E");
});

test("validators", () => {
  assert.ok(MOBILE_BARCODE.test("/AB12.+-") && !MOBILE_BARCODE.test("/ab12345") && !MOBILE_BARCODE.test("AB12345") && !MOBILE_BARCODE.test("/ABC123"));
  assert.ok(LOVE_CODE.test("168") && LOVE_CODE.test("1234567") && !LOVE_CODE.test("12") && !LOVE_CODE.test("12345678"));
});

test("spreadDiscount keeps the total and never goes negative", () => {
  assert.deepEqual(spreadDiscount([300, 700], 100), [270, 630]);
  const r = spreadDiscount([333, 333, 334], 100); assert.equal(r.reduce((a, b) => a + b, 0), 900);
  assert.deepEqual(spreadDiscount([500], 500), [0]);
  assert.deepEqual(spreadDiscount([100, 200], 0), [100, 200]);
});

test("splitLine: qty × price always equals the total", () => {
  for (const [q, t] of [[3, 100], [1, 99], [4, 4], [7, 1], [2, 0]] as const) assert.equal(splitLine("x", q, t).reduce((s, l) => s + l.qty * l.price, 0), t);
  assert.deepEqual(splitLine("x", 3, 100), [{ name: "x", qty: 2, price: 33 }, { name: "x", qty: 1, price: 34 }]);
});

test("B2C: tax-included, amounts add up, shipping is a line, coupon spread", () => {
  const r = buildInvoice(order({ total: 1190, shippingFee: 60, discount: 100, invoiceType: "mobile_barcode", invoiceValue: "/ABC1234" }),
    [{ name: "Serum", price: 500, qty: 2 }, { name: "Cream", price: 230, qty: 1 }], 1700000000);
  assert.ok(r.ok); const f = r.fields;
  assert.equal(sum(f), 1190); assert.equal(f.TotalAmt, 1190); assert.equal(Number(f.Amt) + Number(f.TaxAmt), 1190); assert.equal(f.Amt, 1133);
  assert.equal(f.Category, "B2C"); assert.equal(f.CarrierType, 0); assert.equal(f.CarrierNum, "/ABC1234"); assert.equal(f.PrintFlag, "N");
  assert.match(String(f.ItemName), /Shipping$/);
});

test("carrier / donation / paper rules", () => {
  const go = (o: Partial<InvoiceOrder>) => { const r = buildInvoice(order(o), [{ name: "A", price: 1000, qty: 1 }], 1); assert.ok(r.ok); return r.fields; };
  assert.deepEqual([go({ invoiceType: "member" }).CarrierType, go({ invoiceType: "member" }).CarrierNum, go({ invoiceType: "member" }).PrintFlag], [2, "u1", "N"]);
  const d = go({ invoiceType: "donate", invoiceValue: "168" }); assert.deepEqual([d.LoveCode, d.CarrierType, d.PrintFlag], ["168", "", "N"]);
  assert.equal(go({}).PrintFlag, "Y"); // no carrier, no donation → paper
});

test("B2B: pre-tax prices, company ID, paper", () => {
  const r = buildInvoice(order({ total: 1050, invoiceType: "tax_id", invoiceValue: "12345678", invoiceTitle: "ACME Co." }), [{ name: "A", price: 525, qty: 2 }], 1);
  assert.ok(r.ok); const f = r.fields;
  assert.deepEqual([f.Category, f.BuyerUBN, f.BuyerName, f.PrintFlag, f.Amt, f.TaxAmt, f.ItemPrice], ["B2B", "12345678", "ACME Co.", "Y", 1000, 50, "500"]);
});

test("rejects bad input and totals that don't match", () => {
  const items = [{ name: "A", price: 1000, qty: 1 }];
  assert.equal(buildInvoice(order({ invoiceType: "tax_id", invoiceValue: "123" }), items, 1).ok, false);
  assert.equal(buildInvoice(order({ invoiceType: "mobile_barcode", invoiceValue: "bad" }), items, 1).ok, false);
  assert.equal(buildInvoice(order({ invoiceType: "donate", invoiceValue: "1" }), items, 1).ok, false);
  assert.equal(buildInvoice(order({ total: 999 }), items, 1).ok, false);
  assert.equal(buildInvoice(order({ total: 0 }), [], 1).ok, false);
});

test("a 100% coupon on goods leaves just shipping; names are cleaned", () => {
  const r = buildInvoice(order({ total: 60, shippingFee: 60, discount: 1000 }), [{ name: "A|B " + "x".repeat(40), price: 1000, qty: 1 }], 1);
  assert.ok(r.ok); assert.equal(sum(r.fields), 60);
  assert.ok(!String(r.fields.ItemName).split("|").some((n) => n.length > 30));
});
