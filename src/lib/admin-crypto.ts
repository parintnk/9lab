import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// Pure crypto + policy for admin logins (no DB / cookies, so it's unit-testable). Stdlib only.
export const MIN_PASSWORD = 12;
export const MAX_FAILS_PER_EMAIL = 5; // per 15 minutes
export const MAX_FAILS_PER_IP = 20;

const KEYLEN = 64;
const run = (pw: string, salt: Buffer) => new Promise<Buffer>((res, rej) => scrypt(pw, salt, KEYLEN, (e, k) => (e ? rej(e) : res(k))));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${(await run(pw, salt)).toString("hex")}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [alg, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "hex");
  const got = await run(pw, Buffer.from(salt, "hex"));
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Policy for new passwords. Returns an error message, or null when fine. */
export const passwordProblem = (pw: string) => (pw.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters` : null);

export const newSessionToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export const lockedOut = (failsForEmail: number, failsForIp: number) => failsForEmail >= MAX_FAILS_PER_EMAIL || failsForIp >= MAX_FAILS_PER_IP;
