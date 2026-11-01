"use client";
import { useT } from "@/i18n/client";
import { useEffect, useRef, useState } from "react";
import { SmartLink } from "./smart-link";

type Slide = { image: string; alt: string; link: string | null; eyebrow?: string; title?: string; text?: string; button?: string };

// WF 1.2 "HERO BANNER": swipe (scroll-snap), moves on by itself every 5 s, dots show where you are.
// Stops while pointed at / focused / touched, and for people who ask for less motion.
export function Slides({ items }: { items: Slide[] }) {
  const t = useT();
  const strip = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = items.length;

  const go = (i: number) => strip.current?.scrollTo({ left: ((i % n) + n) % n * strip.current.clientWidth, behavior: "smooth" });

  useEffect(() => {
    if (n < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => go(at + 1), 5000);
    return () => clearTimeout(t);
  }); // re-armed after every change of slide or pause state

  if (!n) return null;
  return (
    <section role="region" aria-roledescription="carousel" aria-label={t("Featured")} className="relative"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} onTouchStart={() => setPaused(true)} onTouchEnd={() => setPaused(false)}>
      <div ref={strip} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((s, i) => {
          // eslint-disable-next-line @next/next/no-img-element -- our own resized /uploads files
          const img = <img src={s.image} alt={s.alt} loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : "auto"} draggable={false} className="aspect-[4/5] w-full object-cover md:aspect-[21/9]" />;
          return (
            <div key={s.image + i} role="group" aria-roledescription="slide" aria-label={t("{i} of {n}", { i: i + 1, n })} className="relative w-full shrink-0 snap-center">
              {s.link ? <SmartLink href={s.link}>{img}</SmartLink> : img}
              {/* desktop only: the admin's text sits on the left of the picture; without a headline the picture stands alone */}
              {s.title && (
                <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-full items-center bg-gradient-to-r from-[var(--shop-bg)]/70 via-[var(--shop-bg)]/25 to-transparent lg:flex">
                  <div className="mx-auto w-full max-w-7xl px-8">
                    <div className="flex max-w-md flex-col items-start gap-4 text-[var(--shop-ink)]">
                      {s.eyebrow && <span className="rounded bg-[var(--shop-accent)] px-2.5 py-1 font-mono text-[11px] tracking-[.14em] text-white uppercase">{s.eyebrow}</span>}
                      <p className="text-4xl leading-[1.1] xl:text-5xl font-medium text-pretty">{s.title}</p>
                      {s.text && <p className="text-lg leading-snug text-[var(--shop-ink)]/80">{s.text}</p>}
                      {s.button && s.link && <span className="mt-2 inline-flex h-11 items-center gap-2 rounded-lg bg-[var(--shop-ink)] px-6 text-sm font-medium text-white">{s.button} <span aria-hidden>→</span></span>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {n > 1 && ["‹", "›"].map((c, k) => (
        <button key={c} type="button" aria-label={k ? t("Next") : t("Previous")} onClick={() => go(at + (k ? 1 : -1))}
          className={`absolute top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-2xl text-neutral-900 transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 lg:grid ${k ? "right-6" : "left-6"}`}>{c}</button>
      ))}
      {n > 1 && (
        <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5">
          {items.map((_, i) => (
            <button key={i} type="button" aria-label={t("Go to slide {i}", { i: i + 1 })} aria-current={i === at} onClick={() => go(i)}
              className={`h-1 transition-all ${i === at ? "w-[18px] bg-white" : "w-1.5 bg-white/60"}`} />
          ))}
        </div>
      )}
    </section>
  );
}
