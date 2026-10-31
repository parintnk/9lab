"use client";
import { useT } from "@/i18n/client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [["/member", "Profile"], ["/member/favorites", "My favorite"], ["/member/history", "Browsing history"], ["/member/back-in-stock", "Back in stock"], ["/member/coupons", "My coupon"], ["/member/orders", "Orders"]] as const;

export function MemberTabs() {
  const t = useT();
  const path = usePathname();
  return (
    <nav className="-mx-5 mt-5 flex gap-5 overflow-x-auto border-b border-neutral-200 px-5 text-[13px]">
      {TABS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
          className="shrink-0 border-b-2 border-transparent pb-2.5 text-neutral-500 aria-[current=page]:border-neutral-900 aria-[current=page]:font-medium aria-[current=page]:text-neutral-900">
          {t(label)}
        </Link>
      ))}
    </nav>
  );
}
