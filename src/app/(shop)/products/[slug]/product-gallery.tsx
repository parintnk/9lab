"use client";
import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";
import { ProductImage } from "../../product-image";

// Prototype 1.3 gallery: a bordered square with ‹ › arrows and a zoom button, a row of 5-up thumbnails underneath.
export function ProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const t = useT();
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);
  const n = images.length;
  const go = (d: number) => setI((x) => (x + d + n) % n);

  useEffect(() => {
    if (!zoom) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setZoom(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [zoom]);

  const label = n > 1 ? `PRODUCT IMAGE · ${i + 1} / ${n}` : "PRODUCT IMAGE";
  const arrow = "absolute top-1/2 -mt-[18px] grid size-9 place-items-center text-[20px] text-neutral-900";
  return (
    <div className="flex flex-col gap-3.5 px-4 pt-4 md:px-0 md:pt-0 lg:sticky lg:top-24 lg:flex-row lg:gap-4 lg:self-start">
      <div className="relative border border-[#ddd] lg:flex-1 lg:overflow-hidden lg:rounded-2xl lg:border-0">
        <ProductImage src={images[i] ?? null} alt={n > 1 ? t("{name} ({i} of {n})", { name: alt, i: i + 1, n }) : alt} label={label} className="aspect-square w-full" />
        {n > 0 && (
          <button type="button" aria-label={t("Zoom")} onClick={() => setZoom(true)} className="absolute top-2.5 left-2.5 grid size-8 place-items-center rounded-full border border-[#bbb] bg-white">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#111" strokeWidth="1.6" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4M11 8v6M8 11h6" /></svg>
          </button>
        )}
        {n > 1 && <>
          <button type="button" aria-label={t("Previous photo")} onClick={() => go(-1)} className={`${arrow} left-1.5`}>‹</button>
          <button type="button" aria-label={t("Next photo")} onClick={() => go(1)} className={`${arrow} right-1.5`}>›</button>
        </>}
      </div>
      {n > 1 && (
        <div className="grid grid-cols-5 gap-1.5 lg:order-first lg:flex lg:w-20 lg:flex-none lg:flex-col lg:gap-3" role="tablist" aria-label={t("Photos")}>
          {images.map((src, k) => (
            <button key={src} type="button" role="tab" aria-selected={k === i} aria-label={t("Photo {i}", { i: k + 1 })} onClick={() => setI(k)}
              className={`aspect-square overflow-hidden lg:rounded-xl lg:transition-opacity ${k === i ? "ring-2 ring-neutral-900 ring-offset-0" : "lg:opacity-70 lg:hover:opacity-100"}`}>
              <ProductImage src={src} alt="" label={String(k + 1)} className="size-full" />
            </button>
          ))}
        </div>
      )}
      {zoom && (
        <div role="dialog" aria-modal="true" aria-label={alt} className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" onClick={() => setZoom(false)}>
          <button type="button" aria-label={t("Close")} className="absolute top-3 right-4 text-3xl leading-none text-white">×</button>
          {/* eslint-disable-next-line @next/next/no-img-element -- our own resized /uploads files */}
          <img src={images[i]} alt={alt} className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
