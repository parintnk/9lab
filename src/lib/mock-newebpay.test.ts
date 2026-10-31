import assert from "node:assert/strict";
import { after, before, test } from "node:test";

// The sandbox (scripts/mock-newebpay.mjs) is a second implementation of the manuals' rules. These tests run OUR shop code
// (builders, crypto, CheckCode) against it: any disagreement means one of the two misreads the manual.
process.env.NEWEBPAY_HASH_KEY = "k".repeat(32); process.env.NEWEBPAY_HASH_IV = "i".repeat(16); process.env.NEWEBPAY_MERCHANT_ID = "MS123456";
const { createMock, INVOICE } = await import("../../scripts/mock-newebpay.mjs");
const { encrypt, sha } = await import("./newebpay.ts");
const { buildInvoice, checkCode } = await import("./einvoice-core.ts");
const { createShipmentParams, getShipmentNoParams } = await import("./logistics-core.ts");

const m = createMock({ port: 3196, quiet: true, strictPayments: true });
before(() => m.listen()); after(() => m.close());
const base = "http://localhost:3196";
const lgs = async (api: string, params: Record<string, string | number>, over: Record<string, string> = {}) => {
  const e = encrypt(params);
  const r = await fetch(`${base}/API/Logistic/${api}`, { method: "POST", body: new URLSearchParams({ UID_: "MS123456", EncryptData_: e, HashData_: sha(e), Version_: "1.0", RespondType_: "JSON", ...over }) });
  return r.json() as Promise<{ Status: string; EncryptData?: string }>;
};
const ship = (n: string, o: Record<string, unknown> = {}) => createShipmentParams({ number: n, total: 560, name: "Mei", phone: "+886912345678", email: "a@b.co", storeId: "131386", notifyUrl: "http://x/n", itemDesc: "d", lgsType: "C2C", shipType: "1", timeStamp: Math.floor(Date.now() / 1000), ...o } as never);

test("shipment rules: unpaid order, hash, timestamp, cap, duplicate, prepaid balance", async () => {
  assert.equal((await lgs("createShipment", ship("A1"))).Status, "1107"); // strict: NewebPay has no payment for it yet
  m.state.payments.set("A1", { amt: 560, paid: true }); m.state.payments.set("A2", { amt: 560, paid: true }); m.state.payments.set("BIG", { amt: 20001, paid: true });
  assert.equal((await lgs("createShipment", ship("A1"))).Status, "SUCCESS");
  assert.equal((await lgs("createShipment", ship("A1"))).Status, "1116");
  assert.equal((await lgs("createShipment", ship("A2"), { HashData_: "0".repeat(64) })).Status, "4103");
  assert.equal((await lgs("createShipment", ship("A2", { timeStamp: Math.floor(Date.now() / 1000) - 600 }))).Status, "2100");
  assert.equal((await lgs("createShipment", ship("BIG", { total: 20001 }))).Status, "2104");
  assert.equal((await lgs("createShipment", ship("A2", { phone: "+886212345678" }))).Status, "2100");
  m.state.modes.prepaid = true; assert.equal((await lgs("createShipment", ship("A2"))).Status, "1114"); m.state.modes.prepaid = false;
});

test("getShipmentNo gives a shipping number and kiosk code; unknown orders are errors", async () => {
  const r = await lgs("getShipmentNo", getShipmentNoParams(["A1", "NOPE"], Math.floor(Date.now() / 1000)));
  assert.equal(r.Status, "SUCCESS");
  const { decryptHex } = await import("./newebpay.ts");
  const d = JSON.parse(decryptHex(r.EncryptData!));
  assert.match(d.SUCCESS[0].LgsNo, /^C2C\d+$/); assert.match(d.SUCCESS[0].StorePrintNo, /^\d{10}$/); assert.equal(d.ERROR[0].ErrorCode, "1109");
});

