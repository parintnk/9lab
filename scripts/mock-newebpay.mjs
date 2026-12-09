// NewebPay / ezPay sandbox: a stand-in for NewebPay's payment page, logistics API and ezPay e-invoice, for demos and tests.
//   npm run mock:newebpay          (port 3198; needs .env for the NEWEBPAY_* keys; see docs/DEMO-sandbox.md)
// It follows OUR READING of the manuals (docs/newebpay-all, docs/ezpay-invoice), not NewebPay's real output. Samples carry a SAMPLE watermark.
import { createCipheriv, createDecipheriv, createHash, randomInt } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { consolePage, invoicePage, labelPage, mpgPage, pickerPage, STORES } from "./mock-newebpay-pages.mjs";

export const INVOICE = { merchantId: "3622183", key: "abcdefghijklmnopqrstuvwxyzabcdef", iv: "1234567891234567" }; // the sandbox's own ezPay account
const E = (name) => process.env[name];

export function createMock({ port = 3198, shopUrl = process.env.SHOP_URL ?? "http://localhost:3000", strictPayments = false, quiet = false, persist = null } = {}) {
  const nw = () => ({ key: E("NEWEBPAY_HASH_KEY"), iv: E("NEWEBPAY_HASH_IV"), mid: E("NEWEBPAY_MERCHANT_ID") });
  const state = { payments: new Map(), shipments: new Map(), invoices: new Map(), calls: [], modes: { prepaid: false, rejectNext: false, badhash: false, slowMs: 0, invoiceError: false, badcheck: false }, log: [] };
  // With `persist` (a file path) payments, shipments and invoices survive a restart of the sandbox.
  const save = () => { if (persist) try { writeFileSync(persist, JSON.stringify({ payments: [...state.payments], shipments: [...state.shipments], invoices: [...state.invoices] })); } catch { /* demo tool: ignore */ } };
  if (persist && existsSync(persist)) try { const j = JSON.parse(readFileSync(persist, "utf8")); state.payments = new Map(j.payments); state.shipments = new Map(j.shipments); state.invoices = new Map(j.invoices); } catch { /* start empty */ }
  const note = (s) => { save(); state.log.unshift(`${new Date().toLocaleTimeString("en-GB")} ${s}`); state.log.length = Math.min(state.log.length, 30); if (!quiet) console.log("[mock]", s); };

  const aes = (text, k) => { const c = createCipheriv("aes-256-cbc", k.key, k.iv); return c.update(text, "utf8", "hex") + c.final("hex"); };
  const unaes = (hex, k) => { const d = createDecipheriv("aes-256-cbc", k.key, k.iv); return d.update(hex, "hex", "utf8") + d.final("utf8"); };
  const hash = (enc, k) => createHash("sha256").update(`HashKey=${k.key}&${enc}&HashIV=${k.iv}`).digest("hex").toUpperCase();
  const qs = (s) => Object.fromEntries(new URLSearchParams(s));

  const ok = (res, body, type = "application/json") => { res.setHeader("content-type", type + "; charset=utf-8"); res.end(typeof body === "string" ? body : JSON.stringify(body)); };
  const lgsReply = (res, status, message, data) => {
    const k = nw(); const enc = data ? aes(JSON.stringify(data), k) : undefined;
    ok(res, { Status: status, Message: message, UID: k.mid, Version: "1.0", ...(enc && { EncryptData: enc, HashData: state.modes.badhash ? "0".repeat(64) : hash(enc, k) }) });
  };

  // Every logistics request is checked like the manual says: hash, UID, version, timestamp (±120 s), then the API's own fields.
  function lgsRequest(api, form, res) {
    const k = nw(); const f = Object.fromEntries(form);
    const rec = { api, fields: f, plain: {}, hashOk: false, at: Date.now() }; state.calls.push(rec);
    if (state.modes.rejectNext) { state.modes.rejectNext = false; note(`${api}: rejected on purpose (4103)`); lgsReply(res, "4103", "HashData_ check failed"); return null; }
    if (!f.UID_) { lgsReply(res, "2102", "UID_ is empty"); return null; }
    if (f.Version_ !== "1.0") { lgsReply(res, "2101", "Version error"); return null; }
    if (!f.EncryptData_ || f.HashData_ !== hash(f.EncryptData_, k)) { lgsReply(res, "4103", "HashData_ check failed"); return null; }
    rec.hashOk = true;
    try { rec.plain = qs(unaes(f.EncryptData_, k)); } catch { lgsReply(res, "4104", "Cannot decrypt"); return null; }
    if (Math.abs(Number(rec.plain.TimeStamp) - Date.now() / 1000) > 120) { lgsReply(res, "2100", "TimeStamp out of range"); return null; }
    return rec.plain;
  }

  const send = async (url, params, extra = {}) => { // server → shop (signed like NewebPay)
    const k = nw(); const enc = aes(JSON.stringify(params), k);
    return fetch(url, { method: "POST", body: new URLSearchParams({ ...extra, EncryptData_: enc, HashData_: hash(enc, k), UID_: k.mid, Version_: "1.0" }) }).catch((e) => ({ status: 0, text: async () => String(e) }));
  };

  async function pushStatus(order, retId, text) {
    const s = state.shipments.get(order); if (!s) return "no such shipment";
    const r = await send(s.notifyUrl, { LgsType: s.lgsType, MerchantOrderNo: order, LgsNo: s.lgsNo ?? "", TradeType: 3, ShipType: s.shipType, RetId: retId, RetString: text, EventTime: new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 19).replace("T", " ") });
    s.status = text; note(`push ${order}: ${retId} ${text} → shop said ${r.status}`); return r.status;
  }

  async function pay(order) {
    const p = state.payments.get(order); if (!p) return null;
    const k = nw(); const result = { Status: "SUCCESS", Message: "ok", Result: JSON.stringify({ MerchantID: k.mid, Amt: p.amt, TradeNo: "SBX" + randomInt(1e9, 1e10), MerchantOrderNo: order, PaymentType: p.method }) };
    // NewebPay sends the notice to NotifyURL (server to server); the shopper's browser then goes to ReturnURL
    const info = aes(JSON.stringify({ Status: "SUCCESS", Message: "ok", Result: JSON.parse(result.Result) }), k);
    const body = new URLSearchParams({ Status: "SUCCESS", MerchantID: k.mid, TradeInfo: info, TradeSha: hash(info, k), Version: "2.3" });
    p.paid = true; // paid at NewebPay before it tells the shop: the shop may create the shipment while handling the notice
    const r = await fetch(p.notifyUrl, { method: "POST", body }).catch(() => ({ status: 0 })); note(`payment ${order} paid → notify said ${r.status}`);
    return { returnUrl: p.returnUrl, fields: Object.fromEntries(body) };
  }

  // ezPay e-invoice: the manual's rules (chapter 4 and 6) before an invoice number is handed out
  function issueInvoice(f) {
    if (f.MerchantID_ !== INVOICE.merchantId) return { Status: "KEY10006", Message: "merchant not enabled" };
    let d; try { d = qs(unaes(f.PostData_, INVOICE)); } catch { return { Status: "KEY10002", Message: "decrypt error" }; }
    state.calls.push({ api: "invoice_issue", fields: f, plain: d, hashOk: true, at: Date.now() });
    const bad = (code, msg) => ({ Status: code, Message: msg });
    if (state.modes.invoiceError) return bad("INV10012", "refused on purpose");
    if (d.Version !== "1.4") return bad("INV10013", "version");
    if (!/^[A-Za-z0-9_]{1,20}$/.test(d.MerchantOrderNo ?? "")) return bad("INV10014", "MerchantOrderNo");
    if (!["B2B", "B2C"].includes(d.Category) || !d.BuyerName) return bad("INV10013", "category / buyer");
    if (d.Category === "B2B" && (!/^\d{8}$/.test(d.BuyerUBN ?? "") || d.PrintFlag !== "Y")) return bad("INV10013", "B2B needs a tax ID and paper");
    if (d.Category === "B2C") {
      if (d.CarrierType && d.LoveCode) return bad("INV10013", "carrier and donation together");
      if (d.CarrierType === "0" && !/^\/[0-9A-Z+\-.]{7}$/.test(d.CarrierNum ?? "")) return bad("INV10013", "mobile barcode");
      if (d.CarrierType === "2" && (!d.BuyerEmail || !d.CarrierNum)) return bad("INV10013", "ezPay carrier needs email and number");
      if (d.LoveCode && !/^\d{3,7}$/.test(d.LoveCode)) return bad("INV10013", "love code");
      if (!d.CarrierType && !d.LoveCode && d.PrintFlag !== "Y") return bad("INV10013", "paper required without a carrier or donation");
    }
    if (d.TaxType !== "1" || d.TaxRate !== "5") return bad("INV10006", "tax");
    const [amt, tax, total] = [Number(d.Amt), Number(d.TaxAmt), Number(d.TotalAmt)];
    if (!(total > 0) || amt + tax !== total) return bad("INV10012", "Amt + TaxAmt must equal TotalAmt");
    const n = (s) => String(s ?? "").split("|");
    const [names, counts, units, prices, amts] = [n(d.ItemName), n(d.ItemCount), n(d.ItemUnit), n(d.ItemPrice), n(d.ItemAmt)];
    if (![counts, units, prices, amts].every((a) => a.length === names.length) || names.some((x) => !x || x.length > 30)) return bad("INV10003", "item lists");
    if (names.some((_, i) => Number(counts[i]) * Number(prices[i]) !== Number(amts[i]))) return bad("INV10004", "qty × price ≠ subtotal");
    const dup = [...state.invoices.values()].find((i) => i.d.MerchantOrderNo === d.MerchantOrderNo);
    if (dup) return { Status: "SUCCESS", Message: "already issued", Result: JSON.stringify(dup.result) };
    const number = `AB${String(randomInt(1e7, 1e8))}`, random = String(randomInt(1000, 9999));
    const result = { MerchantID: INVOICE.merchantId, MerchantOrderNo: d.MerchantOrderNo, InvoiceTransNo: `${randomInt(1e8, 1e9)}${randomInt(1e8, 1e9)}`, TotalAmt: total, InvoiceNumber: number, RandomNum: random, CreateTime: new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 19).replace("T", " "), BarCode: `11010${number}${random}`, QRcodeL: `${number}1101010${random}…`, QRcodeR: `**${names.join(":")}` };
    const s = `InvoiceTransNo=${result.InvoiceTransNo}&MerchantID=${result.MerchantID}&MerchantOrderNo=${result.MerchantOrderNo}&RandomNum=${random}&TotalAmt=${total}`;
    result.CheckCode = state.modes.badcheck ? "0".repeat(64) : createHash("sha256").update(`HashIV=${INVOICE.iv}&${s}&HashKey=${INVOICE.key}`).digest("hex").toUpperCase();
    state.invoices.set(number, { d, result }); note(`invoice ${number} issued for ${d.MerchantOrderNo} (NT$${total})`);
    return { Status: "SUCCESS", Message: "invoice issued", Result: JSON.stringify(result) };
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x"); let raw = ""; req.on("data", (d) => (raw += d));
    req.on("end", async () => {
      try {
        if (state.modes.slowMs && req.method === "POST") await new Promise((r) => setTimeout(r, state.modes.slowMs));
        const form = new URLSearchParams(raw); const k = nw();

        // ── NewebPay payment page (MPG) ─────────────────────────────────────────────
        if (url.pathname === "/MPG/mpg_gateway" && req.method === "POST") {
          if (form.get("TradeSha") !== hash(form.get("TradeInfo") ?? "", k)) return ok(res, "TradeSha mismatch", "text/plain");
          const t = qs(unaes(form.get("TradeInfo"), k)); const method = ["CREDIT", "LINEPAY", "APPLEPAY", "VACC"].find((m) => t[m] === "1") ?? "CREDIT";
          state.payments.set(t.MerchantOrderNo, { amt: Number(t.Amt), method, notifyUrl: t.NotifyURL, returnUrl: t.ReturnURL, backUrl: t.ClientBackURL, paid: false, cvscom: t.CVSCOM === "1" });
          note(`payment page opened for ${t.MerchantOrderNo} (NT$${t.Amt}, ${method})`);
          return ok(res, mpgPage(t.MerchantOrderNo, Number(t.Amt), method, t.CVSCOM === "1"), "text/html");
        }
        if (url.pathname === "/__pay" && req.method === "POST") {
          const r = await pay(form.get("order")); if (!r) return ok(res, "unknown order", "text/plain");
          return ok(res, `<form id=f method=post action="${r.returnUrl}">${Object.entries(r.fields).map(([a, b]) => `<input type=hidden name="${a}" value="${b}">`).join("")}</form><script>f.submit()</script>`, "text/html");
        }

        // ── NewebPay logistics API ───────────────────────────────────────────────────
        if (url.pathname === "/API/Logistic/storeMap" && req.method === "POST") {
          const p = lgsRequest("storeMap", form, { setHeader() {}, end() {} }); // errors are shown on the page instead of JSON
          if (!p) return ok(res, "<p>storeMap request rejected (see the console)</p>", "text/html");
          if (!/^https?:\/\//.test(p.ReturnURL ?? "") || p.ReturnURL.length > 50) note(`WARNING: ReturnURL "${p.ReturnURL}" is ${p.ReturnURL?.length} chars: the manual allows 50`);
          const cards = STORES.map((s) => { const enc = aes(JSON.stringify({ LgsType: p.LgsType, ShipType: p.ShipType, MerchantOrderNo: p.MerchantOrderNo, StoreName: s.name, StoreTel: s.tel, StoreAddr: s.addr, StoreID: s.id, ExtraData: p.ExtraData ?? "" }), k); return { ...s, fields: { Status: "SUCCESS", Message: "ok", EncryptData: enc, HashData: hash(enc, k), UID: k.mid, Version: "1.0" } }; });
          return ok(res, pickerPage(cards, p.ReturnURL), "text/html");
        }
        if (url.pathname === "/API/Logistic/createShipment" && req.method === "POST") {
          const p = lgsRequest("createShipment", form, res); if (!p) return;
          if (state.modes.prepaid) return lgsReply(res, "1114", "Prepaid balance too low");
          const bad = (c, m) => lgsReply(res, c, m);
          if (!/^[A-Za-z0-9_]{1,30}$/.test(p.MerchantOrderNo ?? "")) return bad("2100", "MerchantOrderNo");
          if (!["1", "3"].includes(p.TradeType)) return bad("2100", "TradeType");
          if (!/^09\d{8}$/.test(p.UserTel ?? "")) return bad("2100", "UserTel must be 10 digits starting with 09");
          if (!p.UserName || p.UserName.length > 20 || !p.UserEmail || !p.StoreID) return bad(p.StoreID ? "2100" : "1105", "user / store");
          if (!["C2C", "B2C"].includes(p.LgsType) || !["1", "2", "3", "4"].includes(p.ShipType)) return bad("2100", "LgsType / ShipType");
          if (Number(p.Amt) > 20000) return bad(p.TradeType === "1" ? "2103" : "2104", "over NT$20,000");
          if (strictPayments && !state.payments.get(p.MerchantOrderNo)?.paid) return bad("1107", "No payment for this order");
          if (state.shipments.has(p.MerchantOrderNo)) return bad("1116", "shipment already exists");
          state.shipments.set(p.MerchantOrderNo, { order: p.MerchantOrderNo, lgsType: p.LgsType, shipType: p.ShipType, storeId: p.StoreID, name: p.UserName, tel: p.UserTel, amt: Number(p.Amt), notifyUrl: p.NotifyURL, status: "Shipment created", lgsNo: null, printNo: null, store: STORES.find((s) => s.id === p.StoreID) });
          note(`shipment created for ${p.MerchantOrderNo} → store ${p.StoreID}`);
          return lgsReply(res, "SUCCESS", "ok", { MerchantID: nw().mid, Amt: Number(p.Amt), MerchantOrderNo: p.MerchantOrderNo, TradeNo: "SBXL" + randomInt(1e8, 1e9), LgsType: p.LgsType, ShipType: p.ShipType, StoreID: p.StoreID, TradeType: Number(p.TradeType) });
        }
        if (url.pathname === "/API/Logistic/getShipmentNo" && req.method === "POST") {
          const p = lgsRequest("getShipmentNo", form, res); if (!p) return;
          let list; try { list = JSON.parse(p.MerchantOrderNo); } catch { return lgsReply(res, "2100", "MerchantOrderNo must be a JSON array"); }
          if (!Array.isArray(list) || list.length > 10) return lgsReply(res, "2105", "At most 10");
          const SUCCESS = [], ERROR = [];
          for (const o of list) { const s = state.shipments.get(o); if (!s) { ERROR.push({ MerchantOrderNo: o, ErrorCode: "1109" }); continue; } s.lgsNo ??= `C2C${randomInt(1e8, 1e9)}`; s.printNo ??= String(randomInt(1e9, 1e10)); SUCCESS.push({ MerchantOrderNo: o, LgsNo: s.lgsNo, StorePrintNo: s.printNo, ShipType: s.shipType, LgsType: s.lgsType, ErrorCode: "SUCCESS" }); }
          save(); // the shipping numbers just handed out
          return lgsReply(res, "SUCCESS", "ok", { SUCCESS, ERROR });
        }
        if (url.pathname === "/API/Logistic/printLabel" && req.method === "POST") {
          const p = lgsRequest("printLabel", form, { setHeader() {}, end() {} });
          if (!p) return ok(res, "<p>printLabel request rejected</p>", "text/html");
          let list; try { list = JSON.parse(p.MerchantOrderNo); } catch { list = []; }
          if (list.length > 18) return ok(res, "<p>At most 18 labels at a time (2106)</p>", "text/html");
          return ok(res, labelPage(list.map((o) => state.shipments.get(o)).filter(Boolean)), "text/html");
        }

        // ── ezPay e-invoice ──────────────────────────────────────────────────────────
        if (url.pathname === "/API/invoice_issue" && req.method === "POST") return ok(res, issueInvoice(Object.fromEntries(form)));
        if (url.pathname.startsWith("/invoice/")) { const i = state.invoices.get(url.pathname.split("/")[2]); return ok(res, i ? invoicePage(i) : "<p>No such invoice</p>", "text/html"); }

        // ── console ──────────────────────────────────────────────────────────────────
        if (url.pathname === "/__push" && req.method === "POST") { await pushStatus(form.get("order"), form.get("ret"), form.get("text")); res.statusCode = 303; res.setHeader("location", "/"); return res.end(); }
        if (url.pathname === "/__mode" && req.method === "POST") { const m = form.get("name"); if (m in state.modes) state.modes[m] = m === "slowMs" ? (state.modes[m] ? 0 : 4000) : !state.modes[m]; res.statusCode = 303; res.setHeader("location", "/"); return res.end(); }
        if (url.pathname === "/") return ok(res, consolePage(state, shopUrl), "text/html");
        res.statusCode = 404; res.end("not found");
      } catch (e) { note(`error: ${e.message}`); res.statusCode = 500; res.end(String(e.message)); }
    });
  });
  // listen on this machine only (MOCK_HOST=0.0.0.0 inside the staging container): the sandbox can push statuses into the shop
  return { server, state, pushStatus, pay, listen: () => new Promise((r) => server.listen(port, process.env.MOCK_HOST ?? "127.0.0.1", r)), close: () => new Promise((r) => server.close(r)) };
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  try { process.loadEnvFile(new URL("../.env", import.meta.url).pathname); } catch { /* keys may be in the environment */ }
  const m = createMock({ port: Number(process.env.MOCK_PORT ?? 3198), persist: process.env.MOCK_STATE ?? new URL("../.mock-newebpay-state.json", import.meta.url).pathname });
  await m.listen();
  console.log(`NewebPay sandbox: http://localhost:${process.env.MOCK_PORT ?? 3198}/   (shop: ${process.env.SHOP_URL ?? "http://localhost:3000"})`);
}
