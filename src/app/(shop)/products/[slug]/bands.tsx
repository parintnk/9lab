import type { SectionKind } from "@/lib/section-kind";

type S = { id: number; title: string; body: string; kind: string };
const lines = (body: string) => body.split("\n").map((l) => l.trim()).filter(Boolean);
const check = <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--shop-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="flex-none"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

// Desktop only (hidden below lg, where the same sections are expandable rows): benefits band, numbered steps, tag pills. Drawn in admin order.
export function SectionBands({ sections }: { sections: S[] }) {
  const bands = sections.filter((s) => (["benefits", "steps", "tags"] as SectionKind[]).includes(s.kind as SectionKind));
  if (!bands.length) return null;
  return (
    <div className="mx-auto hidden w-full max-w-7xl flex-col gap-12 px-8 pb-12 lg:flex">
      {bands.map((s) => (
        <section key={s.id} aria-labelledby={`band-${s.id}`}>
          {s.kind === "benefits" && (
            <div className="rounded-3xl bg-[var(--shop-card)] px-12 py-10">
              <h2 id={`band-${s.id}`} className="text-2xl font-semibold text-[var(--shop-ink)]">{s.title}</h2>
              <ul className="mt-5 grid gap-x-12 gap-y-3 text-lg md:grid-cols-2">{lines(s.body).map((l, i) => <li key={i} className="flex items-start gap-3">{check}<span>{l}</span></li>)}</ul>
            </div>
          )}
          {s.kind === "steps" && (
            <>
              <h2 id={`band-${s.id}`} className="text-2xl font-semibold text-[var(--shop-ink)]">{s.title}</h2>
              <ol className="mt-6 grid gap-8" style={{ gridTemplateColumns: `repeat(${Math.min(Math.max(lines(s.body).length, 1), 4)}, minmax(0, 1fr))` }}>
                {lines(s.body).map((l, i) => (
                  <li key={i} className="flex flex-col items-center gap-3 text-center">
                    <span aria-hidden className="grid size-14 place-items-center rounded-full bg-[var(--shop-card)] text-xl font-semibold text-[var(--shop-accent)]">{i + 1}</span>
                    <span className="max-w-[14rem] text-[15px] leading-snug">{l}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
          {s.kind === "tags" && (
            <>
              <h2 id={`band-${s.id}`} className="text-2xl font-semibold text-[var(--shop-ink)]">{s.title}</h2>
              <ul className="mt-5 flex flex-wrap gap-3">{lines(s.body).map((l, i) => <li key={i} className="rounded-full border border-neutral-300 bg-white/60 px-5 py-2 text-sm">{l}</li>)}</ul>
            </>
          )}
        </section>
      ))}
    </div>
  );
}
