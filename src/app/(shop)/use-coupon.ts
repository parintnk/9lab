"use client";
import { useCallback, useEffect, useState } from "react";
import { applyCoupon, type Preview } from "./member/coupons/actions";
import type { ShippingMethod } from "@/lib/shop";

const KEY = "9lab:coupon"; // the code the shopper picked; the server re-checks it at checkout, so this is only a hint

/** Applied coupon for the cart and checkout. `cartKey` changes → re-evaluate against the new cart. */
export function useCoupon(shipping?: ShippingMethod, cartKey?: unknown) {
  const [state, setState] = useState<{ code: string; preview: Preview } | null>(null);

  useEffect(() => {
    let alive = true;
    const code = localStorage.getItem(KEY);
    (code ? applyCoupon(code, { redeem: false, shipping }) : Promise.resolve(null)).then((preview) => {
      if (alive) setState(code && preview ? { code, preview } : null);
    });
    return () => { alive = false; };
  }, [shipping, cartKey]);

  const apply = useCallback(async (code: string) => {
    const preview = await applyCoupon(code, { shipping });
    if ("ok" in preview) { localStorage.setItem(KEY, preview.code); setState({ code: preview.code, preview }); }
    return preview;
  }, [shipping]);

  const clear = useCallback(() => { localStorage.removeItem(KEY); setState(null); }, []);

  const ok = state && "ok" in state.preview ? state.preview : null;
  return { code: state?.code ?? null, ok, error: state && "error" in state.preview ? state.preview.error : null, apply, clear };
}

/** "Use now" from My coupon: remember the code so the cart picks it up. */
export const rememberCoupon = (code: string) => localStorage.setItem(KEY, code);
