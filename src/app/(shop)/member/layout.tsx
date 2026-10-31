import { getT } from "@/i18n/server";
import { eq, sum } from "drizzle-orm";
import { db } from "@/db";
import { pointsLedger } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { MemberTabs } from "./tabs";

// WF 3.3–3.6 · shared header + tabs. 
export default async function MemberLayout({ children }: LayoutProps<"/member">) {
  const t = await getT();
  const me = await requireUser("/member");
  const [{ points }] = await db.select({ points: sum(pointsLedger.delta).mapWith(Number) })
    .from(pointsLedger).where(eq(pointsLedger.userId, me.id));

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-8">
      <h1 className="text-center text-[15px] font-semibold tracking-[.16em] uppercase">{t("Hi, {name}", { name: me.firstName || t("there") })}</h1>
      <p className="mt-1 text-center font-mono text-[10px] tracking-[.06em] text-neutral-500 uppercase">{me.tier} · {points ?? 0} {t("points")}</p>
      <MemberTabs />
      {children}
    </main>
  );
}
