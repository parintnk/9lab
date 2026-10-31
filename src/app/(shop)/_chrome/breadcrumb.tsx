import Link from "next/link";

// "Home / Shop / OILY": small grey trail above a page title. The last item is the current page (no link).
export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[11px] text-neutral-500">
      <ol className="flex flex-wrap gap-x-1">
        {items.map((i, n) => (
          <li key={n} className="flex gap-1">
            {i.href ? <Link href={i.href} className="hover:underline">{i.label}</Link> : <span aria-current="page">{i.label}</span>}
            {n < items.length - 1 && <span aria-hidden>/</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
