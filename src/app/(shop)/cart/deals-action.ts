"use server";
import { activeDeals } from "@/lib/addon-db";

// Read-only, public: the same deals any visitor's cart would offer.
export async function loadDeals() {
  return activeDeals();
}
