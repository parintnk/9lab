// Prototype section heading: small, spaced, upper case, centred.
export function SectionTitle({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <h2 className={`text-center text-[15px] font-semibold tracking-[.16em] uppercase lg:text-[17px] ${className}`}>{children}</h2>;
}

/** Prototype pill button classes (outline; fills black on hover). */
export const pillOutline = "inline-flex h-10 min-w-44 items-center justify-center rounded-full border border-neutral-900 px-6 text-[13px] font-medium transition hover:bg-neutral-900 hover:text-white";
