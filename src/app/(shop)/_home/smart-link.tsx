import Link from "next/link";
import type { ReactNode } from "react";

/** Admin-set links are safe by construction (isSafeLink): a path stays in the app, anything else is an https URL. */
export function SmartLink({ href, className, children, label }: { href: string; className?: string; children: ReactNode; label?: string }) {
  return href.startsWith("/")
    ? <Link href={href} className={className} aria-label={label}>{children}</Link>
    : <a href={href} target="_blank" rel="noopener noreferrer" className={className} aria-label={label}>{children}</a>;
}
