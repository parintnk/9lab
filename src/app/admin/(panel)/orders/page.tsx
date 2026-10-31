import { and, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { db } from "@/db";
import { order } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { PAYMENT_LABEL } from "@/lib/admin-stats-core";
import { escapeLike, PAGE_SIZE, parseOrderQuery, TAB_LABEL, TABS, type Tab } from "@/lib/order-flow";
import { taipeiDateTime } from "@/lib/format";
import { toTwMobile } from "@/lib/phone";
import { nt } from "@/lib/shop";
import { logisticsOn } from "@/lib/logistics";
import { RefundBadge, ReturnBadge, StatusBadge } from "../_components/status-badge";
import { LabelBar, SelectAll } from "./label-bar";

// Rows that can be ticked for printing: paid orders that are still alive (a packing slip works for any of them; a parcel label only for 7-ELEVEN ones, checked in the bar).
const canPrint = (o: { paidAt: Date | null; status: string }) => !!o.paidAt && !["cancelled", "returned", "pending_payment"].includes(o.status);

const where = (tab: Tab): SQL | undefined =>
  tab === "all" ? undefined : tab === "to_ship" ? inArray(order.status, ["paid", "preparing"]) : tab === "refund" ? eq(order.refundStatus, "needed") : tab === "returns" ? inArray(order.returnStatus, ["requested", "approved"]) : eq(order.status, tab);

async function tabCounts() {
  const [c] = await db.select({
    all: sql<number>`count(*)::int`,
    to_ship: sql<number>`(count(*) filter (where ${order.status} in ('paid','preparing')))::int`,
    shipping: sql<number>`(count(*) filter (where ${order.status} = 'shipping'))::int`,
    arrived: sql<number>`(count(*) filter (where ${order.status} = 'arrived'))::int`,
    picked_up: sql<number>`(count(*) filter (where ${order.status} = 'picked_up'))::int`,
    pending_payment: sql<number>`(count(*) filter (where ${order.status} = 'pending_payment'))::int`,
    cancelled: sql<number>`(count(*) filter (where ${order.status} = 'cancelled'))::int`,
    refund: sql<number>`(count(*) filter (where ${order.refundStatus} = 'needed'))::int`,
    returns: sql<number>`(count(*) filter (where ${order.returnStatus} in ('requested','approved')))::int`,
  }).from(order);
  return c;
}

function search(q: string): SQL | undefined {
  if (!q) return undefined;
  const like = `%${escapeLike(q)}%`;
  const phone = toTwMobile(q); // "0912 345 678" → "+886912345678", which is how phones are stored
  return or(
    ilike(order.number, like), ilike(order.email, like), ilike(order.recipientName, like), ilike(order.phone, like), ilike(order.recipientPhone, like),
    phone ? or(eq(order.phone, phone), eq(order.recipientPhone, phone)) : undefined,
  );
}

// WF back office · Orders. State lives in the URL (?status=&q=&page=) so every view is linkable.
export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const { tab, q, page } = parseOrderQuery(await searchParams);
  const filter = and(where(tab), search(q));
  const href = (over: { status?: Tab; page?: number }) => {
    const p = new URLSearchParams();
    const st = over.status ?? tab;
    if (st !== "all") p.set("status", st);
    if (q) p.set("q", q);
    if ((over.page ?? 1) > 1) p.set("page", String(over.page));
    return `/admin/orders${p.size ? `?${p}` : ""}`;
  };

  const [counts, total] = await Promise.all([tabCounts(), db.$count(order, filter)]);
  const labels = logisticsOn();
  const rows = await db.select().from(order).where(filter).orderBy(desc(order.createdAt), desc(order.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Orders</h1>
          <p className="text-sm text-muted-foreground">{total} {total === 1 ? "order" : "orders"}{q ? ` matching “${q}”` : ""}</p>
        </div>
        <form method="get" action="/admin/orders" className="flex w-full max-w-sm gap-2">
          {tab !== "all" && <input type="hidden" name="status" value={tab} />}
          <Input name="q" defaultValue={q} placeholder="Order no., phone, email or name" aria-label="Search orders" maxLength={60} />
          <Button type="submit" variant="outline"><SearchIcon data-icon="inline-start" />Search</Button>
        </form>
      </div>

      <div className="overflow-x-auto">
        <Tabs value={tab}>
          <TabsList variant="line">
            {TABS.map((t) => (
              <TabsTrigger key={t} value={t} nativeButton={false} render={<Link href={href({ status: t })} />}>
                {TAB_LABEL[t]}<span className="text-xs text-muted-foreground tabular-nums">{counts[t]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No orders found</EmptyTitle>
            <EmptyDescription>{q ? "Try a different search, or clear the filter." : "Orders will show up here as customers pay."}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
        {rows.some(canPrint) && <LabelBar labels={labels} />}
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                {rows.some(canPrint) && <TableHead className="w-8"><SelectAll /></TableHead>}
                <TableHead>Order</TableHead>
                <TableHead className="hidden md:table-cell">Date</TableHead>
                <TableHead className="hidden sm:table-cell">Recipient</TableHead>
                <TableHead className="hidden lg:table-cell">Shipping</TableHead>
                <TableHead className="hidden lg:table-cell">Payment</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((o) => (
                <TableRow key={o.id}>
                  {rows.some(canPrint) && <TableCell>{canPrint(o) && <input type="checkbox" form="labels" name="n" value={o.number} data-cvs={o.shipping === "cvs_711" ? "1" : "0"} aria-label={`Select #${o.number}`} className="size-4" />}</TableCell>}
                  <TableCell className="font-medium"><Link href={`/admin/orders/${o.number}`} className="underline-offset-4 hover:underline">#{o.number}</Link></TableCell>
                  <TableCell className="hidden text-muted-foreground tabular-nums md:table-cell">{taipeiDateTime(o.createdAt)}</TableCell>
                  <TableCell className="hidden max-w-48 truncate sm:table-cell">{o.recipientName}</TableCell>
                  <TableCell className="hidden lg:table-cell">{o.shipping === "cvs_711" ? "7-ELEVEN" : "Home"}</TableCell>
                  <TableCell className="hidden lg:table-cell">{PAYMENT_LABEL[o.paymentMethod ?? ""] ?? o.paymentMethod ?? "—"}</TableCell>
                  <TableCell><div className="flex flex-wrap gap-1"><StatusBadge status={o.status} /><ReturnBadge ret={o.status === "returned" ? null : o.returnStatus} /><RefundBadge refund={o.refundStatus} /></div></TableCell>
                  <TableCell className="text-right tabular-nums">{nt(o.total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        </div>
      )}

      {pages > 1 && (
        <Pagination>
          <PaginationContent>
            <PaginationItem>{page > 1 && <PaginationPrevious href={href({ page: page - 1 })} />}</PaginationItem>
            <PaginationItem><span className="px-3 text-sm text-muted-foreground">Page {page} of {pages}</span></PaginationItem>
            <PaginationItem>{page < pages && <PaginationNext href={href({ page: page + 1 })} />}</PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </>
  );
}
