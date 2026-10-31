import { NextResponse } from "next/server";
import { readStoreReturn } from "@/lib/logistics";
import { signStore, STORE_COOKIE, STORE_TTL_MS } from "@/lib/logistics-core";

// ReturnURL of NewebPay's 7-ELEVEN store map: the shopper's browser POSTs the chosen store here. We verify it is really from
// NewebPay, keep the store in a signed cookie (placeOrder trusts the cookie, never the form) and send the shopper back to checkout.
export async function POST(req: Request) {
  const base = process.env.BETTER_AUTH_URL!;
  const store = readStoreReturn(await req.formData());
  const res = NextResponse.redirect(`${base}/checkout${store ? "" : "?store=failed"}`, 303); // 303: the next request is a GET
  if (store) res.cookies.set(STORE_COOKIE, signStore(store, process.env.BETTER_AUTH_SECRET!), { httpOnly: true, sameSite: "lax", secure: base.startsWith("https"), maxAge: STORE_TTL_MS / 1000, path: "/" });
  return res;
}
