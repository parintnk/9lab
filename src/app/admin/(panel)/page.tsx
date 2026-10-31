import { AlertTriangleIcon, ClockIcon, WalletIcon } from "lucide-react";
import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin-auth";
import { dashboardData } from "@/lib/admin-stats";
import { hoursSince, parseRange, pctChange, sumBy } from "@/lib/admin-stats-core";
import { parcelProblemCount, prepaidEmptyCount } from "@/lib/logistics";
import { nt } from "@/lib/shop";
import { CouponChart, MembersChart, MixCharts, PipelineChart, RevenueChart, Sparkline, TopProductsChart } from "./_dashboard/charts";
import { RangeToggle } from "./_dashboard/range-toggle";
import { StatusBadge } from "./_components/status-badge";

function Trend({ cur, prev }: { cur: number; prev: number }) {
  const p = pctChange(cur, prev);
  if (p === null) return <Badge variant="secondary">New</Badge>;
  return <Badge variant={p < 0 ? "destructive" : "secondary"}>{p > 0 ? "+" : ""}{p}%</Badge>;
}

function NoData({ children = "No data in this period" }: { children?: string }) {
  return (
    <Empty className="border-0 p-4">
      <EmptyHeader><EmptyTitle>{children}</EmptyTitle><EmptyDescription>It will appear here once there are orders.</EmptyDescription></EmptyHeader>
    </Empty>
  );
}

