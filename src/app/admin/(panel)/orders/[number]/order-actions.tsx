"use client";
import { useState, useTransition } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { STATUS_LABEL } from "@/lib/admin-stats-core";
import type { Result } from "@/lib/order-admin";
import { nt } from "@/lib/shop";
import { cancelOrderAction, decideReturnAction, markRefundDoneAction, receiveReturnAction, saveNoteAction, saveTrackingAction, setStatusAction } from "../actions";

type Props = {
  number: string; status: string; next: string[]; cancellable: boolean; refund: string | null;
  total: number; tradeNo: string | null; tracking: string; note: string;
  ret: { status: string; reason: string; note: string; at: string } | null;
};

export function OrderActions({ number, status, next, cancellable, refund, total, tradeNo, tracking, note, ret }: Props) {
  const [pending, start] = useTransition();
  const [track, setTrack] = useState(tracking);
  const [text, setText] = useState(note);
  const [reply, setReply] = useState("");
  const [restock, setRestock] = useState(false);

  // Run an action, then tell the admin what happened.
  const run = (fn: () => Promise<Result>, okTitle: string) => start(async () => {
    const r = await fn();
    toast.add("ok" in r ? { title: okTitle, type: "success" } : { title: "Couldn't do that", description: r.error, type: "error" });
  });

  return (
    <div className="flex flex-col gap-4">
      {refund === "needed" && (
        <Alert variant="destructive">
          <AlertTitle>Refund {nt(total)} to the customer</AlertTitle>
          <AlertDescription>
            <p>Refunds are made by hand in the NewebPay back office{tradeNo ? <> (trade no. <b>{tradeNo}</b>)</> : ""}. Mark it done once the money is sent.</p>
            <Button size="sm" variant="outline" className="mt-2" disabled={pending} onClick={() => run(() => markRefundDoneAction(number), "Refund marked as done")}>Mark refund done</Button>
          </AlertDescription>
        </Alert>
      )}

      {ret && (
        <Card>
          <CardHeader>
            <CardTitle>Return</CardTitle>
            <CardDescription>{ret.status === "requested" ? "Waiting for your answer" : ret.status === "approved" ? (status === "returned" ? "Parcel received" : "Approved, waiting for the parcel") : "Declined"}{ret.at && ` · asked ${ret.at}`}</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field><FieldLabel>Customer&apos;s reason</FieldLabel><p className="text-sm whitespace-pre-line">{ret.reason}</p></Field>
              {ret.note && <Field><FieldLabel>Your reply (the customer sees it)</FieldLabel><p className="text-sm whitespace-pre-line">{ret.note}</p></Field>}

              {ret.status === "requested" && (
                <>
                  <Field>
                    <FieldLabel htmlFor="reply">Reply to the customer</FieldLabel>
                    <Textarea id="reply" value={reply} onChange={(e) => setReply(e.target.value)} maxLength={1000} rows={3} placeholder="Approve: how to send it back. Decline: why (required)." />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={pending} onClick={() => run(() => decideReturnAction(number, true, reply), "Return approved")}>Approve</Button>
                    <Button variant="outline" disabled={pending} onClick={() => run(() => decideReturnAction(number, false, reply), "Return declined")}>Decline</Button>
                  </div>
                </>
              )}

              {ret.status === "approved" && status !== "returned" && (
                <AlertDialog>
                  <AlertDialogTrigger render={<Button className="self-start" disabled={pending} />}>Mark parcel received</AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Parcel received?</AlertDialogTitle>
                      <AlertDialogDescription>The order becomes Returned, the points it earned are taken back, and a refund of {nt(total)} is flagged for you to send by hand in NewebPay. A coupon used on the order stays used.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <label className="flex items-center gap-2 text-sm">
                      <Switch checked={restock} onCheckedChange={setRestock} aria-label="Put items back in stock" />
                      Put the items back in stock (only if they can be sold again)
                    </label>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Not yet</AlertDialogCancel>
                      <AlertDialogAction onClick={() => run(() => receiveReturnAction(number, restock), "Return received")}>Mark received</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </FieldGroup>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Manage</CardTitle>
          <CardDescription>Current status: {STATUS_LABEL[status] ?? status}</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            {next.length > 0 && (
              <Field>
                <FieldLabel>Move to</FieldLabel>
                <div className="flex flex-wrap gap-2">
                  {next.map((s, i) => (
                    <Button key={s} size="sm" variant={i === 0 ? "default" : "outline"} disabled={pending} onClick={() => run(() => setStatusAction(number, s), `Marked as ${STATUS_LABEL[s].toLowerCase()}`)}>
                      {STATUS_LABEL[s]}
                    </Button>
                  ))}
                </div>
              </Field>
            )}

            <Field>
              <FieldLabel htmlFor="tracking">Tracking number</FieldLabel>
              <div className="flex gap-2">
                <Input id="tracking" value={track} onChange={(e) => setTrack(e.target.value)} maxLength={40} placeholder="Shipment code" />
                <Button variant="outline" disabled={pending || track === tracking} onClick={() => run(() => saveTrackingAction(number, track), "Tracking number saved")}>Save</Button>
              </div>
            </Field>

            <Field>
              <FieldLabel htmlFor="note">Internal note</FieldLabel>
              <Textarea id="note" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={4} placeholder="Only the team sees this" />
              <Button variant="outline" className="self-start" disabled={pending || text === note} onClick={() => run(() => saveNoteAction(number, text), "Note saved")}>Save note</Button>
            </Field>

            {cancellable && (
              <AlertDialog>
                <AlertDialogTrigger render={<Button variant="destructive" className="self-start" disabled={pending} />}>
                  {pending && <Spinner data-icon="inline-start" />}Cancel order
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Cancel order #{number}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      {status === "pending_payment"
                        ? "Nothing was paid yet. Any coupon on the order becomes usable again."
                        : "Stock goes back on the shelf, the points earned are taken back, and any coupon becomes usable again. You then need to refund the customer by hand in NewebPay."}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep order</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={() => run(() => cancelOrderAction(number), "Order cancelled")}>Cancel order</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </FieldGroup>
        </CardContent>
      </Card>
    </div>
  );
}
