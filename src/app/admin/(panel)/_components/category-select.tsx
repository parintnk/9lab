"use client";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type CategoryOption = { id: number; name: string; depth: number };

/** Category picker in tree order (sub-categories indented). `null` = no category. */
export function CategorySelect({ value, onChange, options, id, none = "No category" }: { value: number | null; onChange: (v: number | null) => void; options: CategoryOption[]; id?: string; none?: string }) {
  const items = [{ value: "none", label: none }, ...options.map((c) => ({ value: String(c.id), label: `${"— ".repeat(c.depth)}${c.name}` }))];
  return (
    <Select value={value === null ? "none" : String(value)} onValueChange={(v) => onChange(!v || v === "none" ? null : Number(v))} items={items}>
      <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectGroup>{items.map((i) => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectGroup>
      </SelectContent>
    </Select>
  );
}
