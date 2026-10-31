import { asc, eq } from "drizzle-orm";
import { IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Sans_Thai } from "next/font/google";
import { headers } from "next/headers";
import Link from "next/link";
import { db } from "@/db";
import { category } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getChrome, pointsOf } from "@/lib/content";
import { getSettings } from "@/lib/settings";
import { AccountMenu } from "./_chrome/account-menu";
import { AnnouncementBar } from "./_chrome/announcement-bar";
import { Footer } from "./_chrome/footer";
import { MenuDrawer } from "./_chrome/menu-drawer";
import { CartLink } from "./cart-link";
import { CartProvider } from "./cart-provider";
import { SearchOverlay } from "./search-overlay";

// The storefront's look comes from the prototype: IBM Plex (Sans + Thai fallback + Mono for small labels). The admin keeps its own font.
const plex = IBM_Plex_Sans({ weight: ["400", "500", "600", "700"], subsets: ["latin"], display: "swap" });
const plexThai = IBM_Plex_Sans_Thai({ weight: ["400", "500", "600", "700"], subsets: ["thai", "latin"], display: "swap" });
const plexMono = IBM_Plex_Mono({ weight: ["400", "500"], subsets: ["latin"], variable: "--font-mono", display: "swap" });

// Storefront chrome. The admin (src/app/admin) lives outside this group and has its own shell.
export default async function ShopLayout({ children }: LayoutProps<"/">) {
  const [session, { rates, announcement, social, popular }, chrome, cats] = await Promise.all([
    auth.api.getSession({ headers: await headers() }), getSettings(), getChrome(),
    db.select({ id: category.id, parentId: category.parentId, name: category.name, slug: category.slug }).from(category).where(eq(category.active, true)).orderBy(asc(category.sort), asc(category.id)),
  ]);
  const user = session?.user;
  const member = user ? { name: user.firstName || "there", tier: user.tier ?? "member", points: await pointsOf(user.id) } : null;
  return (
    <div className={`${plexMono.variable} flex min-h-screen flex-col text-neutral-900`} style={{ fontFamily: `${plex.style.fontFamily}, ${plexThai.style.fontFamily}, sans-serif` }}>
      <CartProvider userId={user?.id ?? null} rates={rates}>
        <AnnouncementBar items={announcement} />
        {social.instagram && <a href={social.instagram} target="_blank" rel="noopener noreferrer" className="flex h-[26px] items-center justify-center bg-neutral-300 font-mono text-[10px] tracking-[.16em]">INSTAGRAM →</a>}
        <header className="sticky top-0 z-20 flex h-14 items-center border-b border-neutral-200 bg-white px-2.5">
          <div className="flex w-28"><MenuDrawer cats={cats} signedIn={!!user} /></div>
          <Link href="/" aria-label="9Lab home" className="flex-1 text-center text-2xl font-extrabold tracking-wide">9LAB</Link>
          <nav aria-label="Shop" className="flex w-28 justify-end">
            <AccountMenu member={member} items={chrome.member} />
            <CartLink />
            <SearchOverlay popular={popular} />
          </nav>
        </header>
        <div className="flex h-7 items-center justify-center bg-neutral-100 font-mono text-[10px] tracking-[.2em]">SCIENCE IN EVERY DROP</div>
        {children}
        <Footer links={chrome.footer} social={social} />
      </CartProvider>
    </div>
  );
}