const order = (o: Record<string, unknown> = {}) => ({ number: "9L26103112345", total: 1190, shippingFee: 60, discount: 100, email: "a@b.co", recipientName: "Mei", userId: "u1", invoiceType: "mobile_barcode", invoiceValue: "/ABC1234", invoiceTitle: null, ...o });
const issue = async (fields: Record<string, string | number>) => {
  const r = await fetch(`${base}/API/invoice_issue`, { method: "POST", body: new URLSearchParams({ MerchantID_: INVOICE.merchantId, PostData_: encrypt(fields, { key: INVOICE.key, iv: INVOICE.iv }) }) });
  return r.json() as Promise<{ Status: string; Result?: string }>;
};

test("invoice: what our builder produces is accepted, and the CheckCode matches our implementation", async () => {
  for (const o of [order(), order({ number: "9L2", invoiceType: "member" }), order({ number: "9L3", invoiceType: "donate", invoiceValue: "168" }), order({ number: "9L4", invoiceType: null }), order({ number: "9L5", total: 1050, shippingFee: 0, discount: 0, invoiceType: "tax_id", invoiceValue: "12345678", invoiceTitle: "ACME" })]) {
    const b = buildInvoice(o as never, [{ name: "Serum", price: o.total === 1050 ? 525 : 615, qty: 2 }], Math.floor(Date.now() / 1000));
    assert.ok(b.ok, JSON.stringify(b)); const j = await issue(b.fields);
    assert.equal(j.Status, "SUCCESS", `${o.number}: ${JSON.stringify(j)}`);
    const r = JSON.parse(j.Result!); assert.match(r.InvoiceNumber, /^[A-Z]{2}\d{8}$/);
    assert.equal(r.CheckCode, checkCode(r, { key: INVOICE.key, iv: INVOICE.iv }));
  }
  assert.equal(m.state.invoices.size, 5);
});

test("invoice: same order twice returns the same invoice; bad data is refused", async () => {
  const b = buildInvoice(order({ number: "9LDUP" }) as never, [{ name: "Serum", price: 615, qty: 2 }], 1); assert.ok(b.ok);
  const a = JSON.parse((await issue(b.fields)).Result!), c = JSON.parse((await issue(b.fields)).Result!); assert.equal(a.InvoiceNumber, c.InvoiceNumber);
  assert.equal((await issue({ ...b.fields, MerchantOrderNo: "9LX1", TotalAmt: 1191 })).Status, "INV10012"); // amount + tax ≠ total
  assert.equal((await issue({ ...b.fields, MerchantOrderNo: "9LX2", ItemAmt: "1|1" })).Status, "INV10004"); // qty × price ≠ subtotal
  assert.equal((await issue({ ...b.fields, MerchantOrderNo: "9LX3", LoveCode: "168" })).Status, "INV10013"); // carrier + donation
  assert.equal((await issue({ ...b.fields, MerchantOrderNo: "bad order!" })).Status, "INV10014");
  const wrongKey = await fetch(`${base}/API/invoice_issue`, { method: "POST", body: new URLSearchParams({ MerchantID_: "000", PostData_: "00" }) }); assert.equal((await wrongKey.json()).Status, "KEY10006");
});

test("recorder: off by default; when on it writes plain fields and never a key", async () => {
  const { mkdtempSync, readFileSync, existsSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { record } = await import("./record.ts");
  const dir = mkdtempSync(join(tmpdir(), "rec-"));
  delete process.env.NEWEBPAY_RECORD; record("logistics", "x", { a: 1 }, { b: 2 }); assert.equal(existsSync(join(dir, "logistics.jsonl")), false);
  process.env.NEWEBPAY_RECORD = dir; record("logistics", "createShipment", { MerchantOrderNo: "A1" }, { Status: "SUCCESS" });
  const text = readFileSync(join(dir, "logistics.jsonl"), "utf8"); delete process.env.NEWEBPAY_RECORD;
  assert.equal(JSON.parse(text.trim()).api, "createShipment");
  assert.ok(!text.includes(process.env.NEWEBPAY_HASH_KEY!) && !text.includes(process.env.NEWEBPAY_HASH_IV!));
});
