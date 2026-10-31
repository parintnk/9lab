import { applyStatusPush } from "@/lib/logistics";

// NotifyURL of the logistics API: NewebPay posts every parcel status change here (arrived at the store, picked up, problems).
export async function POST(req: Request) {
  try {
    if (!(await applyStatusPush(await req.formData()))) return new Response("bad request", { status: 400 });
  } catch (e) {
    console.error("[newebpay logistics] failed", e);
    return new Response("error", { status: 500 }); // NewebPay retries
  }
  return new Response("SUCCESS");
}
