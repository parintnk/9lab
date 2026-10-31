"use client";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useRun } from "../_components/use-run";
import { deleteReviewAction, hideReviewAction } from "./actions";

export function ReviewActions({ id, hidden }: { id: number; hidden: boolean }) {
  const { pending, run } = useRun();
  return (
    <div className="flex justify-end gap-2">
      <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => hideReviewAction(id, !hidden), hidden ? "Review is visible again" : "Review hidden")}>{hidden ? "Show" : "Hide"}</Button>
      <AlertDialog>
        <AlertDialogTrigger render={<Button size="sm" variant="destructive" disabled={pending} />}>Delete</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this review?</AlertDialogTitle>
            <AlertDialogDescription>It disappears for good and the customer can&apos;t write another one for this product. Use Hide if you might want it back.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => run(() => deleteReviewAction(id), "Review deleted")}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
