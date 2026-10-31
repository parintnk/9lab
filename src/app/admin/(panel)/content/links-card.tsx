"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { isSafeLink, LIMITS } from "@/lib/content-core";
import type { NavGroup } from "@/lib/content-db";
import { DragHandle, SortableArea, useOrdered, useSortableItem } from "../_components/sortable";
import { useRun } from "../_components/use-run";
import { createLinkAction, deleteLinkAction, reorderLinksAction, updateLinkAction } from "./actions";

type L = { id: number; label: string; href: string; active: boolean };

function Row({ l }: { l: L }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const { ref, style, handle } = useSortableItem(l.id);
  const [d, setD] = useState(l);
  const dirty = d.label !== l.label || d.href !== l.href || d.active !== l.active;
  const refresh = () => router.refresh();
  const save = (next: L) => {
    if (!isSafeLink(next.href.trim())) return toast.add({ title: "Check the link", description: "Use a path like /products or an https:// link.", type: "error" });
    run(() => updateLinkAction(l.id, { label: next.label, href: next.href, active: next.active }), "Link saved", refresh);
  };
  return (
    <li ref={ref} style={style} className={`flex flex-wrap items-center gap-2 bg-card ${l.active ? "" : "opacity-60"}`}>
      <DragHandle handle={handle} label={`Drag “${l.label}” to reorder`} />
      <Input aria-label="Label" className="w-40 flex-1" value={d.label} maxLength={LIMITS.label} onChange={(e) => setD({ ...d, label: e.target.value })} />
      <Input aria-label="Link" className="w-56 flex-1" value={d.href} maxLength={300} onChange={(e) => setD({ ...d, href: e.target.value })} />
      <Switch aria-label={`${l.label} visible`} checked={d.active} disabled={pending} onCheckedChange={(v) => { setD({ ...d, active: v }); save({ ...d, active: v }); }} />
      <Button size="sm" variant="outline" disabled={pending || !dirty} onClick={() => save(d)}>Save</Button>
      <Button size="icon-sm" variant="outline" aria-label={`Delete ${l.label}`} disabled={pending} onClick={() => run(() => deleteLinkAction(l.id), "Link deleted", refresh)}><Trash2Icon /></Button>
    </li>
  );
}

export function LinksCard({ group, title, description, links }: { group: NavGroup; title: string; description: string; links: L[] }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const { items, move } = useOrdered(links);
  const [d, setD] = useState({ label: "", href: "" });
  const add = () => {
    if (!isSafeLink(d.href.trim())) return toast.add({ title: "Check the link", description: "Use a path like /products or an https:// link.", type: "error" });
    run(() => createLinkAction(group, d), "Link added", () => { setD({ label: "", href: "" }); router.refresh(); });
  };

  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle><CardDescription>{description} Drag the grip to reorder.</CardDescription></CardHeader>
      <CardContent>
        <FieldGroup>
          <SortableArea id={`links-${group}`} ids={items.map((l) => l.id)} onMove={async (from, to) => {
            const next = move(from, to);
            if (next) { await run(() => reorderLinksAction(group, next.map((l) => l.id)), ""); router.refresh(); }
          }}>
            <ul className="flex flex-col gap-2">{items.map((l) => <Row key={`${l.id}:${l.label}:${l.href}:${l.active}`} l={l} />)}</ul>
          </SortableArea>
          <Field orientation="horizontal" className="flex-wrap">
            <Input aria-label="New link label" className="w-40 flex-1" value={d.label} maxLength={LIMITS.label} placeholder="Label" onChange={(e) => setD({ ...d, label: e.target.value })} />
            <Input aria-label="New link address" className="w-56 flex-1" value={d.href} maxLength={300} placeholder="/pages/about or https://…" onChange={(e) => setD({ ...d, href: e.target.value })} />
            <Button disabled={pending || !d.label.trim() || !d.href.trim()} onClick={add}><PlusIcon data-icon="inline-start" />Add</Button>
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
