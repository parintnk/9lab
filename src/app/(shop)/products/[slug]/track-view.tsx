"use client";
import { useEffect } from "react";
import { parseHistory, pushHistory } from "@/lib/history-core";

export const HISTORY_KEY = "9lab:history";

// Remembers this product in the browser's browsing history (WF 3.4). Nothing is sent to the server.
export function TrackView({ productId }: { productId: number }) {
  useEffect(() => {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(pushHistory(parseHistory(localStorage.getItem(HISTORY_KEY)), productId))); } catch { /* storage blocked: no history, no harm */ }
  }, [productId]);
  return null;
}
