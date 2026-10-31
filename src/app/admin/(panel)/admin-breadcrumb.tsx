"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";

const title = (s: string) => decodeURIComponent(s).replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

/** /admin/orders/9L26… → Admin › Orders › 9L26… */
export function AdminBreadcrumb() {
  const parts = usePathname().split("/").filter(Boolean).slice(1); // drop "admin"
  const crumbs = parts.length ? parts : ["dashboard"];
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem className="hidden md:block"><BreadcrumbLink render={<Link href="/admin" />}>Admin</BreadcrumbLink></BreadcrumbItem>
        <BreadcrumbSeparator className="hidden md:block" />
        {crumbs.map((c, i) => (
          <Fragment key={i}>
            {i > 0 && <BreadcrumbSeparator />}
            <BreadcrumbItem>
              {i === crumbs.length - 1
                ? <BreadcrumbPage>{title(c)}</BreadcrumbPage>
                : <BreadcrumbLink render={<Link href={`/admin/${parts.slice(0, i + 1).join("/")}`} />}>{title(c)}</BreadcrumbLink>}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
