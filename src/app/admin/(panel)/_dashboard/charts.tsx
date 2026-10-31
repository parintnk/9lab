"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Label, Line, LineChart, Pie, PieChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { PAYMENT_LABEL, STATUS_LABEL } from "@/lib/admin-stats-core";

const short = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n));
const md = (iso: string) => iso.slice(5).replace("-", "/"); // 2026-10-30 → 10/30

/* ── Revenue over time: current period vs the one before ─────────────────────────────────────── */
const revenueCfg = { revenue: { label: "Revenue", color: "var(--chart-1)" }, previous: { label: "Previous period", color: "var(--chart-3)" } } satisfies ChartConfig;

export function RevenueChart({ current, previous }: { current: { day: string; revenue: number }[]; previous: { revenue: number }[] }) {
  const data = current.map((d, i) => ({ label: md(d.day), revenue: d.revenue, previous: previous[i]?.revenue ?? 0 }));
  return (
    <ChartContainer config={revenueCfg} className="h-64 w-full">
      <AreaChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.5} />
            <stop offset="95%" stopColor="var(--color-revenue)" stopOpacity={0.05} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} />
        <YAxis tickLine={false} axisLine={false} width={40} tickFormatter={short} />
        <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
        <Area dataKey="previous" type="monotone" stroke="var(--color-previous)" strokeDasharray="4 4" fill="none" />
        <Area dataKey="revenue" type="monotone" stroke="var(--color-revenue)" fill="url(#fillRevenue)" />
        <ChartLegend content={<ChartLegendContent />} />
      </AreaChart>
    </ChartContainer>
  );
}

/* ── KPI sparkline ───────────────────────────────────────────────────────────────────────────── */
export function Sparkline({ data }: { data: number[] }) {
  const cfg = { v: { label: "Value", color: "var(--chart-1)" } } satisfies ChartConfig;
  return (
    <ChartContainer config={cfg} className="aspect-auto h-10 w-full">
      <AreaChart data={data.map((v, i) => ({ i, v }))} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
        <Area dataKey="v" type="monotone" stroke="var(--color-v)" fill="var(--color-v)" fillOpacity={0.15} strokeWidth={1.5} dot={false} isAnimationActive={false} />
      </AreaChart>
    </ChartContainer>
  );
}

/* ── Donuts: order pipeline, payment mix, shipping mix ───────────────────────────────────────── */
const STATUS_COLOR: Record<string, string> = {
  paid: "var(--chart-1)", preparing: "var(--chart-2)", shipping: "var(--chart-3)", arrived: "var(--chart-4)", picked_up: "var(--chart-5)",
  pending_payment: "var(--muted-foreground)", cancelled: "var(--destructive)", returned: "var(--destructive)",
};

function Donut({ data, config, centerLabel, className = "h-56" }: { data: { key: string; n: number; fill: string }[]; config: ChartConfig; centerLabel?: string; className?: string }) {
  const total = data.reduce((t, d) => t + d.n, 0);
  return (
    <ChartContainer config={config} className={`mx-auto aspect-square w-full ${className}`}>
      <PieChart>
        <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="key" />} />
        <Pie data={data} dataKey="n" nameKey="key" innerRadius="62%" strokeWidth={3}>
          <Label content={({ viewBox }) => {
            if (!viewBox || !("cx" in viewBox) || viewBox.cx == null || viewBox.cy == null) return null;
            return (
              <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-2xl font-bold">{total}</tspan>
                {centerLabel && <tspan x={viewBox.cx} y={viewBox.cy + 20} className="fill-muted-foreground text-xs">{centerLabel}</tspan>}
              </text>
            );
          }} />
        </Pie>
      </PieChart>
    </ChartContainer>
  );
}

