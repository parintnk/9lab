import Link from "next/link";
import { getT } from "@/i18n/server";
import { SKIN_LABEL, SKIN_TYPES } from "@/lib/skin-types";
import { NavGroup } from "./nav-group";
import type { DrawerCat } from "./menu-drawer";

// Desktop (lg+) primary nav: top-level categories inline; hover/focus opens a panel with the sub-categories. Pure CSS, no JS; below lg the burger drawer is used.
export async function DesktopNav({ cats }: { cats: DrawerCat[] }) {
  const t = await getT();
  const top = cats.filter((c) => c.parentId === null);
  const kids = (id: number) => cats.filter((c) => c.parentId === id);
  const item = "flex h-14 items-center px-3 text-[13px] font-medium tracking-[.06em] uppercase hover:underline decoration-2 underline-offset-[20px] focus-visible:outline-2 focus-visible:-outline-offset-2";
  const panelLink = "block rounded px-3 py-2 text-sm hover:bg-neutral-100 focus-visible:outline-2";
  return (
    <nav aria-label={t("Categories")} className="hidden flex-1 items-center lg:flex">
      <Link href="/products" className={item}>{t("Shop all")}</Link>
      {top.map((c) => (
        <NavGroup key={c.id}>
          <Link href={`/products?category=${c.slug}`} className={item}>{c.name}</Link>
          {kids(c.id).length > 0 && (
            <div className="invisible absolute left-0 top-full z-30 min-w-52 border border-neutral-200 bg-white p-2 opacity-0 shadow-lg transition-opacity duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 motion-reduce:transition-none group-data-[shut]:invisible! group-data-[shut]:opacity-0!">
              <Link href={`/products?category=${c.slug}`} className={`${panelLink} font-semibold`}>{t("All {name}", { name: c.name })}</Link>
              {kids(c.id).map((k) => <Link key={k.id} href={`/products?category=${k.slug}`} className={panelLink}>{k.name}</Link>)}
            </div>
          )}
        </NavGroup>
      ))}
      <NavGroup>
        <span tabIndex={0} className={`${item} cursor-default`}>{t("Skin type")}</span>
        <div className="invisible absolute left-0 top-full z-30 min-w-52 border border-neutral-200 bg-white p-2 opacity-0 shadow-lg transition-opacity duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 motion-reduce:transition-none group-data-[shut]:invisible! group-data-[shut]:opacity-0!">
          {SKIN_TYPES.map((s) => <Link key={s} href={`/products?skin=${s}`} className={panelLink}>{t(SKIN_LABEL[s])}</Link>)}
        </div>
      </NavGroup>
    </nav>
  );
}
