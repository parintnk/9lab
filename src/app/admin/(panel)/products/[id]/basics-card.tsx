"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExternalLinkIcon } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { SKIN_LABEL, SKIN_TYPES, type SkinType } from "@/lib/skin-types";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CategorySelect, type CategoryOption } from "../../_components/category-select";
import { useRun } from "../../_components/use-run";
import { deleteProductAction, updateProductAction } from "../actions";

type P = { id: number; name: string; slug: string; description: string; categoryId: number | null; skinTypes: SkinType[]; active: boolean };

export function BasicsCard({ p, categories, activeOptions, hasOrders }: { p: P; categories: CategoryOption[]; activeOptions: number; hasOrders: boolean }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [f, setF] = useState(p);
  const set = <K extends keyof P>(k: K, v: P[K]) => setF((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(f) !== JSON.stringify(p);
  const noOptions = activeOptions === 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Basics</CardTitle>
        <CardDescription>{p.active ? "Visible in the shop." : "Hidden from the shop."}</CardDescription>
        {p.active && <Button variant="outline" size="sm" nativeButton={false} className="col-start-2 row-span-2 row-start-1 self-start justify-self-end" render={<Link href={`/products/${p.slug}`} target="_blank" />}><ExternalLinkIcon data-icon="inline-start" />View in shop</Button>}
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => { e.preventDefault(); run(() => updateProductAction(p.id, { name: f.name, slug: f.slug, description: f.description, categoryId: f.categoryId, skinTypes: f.skinTypes, active: f.active }), "Saved", () => router.refresh()); }}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="name">Name</FieldLabel>
              <Input id="name" value={f.name} maxLength={120} required onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="slug">Slug</FieldLabel>
              <Input id="slug" value={f.slug} maxLength={80} required pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={(e) => set("slug", e.target.value.toLowerCase())} />
              <FieldDescription>The web address: /products/{f.slug}. Changing it breaks links people already have.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="description">Short description</FieldLabel>
              <Textarea id="description" value={f.description} rows={2} maxLength={500} onChange={(e) => set("description", e.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="category">Category</FieldLabel>
              <CategorySelect id="category" value={f.categoryId} onChange={(v) => set("categoryId", v)} options={categories} />
            </Field>
            <FieldSet>
              <FieldLegend variant="label">Skin types</FieldLegend>
              <FieldDescription>Which skin this product suits. Shoppers can filter by it.</FieldDescription>
              <div className="flex flex-wrap gap-4">
                {SKIN_TYPES.map((s) => (
                  <Field key={s} orientation="horizontal" className="w-auto">
                    <Checkbox id={`skin-${s}`} checked={f.skinTypes.includes(s)} onCheckedChange={(v) => set("skinTypes", v ? [...f.skinTypes, s] : f.skinTypes.filter((x) => x !== s))} />
                    <FieldLabel htmlFor={`skin-${s}`}>{SKIN_LABEL[s]}</FieldLabel>
                  </Field>
                ))}
              </div>
            </FieldSet>
            <Field orientation="horizontal">
              <Switch id="active" checked={f.active} disabled={noOptions && !f.active} onCheckedChange={(v) => set("active", v)} />
              <FieldLabel htmlFor="active">Visible in the shop</FieldLabel>
              {noOptions && <FieldDescription>Add at least one option first.</FieldDescription>}
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={pending || !dirty}>Save</Button>
              <AlertDialog>
                <AlertDialogTrigger render={<Button type="button" variant="destructive" disabled={pending || hasOrders} className="ml-auto" />}>Delete product</AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete “{p.name}”?</AlertDialogTitle>
                    <AlertDialogDescription>Its photos list, options and details are removed for good. This can&apos;t be undone.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep it</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={() => run(() => deleteProductAction(p.id), "Product deleted", () => router.push("/admin/products"))}>Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
            {hasOrders && <FieldDescription>This product has been ordered, so it can&apos;t be deleted. Switch off &quot;Visible&quot; to hide it instead.</FieldDescription>}
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
