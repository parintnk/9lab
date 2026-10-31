import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { PlusIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { db } from "@/db";
import { category, product, variant } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { LOW_STOCK, parseProductQuery, PRODUCT_TAB_LABEL, PRODUCT_TABS, type ProductTab } from "@/lib/catalog-admin";
import { escapeLike, PAGE_SIZE } from "@/lib/order-flow";
import { nt } from "@/lib/shop";
import { Thumb } from "../_components/thumb";

// Written out by hand: a correlated subquery must say "product"."id", or "id" could resolve to variant.id inside it.
const LOW = sql`exists (select 1 from "variant" v where v."product_id" = "product"."id" and v."active" and v."stock" <= ${LOW_STOCK})`;
const where = (tab: ProductTab): SQL | undefined =>
  tab === "active" ? eq(product.active, true) : tab === "hidden" ? eq(product.active, false) : tab === "low_stock" ? and(eq(product.active, true), LOW) : undefined;

async function counts() {
  const [c] = await db.select({
    all: sql<number>`count(*)::int`,
    active: sql<number>`(count(*) filter (where ${product.active}))::int`,
    hidden: sql<number>`(count(*) filter (where not ${product.active}))::int`,
    low_stock: sql<number>`(count(*) filter (where ${product.active} and ${LOW}))::int`,
  }).from(product);
  return c;
}

// Back office · Products. State lives in the URL (?status=&q=&page=).
export default async function ProductsAdminPage({ searchParams }: PageProps<"/admin/products">) {
  await requireAdmin();
  const { tab, q, page } = parseProductQuery(await searchParams);
  const like = q ? `%${escapeLike(q)}%` : null;
  const filter = and(where(tab), like ? or(ilike(product.name, like), ilike(product.slug, like)) : undefined);
  const href = (over: { status?: ProductTab; page?: number }) => {
    const p = new URLSearchParams();
    const st = over.status ?? tab;
    if (st !== "all") p.set("status", st);
    if (q) p.set("q", q);
    if ((over.page ?? 1) > 1) p.set("page", String(over.page));
    return `/admin/products${p.size ? `?${p}` : ""}`;
  };

  const [tabCounts, total] = await Promise.all([counts(), db.$count(product, filter)]);
  const rows = await db.select({
    id: product.id, name: product.name, slug: product.slug, active: product.active, cover: sql<string | null>`${product.images}[1]`, category: category.name,
    min: sql<number | null>`min(${variant.price}) filter (where ${variant.active})`,
    max: sql<number | null>`max(${variant.price}) filter (where ${variant.active})`,
    stock: sql<number>`coalesce(sum(${variant.stock}) filter (where ${variant.active}), 0)::int`,
    lowest: sql<number | null>`min(${variant.stock}) filter (where ${variant.active})`,
    options: sql<number>`(count(${variant.id}) filter (where ${variant.active}))::int`,
  }).from(product).leftJoin(variant, eq(variant.productId, product.id)).leftJoin(category, eq(category.id, product.categoryId))
    .where(filter).groupBy(product.id, category.name).orderBy(desc(product.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Products</h1>
          <p className="text-sm text-muted-foreground">{total} {total === 1 ? "product" : "products"}{q ? ` matching “${q}”` : ""}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <form method="get" action="/admin/products" className="flex flex-1 gap-2 sm:w-72">
            {tab !== "all" && <input type="hidden" name="status" value={tab} />}
            <Input name="q" defaultValue={q} placeholder="Search name or slug" aria-label="Search products" maxLength={60} />
            <Button type="submit" variant="outline" size="icon" aria-label="Search"><SearchIcon /></Button>
          </form>
          <Button nativeButton={false} render={<Link href="/admin/products/new" />}><PlusIcon data-icon="inline-start" />New product</Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <Tabs value={tab}>
          <TabsList variant="line">
            {PRODUCT_TABS.map((t) => (
              <TabsTrigger key={t} value={t} nativeButton={false} render={<Link href={href({ status: t })} />}>
                {PRODUCT_TAB_LABEL[t]}<span className="text-xs text-muted-foreground tabular-nums">{tabCounts[t]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No products found</EmptyTitle>
            <EmptyDescription>{q || tab !== "all" ? "Try a different search or filter." : "Add your first product to start selling."}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="hidden md:table-cell">Category</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Stock</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                      <Thumb src={p.cover} />
                      <span className="min-w-0"><span className="block truncate font-medium underline-offset-4 hover:underline">{p.name}</span><span className="block truncate text-xs text-muted-foreground">{p.slug}</span></span>
                    </Link>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{p.category ?? <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="text-right tabular-nums">{p.min === null ? "—" : p.min === p.max ? nt(p.min) : `${nt(p.min)}–${nt(p.max!)}`}</TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">{p.options === 0 ? "—" : p.stock}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant={p.active ? "default" : "outline"}>{p.active ? "Active" : "Hidden"}</Badge>
                      {p.active && p.options === 0 && <Badge variant="destructive">No options</Badge>}
                      {p.active && p.options > 0 && p.lowest !== null && p.lowest <= LOW_STOCK && <Badge variant="secondary">{p.stock === 0 ? "Sold out" : "Low stock"}</Badge>}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