export default async function DashboardPage({ searchParams }: PageProps<"/admin">) {
  await requireAdmin();
  const days = parseRange((await searchParams).days);
  const [d, prepaid, parcelProblems] = await Promise.all([dashboardData(days), prepaidEmptyCount(), parcelProblemCount()]);

  const revenue = sumBy(d.current, (r) => r.revenue), prevRevenue = sumBy(d.previous, (r) => r.revenue);
  const orders = sumBy(d.current, (r) => r.orders), prevOrders = sumBy(d.previous, (r) => r.orders);
  const aov = orders ? Math.round(revenue / orders) : 0, prevAov = prevOrders ? Math.round(prevRevenue / prevOrders) : 0;
  const waitHours = hoursSince(d.toShip.oldest);
  const newMembers = sumBy(d.members, (r) => r.n);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Last {days} days, compared with the {days} days before. Days follow Taipei time.</p>
        </div>
        <RangeToggle days={days} />
      </div>

      {d.refunds > 0 && (
        <Alert variant="destructive">
          <WalletIcon />
          <AlertTitle>{d.refunds} {d.refunds === 1 ? "refund is" : "refunds are"} waiting</AlertTitle>
          <AlertDescription>
            Cancelled orders that were already paid. Send the money back in the NewebPay back office, then mark each one done.{" "}
            <Link href="/admin/orders?status=refund" className="font-medium underline underline-offset-4">Open refunds</Link>
          </AlertDescription>
        </Alert>
      )}

      {prepaid > 0 && (
        <Alert variant="destructive">
          <AlertTitle>{prepaid} {prepaid === 1 ? "paid order has" : "paid orders have"} no shipment: the logistics prepaid balance is empty</AlertTitle>
          <AlertDescription>Top up the prepaid balance in NewebPay, then open each order and press &quot;Create shipment&quot;. <Link href="/admin/orders?status=paid" className="font-medium underline underline-offset-4">View paid orders</Link></AlertDescription>
        </Alert>
      )}

      {parcelProblems > 0 && (
        <Alert variant="destructive">
          <AlertTriangleIcon />
          <AlertTitle>{parcelProblems} {parcelProblems === 1 ? "parcel needs" : "parcels need"} your attention</AlertTitle>
          <AlertDescription>NewebPay reported a problem (store closed, shipping number expired, parcel returned…). Open the order to see what it says.</AlertDescription>
        </Alert>
      )}

      {d.stale > 0 && (
        <Alert>
          <ClockIcon />
          <AlertTitle>{d.stale} {d.stale === 1 ? "order has" : "orders have"} waited over 24 hours for payment</AlertTitle>
          <AlertDescription>Usually ATM transfers that were never paid. They don&apos;t count as sales and don&apos;t hold stock, and are cancelled automatically after 3 days. <Link href="/admin/orders?status=pending_payment" className="font-medium underline underline-offset-4">View them</Link></AlertDescription>
        </Alert>
      )}

      {/* Bento grid: 12 columns on desktop, 6 on tablet, 1 on phone */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12">
        {/* KPIs */}
        <Card className="md:col-span-3 xl:col-span-3">
          <CardHeader>
            <CardDescription>Revenue</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{nt(revenue)}</CardTitle>
            <CardAction><Trend cur={revenue} prev={prevRevenue} /></CardAction>
          </CardHeader>
          <CardContent><Sparkline data={d.current.map((r) => r.revenue)} /></CardContent>
        </Card>
        <Card className="md:col-span-3 xl:col-span-3">
          <CardHeader>
            <CardDescription>Orders</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{orders}</CardTitle>
            <CardAction><Trend cur={orders} prev={prevOrders} /></CardAction>
          </CardHeader>
          <CardContent><Sparkline data={d.current.map((r) => r.orders)} /></CardContent>
        </Card>
        <Card className="md:col-span-3 xl:col-span-3">
          <CardHeader>
            <CardDescription>Average order value</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{nt(aov)}</CardTitle>
            <CardAction><Trend cur={aov} prev={prevAov} /></CardAction>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">Previous period: {nt(prevAov)}</CardContent>
        </Card>
        <Card className="md:col-span-3 xl:col-span-3">
          <CardHeader>
            <CardDescription>To ship now</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{d.toShip.n}</CardTitle>
            <CardAction>{d.toShip.n > 0 && <Badge variant={waitHours !== null && waitHours >= 24 ? "destructive" : "default"}>{waitHours !== null && waitHours >= 24 ? "Overdue" : "Action"}</Badge>}</CardAction>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {d.toShip.n === 0 ? "Nothing waiting. All caught up." : <>Paid orders not shipped yet. The oldest has waited {waitHours}h. <Link href="/admin/orders?status=to_ship" className="font-medium text-foreground underline underline-offset-4">Open</Link></>}
          </CardContent>
        </Card>

        {/* Revenue + pipeline */}
        <Card className="md:col-span-6 xl:col-span-8">
          <CardHeader><CardTitle>Revenue over time</CardTitle><CardDescription>Daily sales; dashed line is the previous period</CardDescription></CardHeader>
          <CardContent>{revenue + prevRevenue === 0 ? <NoData /> : <RevenueChart current={d.current} previous={d.previous} />}</CardContent>
        </Card>
        <Card className="md:col-span-6 xl:col-span-4">
          <CardHeader><CardTitle>Order pipeline</CardTitle><CardDescription>Orders created in this period, by status</CardDescription></CardHeader>
          <CardContent>{d.pipeline.length ? <PipelineChart rows={d.pipeline} /> : <NoData />}</CardContent>
        </Card>

        {/* Products, mix, members */}
        <Card className="md:col-span-3 xl:col-span-4">
          <CardHeader><CardTitle>Top products</CardTitle><CardDescription>Units sold, top 5</CardDescription></CardHeader>
          <CardContent>{d.top.length ? <TopProductsChart rows={d.top} /> : <NoData />}</CardContent>
        </Card>
        <Card className="md:col-span-3 xl:col-span-4">
          <CardHeader><CardTitle>Payment &amp; shipping</CardTitle><CardDescription>How paid orders were paid and sent</CardDescription></CardHeader>
          <CardContent>{d.pay.length ? <MixCharts pay={d.pay} ship={d.ship} /> : <NoData />}</CardContent>
        </Card>
        <Card className="md:col-span-6 xl:col-span-4">
          <CardHeader>
            <CardTitle>New members</CardTitle>
            <CardDescription>{newMembers} new in this period · {d.memberTotal} in total</CardDescription>
          </CardHeader>
          <CardContent>{newMembers ? <MembersChart rows={d.members} /> : <NoData />}</CardContent>
        </Card>

        {/* Recent orders + side column */}
        <Card className="md:col-span-6 xl:col-span-8">
          <CardHeader><CardTitle>Recent orders</CardTitle><CardDescription>Latest 8, any status</CardDescription></CardHeader>
          <CardContent>
            {d.recent.length === 0 ? <NoData>No orders yet</NoData> : (
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Order</TableHead><TableHead className="hidden sm:table-cell">Recipient</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Total</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {d.recent.map((o) => (
                    <TableRow key={o.number}>
                      <TableCell className="font-medium"><Link href={`/admin/orders/${o.number}`} className="underline-offset-4 hover:underline">#{o.number}</Link></TableCell>
                      <TableCell className="hidden max-w-40 truncate sm:table-cell">{o.recipient}</TableCell>
                      <TableCell><StatusBadge status={o.status} /></TableCell>
                      <TableCell className="text-right tabular-nums">{nt(o.total)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <div className="flex flex-col gap-4 md:col-span-6 xl:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle>Low stock</CardTitle>
              <CardDescription>5 or fewer left</CardDescription>
              {d.lowStock.length > 0 && <CardAction><AlertTriangleIcon className="size-4 text-muted-foreground" /></CardAction>}
            </CardHeader>
            <CardContent>
              {d.lowStock.length === 0 ? <p className="text-sm text-muted-foreground">Every option is well stocked.</p> : (
                <ul className="flex flex-col gap-2 text-sm">
                  {d.lowStock.map((s) => (
                    <li key={s.variantId} className="flex items-center justify-between gap-2">
                      <Link href={`/admin/products/${s.productId}`} className="min-w-0 truncate underline-offset-4 hover:underline">{s.name} <span className="text-muted-foreground">· {s.variant}</span></Link>
                      <Badge variant={s.stock === 0 ? "destructive" : "secondary"}>{s.stock === 0 ? "Sold out" : `${s.stock} left`}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Coupon performance</CardTitle><CardDescription>Claimed vs used, all time</CardDescription></CardHeader>
            <CardContent>{d.coupons.length ? <CouponChart rows={d.coupons} /> : <NoData>No coupons yet</NoData>}</CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
