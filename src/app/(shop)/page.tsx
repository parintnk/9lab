import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { category, homeBlock, product } from "@/db/schema";
import { auth } from "@/lib/auth";
import { productCards } from "@/lib/catalog";
import { parseBlock, type Block } from "@/lib/content-core";
import { getSettings } from "@/lib/settings";
import { WelcomePopup } from "./_chrome/welcome-popup";
import { Categories, Feature, ProductsBlock, Tiles } from "./_home/blocks";
import { Slides } from "./_home/slides";
import { Trust } from "./_home/trust";
import ProductsPage from "./products/page";

// WF 1.2 · the home page: the sections the admin set up at /admin/home, top to bottom.
// A section whose settings are broken is skipped, never an error. No sections at all → the catalog, as before.
export default async function HomePage(props: PageProps<"/">) {
  const [{ popup }, session, rows] = await Promise.all([
    getSettings(), auth.api.getSession({ headers: await headers() }),
    db.select().from(homeBlock).where(eq(homeBlock.active, true)).orderBy(asc(homeBlock.sort), asc(homeBlock.id)),
  ]);
  const blocks = rows.flatMap((r) => parseBlock(r) ?? []);

  return (
    <>
      {blocks.length === 0 ? <ProductsPage {...(props as unknown as PageProps<"/products">)} /> : (
        <main className={`flex flex-col gap-10 pb-12 lg:gap-28 lg:pb-28 ${blocks[0].type === "slides" ? "" : "pt-6 lg:pt-12"}`}>{/* a hero banner runs edge to edge; anything else gets breathing room under the header */}
          <h1 className="sr-only">9Lab</h1>{/* every page needs one; the design shows the logo instead */}
          {blocks.map((b, i) => <div key={b.id} className={b.type === "trust" ? "hidden lg:-mt-16 lg:block" : blocks[i - 1]?.type === "slides" ? "-mt-8" : blocks[i - 1]?.type === "trust" && blocks[i - 2]?.type === "slides" ? "-mt-8 lg:-mt-12" : blocks[i - 1]?.type === "trust" ? "lg:-mt-12" : ""}>{/* prototype: the small banners sit 8px under the hero */}<Section block={b} /></div>)}
        </main>
      )}
      {popup.enabled && !session && <WelcomePopup popup={popup} />}
    </>
  );
}

async function Section({ block: b }: { block: Block }) {
  switch (b.type) {
    case "slides": return <Slides items={b.config.items} />;
    case "tiles": return <Tiles config={b.config} />;
    case "trust": return <Trust config={b.config} />;
    case "feature": return <Feature config={b.config} />;
    case "categories": {
      const items = await db.select({ id: category.id, name: category.name, slug: category.slug }).from(category).where(and(eq(category.active, true), isNull(category.parentId))).orderBy(asc(category.sort), asc(category.id));
      return <Categories config={b.config} items={items} />;
    }
    case "products": {
      const ids = b.config.productIds;
      const cards = b.config.mode === "manual"
        ? (await productCards(ids.length ? inArray(product.id, ids) : eq(product.id, -1))).sort((x, y) => ids.indexOf(x.id) - ids.indexOf(y.id)) // the order the admin picked
        : await productCards(undefined, { newest: true, limit: b.config.limit });
      return <ProductsBlock config={b.config} cards={cards.slice(0, b.config.limit)} />;
    }
  }
}
