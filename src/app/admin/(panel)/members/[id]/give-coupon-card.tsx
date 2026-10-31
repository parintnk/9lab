"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { useRun } from "../../_components/use-run";
import { giveCouponAction } from "../actions";

/** Put an existing coupon into this member's wallet (one per member). */
export function GiveCouponCard({ userId, options }: { userId: string; options: { id: number; code: string; title: string }[] }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [id, setId] = useState("");
  return (
    <Card>
      <CardHeader><CardTitle>Give a coupon</CardTitle><CardDescription>It appears in their My coupon, ready to use.</CardDescription></CardHeader>
      <CardContent>
        {options.length === 0 ? <p className="text-sm text-muted-foreground">No coupon to give: every active coupon is already in their wallet, or none is active.</p> : (
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="coupon">Coupon</FieldLabel>
              <select id="coupon" value={id} onChange={(e) => setId(e.target.value)} className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
                <option value="">Choose…</option>
                {options.map((o) => <option key={o.id} value={o.id}>{o.code} · {o.title}</option>)}
              </select>
              <FieldDescription>Only coupons that are switched on and not ended, and that they don&apos;t have yet.</FieldDescription>
            </Field>
            <Button className="self-start" disabled={pending || !id} onClick={() => run(() => giveCouponAction(userId, Number(id)), "Coupon given", () => { setId(""); router.refresh(); })}>{pending && <Spinner data-icon="inline-start" />}Give coupon</Button>
          </FieldGroup>
        )}
      </CardContent>
    </Card>
  );
}
