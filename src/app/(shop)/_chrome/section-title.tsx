// Prototype section heading: small, spaced, upper case, centred.
export function SectionTitle({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <h2 className={`text-center text-[15px] font-semibold tracking-[.16em] uppercase lg:flex lg:items-center lg:justify-center lg:gap-4 lg:text-[15px] lg:before:h-px lg:before:w-8 lg:before:bg-neutral-400 lg:after:h-px lg:after:w-8 lg:after:bg-neutral-400 ${className}`}>{children}</h2>;
}

/** Prototype pill button classes (outline; fills black on hover). */
export const pillOutline = "inline-flex h-10 min-w-44 items-center justify-center rounded-full border border-neutral-900 px-6 text-[13px] font-medium transition hover:bg-neutral-900 hover:text-white";
