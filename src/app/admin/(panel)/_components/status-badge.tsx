import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL } from "@/lib/admin-stats-core";

const VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending_payment: "outline", paid: "default", preparing: "secondary", shipping: "secondary", arrived: "secondary", picked_up: "outline",
  cancelled: "destructive", returned: "destructive",
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge variant={VARIANT[status] ?? "outline"}>{STATUS_LABEL[status] ?? status}</Badge>;
}

/** Shown next to the status while money still has to be sent back by hand. */
export function RefundBadge({ refund }: { refund: string | null }) {
  return refund === "needed" ? <Badge variant="destructive">Refund needed</Badge> : refund === "done" ? <Badge variant="outline">Refunded</Badge> : null;
}

/** A return that still needs the team: asked (answer it) or approved (waiting for the parcel). */
export function ReturnBadge({ ret }: { ret: string | null }) {
  return ret === "requested" ? <Badge variant="default">Return requested</Badge> : ret === "approved" ? <Badge variant="secondary">Return approved</Badge> : null;
}
