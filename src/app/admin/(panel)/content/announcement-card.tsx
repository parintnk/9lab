"use client";
import { arrayMove } from "@dnd-kit/sortable";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { isSafeLink, LIMITS, type AnnouncementItem } from "@/lib/content-core";
import { DragHandle, SortableArea, useSortableItem } from "../_components/sortable";
import { useRun } from "../_components/use-run";
import { saveAnnouncementAction } from "./actions";

type Row = { k: number; text: string; link: string };

function Line({ row, onChange, onRemove }: { row: Row; onChange: (r: Row) => void; onRemove: () => void }) {
  const { ref, style, handle } = useSortableItem(row.k);
  return (
    <li ref={ref} style={style} className="flex items-center gap-2 bg-card">
      <DragHandle handle={handle} label="Drag to reorder" />
      <Input aria-label="Announcement text" value={row.text} maxLength={LIMITS.announcementText} placeholder="e.g. Free shipping over NT$1,500" onChange={(e) => onChange({ ...row, text: e.target.value })} />
      <Input aria-label="Link (optional)" className="w-56 max-sm:hidden" value={row.link} placeholder="/products (optional)" onChange={(e) => onChange({ ...row, link: e.target.value })} />
      <Button type="button" size="icon-sm" variant="outline" aria-label="Remove" onClick={onRemove}><Trash2Icon /></Button>
    </li>
  );
}

export function AnnouncementCard({ items }: { items: AnnouncementItem[] }) {
  const { pending, run } = useRun();
  const next = useRef(items.length);
  const toRows = (xs: AnnouncementItem[]): Row[] => xs.map((x, k) => ({ k, text: x.text, link: x.link ?? "" }));
  const [rows, setRows] = useState(() => toRows(items));
  const saved = JSON.stringify(items.map((x) => [x.text, x.link ?? ""]));
  const dirty = JSON.stringify(rows.map((r) => [r.text.trim(), r.link.trim()])) !== saved;

  const save = () => {
    const bad = rows.find((r) => r.link.trim() && !isSafeLink(r.link.trim()));
    if (bad) return toast.add({ title: "Check the link", description: "Use a path like /products or an https:// link.", type: "error" });
    run(() => saveAnnouncementAction(rows.filter((r) => r.text.trim()).map((r) => ({ text: r.text, link: r.link }))), "Announcement saved");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Announcement bar</CardTitle>
        <CardDescription>The thin bar above the header. With several lines it moves on every 4 seconds. Drag the grip to reorder. Up to {LIMITS.announcementItems}.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <SortableArea id="announcement" ids={rows.map((r) => r.k)} onMove={(from, to) => setRows((r) => arrayMove(r, from, to))}>
            <ul className="flex flex-col gap-2">
              {rows.map((r) => <Line key={r.k} row={r} onChange={(n) => setRows((x) => x.map((y) => (y.k === r.k ? n : y)))} onRemove={() => setRows((x) => x.filter((y) => y.k !== r.k))} />)}
            </ul>
          </SortableArea>
          {rows.length === 0 && <p className="text-sm text-muted-foreground">No announcement. The bar is hidden.</p>}
          <Field orientation="horizontal">
            <Button type="button" variant="outline" disabled={rows.length >= LIMITS.announcementItems} onClick={() => setRows((r) => [...r, { k: next.current++, text: "", link: "" }])}><PlusIcon data-icon="inline-start" />Add line</Button>
            <Button type="button" disabled={pending || !dirty} onClick={save}>Save announcement</Button>
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
