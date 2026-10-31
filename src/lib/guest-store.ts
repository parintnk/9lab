"use client";
// Guest cart/favorites live in localStorage only: no server round-trip until sign-in or checkout.
// Never store prices here: the server recalculates everything from the DB.

export type CartLine = { variantId: number; qty: number };
type GuestData = { cart: CartLine[]; favorites: number[] };

const KEY = "9lab:guest";

export function readGuest(): GuestData {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "");
    return { cart: Array.isArray(d.cart) ? d.cart : [], favorites: Array.isArray(d.favorites) ? d.favorites : [] };
  } catch {
    return { cart: [], favorites: [] };
  }
}

export function writeGuest(d: GuestData) {
  localStorage.setItem(KEY, JSON.stringify(d));
}

export function clearGuest() {
  localStorage.removeItem(KEY);
}
