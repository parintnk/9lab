"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { createShipmentAction, labelFormAction } from "../actions";

type Props = { number: string; paid: boolean; created: boolean; status: string | null; error: string | null; lgsNo: string | null; printNo: string | null; store: string | null };

// NewebPay logistics: shipment + label for 7-ELEVEN pickup. The label must be a foreground form post, so the browser submits it into a new tab.
export function LogisticsCard({ number, paid, created, status, error, lgsNo, printNo, store }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const create = () => start(async () => {
    const r = await createShipmentAction(number);
    if ("ok" in r) toast.add({ title: "Shipment created", type: "success" }); else toast.add({ title: "Couldn't do that", description: r.error, type: "error" });
    router.refresh();
  });
  const print = () => {
    const w = window.open("", `label-${number}`); // opened now, in the click, so the popup is not blocked
    start(async () => {
      const r = await labelFormAction(number);
      if ("error" in r) { w?.close(); toast.add({ title: "Couldn't do that", description: r.error, type: "error" }); router.refresh(); return; }
      const f = document.createElement("form"); f.method = "POST"; f.action = r.action; f.target = `label-${number}`;
      for (const [k, v] of Object.entries(r.fields)) { const i = document.createElement("input"); i.type = "hidden"; i.name = k; i.value = v; f.appendChild(i); }
      document.body.appendChild(f); f.submit(); f.remove(); router.refresh();
    });
  };
  return (
    <Card>
      <CardHeader><CardTitle>Parcel (NewebPay logistics)</CardTitle><CardDescription>{store ?? "No pickup store on this order"}</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <dl className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Status</dt><dd>{status ?? "No shipment yet"}</dd></div>
          {lgsNo && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Shipping no.</dt><dd>{lgsNo}</dd></div>}
          {printNo && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Kiosk print code</dt><dd>{printNo}</dd></div>}
          {error && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Last error</dt><dd className="text-right text-destructive">{error}</dd></div>}
        </dl>
        {paid && (
          <div className="flex flex-wrap gap-2">
            {!created && <Button type="button" size="sm" variant="outline" disabled={pending} onClick={create}>{pending && <Spinner data-icon="inline-start" />}Create shipment</Button>}
            {created && <Button type="button" size="sm" disabled={pending} onClick={print}>{pending && <Spinner data-icon="inline-start" />}Print label</Button>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
