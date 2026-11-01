import type { BlockConfig } from "@/lib/content-core";

// One stroke style for all four icons (1.5px, 24px box).
const ICONS = {
  flask: <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M7.5 15h9" />,
  leaf: <path d="M20 4C9 4 4 9 4 15a5 5 0 0 0 5 5c6 0 11-5 11-16ZM4 20c3-6 6-9 11-12" />,
  shield: <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3ZM9 12l2 2 4-4" />,
  recycle: <path d="M7 7h8l-2-3M17 17H9l2 3M5 12a7 7 0 0 1 2-5M19 12a7 7 0 0 1-2 5M15 7l2 2.5M9 17l-2-2.5" />,
} as const;

// Desktop-only strip of up to 4 selling points under the hero.
export function Trust({ config }: { config: BlockConfig<"trust"> }) {
  if (!config.items.length) return null;
  return (
    <section aria-label="9Lab" className="mx-auto hidden w-full max-w-7xl px-8 lg:block">
      <ul className="grid divide-x divide-neutral-300" style={{ gridTemplateColumns: `repeat(${config.items.length}, minmax(0, 1fr))` }}>
        {config.items.map((it) => (
          <li key={it.title} className="flex items-center justify-center gap-4 px-4">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="var(--shop-accent)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="flex-none">{ICONS[it.icon]}</svg>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[var(--shop-ink)]">{it.title}</p>
              {it.text && <p className="text-xs text-neutral-600">{it.text}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
