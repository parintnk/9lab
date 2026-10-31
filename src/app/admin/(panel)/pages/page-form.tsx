"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExternalLinkIcon } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PAGE_LIMITS } from "@/lib/content-core";
import { slugify } from "@/lib/catalog-admin";
import { useRun } from "../_components/use-run";
import { createPageAction, deletePageAction, updatePageAction } from "./actions";

type Values = { slug: string; title: string; body: string; active: boolean };

export function PageForm({ id, initial }: { id?: number; initial: Values }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [f, setF] = useState(initial);
  const [touched, setTouched] = useState(!!id); // new page: the slug follows the title until it's typed by hand
  const set = <K extends keyof Values>(k: K, v: Values[K]) => setF((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);

  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle>{id ? "Edit page" : "New page"}</CardTitle>
        <CardDescription>Plain text only. A blank line starts a new paragraph, <code>## </code> makes a heading, <code>- </code> makes a bullet.</CardDescription>
        {id && initial.active && <Button variant="outline" size="sm" nativeButton={false} className="col-start-2 row-span-2 row-start-1 self-start justify-self-end" render={<Link href={`/pages/${initial.slug}`} target="_blank" />}><ExternalLinkIcon data-icon="inline-start" />View on site</Button>}
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => { e.preventDefault();
          if (id) run(() => updatePageAction(id, f), "Page saved", () => router.refresh());
          else run(() => createPageAction(f), "Page created", (r) => router.push(`/admin/pages/${r.id}`));
        }}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="title">Title</FieldLabel>
              <Input id="title" value={f.title} maxLength={PAGE_LIMITS.title} required onChange={(e) => { set("title", e.target.value); if (!touched) set("slug", slugify(e.target.value)); }} />
            </Field>
            <Field>
              <FieldLabel htmlFor="slug">Address</FieldLabel>
              <Input id="slug" value={f.slug} maxLength={60} required pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={(e) => { setTouched(true); set("slug", e.target.value.toLowerCase()); }} />
              <FieldDescription>/pages/{f.slug || "…"} · changing it breaks links people already have.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="body">Text</FieldLabel>
              <Textarea id="body" rows={16} value={f.body} maxLength={PAGE_LIMITS.body} className="font-mono text-sm" onChange={(e) => set("body", e.target.value)} />
            </Field>
            <Field orientation="horizontal">
              <Switch id="active" checked={f.active} onCheckedChange={(v) => set("active", v)} />
              <FieldLabel htmlFor="active">Live (visible on the site)</FieldLabel>
              <FieldDescription>Draft pages give a “not found” to visitors, and footer links to them stay hidden.</FieldDescription>
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={pending || (!!id && !dirty)}>{id ? "Save" : "Create page"}</Button>
              {id && (
                <AlertDialog>
                  <AlertDialogTrigger render={<Button type="button" variant="destructive" className="ml-auto" disabled={pending} />}>Delete page</AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete “{initial.title}”?</AlertDialogTitle>
                      <AlertDialogDescription>The page is removed for good. Footer links to it disappear on their own.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep it</AlertDialogCancel>
                      <AlertDialogAction variant="destructive" onClick={() => run(() => deletePageAction(id), "Page deleted", () => router.push("/admin/pages"))}>Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
