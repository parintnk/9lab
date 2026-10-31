"use client";
import { useRef, useState } from "react";
import { ImagePlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";

/**
 * Pick one or more photos and send them to POST /admin/upload (which checks, resizes and stores them).
 * Calls `onUploaded` with the stored URLs; files that fail are reported one by one.
 */
export function ImageUploader({ onUploaded, disabled, label = "Upload photos" }: { onUploaded: (urls: string[]) => Promise<void> | void; disabled?: boolean; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const urls: string[] = [];
    for (const f of Array.from(files)) {
      const fd = new FormData(); fd.set("file", f);
      try {
        const r = await fetch("/admin/upload", { method: "POST", body: fd });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.url) urls.push(j.url);
        else toast.add({ title: `Couldn't upload ${f.name}`, description: j.error ?? "Upload failed", type: "error" });
      } catch {
        toast.add({ title: `Couldn't upload ${f.name}`, description: "Network error", type: "error" });
      }
    }
    if (urls.length) await onUploaded(urls);
    if (input.current) input.current.value = ""; // allow picking the same file again
    setBusy(false);
  }

  return (
    <>
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => upload(e.target.files)} />
      <Button type="button" variant="outline" disabled={disabled || busy} onClick={() => input.current?.click()}>
        {busy ? <Spinner data-icon="inline-start" /> : <ImagePlusIcon data-icon="inline-start" />}
        {busy ? "Uploading…" : label}
      </Button>
    </>
  );
}
