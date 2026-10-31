import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin-auth";
import { taipeiDateTime } from "@/lib/format";
import { MEMBERS_PAGE, parseMemberQuery } from "@/lib/member-admin";
import { listMembers } from "@/lib/member-admin-db";
import { nt } from "@/lib/shop";

const phone = (p: string | null) => (p ? parsePhoneNumberFromString(p)?.formatNational() ?? p : "—");

// Back office · Members. State lives in the URL (?q=&page=) so every view is linkable. Read-only list; the detail page has the actions.
export default async function MembersPage({ searchParams }: PageProps<"/admin/members">) {
  await requireAdmin();
  const { q, page } = parseMemberQuery(await searchParams);
  const { rows, total } = await listMembers(q, page);
  const pages = Math.max(1, Math.ceil(total / MEMBERS_PAGE));
  const href = (p: number) => { const s = new URLSearchParams(); if (q) s.set("q", q); if (p > 1) s.set("page", String(p)); return `/admin/members${s.size ? `?${s}` : ""}`; };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Members</h1>
          <p className="text-sm text-muted-foreground">{total.toLocaleString("en-US")} {total === 1 ? "member" : "members"}{q && <> matching “{q}”</>}</p>
        </div>
        <form action="/admin/members" className="flex gap-2">
          <Input name="q" defaultValue={q} placeholder="Mobile, name or email" className="w-64" maxLength={100} aria-label="Search members" />
          <Button type="submit" variant="outline"><SearchIcon data-icon="inline-start" />Search</Button>
        </form>
      </div>

      {rows.length === 0 ? (
        <Empty><EmptyHeader><EmptyTitle>No members found</EmptyTitle><EmptyDescription>{q ? "Try a different search, or clear it." : "Members appear here when they sign in with their mobile."}</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead className="hidden sm:table-cell">Mobile</TableHead>
                <TableHead className="hidden lg:table-cell">Joined</TableHead>
                <TableHead className="text-right">Orders</TableHead>
                <TableHead className="hidden text-right md:table-cell">Spent</TableHead>
                <TableHead className="text-right">Points</TableHead>
                <TableHead className="hidden md:table-cell">Tier</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">
                    <Link href={`/admin/members/${encodeURIComponent(m.id)}`} className="underline-offset-4 hover:underline">{[m.lastName, m.firstName].filter(Boolean).join(" ") || m.name}</Link>
                    {m.createdVia === "guest" && <Badge variant="secondary" className="ml-2">Guest</Badge>}
                  </TableCell>
                  <TableCell className="hidden tabular-nums sm:table-cell">{phone(m.phone)}</TableCell>
                  <TableCell className="hidden text-muted-foreground tabular-nums lg:table-cell">{taipeiDateTime(m.createdAt).slice(0, 10)}</TableCell>
                  <TableCell className="text-right tabular-nums">{m.orders}</TableCell>
                  <TableCell className="hidden text-right tabular-nums md:table-cell">{nt(m.spent)}</TableCell>
                  <TableCell className="text-right tabular-nums">{m.points.toLocaleString("en-US")}</TableCell>
                  <TableCell className="hidden capitalize md:table-cell">{m.tier ?? "member"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {pages > 1 && (
        <Pagination>
          <PaginationContent>
            <PaginationItem>{page > 1 && <PaginationPrevious href={href(page - 1)} />}</PaginationItem>
            <PaginationItem><span className="px-3 text-sm text-muted-foreground">Page {page} of {pages}</span></PaginationItem>
            <PaginationItem>{page < pages && <PaginationNext href={href(page + 1)} />}</PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </>
  );
}
