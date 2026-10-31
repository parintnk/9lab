import { inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { order, orderItem } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { ORDER_NUMBER } from "@/lib/order-flow";
import { SlipSheet, slipProps } from "../../(panel)/orders/[number]/packing-slip";
import { AutoPrint } from "./auto-print";

export const metadata = { title: "9Lab · Packing slips" };
const MAX = 50;

// Packing slips of several orders, one per printed page, with no admin chrome around them (outside the (panel) layout).
// Only paid orders that are not cancelled / returned; the numbers come from the list's ticked boxes.
export default async function SlipsPage({ searchParams }: PageProps<"/admin/print/slips">) {
  await requireAdmin();
  const { n } = await searchParams;
  const numbers = [...new Set(String(Array.isArray(n) ? n[0] : n ?? "").split(",").filter(Boolean))];
  if (!numbers.length || numbers.length > MAX || !numbers.every((x) => ORDER_NUMBER.test(x))) notFound();
  const rows = await db.select().from(order).where(inArray(order.number, numbers));
  const live = numbers.flatMap((x) => rows.filter((o) => o.number === x && o.paidAt && !["cancelled", "returned", "pending_payment"].includes(o.status)));
  const items = live.length ? await db.select().from(orderItem).where(inArray(orderItem.orderId, live.map((o) => o.id))) : [];
  const skipped = numbers.filter((x) => !live.some((o) => o.number === x));
  return (
    <main className="mx-auto max-w-3xl p-4">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-muted-foreground">{live.length} packing {live.length === 1 ? "slip" : "slips"}, one per page.{skipped.length > 0 && ` Not printed (unpaid, cancelled or returned): ${skipped.map((x) => `#${x}`).join(", ")}.`}</p>
        <AutoPrint />
      </div>
      {live.map((o) => (
        <div key={o.id} className="break-after-page last:break-after-auto print:p-0">
          <SlipSheet {...slipProps(o, items.filter((i) => i.orderId === o.id))} />
        </div>
      ))}
    </main>
  );
}
