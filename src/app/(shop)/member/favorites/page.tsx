import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { favorite, product } from "@/db/schema";
import { productCards } from "@/lib/catalog";
import { requireUser } from "@/lib/session";
import { FavoritesGrid } from "./favorites-grid";

// WF 3.4 · My favorite. ponytail: "Browsing history" and "Back in stock" tabs skipped until asked for.
export default async function FavoritesPage() {
  const me = await requireUser("/member/favorites");
  const cards = await productCards(inArray(product.id, db.select({ id: favorite.productId }).from(favorite).where(eq(favorite.userId, me.id))));
  return <FavoritesGrid cards={cards} />;
}
