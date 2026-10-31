import { timingSafeEqual } from "node:crypto";
import { expireUnpaidOrders } from "@/lib/order-admin";

// Hourly clean-up of unpaid orders, called by the VPS crontab (scripts/expire-orders.sh). Off unless CRON_SECRET is set.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response("Not found", { status: 404 });
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return new Response("Unauthorized", { status: 401 });
  return Response.json({ cancelled: await expireUnpaidOrders() });
}
