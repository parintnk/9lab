"use client";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** Opens the browser's print dialog once the sheets have rendered; the button prints again. */
export function AutoPrint() {
  useEffect(() => { const t = setTimeout(() => window.print(), 600); return () => clearTimeout(t); }, []);
  return <Button type="button" size="sm" onClick={() => window.print()} className="print:hidden">Print</Button>;
}
