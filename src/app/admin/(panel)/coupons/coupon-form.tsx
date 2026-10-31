"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { couponProblem, KIND_LABEL, KINDS, taipeiInputToDate, type Kind } from "@/lib/coupon-admin";
import { normalizeCode } from "@/lib/coupons";
import { useRun } from "../_components/use-run";
import { createCouponAction, deleteCouponAction, updateCouponAction } from "./actions";

export type GiftOption = { id: number; label: string; note?: string };
export type FormValues = {
  code: string; title: string; kind: Kind; value: string; max: string; minSpend: string; shippingOnly: "any" | "cvs_711" | "home";
  gift: string; claimable: boolean; starts: string; ends: string; active: boolean;
};
export const EMPTY_FORM: FormValues = { code: "", title: "", kind: "amount", value: "", max: "", minSpend: "0", shippingOnly: "any", gift: "", claimable: false, starts: "", ends: "", active: true };

const num = (s: string) => (s.trim() === "" ? NaN : Number(s));
const SHIP_ITEMS = [{ value: "any", label: "Any shipping method" }, { value: "cvs_711", label: "7-ELEVEN pickup only" }, { value: "home", label: "Home delivery only" }];

export function CouponForm({ id, initial, gifts, claimed }: { id?: number; initial: FormValues; gifts: GiftOption[]; claimed: number }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [f, setF] = useState(initial);
  const set = <K extends keyof FormValues>(k: K, v: FormValues[K]) => setF((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);

  const payload = () => ({
    code: normalizeCode(f.code), title: f.title, kind: f.kind, value: f.kind === "amount" || f.kind === "percent" ? num(f.value) : 0,
    maxDiscount: f.kind === "percent" && f.max.trim() !== "" ? num(f.max) : null, minSpend: num(f.minSpend),
    shippingOnly: f.shippingOnly === "any" ? null : f.shippingOnly, giftVariantId: f.kind === "gift" && f.gift ? Number(f.gift) : null,
    claimable: f.claimable, starts: f.starts, ends: f.ends, active: f.active,
  });

  const submit = () => {
    const p = payload();
    // instant feedback; the server runs the same rules again
    const startsAt = f.starts ? taipeiInputToDate(f.starts) : null, endsAt = f.ends ? taipeiInputToDate(f.ends) : null;
    const bad = (f.starts && !startsAt) || (f.ends && !endsAt) ? "That date isn't valid" : couponProblem({ ...p, startsAt, endsAt });
    if (bad) return toast.add({ title: "Check the coupon", description: bad, type: "error" });
    if (id) run(() => updateCouponAction(id, p), "Coupon saved", () => router.refresh());
    else run(() => createCouponAction(p), "Coupon created", (r) => router.push(`/admin/coupons/${r.id}`));
  };

  const giftItems = gifts.map((g) => ({ value: String(g.id), label: g.note ? `${g.label} (${g.note})` : g.label }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{id ? "Edit coupon" : "New coupon"}</CardTitle>
        <CardDescription>Customers type the code at checkout, or claim it from My coupon when it is listed there. One coupon per order.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <FieldGroup>
            {claimed > 0 && (
              <Alert>
                <AlertTitle>{claimed} {claimed === 1 ? "person holds" : "people hold"} this coupon</AlertTitle>
                <AlertDescription>Changes apply to them too. The code can no longer be changed.</AlertDescription>
              </Alert>
            )}
            <Field>
              <FieldLabel htmlFor="code">Code</FieldLabel>
              <Input id="code" value={f.code} maxLength={32} required disabled={claimed > 0} className="uppercase" onChange={(e) => set("code", e.target.value)} />
              <FieldDescription>Capital letters, numbers, dashes. Shoppers can type it in any case.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="title">Title shown to shoppers</FieldLabel>
              <Input id="title" value={f.title} maxLength={60} required placeholder="e.g. Welcome gift" onChange={(e) => set("title", e.target.value)} />
            </Field>

            <Field>
              <FieldLabel htmlFor="kind">Type</FieldLabel>
              <Select value={f.kind} items={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))} onValueChange={(v) => v && set("kind", v as Kind)}>
                <SelectTrigger id="kind" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent><SelectGroup>{KINDS.map((k) => <SelectItem key={k} value={k}>{KIND_LABEL[k]}</SelectItem>)}</SelectGroup></SelectContent>
              </Select>
            </Field>
            {(f.kind === "amount" || f.kind === "percent") && (
              <Field>
                <FieldLabel htmlFor="value">{f.kind === "amount" ? "Discount (NT$)" : "Discount (%)"}</FieldLabel>
                <Input id="value" type="number" inputMode="numeric" min={1} max={f.kind === "percent" ? 100 : 100000} step={1} value={f.value} required onChange={(e) => set("value", e.target.value)} />
              </Field>
            )}
            {f.kind === "percent" && (
              <Field>
                <FieldLabel htmlFor="max">Maximum discount (NT$, optional)</FieldLabel>
                <Input id="max" type="number" inputMode="numeric" min={1} step={1} value={f.max} placeholder="No limit" onChange={(e) => set("max", e.target.value)} />
              </Field>
            )}
            {f.kind === "gift" && (
              <Field>
                <FieldLabel htmlFor="gift">Gift</FieldLabel>
                <Select value={f.gift} items={giftItems} onValueChange={(v) => v && set("gift", v)}>
                  <SelectTrigger id="gift" className="w-full"><SelectValue placeholder="Choose a product option" /></SelectTrigger>
                  <SelectContent><SelectGroup>{giftItems.map((g) => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}</SelectGroup></SelectContent>
                </Select>
                <FieldDescription>Added to the order at NT$0. It comes out of that option&apos;s stock; if it sells out the coupon stops working.</FieldDescription>
              </Field>
            )}

            <Field>
              <FieldLabel htmlFor="minSpend">Minimum spend (NT$)</FieldLabel>
              <Input id="minSpend" type="number" inputMode="numeric" min={0} step={1} value={f.minSpend} required onChange={(e) => set("minSpend", e.target.value)} />
              <FieldDescription>Counted on the products, before the discount. 0 = any order.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="ship">Valid with</FieldLabel>
              <Select value={f.shippingOnly} items={SHIP_ITEMS} onValueChange={(v) => v && set("shippingOnly", v as FormValues["shippingOnly"])}>
                <SelectTrigger id="ship" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent><SelectGroup>{SHIP_ITEMS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectGroup></SelectContent>
              </Select>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="starts">Starts (Taipei time)</FieldLabel>
                <Input id="starts" type="datetime-local" value={f.starts} onChange={(e) => set("starts", e.target.value)} />
                <FieldDescription>Empty = already started.</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="ends">Ends (Taipei time)</FieldLabel>
                <Input id="ends" type="datetime-local" value={f.ends} onChange={(e) => set("ends", e.target.value)} />
                <FieldDescription>Empty = no end date.</FieldDescription>
              </Field>
            </div>

            <Field orientation="horizontal">
              <Switch id="claimable" checked={f.claimable} onCheckedChange={(v) => set("claimable", v)} />
              <FieldLabel htmlFor="claimable">List it under “Unclaimed” in My coupon</FieldLabel>
              <FieldDescription>Off = code only: only people who know the code can use it.</FieldDescription>
            </Field>
            <Field orientation="horizontal">
              <Switch id="active" checked={f.active} onCheckedChange={(v) => set("active", v)} />
              <FieldLabel htmlFor="active">Active</FieldLabel>
              <FieldDescription>Off stops it working everywhere without deleting it.</FieldDescription>
            </Field>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={pending || (!!id && !dirty)}>{id ? "Save" : "Create coupon"}</Button>
              {id && (
                <AlertDialog>
                  <AlertDialogTrigger render={<Button type="button" variant="destructive" className="ml-auto" disabled={pending || claimed > 0} />}>Delete coupon</AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete {f.code}?</AlertDialogTitle>
                      <AlertDialogDescription>Nobody holds it, so nothing else is affected. This can&apos;t be undone.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep it</AlertDialogCancel>
                      <AlertDialogAction variant="destructive" onClick={() => run(() => deleteCouponAction(id), "Coupon deleted", () => router.push("/admin/coupons"))}>Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
            {id && claimed > 0 && <FieldDescription>Someone holds this coupon, so it can&apos;t be deleted. Switch off “Active” to stop it.</FieldDescription>}
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
