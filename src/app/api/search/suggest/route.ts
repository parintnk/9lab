import { NextResponse } from "next/server";
import { suggest } from "@/lib/catalog";
import { Q_MAX } from "@/lib/search-core";

// Public, read-only: product names/prices only (same data as the shop pages).
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, Q_MAX);
  return NextResponse.json(await suggest(q));
}
