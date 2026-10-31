"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { labelsFormAction } from "./actions";

const MAX = 18; // NewebPay prints at most 18 7-ELEVEN labels at a time
const MAX_SLIPS = 50;
const boxes = () => [...document.querySelectorAll<HTMLInputElement>("input[form=labels][name=n]")];

/** The checkboxes in the list are plain inputs tied to this form; this component only counts them and sends the ticked order numbers. */
export function LabelBar({ labels }: { labels: boolean }) {
  const router = useRouter();
  const [n, setN] = useState(0);
  const [homeTicked, setHomeTicked] = useState(false); // a home-delivery order has no parcel label
  const [pending, start] = useTransition();
  useEffect(() => {
    const count = () => { const on = boxes().filter((b) => b.checked); setN(on.length); setHomeTicked(on.some((b) => b.dataset.cvs !== "1")); };
    document.addEventListener("change", count);
    return () => document.removeEventListener("change", count);
  }, []);
  const print = () => {
    const numbers = boxes().filter((b) => b.checked).map((b) => b.value);
    const w = window.open("", "labels"); // opened now, in the click, so the popup is not blocked
    start(async () => {
      const r = await labelsFormAction(numbers);
      if ("error" in r) { w?.close(); toast.add({ title: "Couldn't print", description: r.error, type: "error" }); router.refresh(); return; }
      const f = document.createElement("form"); f.method = "POST"; f.action = r.action; f.target = "labels";
      for (const [k, v] of Object.entries(r.fields)) { const i = document.createElement("input"); i.type = "hidden"; i.name = k; i.value = v; f.appendChild(i); }
      document.body.appendChild(f); f.submit(); f.remove();
      toast.add({ title: `Printed ${r.printed} ${r.printed === 1 ? "label" : "labels"}`, description: r.skipped.length ? `Skipped: ${r.skipped.map((s) => `#${s.number} (${s.error})`).join("; ")}` : undefined, type: r.skipped.length ? "error" : "success" });
      router.refresh();
    });
  };
  const slips = () => {
    const numbers = boxes().filter((b) => b.checked).map((b) => b.value);
    window.open(`/admin/print/slips?n=${numbers.join(",")}`, "_blank"); // a print page with one slip per page
  };
  return (
    <form id="labels" onSubmit={(e) => e.preventDefault()} className="flex items-center gap-3 text-sm">
      {labels && <Button type="button" size="sm" disabled={pending || n === 0 || n > MAX || homeTicked} onClick={print}>{pending && <Spinner data-icon="inline-start" />}Print labels{n > 0 && ` (${n})`}</Button>}
      <Button type="button" size="sm" variant="outline" disabled={n === 0 || n > MAX_SLIPS} onClick={slips}>Print slips{n > 0 && ` (${n})`}</Button>
      <span className="text-muted-foreground">{n > MAX_SLIPS ? `Tick at most ${MAX_SLIPS} orders` : labels && n > MAX ? `Labels: tick at most ${MAX} orders` : labels && homeTicked ? "Home delivery orders have no parcel label (slips only)" : "Tick paid orders to print their labels and packing slips together"}</span>
    </form>
  );
}

/** Header checkbox: ticks (or clears) the first 18 eligible rows. */
export function SelectAll() {
  return (
    <input type="checkbox" aria-label="Select orders" className="size-4" onChange={(e) => {
      const on = e.currentTarget.checked;
      boxes().forEach((b, i) => { b.checked = on && i < MAX; });
      document.dispatchEvent(new Event("change"));
    }} />
  );
}
