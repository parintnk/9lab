"use client";
import { arrayMove } from "@dnd-kit/sortable";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ExternalLinkIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { BLOCK_LABEL, TRUST_ICONS, type BlockConfig, type BlockType } from "@/lib/content-core";
import { ImageUploader } from "../../_components/image-uploader";
import { DragHandle, SortableArea, useSortableItem } from "../../_components/sortable";
import { Thumb } from "../../_components/thumb";
import { useRun } from "../../_components/use-run";
import { updateBlockAction } from "../actions";

type Props = { id: number; type: BlockType; label: string; active: boolean; config: BlockConfig<BlockType>; broken: boolean; products: { id: number; name: string }[] };
type Editor<T extends BlockType> = { initial: BlockConfig<T>; onChange: (c: BlockConfig<T>) => void };

const nul = (s: string) => (s.trim() === "" ? null : s.trim());

/* ── a list that can be dragged into order (slides, tiles): every row keeps a stable key while editing ── */
function useRows<T extends object>(items: T[]) {
  const next = useRef(items.length);
  const [rows, setRows] = useState(() => items.map((it, k) => ({ ...it, k })));
  return { rows, setRows, fresh: (it: T) => ({ ...it, k: next.current++ }) };
}

function Row({ k, children, onRemove }: { k: number; children: React.ReactNode; onRemove: () => void }) {
  const { ref, style, handle } = useSortableItem(k);
  return (
    <li ref={ref} style={style} className="flex items-start gap-3 rounded-lg border bg-card p-3">
      <DragHandle handle={handle} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">{children}</div>
      <Button type="button" size="icon-sm" variant="outline" aria-label="Remove" onClick={onRemove}><Trash2Icon /></Button>
    </li>
  );
}

function SlidesEditor({ initial, onChange }: Editor<"slides">) {
  const { rows, setRows, fresh } = useRows(initial.items);
  const set = (next: typeof rows) => { setRows(next); onChange({ items: next.map(({ image, alt, link, eyebrow, title, text, button }) => ({ image, alt, link, eyebrow, title, text, button })) }); };
  return (
    <FieldGroup>
      <ImageUploader label="Upload slide images" onUploaded={(urls) => set([...rows, ...urls.map((image) => fresh({ image, alt: "", link: null }))])} />
      <SortableArea id="slides" ids={rows.map((r) => r.k)} onMove={(from, to) => set(arrayMove(rows, from, to))}>
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <Row key={r.k} k={r.k} onRemove={() => set(rows.filter((x) => x.k !== r.k))}>
              <div className="flex gap-3">
                <Thumb src={r.image} className="size-16" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Input aria-label="Alt text" placeholder="Describe the picture (alt text)" maxLength={120} value={r.alt} onChange={(e) => set(rows.map((x) => (x.k === r.k ? { ...x, alt: e.target.value } : x)))} />
                  <Input aria-label="Slide link" placeholder="Link when tapped (optional): /products?category=serum" maxLength={300} value={r.link ?? ""} onChange={(e) => set(rows.map((x) => (x.k === r.k ? { ...x, link: nul(e.target.value) } : x)))} />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input aria-label="Small label" placeholder="Small label (desktop): FOR OILY SKIN" maxLength={40} value={r.eyebrow ?? ""} onChange={(e) => set(rows.map((x) => (x.k === r.k ? { ...x, eyebrow: e.target.value } : x)))} />
                    <Input aria-label="Headline" placeholder="Headline (desktop): Oil-Control Gel Cream" maxLength={60} value={r.title ?? ""} onChange={(e) => set(rows.map((x) => (x.k === r.k ? { ...x, title: e.target.value } : x)))} />
                    <Input aria-label="Description" placeholder="Short description (desktop)" maxLength={120} value={r.text ?? ""} onChange={(e) => set(rows.map((x) => (x.k === r.k ? { ...x, text: e.target.value } : x)))} />
                    <Input aria-label="Button label" placeholder="Button label (desktop): Shop Now" maxLength={30} value={r.button ?? ""} onChange={(e) => set(rows.map((x) => (x.k === r.k ? { ...x, button: e.target.value } : x)))} />
                  </div>
                </div>
              </div>
            </Row>
          ))}
        </ul>
      </SortableArea>
      {rows.length === 0 && <FieldDescription>No slides yet. Upload one or more images (they are resized for you). The slides move on every 5 seconds.</FieldDescription>}
    </FieldGroup>
  );
}

