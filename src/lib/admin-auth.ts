import { and, eq, gt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { adminLoginAttempt, adminSession, adminUser } from "@/db/schema";
import { hashPassword, hashToken, lockedOut, newSessionToken, verifyPassword } from "./admin-crypto";

const PROD = process.env.NODE_ENV === "production";
const COOKIE = PROD ? "__Secure-admin_session" : "admin_session"; // __Secure- needs the Secure flag, which dev (http) can't send
const PATH = "/admin"; // the cookie never travels with storefront requests
const TTL_MS = 12 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
// Verified against when the email is unknown, so "no such user" takes as long as "wrong password".
const DUMMY = hashPassword("dummy-password-for-timing");

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || "local"; // Caddy sets it in prod
}

/** Check credentials and start a session. Returns an error message, or null on success. */
export async function adminLogin(emailRaw: string, password: string): Promise<string | null> {
  const email = emailRaw.trim().toLowerCase();
  const ip = await clientIp();
  const since = new Date(Date.now() - WINDOW_MS);
  const fails = (col: typeof adminLoginAttempt.email | typeof adminLoginAttempt.ip, v: string) =>
    db.$count(adminLoginAttempt, and(eq(col, v), gt(adminLoginAttempt.at, since)));
  if (lockedOut(await fails(adminLoginAttempt.email, email), await fails(adminLoginAttempt.ip, ip))) return "Too many attempts. Try again in 15 minutes.";

  const [a] = await db.select().from(adminUser).where(eq(adminUser.email, email));
  const ok = await verifyPassword(password, a?.passwordHash ?? (await DUMMY));
  if (!a || !ok) {
    await db.insert(adminLoginAttempt).values({ email, ip });
    return "Wrong email or password";
  }

  await db.delete(adminLoginAttempt).where(eq(adminLoginAttempt.email, email));
  const token = newSessionToken();
  await db.insert(adminSession).values({ tokenHash: hashToken(token), adminId: a.id, expiresAt: new Date(Date.now() + TTL_MS) });
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: PROD, sameSite: "lax", path: PATH, maxAge: TTL_MS / 1000 });
  return null;
}

export async function adminLogout() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await db.delete(adminSession).where(eq(adminSession.tokenHash, hashToken(t)));
  jar.delete({ name: COOKIE, path: PATH });
}

/** The signed-in admin, or null. Cached per request. */
export const currentAdmin = cache(async () => {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const [a] = await db.select({ id: adminUser.id, email: adminUser.email })
    .from(adminSession).innerJoin(adminUser, eq(adminUser.id, adminSession.adminId))
    .where(and(eq(adminSession.tokenHash, hashToken(t)), gt(adminSession.expiresAt, new Date())));
  return a ?? null;
});

/** Call at the top of every admin page AND every admin server action / route handler. */
export async function requireAdmin() {
  const a = await currentAdmin();
  if (!a) redirect("/admin/login");
  return a;
}

export async function changeAdminPassword(adminId: number, current: string, next: string): Promise<string | null> {
  const [a] = await db.select().from(adminUser).where(eq(adminUser.id, adminId));
  if (!a || !(await verifyPassword(current, a.passwordHash))) return "Current password is wrong";
  await db.update(adminUser).set({ passwordHash: await hashPassword(next) }).where(eq(adminUser.id, adminId));
  await db.delete(adminSession).where(eq(adminSession.adminId, adminId)); // sign out everywhere; caller starts a fresh session
  return null;
}

