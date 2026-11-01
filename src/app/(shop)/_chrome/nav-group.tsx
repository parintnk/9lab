"use client";
import { useState } from "react";

// One desktop-nav item with a hover panel. Clicking a link inside shuts the panel (the header stays mounted across pages, so the pointer would keep it open); it re-arms when the pointer leaves.
export function NavGroup({ children }: { children: React.ReactNode }) {
  const [shut, setShut] = useState(false);
  return (
    <div className="group relative" data-shut={shut || undefined} onMouseLeave={() => setShut(false)}
      onClickCapture={(e) => { if ((e.target as HTMLElement).closest("a")) { setShut(true); (document.activeElement as HTMLElement | null)?.blur(); } }}>
      {children}
    </div>
  );
}