/** Order pipeline: every order created in the period, by status. */
export function PipelineChart({ rows }: { rows: { status: string; n: number }[] }) {
  const order = ["paid", "preparing", "shipping", "arrived", "picked_up", "pending_payment", "cancelled", "returned"];
  const data = order.flatMap((s) => { const r = rows.find((x) => x.status === s); return r ? [{ key: s, n: r.n, fill: STATUS_COLOR[s] }] : []; });
  const config = Object.fromEntries(order.map((s) => [s, { label: STATUS_LABEL[s], color: STATUS_COLOR[s] }])) as ChartConfig;
  return (
    <div className="flex flex-col gap-3">
      <Donut data={data} config={config} centerLabel="orders" />
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        {data.map((d) => (
          <li key={d.key} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: d.fill }} />{STATUS_LABEL[d.key]}</span>
            <span className="font-medium tabular-nums">{d.n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const MIX_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const SHIP_LABEL: Record<string, string> = { cvs_711: "7-ELEVEN", home: "Home delivery" };

export function MixCharts({ pay, ship }: { pay: { key: string; n: number }[]; ship: { key: string; n: number }[] }) {
  const build = (rows: { key: string; n: number }[], label: Record<string, string>) => {
    const data = rows.map((r, i) => ({ ...r, fill: MIX_COLORS[i % MIX_COLORS.length] }));
    const config = Object.fromEntries(data.map((d) => [d.key, { label: label[d.key] ?? d.key, color: d.fill }])) as ChartConfig;
    return { data, config, label };
  };
  const groups = [{ title: "Payment", ...build(pay, PAYMENT_LABEL) }, { title: "Shipping", ...build(ship, SHIP_LABEL) }];
  return (
    <div className="grid grid-cols-2 gap-3">
      {groups.map((g) => (
        <div key={g.title} className="flex flex-col gap-2">
          <p className="text-center text-xs font-medium text-muted-foreground">{g.title}</p>
          <Donut data={g.data} config={g.config} className="h-36" />
          <ul className="flex flex-col gap-1 text-xs">
            {g.data.map((d) => (
              <li key={d.key} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5"><span className="size-2 shrink-0 rounded-full" style={{ background: d.fill }} /><span className="truncate">{g.label[d.key] ?? d.key}</span></span>
                <span className="font-medium tabular-nums">{d.n}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* ── Top products ────────────────────────────────────────────────────────────────────────────── */
const topCfg = { units: { label: "Units sold", color: "var(--chart-2)" } } satisfies ChartConfig;

// "Centella Sheet Mask · Box of 10" → "Centella Sheet M… · Box of 10": shorten the product, keep the option visible.
const productLabel = (v: string) => {
  const [name, variant] = v.split(" · ");
  return `${name.length > 16 ? `${name.slice(0, 15)}…` : name}${variant ? ` · ${variant}` : ""}`;
};

export function TopProductsChart({ rows }: { rows: { name: string; units: number; revenue: number }[] }) {
  return (
    <ChartContainer config={topCfg} className="aspect-auto h-60 w-full">
      <BarChart data={rows} layout="vertical" margin={{ left: 0, right: 12 }}>
        <CartesianGrid horizontal={false} />
        <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} width={150} tickFormatter={productLabel} />
        <XAxis type="number" hide />
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
        <Bar dataKey="units" fill="var(--color-units)" radius={4} />
      </BarChart>
    </ChartContainer>
  );
}

/* ── New members ─────────────────────────────────────────────────────────────────────────────── */
const membersCfg = { n: { label: "New members", color: "var(--chart-4)" } } satisfies ChartConfig;

export function MembersChart({ rows }: { rows: { day: string; n: number }[] }) {
  const data = rows.map((r) => ({ label: md(r.day), n: r.n }));
  return (
    <ChartContainer config={membersCfg} className="aspect-auto h-44 w-full">
      <LineChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} />
        <YAxis tickLine={false} axisLine={false} width={24} allowDecimals={false} />
        <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
        <Line dataKey="n" type="monotone" stroke="var(--color-n)" strokeWidth={2} dot={false} />
      </LineChart>
    </ChartContainer>
  );
}

/* ── Coupon performance ──────────────────────────────────────────────────────────────────────── */
const couponCfg = { claimed: { label: "Claimed", color: "var(--chart-3)" }, used: { label: "Used", color: "var(--chart-1)" } } satisfies ChartConfig;

export function CouponChart({ rows }: { rows: { code: string; claimed: number; used: number }[] }) {
  return (
    <ChartContainer config={couponCfg} className="aspect-auto h-44 w-full">
      <BarChart data={rows} margin={{ left: 0, right: 4, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="code" tickLine={false} axisLine={false} tickMargin={8} interval={0} tick={{ fontSize: 10 }} tickFormatter={(v: string) => (v.length > 8 ? `${v.slice(0, 7)}…` : v)} />
        <YAxis tickLine={false} axisLine={false} width={24} allowDecimals={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey="claimed" fill="var(--color-claimed)" radius={[4, 4, 0, 0]} />
        <Bar dataKey="used" fill="var(--color-used)" radius={[4, 4, 0, 0]} />
        <ChartLegend content={<ChartLegendContent />} />
      </BarChart>
    </ChartContainer>
  );
}
