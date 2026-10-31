import { createCipheriv, createDecipheriv, createHash, timingSafeEqual } from "node:crypto";

// NewebPay MPG (幕前支付). TradeInfo = AES-256-CBC(query string) hex, TradeSha = SHA256 over it, uppercase.
// Spec: 線上交易─幕前支付技術串接手冊 NDNF-1.2.6 (newebpay.com → 下載專區 → 金流API). Crypto is unit-tested
// against the manual's own example.
export const MPG_VERSION = "2.3";
export type Keys = { key: string; iv: string }; // HashKey 32 chars, HashIV 16 chars

const envKeys = (): Keys => ({ key: process.env.NEWEBPAY_HASH_KEY!, iv: process.env.NEWEBPAY_HASH_IV! });

export function encrypt(params: Record<string, string | number>, k = envKeys()) {
  const c = createCipheriv("aes-256-cbc", k.key, k.iv); // PKCS7 padding by default
  const qs = new URLSearchParams(Object.entries(params).map(([a, b]) => [a, String(b)])).toString();
  return c.update(qs, "utf8", "hex") + c.final("hex");
}

export function sha(tradeInfo: string, k = envKeys()) {
  return createHash("sha256").update(`HashKey=${k.key}&${tradeInfo}&HashIV=${k.iv}`).digest("hex").toUpperCase();
}

export type MpgResult = {
  Status: string; // "SUCCESS" or an error code
  Message: string;
  Result: {
    MerchantID: string; Amt: number; TradeNo: string; MerchantOrderNo: string; PaymentType?: string;
    // CVSCOM (convenience-store pickup) orders also return the store the customer chose on NewebPay's page
    StoreCode?: string; StoreName?: string; StoreAddr?: string; CVSCOMName?: string; CVSCOMPhone?: string; LgsNo?: string;
  };
};

/** Verify TradeSha, then decrypt. Throws on a forged or corrupted payload. */
export function open(tradeInfo: string, tradeSha: string, k = envKeys()): MpgResult {
  const a = Buffer.from(sha(tradeInfo, k)), b = Buffer.from(tradeSha);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("NewebPay TradeSha mismatch");
  const d = createDecipheriv("aes-256-cbc", k.key, k.iv);
  const r = JSON.parse(d.update(tradeInfo, "hex", "utf8") + d.final("utf8"));
  if (typeof r.Result === "string") r.Result = JSON.parse(r.Result); // some versions double-encode
  return r;
}

/** AES-256-CBC hex → text (the logistics API answers with the same encryption as MPG). */
export function decryptHex(hex: string, k = envKeys()) {
  const d = createDecipheriv("aes-256-cbc", k.key, k.iv);
  return d.update(hex, "hex", "utf8") + d.final("utf8");
}

/** Constant-time check of a HashData / TradeSha value. */
export function hashOk(encrypted: string, given: string, k = envKeys()) {
  const a = Buffer.from(sha(encrypted, k)), b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Form fields the browser POSTs to the MPG gateway. */
export function mpgForm(params: Record<string, string | number>, k = envKeys()) {
  const TradeInfo = encrypt(params, k);
  return { MerchantID: process.env.NEWEBPAY_MERCHANT_ID!, TradeInfo, TradeSha: sha(TradeInfo, k), Version: MPG_VERSION };
}
