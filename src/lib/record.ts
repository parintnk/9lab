import { appendFileSync, mkdirSync } from "node:fs";

/**
 * Recorder for the first real NewebPay / ezPay round trip: set NEWEBPAY_RECORD=<dir> and every request we send and every reply
 * we get (already decrypted, no keys: we only ever record the plain fields) is appended to <dir>/<kind>.jsonl. The files DO contain
 * shoppers' personal data (names, phones, emails, store, invoice choices): use test orders, keep the folder private, delete it after. Send those files
 * back to compare the real formats with what the sandbox returns. Off (a no-op) when the variable is not set.
 */
export function record(kind: "logistics" | "invoice", api: string, request: unknown, reply: unknown) {
  const dir = process.env.NEWEBPAY_RECORD;
  if (!dir) return;
  try {
    mkdirSync(dir, { recursive: true });
    appendFileSync(`${dir}/${kind}.jsonl`, JSON.stringify({ at: new Date().toISOString(), api, request, reply }) + "\n");
  } catch { /* recording must never break an order */ }
}
