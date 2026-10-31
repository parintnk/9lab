"use client";
import { useT } from "@/i18n/client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const FAV = ["/member/favorites", "/member/history", "/member/back-in-stock"];
const TOP = [["/member", "Profile"], ["/member/favorites", "My favorite"], ["/member/coupons", "My coupon"], ["/member/orders", "Orders"]] as const;
const SUB = [["/member/favorites", "My favorite"], ["/member/history", "Browsing history"], ["/member/back-in-stock", "Back in stock"]] as const;

/** Profile / My favorite / My coupon / Orders (shown under "Hi, name" on the profile page). */
export function MemberTabs() {
  const t = useT();
  const path = usePathname();
  const on = (href: string) => (href === "/member/favorites" ? FAV.includes(path) : path === href);
  return (
    <nav className="flex gap-[22px] overflow-x-auto border-b border-[#ddd] px-4 pt-4 text-[13px] whitespace-nowrap">
      {TOP.map(([href, label]) => (
        <Link key={href} href={href} aria-current={on(href) ? "page" : undefined}
          className="pb-2.5 text-[#888] aria-[current=page]:border-b-2 aria-[current=page]:border-neutral-900 aria-[current=page]:font-semibold aria-[current=page]:text-neutral-900">{t(label)}</Link>
      ))}
    </nav>
  );
}

/** My favorite / Browsing history / Back in stock: three equal tabs under the page title. */
export function FavTabs() {
  const t = useT();
  const path = usePathname();
  return (
    <>
      <h1 className="px-4 pt-5 pb-1 text-[20px] font-bold">{t("My favorite")}</h1>
      <nav className="mb-3 flex border-b border-[#ddd] text-[13px]">
        {SUB.map(([href, label]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
            className="flex-1 border-b-2 border-transparent px-1 py-3 text-center text-[#888] aria-[current=page]:border-neutral-900 aria-[current=page]:font-semibold aria-[current=page]:text-neutral-900">{t(label)}</Link>
        ))}
      </nav>
    </>
  );
}
