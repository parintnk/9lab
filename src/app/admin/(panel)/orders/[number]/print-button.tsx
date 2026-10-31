"use client";
import { PrinterIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Prints one element of the page (the packing slip) on its own: its HTML plus this page's stylesheets go into a hidden iframe
 * that is printed, so nothing else on the page (sidebar, buttons) can leak into the printout.
 */
export function PrintButton({ target, label = "Print" }: { target: string; label?: string }) {
  const print = () => {
    const el = document.getElementById(target);
    if (!el) return;
    const frame = document.createElement("iframe");
    frame.setAttribute("data-print-frame", target);
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(frame);
    const d = frame.contentDocument!;
    const styles = [...document.querySelectorAll("link[rel=stylesheet], style")].map((n) => n.outerHTML).join("");
    d.open();
    d.write(`<!doctype html><html lang="${document.documentElement.lang}"><head><meta charset="utf-8"><title>${target}</title>${styles}<style>body{margin:12mm;background:#fff}#${target}{border:0!important;box-shadow:none!important;max-width:none!important;padding:0!important}</style></head><body>${el.outerHTML}</body></html>`);
    d.close();
    setTimeout(() => { frame.contentWindow?.focus(); frame.contentWindow?.print(); }, 500); // let the stylesheets load first
    setTimeout(() => frame.remove(), 60_000);
  };
  return <Button type="button" size="sm" variant="outline" onClick={print}><PrinterIcon data-icon="inline-start" />{label}</Button>;
}
