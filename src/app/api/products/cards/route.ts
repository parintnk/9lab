import { inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { product } from "@/db/schema";
import { productCards } from "@/lib/catalog";
import { parseHistory } from "@/lib/history-core";

// Public, read-only: the same product cards the shop pages show, for ids kept in the browser (browsing history).
export async function GET(req: Request) {
  const ids = parseHistory(`[${new URL(req.url).searchParams.get("ids") ?? ""}]`);
  if (!ids.length) return NextResponse.json([]);
  const cards = await productCards(inArray(product.id, ids));
  return NextResponse.json(ids.flatMap((id) => cards.find((c) => c.id === id) ?? [])); // keep the viewed order, skip hidden products
}
