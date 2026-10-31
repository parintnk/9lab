import { ImageIcon } from "lucide-react";

/** Small product photo for admin tables; a muted tile when there is none. */
export function Thumb({ src, alt = "", className = "size-10" }: { src: string | null | undefined; alt?: string; className?: string }) {
  return src
    // eslint-disable-next-line @next/next/no-img-element -- our own /uploads files, already resized
    ? <img src={src} alt={alt} className={`${className} shrink-0 rounded-md border object-cover`} />
    : <div role="img" aria-label={alt || "No photo"} className={`${className} grid shrink-0 place-items-center rounded-md border bg-muted text-muted-foreground`}><ImageIcon className="size-4" /></div>;
}
