import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { page } from "@/db/schema";
import { PAGE_SLUG, parsePageBody } from "@/lib/content-core";

const load = async (slug: string) => {
  if (!PAGE_SLUG.test(slug)) return null;
  const [p] = await db.select().from(page).where(and(eq(page.slug, slug), eq(page.active, true))); // drafts don't exist for visitors
  return p ?? null;
};

export async function generateMetadata({ params }: PageProps<"/pages/[slug]">): Promise<Metadata> {
  const p = await load((await params).slug);
  return { title: p ? `${p.title} · 9Lab` : "9Lab" };
}

// Content pages (About, FAQ, privacy…). The text is rendered as React text nodes only, never as HTML.
export default async function ContentPage({ params }: PageProps<"/pages/[slug]">) {
  const p = await load((await params).slug);
  if (!p) notFound();
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-8 lg:max-w-3xl lg:px-8 lg:py-16">
      <h1 className="text-center text-[15px] font-semibold tracking-[.16em] uppercase lg:border-b lg:border-[var(--shop-accent)] lg:pb-6 lg:text-left lg:text-3xl lg:tracking-normal lg:normal-case lg:text-[var(--shop-ink)]">{p.title}</h1>
      <div className="mt-6 flex flex-col gap-4 text-neutral-700 lg:mt-10 lg:gap-5 lg:text-base lg:leading-8">
        {parsePageBody(p.body).map((n, i) =>
          n.kind === "h2" ? <h2 key={i} className="mt-2 text-lg font-semibold text-neutral-900 lg:mt-6 lg:text-xl">{n.text}</h2>
          : n.kind === "ul" ? <ul key={i} className="list-disc space-y-1 pl-5 lg:space-y-2">{n.items.map((t, j) => <li key={j}>{t}</li>)}</ul>
          : <p key={i} className="leading-relaxed whitespace-pre-line">{n.text}</p>)}
      </div>
    </main>
  );
}
