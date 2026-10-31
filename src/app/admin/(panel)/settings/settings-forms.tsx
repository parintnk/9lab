"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_NOTICE, FEE_MAX, FREE_MIN_MAX, NOTICE_MAX } from "@/lib/settings-core";
import type { Rates } from "@/lib/shop";
import { useRun } from "../_components/use-run";
import { saveNoticeAction, saveShippingAction } from "./actions";

export function SettingsForms({ rates, notice }: { rates: Rates; notice: string }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const saved = { cvs: String(rates.fee.cvs_711), home: String(rates.fee.home), free: String(rates.freeMin) };
  const [f, setF] = useState(saved);
  const [text, setText] = useState(notice);
  const dirty = f.cvs !== saved.cvs || f.home !== saved.home || f.free !== saved.free;
  const num = (v: string) => (v.trim() === "" ? NaN : Number(v));

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Shipping</CardTitle>
          <CardDescription>Prices in whole NT$. They apply to every new order; orders already placed keep the price they were charged.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => { e.preventDefault(); run(() => saveShippingAction({ cvs_711: num(f.cvs), home: num(f.home), freeMin: num(f.free) }), "Shipping saved", () => router.refresh()); }}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="cvs">7-ELEVEN store pickup fee (NT$)</FieldLabel>
                <Input id="cvs" type="number" inputMode="numeric" min={0} max={FEE_MAX} step={1} value={f.cvs} onChange={(e) => setF({ ...f, cvs: e.target.value })} required />
              </Field>
              <Field>
                <FieldLabel htmlFor="home">Home delivery fee (NT$)</FieldLabel>
                <Input id="home" type="number" inputMode="numeric" min={0} max={FEE_MAX} step={1} value={f.home} onChange={(e) => setF({ ...f, home: e.target.value })} required />
              </Field>
              <Field>
                <FieldLabel htmlFor="free">Free shipping from (NT$)</FieldLabel>
                <Input id="free" type="number" inputMode="numeric" min={1} max={FREE_MIN_MAX} step={1} value={f.free} onChange={(e) => setF({ ...f, free: e.target.value })} required />
                <FieldDescription>Orders at or above this product subtotal ship free (before any coupon).</FieldDescription>
              </Field>
              <Button type="submit" disabled={pending || !dirty} className="self-start">Save shipping</Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Purchase notice</CardTitle>
          <CardDescription>Shown to shoppers above the Place order button. Plain text; line breaks are kept.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="notice">Notice</FieldLabel>
              <Textarea id="notice" rows={5} maxLength={NOTICE_MAX} value={text} onChange={(e) => setText(e.target.value)} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button disabled={pending || text === notice || !text.trim()} onClick={() => run(() => saveNoticeAction(text), "Notice saved", () => router.refresh())}>Save notice</Button>
              <Button variant="outline" disabled={pending || text === DEFAULT_NOTICE} onClick={() => setText(DEFAULT_NOTICE)}>Use the original wording</Button>
            </div>
          </FieldGroup>
        </CardContent>
      </Card>
    </>
  );
}
