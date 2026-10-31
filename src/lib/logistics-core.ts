// NewebPay logistics (物流服務 NDNS 1.0.0, docs/newebpay-all/05_物流API) rules: pure, no I/O.
// ponytail: built against the manual only: field formats are confirmed on the first real round trip with a test merchant.
import { createHmac, timingSafeEqual } from "node:crypto";

export const CVS_MAX = 20_000; // pickup orders are capped at NT$20,000 (manual errors 2103 / 2104)
export const STORE_COOKIE = "9lab_store";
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
export function parseStoreReturn(plain: string): Store | null {
  let r: Record<string, unknown>;
  try { r = JSON.parse(plain); } catch { r = Object.fromEntries(new URLSearchParams(plain)); }
  if (typeof r.Result === "string") { try { r = JSON.parse(r.Result); } catch { /* keep r */ } }
  const id = r.StoreID, name = r.StoreName;
  if (typeof id !== "string" && typeof id !== "number") return null;
  if (typeof name !== "string" || !name) return null;
  return { id: String(id), name, addr: typeof r.StoreAddr === "string" ? r.StoreAddr : "", tel: typeof r.StoreTel === "string" ? r.StoreTel : "" };
}