function TilesEditor({ initial, onChange }: Editor<"tiles">) {
  const { rows, setRows, fresh } = useRows(initial.items);
  const [cols, setCols] = useState<2 | 3>(initial.columns);
  const [heading, setHeading] = useState(initial.heading);
  const out = (next: typeof rows, c = cols, h = heading) => { setRows(next); onChange({ heading: h, columns: c, items: next.map(({ image, title, link, text, button }) => ({ image, title, link, text, button })) }); };
  const colItems = [{ value: "2", label: "2 columns" }, { value: "3", label: "3 columns" }];
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="theading">Section heading (optional)</FieldLabel>
        <Input id="theading" value={heading} maxLength={40} placeholder="e.g. MORE INFO" onChange={(e) => { setHeading(e.target.value); out(rows, cols, e.target.value); }} />
        <FieldDescription>Shown above the tiles in small spaced capitals.</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="columns">Columns</FieldLabel>
        <Select value={String(cols)} items={colItems} onValueChange={(v) => { const c = v === "3" ? 3 : 2; setCols(c); out(rows, c); }}>
          <SelectTrigger id="columns" className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent><SelectGroup>{colItems.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectGroup></SelectContent>
        </Select>
      </Field>
      <SortableArea id="tiles" ids={rows.map((r) => r.k)} onMove={(from, to) => out(arrayMove(rows, from, to))}>
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <Row key={r.k} k={r.k} onRemove={() => out(rows.filter((x) => x.k !== r.k))}>
              <div className="flex gap-3">
                <div className="flex flex-col items-start gap-1">
                  <Thumb src={r.image} className="size-16" />
                  <ImageUploader label={r.image ? "Replace" : "Image"} onUploaded={(urls) => out(rows.map((x) => (x.k === r.k ? { ...x, image: urls[0] } : x)))} />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Input aria-label="Tile title" placeholder="Title" maxLength={60} value={r.title} onChange={(e) => out(rows.map((x) => (x.k === r.k ? { ...x, title: e.target.value } : x)))} />
                  <Input aria-label="Tile link" placeholder="Link: /products?category=serum or /pages/about" maxLength={300} value={r.link} onChange={(e) => out(rows.map((x) => (x.k === r.k ? { ...x, link: e.target.value.trim() } : x)))} />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input aria-label="Tile description" placeholder="Short description (desktop, optional)" maxLength={100} value={r.text ?? ""} onChange={(e) => out(rows.map((x) => (x.k === r.k ? { ...x, text: e.target.value } : x)))} />
                    <Input aria-label="Tile button label" placeholder="Link label (desktop): Shop Edit" maxLength={30} value={r.button ?? ""} onChange={(e) => out(rows.map((x) => (x.k === r.k ? { ...x, button: e.target.value } : x)))} />
                  </div>
                </div>
              </div>
            </Row>
          ))}
        </ul>
      </SortableArea>
      <Button type="button" variant="outline" className="self-start" disabled={rows.length >= 12} onClick={() => out([...rows, fresh({ image: null, title: "", link: "" })])}><PlusIcon data-icon="inline-start" />Add tile</Button>
    </FieldGroup>
  );
}

