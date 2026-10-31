"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";

// Prototype floating "+": opens the quick links (LINE, Instagram) and back to top. Links come from the store's social settings.
export function Fab({ line, instagram }: { line: string; instagram: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const item = "flex h-10 items-center rounded-full bg-white px-4 text-[12px] font-medium shadow-[0_2px_8px_rgba(0,0,0,.25)]";
  return (
    <div className="fixed right-4 bottom-6 z-30 flex flex-col items-end gap-2.5">
      {open && (
        <div className="flex flex-col items-end gap-2">
          {line && <a href={line} target="_blank" rel="noopener noreferrer" className={item}>LINE</a>}
          {instagram && <a href={instagram} target="_blank" rel="noopener noreferrer" className={item}>Instagram</a>}
          <button type="button" className={item} onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); setOpen(false); }}>{t("Back to top")}</button>
        </div>
      )}
      <button type="button" aria-expanded={open} aria-label={open ? t("Close quick menu") : t("Open quick menu")} onClick={() => setOpen((o) => !o)}
        className="grid size-[52px] place-items-center rounded-full bg-neutral-900 text-[26px] font-light text-white shadow-[0_2px_8px_rgba(0,0,0,.25)]">
        <span className={`inline-block transition-transform ${open ? "rotate-45" : ""}`}>+</span>
      </button>
    </div>
  );
}
