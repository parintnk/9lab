"use client";
import { useT } from "@/i18n/client";

// Prototype 1.5–1.10 progress bar: ① Cart — ② Shipping info — ③ Complete. Finished steps are a black circle with ✓.
export function Stepper({ step }: { step: 1 | 2 | 3 }) {
  const t = useT();
  const items = [t("Cart"), t("Shipping info"), t("Complete")];
  return (
    <ol aria-label={t("Checkout steps")} className="flex items-center gap-2 border-b border-[#eee] px-4 py-3.5 text-[11px] tracking-[.03em]">
      {items.map((label, i) => {
        const n = i + 1, done = n < step, now = n === step;
        return (
          <li key={label} className={`flex items-center gap-2 ${n < 3 ? "flex-1" : ""}`} aria-current={now ? "step" : undefined}>
            <span className={`flex items-center gap-1.5 ${now ? "font-semibold" : done ? "text-[#555]" : "text-[#999]"}`}>
              <b className={`grid size-5 place-items-center rounded-full text-[10px] ${done || now ? "bg-neutral-900 text-white" : "border border-[#bbb] font-bold"}`}>{done ? "✓" : n}</b>
              {label}
            </span>
            {n < 3 && <i className={`h-px flex-1 ${done ? "bg-neutral-900" : "bg-[#bbb]"}`} />}
          </li>
        );
      })}
    </ol>
  );
}
