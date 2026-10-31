"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useRun } from "../../_components/use-run";
import { DragHandle, SortableArea, useOrdered, useSortableItem } from "../../_components/sortable";
import { createSectionAction, deleteSectionAction, reorderSectionsAction, updateSectionAction } from "../actions";

type S = { id: number; title: string; body: string };

function Row({ s }: { s: S }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [d, setD] = useState({ title: s.title, body: s.body });
  const refresh = () => router.refresh();
  const { ref, style, handle } = useSortableItem(s.id);
  return (
    <div ref={ref} style={style} className="flex flex-col gap-3 bg-card">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={`t${s.id}`}>Title</FieldLabel>
          <Input id={`t${s.id}`} value={d.title} maxLength={80} onChange={(e) => setD({ ...d, title: e.target.value })} />
        </Field>
        <Field>
          <FieldLabel htmlFor={`b${s.id}`}>Content (one bullet per line)</FieldLabel>
          <Textarea id={`b${s.id}`} value={d.body} rows={4} maxLength={4000} onChange={(e) => setD({ ...d, body: e.target.value })} />
        </Field>
      </FieldGroup>
      <div className="flex items-center gap-1">
        <DragHandle handle={handle} label={`Drag “${s.title}” to reorder`} />
        <Button size="sm" disabled={pending || (d.title === s.title && d.body === s.body)} onClick={() => run(() => updateSectionAction(s.id, d), "Section saved", refresh)}>Save</Button>
        <AlertDialog>
          <AlertDialogTrigger render={<Button size="icon-sm" variant="outline" aria-label="Delete section" disabled={pending} className="ml-auto" />}><Trash2Icon /></AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete “{s.title}”?</AlertDialogTitle>
              <AlertDialogDescription>It disappears from the product page.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => run(() => deleteSectionAction(s.id), "Section deleted", refresh)}>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}

export function SectionsCard({ productId, sections }: { productId: number; sections: S[] }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [d, setD] = useState({ title: "", body: "" });
  const { items, move } = useOrdered(sections);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Details</CardTitle>
        <CardDescription>The expandable rows on the product page (highlights, how to use, ingredients…). Drag the grip to reorder.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <SortableArea id="sections" ids={items.map((s) => s.id)} onMove={async (from, to) => {
          const next = move(from, to);
          if (next) { await run(() => reorderSectionsAction(productId, next.map((s) => s.id)), ""); router.refresh(); }
        }}>
          {items.map((s) => (
            <div key={`${s.id}:${s.title}:${s.body}`} className="flex flex-col gap-4 pb-4">
              <Row s={s} />
              <Separator />
            </div>
          ))}
        </SortableArea>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="new-title">New section title</FieldLabel>
            <Input id="new-title" value={d.title} maxLength={80} placeholder="e.g. How to use" onChange={(e) => setD({ ...d, title: e.target.value })} />
          </Field>
          <Field>
            <FieldLabel htmlFor="new-body">Content (one bullet per line)</FieldLabel>
            <Textarea id="new-body" value={d.body} rows={3} maxLength={4000} onChange={(e) => setD({ ...d, body: e.target.value })} />
          </Field>
          <Button className="self-start" disabled={pending || !d.title.trim() || !d.body.trim()} onClick={() => run(() => createSectionAction(productId, d), "Section added", () => { setD({ title: "", body: "" }); router.refresh(); })}>
            <PlusIcon data-icon="inline-start" />Add section
          </Button>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
