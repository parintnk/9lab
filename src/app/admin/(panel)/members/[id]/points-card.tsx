"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { POINTS_MAX, REASON } from "@/lib/member-admin";
import { useRun } from "../../_components/use-run";
import { adjustPointsAction } from "../actions";

/** Add or take points by hand. The reason and the admin's email are written into the member&apos;s points history. */
export function PointsCard({ userId, name, balance }: { userId: string; name: string; balance: number }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [open, setOpen] = useState(false);
  const delta = Number(amount);
  const valid = amount.trim() !== "" && Number.isInteger(delta) && delta !== 0 && reason.trim().length >= REASON.min;
  return (
    <Card>
      <CardHeader><CardTitle>Adjust points</CardTitle><CardDescription>Balance now: {balance.toLocaleString("en-US")}. Use + to give, − to take.</CardDescription></CardHeader>
      <CardContent>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="pts">Points</FieldLabel>
            <Input id="pts" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 50 or -20" />
            <FieldDescription>Whole numbers, up to {POINTS_MAX.toLocaleString("en-US")} at a time. The balance can&apos;t go below 0.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="why">Reason</FieldLabel>
            <Input id="why" value={reason} maxLength={REASON.max} onChange={(e) => setReason(e.target.value)} placeholder="Shown in the member&apos;s points history" />
          </Field>
          <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger render={<Button className="self-start" disabled={pending || !valid} />}>{pending && <Spinner data-icon="inline-start" />}Apply</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{delta > 0 ? "Give" : "Take"} {Math.abs(delta)} {Math.abs(delta) === 1 ? "point" : "points"} {delta > 0 ? "to" : "from"} {name}?</AlertDialogTitle>
                <AlertDialogDescription>Reason: {reason.trim()}. This goes into their points history with your email and can&apos;t be edited afterwards (correct it with another adjustment).</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Not yet</AlertDialogCancel>
                <AlertDialogAction onClick={() => { setOpen(false); run(() => adjustPointsAction(userId, delta, reason), "Points updated", () => { setAmount(""); setReason(""); router.refresh(); }); }}>Confirm</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
