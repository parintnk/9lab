"use client";
import { useTransition } from "react";
import { toast } from "@/components/ui/toast";

type Outcome = { ok: true; note?: string } | { error: string };

/** Run a server action, then tell the admin what happened (toast). `pending` is true while it runs. */
export function useRun() {
  const [pending, start] = useTransition();
  const run = <T extends Outcome>(fn: () => Promise<T>, okTitle: string, then?: (r: Extract<T, { ok: true }>) => void) => new Promise<void>((resolve) => start(async () => {
    const r = await fn();
    if ("ok" in r) { if (okTitle) toast.add({ title: okTitle, description: r.note, type: "success" }); then?.(r as Extract<T, { ok: true }>); } // "" = quiet success (e.g. drag and drop)
    else toast.add({ title: "Couldn't do that", description: r.error, type: "error" });
    resolve();
  }));
  return { pending, run };
}
