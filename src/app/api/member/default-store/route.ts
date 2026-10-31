import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { STORE_COOKIE, verifyStore } from "@/lib/logistics-core";

// After the shopper picked a store from the profile: save it as the default pickup store. The store comes from the signed cookie
// set by /api/newebpay/store (never from the URL), and only a signed-in member can save it.
export async function GET() {
  const base = process.env.BETTER_AUTH_URL!;
  const session = await auth.api.getSession({ headers: await headers() });
  const jar = await cookies();
  const store = verifyStore(jar.get(STORE_COOKIE)?.value, process.env.BETTER_AUTH_SECRET!);
  if (!session) return NextResponse.redirect(`${base}/login?next=/member`);
  if (store) await db.update(user).set({ defaultStoreId: store.id, defaultStoreName: store.name, defaultStoreAddr: store.addr }).where(eq(user.id, session.user.id));
  const res = NextResponse.redirect(`${base}/member${store ? "" : "?store=failed"}`);
  res.cookies.delete(STORE_COOKIE); // the checkout picks its own store
  return res;
}
