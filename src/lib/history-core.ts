// Browsing history: the last 20 product ids viewed, newest first (pure: shared by the product page tracker, the history page and tests).
export const HISTORY_MAX = 20;

export function pushHistory(list: number[], id: number): number[] {
  return [id, ...list.filter((x) => x !== id)].slice(0, HISTORY_MAX);
}

/** Whatever was stored → a clean id list (anything odd is dropped, never thrown). */
export function parseHistory(raw: unknown): number[] {
  const arr = typeof raw === "string" ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : raw;
  if (!Array.isArray(arr)) return [];
  return [...new Set(arr.filter((x): x is number => Number.isInteger(x) && x > 0))].slice(0, HISTORY_MAX);
}
