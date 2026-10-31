// ponytail: no photos yet; tinted placeholder until 9Lab uploads images (product.images).
export function ProductImage({ src, alt, className = "" }: { src: string | null; alt: string; className?: string }) {
  return src
    // eslint-disable-next-line @next/next/no-img-element -- remote admin uploads; switch to next/image once the host is known
    ? <img src={src} alt={alt} className={`object-cover ${className}`} />
    : <div role="img" aria-label={alt} className={`grid place-items-center bg-neutral-100 text-xs text-neutral-400 ${className}`}>IMG</div>;
}
