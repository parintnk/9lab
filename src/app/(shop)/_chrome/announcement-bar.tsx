"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";
import type { AnnouncementItem } from "@/lib/content-core";

// WF "A": scrolls every 4 s, arrows to move by hand. Stops while hovered / focused and for people who ask for less motion.
export function AnnouncementBar({ items }: { items: AnnouncementItem[] }) {
  const t = useT();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = items.length;
  const at = n ? i % n : 0;

  useEffect(() => {
    if (n < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => x + 1), 4000);
    return () => clearInterval(t);
  }, [n, paused]);

  if (!n) return null;
  const item = items[at];
  const go = (d: number) => setI((x) => ((x % n) + d + n) % n); // `i` keeps counting up while it auto-plays; wrap it back into range

  return (
    <div role="region" aria-roledescription="carousel" aria-label={t("Announcements")} className="flex h-8 items-center justify-center gap-3 bg-neutral-200 px-3 text-[11px] tracking-wide"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      {n > 1 && <button type="button" aria-label={t("Previous announcement")} onClick={() => go(-1)} className="px-1 text-base leading-none">‹</button>}
      <p className="min-w-0 truncate text-center" aria-live={paused ? "polite" : "off"}>
        {item.link ? <Link href={item.link} className="underline underline-offset-2">{item.text}</Link> : item.text}
      </p>
      {n > 1 && <button type="button" aria-label={t("Next announcement")} onClick={() => go(1)} className="px-1 text-base leading-none">›</button>}
    </div>
  );
}
