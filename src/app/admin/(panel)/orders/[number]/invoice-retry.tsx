"use client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useRun } from "../../_components/use-run";
import { issueInvoiceAction } from "../actions";

export function InvoiceRetry({ number }: { number: string }) {
  const router = useRouter();
  const { pending, run } = useRun();
  return (
    <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => run(() => issueInvoiceAction(number), "Invoice issued", () => router.refresh())}>
      {pending && <Spinner data-icon="inline-start" />}Issue invoice
    </Button>
  );
}
