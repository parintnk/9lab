import { open } from "@/lib/newebpay";

// ReturnURL: the customer's browser comes back here by cross-site POST (no Lax session cookie yet),
// so only redirect; 303 turns it into a GET that carries the cookie. Order state comes from notify.
export async function POST(req: Request) {
  const f = await req.formData();
  const to = (path: string) => Response.redirect(new URL(path, process.env.BETTER_AUTH_URL), 303);
  try {
    const r = open(String(f.get("TradeInfo")), String(f.get("TradeSha")));
    if (r.Status === "SUCCESS") return to(`/orders/${encodeURIComponent(r.Result.MerchantOrderNo)}`);
    return to(`/checkout?failed=${encodeURIComponent(r.Message)}`);
  } catch {
    return to("/checkout?failed=Payment+could+not+be+verified");
  }
}
