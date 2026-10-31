"use client";
import { useT } from "@/i18n/client";
import { useRef, useState } from "react";
import { ProductImage } from "../../product-image";

// WF 1.3: swipe through the photos (scroll-snap); thumbnails jump to one. One photo = no controls.
export function ProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const t = useT();
  const strip = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  if (images.length <= 1) return <ProductImage src={images[0] ?? null} alt={alt} className="aspect-square w-full md:rounded-xl" />;

  const go = (i: number) => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: "smooth" });
  return (
    <div>
      <div
        ref={strip}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] md:rounded-xl [&::-webkit-scrollbar]:hidden"
      >
        {images.map((src, i) => (
          <ProductImage key={src} src={src} alt={t("{name} ({i} of {n})", { name: alt, i: i + 1, n: images.length })} className="aspect-square w-full shrink-0 snap-center" />
        ))}
      </div>
      <div className="mt-2 flex gap-2 overflow-x-auto px-5 md:px-0" role="tablist" aria-label={t("Photos")}>
        {images.map((src, i) => (
          <button key={src} type="button" role="tab" aria-selected={i === index} aria-label={t("Photo {i}", { i: i + 1 })} onClick={() => go(i)}
            className={`size-14 shrink-0 overflow-hidden rounded-md border-2 ${i === index ? "border-neutral-900" : "border-transparent opacity-70"}`}>
            <ProductImage src={src} alt="" className="size-full" />
          </button>
        ))}
      </div>
    </div>
  );
}
