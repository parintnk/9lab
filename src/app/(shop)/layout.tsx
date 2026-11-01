import { asc, eq } from "drizzle-orm";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { headers } from "next/headers";
import Link from "next/link";
import { db } from "@/db";
import { category } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getChrome, pointsOf, usableCoupons } from "@/lib/content";
import { getSettings } from "@/lib/settings";
import { I18nProvider } from "@/i18n/client";
import { HTML_LANG } from "@/i18n/locales";
import { dictFor, getLocale, getT } from "@/i18n/server";
import { AccountMenu } from "./_chrome/account-menu";
import { AnnouncementBar } from "./_chrome/announcement-bar";
import { DesktopNav } from "./_chrome/desktop-nav";
import { Footer } from "./_chrome/footer";
import { Fab } from "./_chrome/fab";
import { MenuDrawer } from "./_chrome/menu-drawer";
import { CartLink } from "./cart-link";
import { CartProvider } from "./cart-provider";
import { SearchOverlay } from "./search-overlay";

// The storefront's look comes from the prototype: IBM Plex (Sans + Thai fallback + Mono for small labels). The admin keeps its own font.
const plex = IBM_Plex_Sans({ weight: ["400", "500", "600", "700"], subsets: ["latin"], display: "swap" });
// Chinese text uses the visitor's system CJK font (macOS/iOS PingFang, Windows JhengHei/YaHei, Android/Linux Noto).
// ponytail: a web font here (next/font Noto Sans TC/SC) breaks the Turbopack dev build and weighs MBs; self-host a subset if the look must be identical everywhere.
const CJK = { en: "", "zh-Hant": `"PingFang TC", "Microsoft JhengHei", "Noto Sans TC", `, "zh-Hans": `"PingFang SC", "Microsoft YaHei", "Noto Sans SC", ` } as const;
const plexMono = IBM_Plex_Mono({ weight: ["400", "500"], subsets: ["latin"], variable: "--font-mono", display: "swap" });

// Storefront chrome. The admin (src/app/admin) lives outside this group and has its own shell.
export default async function ShopLayout({ children }: LayoutProps<"/">) {
  const [session, { rates, announcement, social, popular }, chrome, cats] = await Promise.all([
    auth.api.getSession({ headers: await headers() }), getSettings(), getChrome(),
    db.select({ id: category.id, parentId: category.parentId, name: category.name, slug: category.slug }).from(category).where(eq(category.active, true)).orderBy(asc(category.sort), asc(category.id)),
  ]);
  const [locale, t] = await Promise.all([getLocale(), getT()]);
  const user = session?.user;
  const member = user ? { name: user.firstName || "there", tier: user.tier ?? "member", points: await pointsOf(user.id), coupons: await usableCoupons(user.id) } : null;
  return (
    <div lang={HTML_LANG[locale]} className={`${plexMono.variable} flex min-h-screen flex-col text-neutral-900 lg:bg-[var(--shop-bg)]`} style={{ fontFamily: `${plex.style.fontFamily}, ${CJK[locale]}sans-serif` }}>
      <I18nProvider locale={locale} dict={dictFor(locale)}>
      <CartProvider userId={user?.id ?? null} rates={rates}>
        <AnnouncementBar items={announcement} />
        {social.instagram && <a href={social.instagram} target="_blank" rel="noopener noreferrer" className="flex h-[26px] items-center justify-center bg-neutral-300 font-mono text-[10px] tracking-[.16em]">INSTAGRAM →</a>}
        <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white px-2.5 lg:px-8">
         <div className="mx-auto flex h-14 max-w-7xl items-center">
          <div className="flex w-28 lg:hidden"><MenuDrawer cats={cats} signedIn={!!user} /></div>
          <Link href="/" aria-label={t("9Lab home")} className="flex-1 text-center text-2xl font-extrabold tracking-wide lg:mr-8 lg:flex-none">9LAB</Link>
          <DesktopNav cats={cats} />
          <nav aria-label={t("Shop")} className="flex w-28 justify-end lg:w-auto">
            <AccountMenu member={member} items={chrome.member} />
            <CartLink />
            <SearchOverlay popular={popular} />
          </nav>
         </div>
        </header>
        <div className="flex h-7 items-center justify-center bg-neutral-100 font-mono text-[10px] tracking-[.2em]">{t("SCIENCE IN EVERY DROP")}</div>
        {children}
        <Footer links={chrome.footer} social={social} />
        <Fab line={social.line} instagram={social.instagram} />
      </CartProvider>
      </I18nProvider>
    </div>
  );
}
