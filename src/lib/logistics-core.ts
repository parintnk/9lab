// NewebPay logistics (物流服務 NDNS 1.0.0, docs/newebpay-all/05_物流API) rules: pure, no I/O.
// ponytail: built against the manual only: field formats are confirmed on the first real round trip with a test merchant.
import { createHmac, timingSafeEqual } from "node:crypto";

export const CVS_MAX = 20_000; // pickup orders are capped at NT$20,000 (manual errors 2103 / 2104)
export const STORE_COOKIE = "9lab_store";
export const MEMBER_TOKEN = "M"; // the one-off store-map token starts with M when the store is picked from the profile ("S" at checkout)
export const STORE_TTL_MS = 30 * 60_000;

export type Store = { id: string; name: string; addr: string; tel: string };

/** The chosen store travels in a signed cookie, so placeOrder can trust it without trusting the form. */
export function signStore(s: Store, secret: string, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ ...s, exp: now + STORE_TTL_MS })).toString("base64url");
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

export function verifyStore(cookie: string | undefined, secret: string, now = Date.now()): Store | null {
  const [body, mac] = (cookie ?? "").split(".");
  if (!body || !mac) return null;
  const want = createHmac("sha256", secret).update(body).digest("base64url");
  if (mac.length !== want.length || !timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return null;
  try {
    const v = JSON.parse(Buffer.from(body, "base64url").toString());
    if (typeof v.exp !== "number" || v.exp < now || !v.id || !v.name) return null;
    return { id: String(v.id), name: String(v.name), addr: String(v.addr ?? ""), tel: String(v.tel ?? "") };
  } catch { return null; }
}

/** Encrypted fields of the store-map request (NPA-B51). `token` is one-off: the order does not exist yet. */
export function storeMapParams(o: { token: string; returnUrl: string; lgsType: string; shipType: string; timeStamp: number; extra?: string }) {
  return {
    MerchantOrderNo: o.token, LgsType: o.lgsType, ShipType: o.shipType, ReturnURL: o.returnUrl, TimeStamp: o.timeStamp,
    ...(o.extra && { ExtraData: o.extra }),
  };
}

/** What NewebPay sends back after the shopper picks a store (decrypted JSON or query string). */
export function parseStoreReturn(plain: string): (Store & { token: string }) | null {
  let r: Record<string, unknown>;
  try { r = JSON.parse(plain); } catch { r = Object.fromEntries(new URLSearchParams(plain)); }
  if (typeof r.Result === "string") { try { r = JSON.parse(r.Result); } catch { /* keep r */ } }
  const id = r.StoreID, name = r.StoreName;
  if (typeof id !== "string" && typeof id !== "number") return null;
  if (typeof name !== "string" || !name) return null;
  return { id: String(id), name, addr: typeof r.StoreAddr === "string" ? r.StoreAddr : "", tel: typeof r.StoreTel === "string" ? r.StoreTel : "", token: typeof r.MerchantOrderNo === "string" ? r.MerchantOrderNo : "" };
}

/** "+886912345678" → "0912345678" (the logistics API wants the 10-digit local mobile number). */
export const localMobile = (e164: string) => (e164.startsWith("+886") ? `0${e164.slice(4)}` : e164).replace(/\D/g, "");

/** Encrypted fields of createShipment (NPA-B52). TradeType 3 = pickup only: the shopper already paid online. */
export function createShipmentParams(o: { number: string; total: number; name: string; phone: string; email: string; storeId: string; notifyUrl: string; itemDesc: string; lgsType: string; shipType: string; timeStamp: number }) {
  return {
    MerchantOrderNo: o.number, TradeType: 3, UserName: o.name.slice(0, 20), UserTel: localMobile(o.phone), UserEmail: o.email.slice(0, 50),
    StoreID: o.storeId, Amt: o.total, NotifyURL: o.notifyUrl, ItemDesc: o.itemDesc.slice(0, 100), LgsType: o.lgsType, ShipType: o.shipType, TimeStamp: o.timeStamp,
  };
}

/** getShipmentNo (NPA-B53) and printLabel (NPA-B54) take a JSON array of order numbers (at most 10 / 18 for 7-ELEVEN). */
export const getShipmentNoParams = (numbers: string[], timeStamp: number) => ({ MerchantOrderNo: JSON.stringify(numbers.slice(0, 10)), TimeStamp: timeStamp });
export const printLabelParams = (numbers: string[], lgsType: string, shipType: string, timeStamp: number) =>
  ({ LgsType: lgsType, ShipType: shipType, MerchantOrderNo: JSON.stringify(numbers.slice(0, 18)), TimeStamp: timeStamp });

/** Error codes of the manual (appendix 6.1), in words the team can act on. */
const ERRORS: Record<string, string> = {
  "1101": "Creating the shipment failed", "1102": "Merchant not found", "1103": "A shipment with this order number already exists", "1104": "Logistics is not switched on for this carrier",
  "1105": "The store information is wrong or empty", "1106": "This server's IP is not allowed by NewebPay", "1107": "NewebPay has no payment for this order number", "1108": "NewebPay could not look up the shipment",
  "1109": "No shipment found", "1110": "NewebPay could not change the shipment", "1111": "The shipment can no longer be changed", "1112": "Changing the shipment failed", "1113": "NewebPay could not look up the status history",
  "1114": "Prepaid balance too low: top up the logistics prepaid balance in NewebPay, then retry", "1115": "Getting the shipping number failed", "1116": "The shipment already exists",
  "2100": "Data format error", "2101": "Version error", "2102": "UID_ is empty", "2103": "Pickup with payment is limited to NT$20,000", "2104": "Pickup-only orders are limited to NT$20,000",
  "2105": "At most 10 shipping numbers at a time", "2106": "Too many labels at once", "4101": "IP restricted", "4103": "HashData_ check failed (wrong HashKey / HashIV?)", "4104": "Cannot decrypt (wrong HashKey / HashIV?)",
};
export const lgsErrorText = (code: string, message?: string) => (ERRORS[code] ? `${code}: ${ERRORS[code]}` : `${code}${message ? `: ${message}` : ""}`);

/** getShipmentNo reply → the shipping number and the kiosk print code, or the error. */
export function parseShipmentNo(r: Record<string, unknown>): { lgsNo: string; printNo: string } | { error: string } {
  const pick = (v: unknown) => (Array.isArray(v) ? (v[0] as Record<string, unknown> | undefined) : (v as Record<string, unknown> | undefined));
  const bad = pick(r.ERROR); const good = pick(r.SUCCESS);
  if (good?.LgsNo) return { lgsNo: String(good.LgsNo), printNo: String(good.StorePrintNo ?? "") };
  const code = String(bad?.ErrorCode ?? good?.ErrorCode ?? "1115");
  return { error: lgsErrorText(code) };
}

// ── status push (NPA-B58) ───────────────────────────────────────────────────────────────────────
/** RetId → what it means for us. `move` = the order status it may advance to (forward only, never backwards); `problem` = the team must look. */
export type Effect = { move?: "shipping" | "arrived" | "picked_up"; problem?: boolean };
export function statusEffect(retId: string): Effect {
  switch (retId) {
    case "2": case "4": return { move: "shipping" }; // store received / at the logistics centre
    case "5": return { move: "arrived" }; // arrived at the pickup store
    case "6": return { move: "picked_up" }; // the shopper picked it up
    case "0_1": case "1": return {}; // not processed / processing: just show the text
    default: return { problem: true }; // expired number, cancelled, re-picked or closed store, returns, compensation, abnormal receipt …
  }
}

export type StatusPush = { number: string; retId: string; text: string; at: Date | null; lgsNo: string | null };
/** The decrypted push body (JSON or query string). Null when it lacks the order number or the status code. */
export function parseStatusPush(plain: string): StatusPush | null {
  let r: Record<string, unknown>;
  try { r = JSON.parse(plain); } catch { r = Object.fromEntries(new URLSearchParams(plain)); }
  if (typeof r.Result === "string") { try { r = JSON.parse(r.Result); } catch { /* keep r */ } }
  const number = r.MerchantOrderNo, retId = r.RetId ?? r.RetID;
  if (typeof number !== "string" || !number || (typeof retId !== "string" && typeof retId !== "number")) return null;
  const t = typeof r.EventTime === "string" ? new Date(r.EventTime.replace(" ", "T") + "+08:00") : null; // Taipei time
  return { number, retId: String(retId), text: typeof r.RetString === "string" ? r.RetString : "", at: t && !isNaN(t.getTime()) ? t : null, lgsNo: typeof r.LgsNo === "string" && r.LgsNo ? r.LgsNo : null };
}

/** getShipmentNo reply for several orders → per order number: its shipping number and kiosk code, or the error. */
export function parseShipmentNos(r: Record<string, unknown>): Map<string, { lgsNo: string; printNo: string } | { error: string }> {
  const list = (v: unknown) => (Array.isArray(v) ? v : v ? [v] : []) as Record<string, unknown>[];
  const out = new Map<string, { lgsNo: string; printNo: string } | { error: string }>();
  for (const e of list(r.SUCCESS)) if (e.MerchantOrderNo) out.set(String(e.MerchantOrderNo), e.LgsNo ? { lgsNo: String(e.LgsNo), printNo: String(e.StorePrintNo ?? "") } : { error: lgsErrorText(String(e.ErrorCode ?? "1115")) });
  for (const e of list(r.ERROR)) if (e.MerchantOrderNo) out.set(String(e.MerchantOrderNo), { error: lgsErrorText(String(e.ErrorCode ?? "1115")) });
  return out;
}
