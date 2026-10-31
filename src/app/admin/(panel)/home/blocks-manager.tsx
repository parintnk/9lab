"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExternalLinkIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { BLOCK_LABEL, BLOCK_TYPES, type BlockType } from "@/lib/content-core";
import { DragHandle, SortableArea, useOrdered, useSortableItem } from "../_components/sortable";
import { useRun } from "../_components/use-run";
import { createBlockAction, deleteBlockAction, reorderBlocksAction, setBlockActiveAction } from "./actions";

type Row = { id: number; type: string; label: string; active: boolean; summary: string | null };

function BlockRow({ r, pending, run, refresh }: { r: Row; pending: boolean; run: ReturnType<typeof useRun>["run"]; refresh: () => void }) {
  const { ref, style, handle } = useSortableItem(r.id);
  const name = r.label || BLOCK_LABEL[r.type as BlockType] || r.type;
  return (
    <li ref={ref} style={style} className={`flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3 ${r.active ? "" : "opacity-60"}`}>
      <DragHandle handle={handle} label={`Drag “${name}” to reorder`} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{name}</p>
        <p className="truncate text-xs text-muted-foreground">{BLOCK_LABEL[r.type as BlockType] ?? "Unknown type"}{r.summary ? ` · ${r.summary}` : ""}</p>
      </div>
      {r.summary === null && <Badge variant="destructive">Settings broken: skipped on the site</Badge>}
      <Switch aria-label={`${name} visible`} checked={r.active} disabled={pending} onCheckedChange={(v) => run(() => setBlockActiveAction(r.id, v), v ? "Block is visible" : "Block hidden", refresh)} />
      <Button size="icon-sm" variant="outline" aria-label={`Edit ${name}`} nativeButton={false} render={<Link href={`/admin/home/${r.id}`} />}><PencilIcon /></Button>
      <AlertDialog>
        <AlertDialogTrigger render={<Button size="icon-sm" variant="outline" aria-label={`Delete ${name}`} disabled={pending} />}><Trash2Icon /></AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{name}”?</AlertDialogTitle>
            <AlertDialogDescription>It is removed from the home page for good. Hiding it instead keeps its settings.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => run(() => deleteBlockAction(r.id), "Block deleted", refresh)}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

export function BlocksManager({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const refresh = () => router.refresh();
  const { items, move } = useOrdered(rows);
  const [type, setType] = useState<BlockType>("slides");
  const typeItems = BLOCK_TYPES.map((t) => ({ value: t, label: BLOCK_LABEL[t] }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Home page</h1>
          <p className="text-sm text-muted-foreground">The sections shoppers see, top to bottom. Drag the grip to reorder; hidden sections stay saved.</p>
        </div>
        <Button variant="outline" nativeButton={false} render={<Link href="/" target="_blank" />}><ExternalLinkIcon data-icon="inline-start" />Preview</Button>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader><CardTitle>Sections</CardTitle><CardDescription>{items.length} on the home page, top to bottom.</CardDescription></CardHeader>
        <CardContent>
      {items.length === 0 ? (
        <Empty className="border"><EmptyHeader><EmptyTitle>No sections yet</EmptyTitle><EmptyDescription>Until you add one, the home page just lists your products.</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <SortableArea id="blocks" ids={items.map((r) => r.id)} onMove={async (from, to) => {
          const next = move(from, to);
          if (next) { await run(() => reorderBlocksAction(next.map((r) => r.id)), ""); refresh(); }
        }}>
          <ul className="flex flex-col gap-2">{items.map((r) => <BlockRow key={r.id} r={r} pending={pending} run={run} refresh={refresh} />)}</ul>
        </SortableArea>
      )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Add a section</CardTitle><CardDescription>New sections start hidden. Fill them in, then switch them on.</CardDescription></CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Select value={type} items={typeItems} onValueChange={(v) => v && setType(v as BlockType)}>
            <SelectTrigger aria-label="Section type" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent><SelectGroup>{typeItems.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectGroup></SelectContent>
          </Select>
          <Button disabled={pending} onClick={() => run(() => createBlockAction(type), "Section added", (r) => router.push(`/admin/home/${r.id}`))}><PlusIcon data-icon="inline-start" />Add section</Button>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
