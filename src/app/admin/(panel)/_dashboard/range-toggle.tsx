"use client";
import { useRouter } from "next/navigation";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { RANGES, type Range } from "@/lib/admin-stats-core";

export function RangeToggle({ days }: { days: Range }) {
  const router = useRouter();
  return (
    <ToggleGroup variant="outline" value={[String(days)]} onValueChange={(v) => v[0] && router.push(`/admin?days=${v[0]}`)} aria-label="Time range">
      {RANGES.map((r) => <ToggleGroupItem key={r} value={String(r)}>{r} days</ToggleGroupItem>)}
    </ToggleGroup>
  );
}
