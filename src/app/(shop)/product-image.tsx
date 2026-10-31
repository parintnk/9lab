// ponytail: no photos yet; grey placeholder (like the prototype) until 9Lab uploads images (product.images).
export function ProductImage({ src, alt, className = "", label = "IMG" }: { src: string | null; alt: string; className?: string; label?: string }) {
  return src
    // eslint-disable-next-line @next/next/no-img-element -- remote admin uploads; switch to next/image once the host is known
    ? <img src={src} alt={alt} className={`object-cover ${className}`} />
    : <div role="img" aria-label={alt} className={`grid place-items-center bg-[#ececec] font-mono text-[10px] tracking-[.06em] text-[#777] ${className}`}>{label}</div>;
}
