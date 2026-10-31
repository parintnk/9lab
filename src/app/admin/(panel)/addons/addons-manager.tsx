"use client";
import { useState } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { nt } from "@/lib/shop";
import { useRun } from "../_components/use-run";
import { deleteDealAction, saveDealAction, setDealActiveAction } from "./actions";

type Row = { variantId: number; name: string; price: number; dealPrice: number; active: boolean; stock: number };
type Opt = { value: string; label: string };

function DealRow({ r }: { r: Row }) {
  const { pending, run } = useRun();
  const [price, setPrice] = useState(String(r.dealPrice));
  const dirty = Number(price) !== r.dealPrice;
  return (
    <TableRow>
      <TableCell className="font-medium">{r.name}{r.stock === 0 && <Badge variant="outline" className="ml-2">Sold out</Badge>}</TableCell>
      <TableCell>{nt(r.price)}</TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Input aria-label={`Deal price for ${r.name}`} className="w-24" type="number" inputMode="numeric" min={1} value={price} onChange={(e) => setPrice(e.target.value)} />
          <Button size="sm" variant="outline" disabled={pending || !dirty} onClick={() => run(() => saveDealAction(r.variantId, Number(price)), "Deal price saved")}>Save</Button>
        </div>
      </TableCell>
      <TableCell><Switch aria-label={`Show ${r.name} in carts`} checked={r.active} disabled={pending} onCheckedChange={(v) => run(() => setDealActiveAction(r.variantId, v), v ? "Deal is on" : "Deal is off")} /></TableCell>
      <TableCell className="text-right">
        <AlertDialog>
          <AlertDialogTrigger render={<Button size="sm" variant="destructive" disabled={pending} />}>Delete</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this deal?</AlertDialogTitle>
              <AlertDialogDescription>{r.name} goes back to its normal price in every cart. Switch the deal off instead if you want it back later.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => run(() => deleteDealAction(r.variantId), "Deal deleted")}>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </TableCell>
    </TableRow>
  );
}

export function AddonsManager({ rows, options }: { rows: Row[]; options: Opt[] }) {
  const { pending, run } = useRun();
  const [variant, setVariant] = useState("");
  const [price, setPrice] = useState("");
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        {rows.length === 0 ? (
          <Empty><EmptyHeader><EmptyTitle>No deals yet</EmptyTitle><EmptyDescription>Add one on the right. It shows in the cart of anyone who has something else in it.</EmptyDescription></EmptyHeader></Empty>
        ) : (
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader><TableRow><TableHead>Option</TableHead><TableHead>Normal price</TableHead><TableHead>Deal price</TableHead><TableHead>On</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
              <TableBody>{rows.map((r) => <DealRow key={r.variantId} r={r} />)}</TableBody>
            </Table>
          </div>
        )}
      </div>
      <Card className="h-fit">
        <CardHeader><CardTitle>Add a deal</CardTitle><CardDescription>The deal price must be below the normal price.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={(e) => { e.preventDefault(); run(() => saveDealAction(Number(variant), Number(price)), "Deal added", () => { setVariant(""); setPrice(""); }); }}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="deal-variant">Product option</FieldLabel>
                <Select value={variant} items={options} onValueChange={(v) => v && setVariant(v)}>
                  <SelectTrigger id="deal-variant" className="w-full"><SelectValue placeholder="Choose an option" /></SelectTrigger>
                  <SelectContent><SelectGroup>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectGroup></SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="deal-price">Deal price (NT$)</FieldLabel>
                <Input id="deal-price" type="number" inputMode="numeric" min={1} value={price} onChange={(e) => setPrice(e.target.value)} required />
              </Field>
              <Button type="submit" className="self-start" disabled={pending || !variant || !price}>Add deal</Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
