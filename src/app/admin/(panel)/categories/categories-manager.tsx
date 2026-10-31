"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { arrayMove } from "@dnd-kit/sortable";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { categoryTree, slugify } from "@/lib/catalog-admin";
import { CategorySelect } from "../_components/category-select";
import { useRun } from "../_components/use-run";
import { DragHandle, SortableArea, useOrdered, useSortableItem } from "../_components/sortable";
import { createCategoryAction, deleteCategoryAction, reorderCategoriesAction, setCategoryActiveAction, updateCategoryAction } from "./actions";

type Row = { id: number; name: string; slug: string; parentId: number | null; sort: number; active: boolean; depth: number; products: number; children: number; below: number[] };
type Draft = { id: number | null; name: string; slug: string; parentId: number | null; slugTouched: boolean };

function CategoryRow({ c, siblings, position, pending, run, refresh, onEdit }: {
  c: Row; siblings: number[]; position: number; pending: boolean; refresh: () => void; onEdit: () => void;
  run: ReturnType<typeof useRun>["run"];
}) {
  const { ref, style, handle, dragging } = useSortableItem(c.id);
  const why = c.children ? "Has sub-categories" : c.products ? `${c.products} product${c.products === 1 ? "" : "s"} inside` : null;
  return (
    // Each row sits in a sortable context of its own siblings, so it can only be dragged among them.
    <SortableContext items={siblings} strategy={verticalListSortingStrategy}>
      <TableRow ref={ref} style={style} data-position={position} className={`${c.active ? "" : "bg-muted/40"} ${dragging ? "bg-card shadow-md" : ""}`}>
        <TableCell style={{ paddingLeft: `${0.25 + c.depth * 1.5}rem` }} className="font-medium">
          <span className="flex items-center gap-1">
            <DragHandle handle={handle} label={`Drag “${c.name}” to reorder`} />
            {c.depth > 0 && <span className="text-muted-foreground" aria-hidden>└</span>}{c.name}
            {!c.active && <Badge variant="outline" className="ml-1">Hidden</Badge>}
          </span>
        </TableCell>
        <TableCell className="hidden text-muted-foreground sm:table-cell">{c.slug}</TableCell>
        <TableCell className="text-right tabular-nums">{c.products}</TableCell>
        <TableCell><Switch aria-label={`${c.name} visible`} checked={c.active} disabled={pending} onCheckedChange={(v) => run(() => setCategoryActiveAction(c.id, v), v ? "Category is visible" : "Category hidden", refresh)} /></TableCell>
        <TableCell>
          <div className="flex items-center justify-end gap-1">
            <Button size="icon-sm" variant="outline" aria-label="Edit" disabled={pending} onClick={onEdit}><PencilIcon /></Button>
            <AlertDialog>
              <AlertDialogTrigger render={<Button size="icon-sm" variant="outline" aria-label="Delete" title={why ?? undefined} disabled={pending || !!why} />}><Trash2Icon /></AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete “{c.name}”?</AlertDialogTitle>
                  <AlertDialogDescription>This can&apos;t be undone. It is empty, so no product is affected.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep</AlertDialogCancel>
                  <AlertDialogAction variant="destructive" onClick={() => run(() => deleteCategoryAction(c.id), "Category deleted", refresh)}>Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </TableCell>
      </TableRow>
    </SortableContext>
  );
}

