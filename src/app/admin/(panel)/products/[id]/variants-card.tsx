"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LOW_STOCK, variantProblem } from "@/lib/catalog-admin";
import { toast } from "@/components/ui/toast";
import { useRun } from "../../_components/use-run";
import { createVariantAction, removeVariantAction, setVariantActiveAction, updateVariantAction } from "../actions";

type V = { id: number; name: string; price: number; compareAtPrice: number | null; stock: number; active: boolean; ordered: boolean };
type Draft = { name: string; price: string; compare: string; stock: string };
const toInput = (d: Draft) => ({ name: d.name, price: Number(d.price), compareAtPrice: d.compare.trim() === "" ? null : Number(d.compare), stock: Number(d.stock) });
const fromV = (v: V): Draft => ({ name: v.name, price: String(v.price), compare: v.compareAtPrice === null ? "" : String(v.compareAtPrice), stock: String(v.stock) });
const same = (a: Draft, b: Draft) => a.name === b.name && a.price === b.price && a.compare === b.compare && a.stock === b.stock;
const EMPTY: Draft = { name: "", price: "", compare: "", stock: "0" };

/** Check on the client first so the message is instant; the server checks again. */
function problem(d: Draft) {
  if (d.price.trim() === "" || d.stock.trim() === "") return "Fill in the price and the stock";
  return variantProblem(toInput(d));
}

function Inputs({ d, set, disabled }: { d: Draft; set: (d: Draft) => void; disabled?: boolean }) {
  const num = "w-24 text-right tabular-nums";
  return (
    <>
      <TableCell><Input aria-label="Option name" value={d.name} maxLength={60} disabled={disabled} placeholder="e.g. 50 ml" onChange={(e) => set({ ...d, name: e.target.value })} /></TableCell>
      <TableCell><Input aria-label="Price" className={num} inputMode="numeric" value={d.price} disabled={disabled} onChange={(e) => set({ ...d, price: e.target.value })} /></TableCell>
      <TableCell><Input aria-label="Compare-at price" className={num} inputMode="numeric" placeholder="—" value={d.compare} disabled={disabled} onChange={(e) => set({ ...d, compare: e.target.value })} /></TableCell>
      <TableCell><Input aria-label="Stock" className={num} inputMode="numeric" value={d.stock} disabled={disabled} onChange={(e) => set({ ...d, stock: e.target.value })} /></TableCell>
    </>
  );
}

function Row({ v }: { v: V }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const saved = fromV(v);
  const [d, setD] = useState(saved);
  const refresh = () => router.refresh();
  const save = () => { const p = problem(d); if (p) return toast.add({ title: "Check the option", description: p, type: "error" }); run(() => updateVariantAction(v.id, toInput(d)), "Option saved", refresh); };

  return (
    <TableRow className={v.active ? undefined : "bg-muted/40"}>
      <Inputs d={d} set={setD} disabled={pending} />
      <TableCell>
        <div className="flex items-center justify-end gap-1">
          {!v.active && <Badge variant="outline">Hidden</Badge>}
          {v.active && v.stock <= LOW_STOCK && <Badge variant="secondary">{v.stock === 0 ? "Sold out" : "Low"}</Badge>}
          <Button size="sm" variant="outline" disabled={pending || same(d, saved)} onClick={save}>Save</Button>
          {!v.active && <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => setVariantActiveAction(v.id, true), "Option is visible again", refresh)}>Show</Button>}
          <AlertDialog>
            <AlertDialogTrigger render={<Button size="icon-sm" variant="outline" aria-label="Remove option" disabled={pending} />}><Trash2Icon /></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove “{v.name}”?</AlertDialogTitle>
                <AlertDialogDescription>
                  {v.ordered ? "This option has been ordered before, so it will be hidden rather than deleted. Customers can no longer buy it; past orders keep working." : "It is deleted for good and removed from any cart that holds it."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => run(() => removeVariantAction(v.id), "Option removed", refresh)}>{v.ordered ? "Hide" : "Delete"}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </TableCell>
    </TableRow>
  );
}

export function VariantsCard({ productId, variants }: { productId: number; variants: V[] }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [d, setD] = useState(EMPTY);
  const add = () => {
    const p = problem(d);
    if (p) return toast.add({ title: "Check the option", description: p, type: "error" });
    run(() => createVariantAction(productId, toInput(d)), "Option added", () => { setD(EMPTY); router.refresh(); });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Options</CardTitle>
        <CardDescription>Sizes or sets, each with its own price and stock. Prices are whole NT$. The compare-at price shows struck through with a SALE tag.</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow><TableHead>Name</TableHead><TableHead>Price (NT$)</TableHead><TableHead>Compare at</TableHead><TableHead>Stock</TableHead><TableHead /></TableRow>
          </TableHeader>
          <TableBody>
            {variants.map((v) => <Row key={`${v.id}:${v.name}:${v.price}:${v.compareAtPrice}:${v.stock}:${v.active}`} v={v} />)}
            <TableRow>
              <Inputs d={d} set={setD} disabled={pending} />
              <TableCell className="text-right"><Button size="sm" disabled={pending || !d.name.trim()} onClick={add}><PlusIcon data-icon="inline-start" />Add</Button></TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