function ProductsEditor({ initial, onChange, products }: Editor<"products"> & { products: Props["products"] }) {
  const [v, setV] = useState(initial);
  const upd = (n: typeof v) => { setV(n); onChange(n); };
  const name = (id: number) => products.find((p) => p.id === id)?.name ?? `Product ${id} (removed)`;
  const modes = [{ value: "newest", label: "Newest products (automatic)" }, { value: "manual", label: "Products I choose" }];
  const choices = products.filter((p) => !v.productIds.includes(p.id)).map((p) => ({ value: String(p.id), label: p.name }));
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="ptitle">Section title</FieldLabel>
        <Input id="ptitle" value={v.title} maxLength={60} onChange={(e) => upd({ ...v, title: e.target.value })} />
      </Field>
      <Field>
        <FieldLabel htmlFor="mode">Which products</FieldLabel>
        <Select value={v.mode} items={modes} onValueChange={(m) => m && upd({ ...v, mode: m as typeof v.mode })}>
          <SelectTrigger id="mode" className="w-72"><SelectValue /></SelectTrigger>
          <SelectContent><SelectGroup>{modes.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectGroup></SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor="limit">How many to show (2–8)</FieldLabel>
        <Input id="limit" type="number" min={2} max={8} step={1} className="w-28" value={v.limit} onChange={(e) => upd({ ...v, limit: Number(e.target.value) })} />
      </Field>
      {v.mode === "manual" && (
        <Field>
          <FieldLabel>Chosen products (drag to reorder)</FieldLabel>
          <SortableArea id="picked" ids={v.productIds} onMove={(from, to) => upd({ ...v, productIds: arrayMove(v.productIds, from, to) })}>
            <ul className="flex flex-col gap-2">
              {v.productIds.map((id) => (
                <Row key={id} k={id} onRemove={() => upd({ ...v, productIds: v.productIds.filter((x) => x !== id) })}><span className="py-1.5 text-sm">{name(id)}</span></Row>
              ))}
            </ul>
          </SortableArea>
          {choices.length > 0 && v.productIds.length < 8 && (
            <Select value="" items={choices} onValueChange={(p) => p && upd({ ...v, productIds: [...v.productIds, Number(p)] })}>
              <SelectTrigger aria-label="Add a product" className="w-72"><SelectValue placeholder="Add a product…" /></SelectTrigger>
              <SelectContent><SelectGroup>{choices.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectGroup></SelectContent>
            </Select>
          )}
          <FieldDescription>Products that are hidden or sold out of every option simply don&apos;t appear on the page.</FieldDescription>
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor="viewall">“View all” link (optional)</FieldLabel>
        <Input id="viewall" value={v.viewAll ?? ""} maxLength={300} placeholder="/products" onChange={(e) => upd({ ...v, viewAll: nul(e.target.value) })} />
      </Field>
    </FieldGroup>
  );
}

function FeatureEditor({ initial, onChange }: Editor<"feature">) {
  const [v, setV] = useState(initial);
  const upd = (n: typeof v) => { setV(n); onChange(n); };
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="fheading">Section heading (optional)</FieldLabel>
        <Input id="fheading" value={v.heading} maxLength={40} placeholder="e.g. PROMOTION" onChange={(e) => upd({ ...v, heading: e.target.value })} />
        <FieldDescription>Shown above the image in small spaced capitals.</FieldDescription>
      </Field>
      <Field>
        <FieldLabel>Image (optional)</FieldLabel>
        <div className="flex items-center gap-3">
          <Thumb src={v.image} className="size-20" />
          <ImageUploader label={v.image ? "Replace image" : "Upload image"} onUploaded={(urls) => upd({ ...v, image: urls[0] })} />
          {v.image && <Button type="button" variant="outline" onClick={() => upd({ ...v, image: null })}>Remove</Button>}
        </div>
      </Field>
      <Field>
        <FieldLabel htmlFor="ftitle">Title</FieldLabel>
        <Input id="ftitle" value={v.title} maxLength={80} onChange={(e) => upd({ ...v, title: e.target.value })} />
      </Field>
      <Field>
        <FieldLabel htmlFor="ftext">Text</FieldLabel>
        <Textarea id="ftext" rows={4} value={v.text} maxLength={400} onChange={(e) => upd({ ...v, text: e.target.value })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="fbutton">Button label (optional)</FieldLabel>
          <Input id="fbutton" value={v.button} maxLength={30} onChange={(e) => upd({ ...v, button: e.target.value })} />
        </Field>
        <Field>
          <FieldLabel htmlFor="flink">Button link</FieldLabel>
          <Input id="flink" value={v.link ?? ""} maxLength={300} placeholder="/products?category=cream" onChange={(e) => upd({ ...v, link: nul(e.target.value) })} />
          <FieldDescription>The button shows only when it has both a label and a link.</FieldDescription>
        </Field>
      </div>
    </FieldGroup>
  );
}

function CategoriesEditor({ initial, onChange }: Editor<"categories">) {
  const [title, setTitle] = useState(initial.title);
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="ctitle">Section title</FieldLabel>
        <Input id="ctitle" value={title} maxLength={60} onChange={(e) => { setTitle(e.target.value); onChange({ title: e.target.value }); }} />
        <FieldDescription>Shows your visible top-level categories, in the order set under Categories.</FieldDescription>
      </Field>
    </FieldGroup>
  );
}

function TrustEditor({ initial, onChange }: Editor<"trust">) {
  const { rows, setRows, fresh } = useRows(initial.items);
  const set = (next: typeof rows) => { setRows(next); onChange({ items: next.map(({ icon, title, text }) => ({ icon, title, text })) }); };
  const icons = TRUST_ICONS.map((i) => ({ value: i, label: { flask: "Flask", leaf: "Leaf", shield: "Shield", recycle: "Recycle" }[i] }));
  return (
    <FieldGroup>
      <SortableArea id="trust" ids={rows.map((r) => r.k)} onMove={(from, to) => set(arrayMove(rows, from, to))}>
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <Row key={r.k} k={r.k} onRemove={() => set(rows.filter((x) => x.k !== r.k))}>
              <Select value={r.icon} items={icons} onValueChange={(v) => v && set(rows.map((x) => (x.k === r.k ? { ...x, icon: v as typeof r.icon } : x)))}>
                <SelectTrigger aria-label="Icon" className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent><SelectGroup>{icons.map((i) => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectGroup></SelectContent>
              </Select>
              <Input aria-label="Title" placeholder="Title: Evidence-based Formula" maxLength={40} value={r.title} onChange={(e) => set(rows.map((x) => (x.k === r.k ? { ...x, title: e.target.value } : x)))} />
              <Input aria-label="Text" placeholder="One short line: Science-backed, visible results" maxLength={60} value={r.text} onChange={(e) => set(rows.map((x) => (x.k === r.k ? { ...x, text: e.target.value } : x)))} />
            </Row>
          ))}
        </ul>
      </SortableArea>
      <Button type="button" variant="outline" className="self-start" disabled={rows.length >= 4} onClick={() => set([...rows, fresh({ icon: "flask" as const, title: "", text: "" })])}><PlusIcon data-icon="inline-start" />Add point</Button>
      <FieldDescription>Shown as a row of up to 4 selling points under the hero, on desktop only.</FieldDescription>
    </FieldGroup>
  );
}

export function BlockEditor({ id, type, label, active, config, broken, products }: Props) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [name, setName] = useState(label);
  const [cfg, setCfg] = useState(config);
  const dirty = name !== label || JSON.stringify(cfg) !== JSON.stringify(config) || broken;
  const as = <T extends BlockType>() => ({ initial: config as BlockConfig<T>, onChange: (c: BlockConfig<T>) => setCfg(c as BlockConfig<BlockType>) });

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{BLOCK_LABEL[type]}</h1>
          <p className="text-sm text-muted-foreground">{active ? "Visible on the home page." : "Hidden: switch it on from the Home page list when it's ready."}</p>
        </div>
        <Button variant="outline" nativeButton={false} render={<Link href="/" target="_blank" />}><ExternalLinkIcon data-icon="inline-start" />Preview</Button>
      </div>
      {broken && (
        <Alert variant="destructive">
          <AlertTitle>This section&apos;s saved settings are broken</AlertTitle>
          <AlertDescription>The home page is skipping it. The form below starts from a clean default: fill it in and save.</AlertDescription>
        </Alert>
      )}
      <Card>
        <CardHeader><CardTitle>Settings</CardTitle><CardDescription>Images are resized when uploaded. Links are a path like /products or an https:// address.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={(e) => { e.preventDefault(); run(() => updateBlockAction(id, { label: name, config: cfg }), "Section saved", () => router.refresh()); }}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="label">Name (only you see it)</FieldLabel>
                <Input id="label" value={name} maxLength={60} placeholder={BLOCK_LABEL[type]} onChange={(e) => setName(e.target.value)} />
              </Field>
              {type === "slides" && <SlidesEditor {...as<"slides">()} />}
              {type === "tiles" && <TilesEditor {...as<"tiles">()} />}
              {type === "products" && <ProductsEditor {...as<"products">()} products={products} />}
              {type === "feature" && <FeatureEditor {...as<"feature">()} />}
              {type === "categories" && <CategoriesEditor {...as<"categories">()} />}
              {type === "trust" && <TrustEditor {...as<"trust">()} />}
              <Button type="submit" disabled={pending || !dirty} className="self-start">Save section</Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
