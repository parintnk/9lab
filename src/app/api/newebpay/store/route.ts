import { NextResponse } from "next/server";
import { readStoreReturn } from "@/lib/logistics";
import { MEMBER_TOKEN, signStore, STORE_COOKIE, STORE_TTL_MS } from "@/lib/logistics-core";

// ReturnURL of NewebPay's 7-ELEVEN store map: the shopper's browser POSTs the chosen store here. We verify it is really from
// NewebPay, keep the store in a signed cookie (placeOrder trusts the cookie, never the form) and send the shopper back to checkout.
export async function POST(req: Request) {
  const base = process.env.BETTER_AUTH_URL!;
  const store = readStoreReturn(await req.formData());
  // 303: the next request is a GET. From the profile the shopper goes on to save it as the default store (that GET carries the session cookie; this cross-site POST does not).
  const to = !store ? "/checkout?store=failed" : store.token.startsWith(MEMBER_TOKEN) ? "/api/member/default-store" : "/checkout";
  const res = NextResponse.redirect(`${base}${to}`, 303);
  if (store) res.cookies.set(STORE_COOKIE, signStore({ id: store.id, name: store.name, addr: store.addr, tel: store.tel }, process.env.BETTER_AUTH_SECRET!), { httpOnly: true, sameSite: "lax", secure: base.startsWith("https"), maxAge: STORE_TTL_MS / 1000, path: "/" });
  return res;
}
