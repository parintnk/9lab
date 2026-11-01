import { getT } from "@/i18n/server";
import Link from "next/link";
import { pillOutline, SectionTitle } from "../_chrome/section-title";
import { ProductCard } from "../product-card";
import { ProductImage } from "../product-image";
import type { Card } from "@/lib/catalog";
import type { BlockConfig } from "@/lib/content-core";
import { SmartLink } from "./smart-link";

export function Tiles({ config }: { config: BlockConfig<"tiles"> }) {
  if (!config.items.length) return null;
  const three = config.columns === 3;
  return (
    <section className="mx-auto w-full max-w-5xl lg:max-w-7xl">
      {config.heading && <SectionTitle className="mb-4 lg:mb-8">{config.heading}</SectionTitle>}
    <ul className={`grid gap-2 ${three ? "grid-cols-3 px-4 lg:gap-6 lg:px-8" : "grid-cols-2 px-2 lg:gap-6 lg:px-8"}`}>
      {config.items.map((t, i) => {
        // desktop: with a description or a link label the tile becomes a card with text (banner: text over the picture; "more info": picture left, text right); otherwise the picture + caption as before
        const rich = !!(t.text || t.button);
        const ratio = three ? (rich ? "aspect-square lg:size-32 lg:flex-none" : "aspect-square lg:aspect-[4/3]") : rich ? "aspect-[4/5] lg:aspect-[12/5]" : "aspect-[4/5] lg:aspect-[3/2]"; // prototype: small banners 4:5, "more info" squares
        const card = !rich ? "" : three ? "lg:flex lg:items-center lg:gap-5 lg:overflow-hidden lg:rounded-2xl lg:bg-[var(--shop-card)] lg:pr-5 lg:transition-shadow lg:hover:shadow-md" : "lg:relative lg:overflow-hidden lg:rounded-2xl lg:bg-[var(--shop-card)] lg:transition-shadow lg:hover:shadow-md";
        return (
        <li key={i}>
          <SmartLink href={t.link} className={`group block ${card}`}>
            {t.image
              // the title below is the link's name, so the picture is decoration; no "IMG" placeholder text for screen readers
              ? <ProductImage src={t.image} alt="" className={`${ratio} w-full lg:transition-opacity lg:duration-200 lg:group-hover:opacity-85`} />
              : <div aria-hidden className={`${ratio} w-full bg-[#e8e8e8]`} />}
            <span className={`mt-2 block text-center text-[11px] tracking-[.08em] uppercase group-hover:underline lg:mt-3 lg:text-[13px] ${rich ? "lg:hidden" : ""}`}>{t.title}</span>
            {rich && !three && (
              <span className="hidden bg-gradient-to-r from-[var(--shop-card)] via-[var(--shop-card)]/60 to-transparent lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:w-3/5 lg:flex-col lg:justify-center lg:gap-2 lg:pl-10">
                <span className="text-2xl font-medium text-[var(--shop-ink)]">{t.title}</span>
                {t.text && <span className="max-w-[16rem] text-[15px] leading-snug text-[var(--shop-ink)]/75">{t.text}</span>}
                {t.button && <span className="mt-2 text-sm font-medium text-[var(--shop-accent)] underline underline-offset-4">{t.button} →</span>}
              </span>
            )}
            {rich && three && (
              <>
                <span className="hidden min-w-0 flex-1 flex-col gap-1 lg:flex">
                  <span className="text-base font-semibold text-[var(--shop-ink)]">{t.title}</span>
                  {t.text && <span className="text-[13px] leading-snug text-[var(--shop-ink)]/70">{t.text}</span>}
                </span>
                <span aria-hidden className="hidden size-9 flex-none place-items-center rounded-full border border-neutral-400 text-[var(--shop-ink)] transition-colors lg:grid lg:group-hover:bg-[var(--shop-ink)] lg:group-hover:text-white">→</span>
              </>
            )}
          </SmartLink>
        </li>
        );
      })}
    </ul>
    </section>
  );
}

export async function ProductsBlock({ config, cards }: { config: BlockConfig<"products">; cards: Card[] }) {
  if (!cards.length) return null;
  const t = await getT();
  return (
    <section className="mx-auto w-full max-w-5xl px-4 lg:max-w-7xl lg:px-8">
      <SectionTitle className="mb-4 lg:mb-8">{config.title}</SectionTitle>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 lg:gap-x-6">{cards.map((p) => <ProductCard key={p.id} p={p} />)}</ul>
      {config.viewAll && <div className="mt-6 text-center"><SmartLink href={config.viewAll} className={pillOutline}>{t("View all")}</SmartLink></div>}
    </section>
  );
}

export function Feature({ config }: { config: BlockConfig<"feature"> }) {
  return (
    <section className="mx-auto w-full max-w-5xl lg:max-w-7xl">
      {config.heading && <SectionTitle className="mb-4 lg:mb-8">{config.heading}</SectionTitle>}
      <div className="md:grid md:grid-cols-2 md:items-center md:px-4 lg:gap-16 lg:px-8">
        {config.image && (
          // eslint-disable-next-line @next/next/no-img-element -- our own resized /uploads files
          <img src={config.image} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover lg:rounded-2xl" />
        )}
        <div className="flex flex-col items-center gap-2.5 px-6 py-5 text-center lg:items-start lg:text-left">
          <h2 className="text-base font-semibold lg:text-3xl">{config.title}</h2>
          {config.text && <p className="text-[13px] leading-relaxed whitespace-pre-line text-neutral-600 lg:max-w-md lg:text-base">{config.text}</p>}
          {config.button && config.link && <SmartLink href={config.link} className="mt-1 text-[13px] font-medium underline">{config.button} →</SmartLink>}
        </div>
      </div>
    </section>
  );
}

export function Categories({ config, items }: { config: BlockConfig<"categories">; items: { id: number; name: string; slug: string }[] }) {
  if (!items.length) return null;
  return (
    <section className="mx-auto w-full max-w-5xl px-4 lg:max-w-7xl lg:px-8">
      <SectionTitle className="mb-4 lg:mb-8">{config.title}</SectionTitle>
      <ul className="grid grid-cols-3 gap-x-2.5 gap-y-4 text-center text-[11px] tracking-[.08em] uppercase md:grid-cols-6 lg:gap-x-8 lg:text-[13px]">
        {items.map((c) => (
          <li key={c.id}>
            <Link href={`/products?category=${c.slug}`} className="group flex flex-col gap-1.5 hover:underline lg:gap-3">
              <span aria-hidden className="aspect-square rounded-full bg-[#ececec] lg:mx-auto lg:w-full lg:max-w-36 lg:border lg:border-neutral-200 lg:transition-shadow lg:duration-200 lg:group-hover:ring-2 lg:group-hover:ring-neutral-900 lg:group-hover:ring-offset-2" />
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
