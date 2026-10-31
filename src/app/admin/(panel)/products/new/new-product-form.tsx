"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { slugify } from "@/lib/catalog-admin";
import { CategorySelect, type CategoryOption } from "../../_components/category-select";
import { useRun } from "../../_components/use-run";
import { createProductAction } from "../actions";

export function NewProductForm({ categories }: { categories: CategoryOption[] }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false); // stop auto-filling the slug once the admin edits it
  const [categoryId, setCategoryId] = useState<number | null>(null);

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>New product</CardTitle>
        <CardDescription>It starts hidden. Add photos, options and details on the next page, then switch it on.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => { e.preventDefault(); run(() => createProductAction({ name, slug, categoryId }), "Product created", (r) => router.push(`/admin/products/${r.id}`)); }}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="name">Name</FieldLabel>
              <Input id="name" value={name} maxLength={120} required onChange={(e) => { setName(e.target.value); if (!touched) setSlug(slugify(e.target.value)); }} />
            </Field>
            <Field>
              <FieldLabel htmlFor="slug">Slug</FieldLabel>
              <Input id="slug" value={slug} maxLength={80} required pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={(e) => { setTouched(true); setSlug(e.target.value.toLowerCase()); }} />
              <FieldDescription>The web address: /products/{slug || "…"}. Letters, numbers and dashes. Type it yourself for non-Latin names.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="category">Category</FieldLabel>
              <CategorySelect id="category" value={categoryId} onChange={setCategoryId} options={categories} />
            </Field>
            <Button type="submit" disabled={pending || !name.trim() || !slug} className="self-start">
              {pending && <Spinner data-icon="inline-start" />}Create product
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
