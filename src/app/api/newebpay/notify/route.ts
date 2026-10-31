import { open } from "@/lib/newebpay";
import { markPaid } from "@/lib/orders";

// NotifyURL: server-to-server from NewebPay. The only place an order becomes "paid".
export async function POST(req: Request) {
  const f = await req.formData();
  let r;
  try {
    r = open(String(f.get("TradeInfo")), String(f.get("TradeSha")));
  } catch (e) {
    console.error("[newebpay notify] rejected", e);
    return new Response("bad request", { status: 400 });
  }
  if (r.Status === "SUCCESS") await markPaid(r); // throws → 500 → NewebPay retries
  return new Response("OK");
}