export function CategoriesManager({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [draft, setDraft] = useState<Draft | null>(null);
  const refresh = () => router.refresh();
  const { items, set } = useOrdered(rows);
  const list = categoryTree(items); // tree order, recomputed from the (possibly just re-dragged) sort values

  // Drag and drop moves a category among its siblings only (same parent). Dropping onto another family is ignored.
  const reorder = async (from: number, to: number) => {
    const a = list[from], over = list[to];
    if (!a || !over || a.id === over.id || a.parentId !== over.parentId) return;
    const sibs = list.filter((r) => r.parentId === a.parentId).map((r) => r.id);
    const next = arrayMove(sibs, sibs.indexOf(a.id), sibs.indexOf(over.id));
    set(items.map((r) => (next.includes(r.id) ? { ...r, sort: next.indexOf(r.id) } : r)));
    await run(() => reorderCategoriesAction(a.parentId, next), "");
    refresh(); // also snaps back if the save failed
  };

  // A category can't sit under itself or its own sub-categories.
  const banned = draft?.id ? new Set([draft.id, ...(rows.find((r) => r.id === draft.id)?.below ?? [])]) : new Set<number>();
  const options = list.filter((r) => !banned.has(r.id)).map((r) => ({ id: r.id, name: r.name, depth: r.depth }));

  const save = () => {
    if (!draft) return;
    const input = { name: draft.name, slug: draft.slug, parentId: draft.parentId };
    run(() => (draft.id ? updateCategoryAction(draft.id, input) : createCategoryAction(input)), draft.id ? "Category saved" : "Category added", () => { setDraft(null); refresh(); });
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Categories</h1>
          <p className="text-sm text-muted-foreground">Shoppers browse by these. A category also shows the products of its sub-categories.</p>
        </div>
        <Button onClick={() => setDraft({ id: null, name: "", slug: "", parentId: null, slugTouched: false })}><PlusIcon data-icon="inline-start" />New category</Button>
      </div>

      {list.length === 0 ? (
        <Empty><EmptyHeader><EmptyTitle>No categories yet</EmptyTitle><EmptyDescription>Add one, then assign products to it.</EmptyDescription></EmptyHeader></Empty>
      ) : (
        // dnd-kit renders hidden helper <div>s for screen readers, so its context must wrap the table, never sit inside <tbody>
        <SortableArea id="categories" ids={list.map((r) => r.id)} onMove={reorder}>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Category</TableHead><TableHead className="hidden sm:table-cell">Slug</TableHead><TableHead className="text-right">Products</TableHead><TableHead>Visible</TableHead><TableHead /></TableRow>
            </TableHeader>
            <TableBody>
              {list.map((c, i) => {
                const siblings = list.filter((r) => r.parentId === c.parentId).map((r) => r.id);
                return <CategoryRow key={c.id} c={c} siblings={siblings} position={i} pending={pending} run={run} refresh={refresh} onEdit={() => setDraft({ id: c.id, name: c.name, slug: c.slug, parentId: c.parentId, slugTouched: true })} />;
              })}
            </TableBody>
          </Table>
        </div>
        </SortableArea>
      )}

      <Dialog open={!!draft} onOpenChange={(o) => { if (!o) setDraft(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit category" : "New category"}</DialogTitle>
            <DialogDescription>{draft?.id ? "Changes show in the shop straight away." : "Pick a parent to make it a sub-category."}</DialogDescription>
          </DialogHeader>
          {draft && (
            <form id="category-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="cat-name">Name</FieldLabel>
                  <Input id="cat-name" value={draft.name} maxLength={80} required autoFocus onChange={(e) => setDraft({ ...draft, name: e.target.value, slug: draft.slugTouched ? draft.slug : slugify(e.target.value) })} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="cat-slug">Slug</FieldLabel>
                  <Input id="cat-slug" value={draft.slug} maxLength={80} required pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={(e) => setDraft({ ...draft, slug: e.target.value.toLowerCase(), slugTouched: true })} />
                  <FieldDescription>Used in the address: /products?category={draft.slug || "…"}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="cat-parent">Parent</FieldLabel>
                  <CategorySelect id="cat-parent" value={draft.parentId} onChange={(v) => setDraft({ ...draft, parentId: v })} options={options} none="Top level" />
                </Field>
              </FieldGroup>
            </form>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>Cancel</Button>
            <Button type="submit" form="category-form" disabled={pending || !draft?.name.trim() || !draft?.slug}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
