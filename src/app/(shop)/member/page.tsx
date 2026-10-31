import { eq, sum } from "drizzle-orm";
import { db } from "@/db";
import { pointsLedger } from "@/db/schema";
import { getT } from "@/i18n/server";
import { liveLegal } from "@/lib/content";
import { logisticsOn } from "@/lib/logistics";
import { requireUser } from "@/lib/session";
import { ProfileForm } from "./profile-form";
import { MemberTabs } from "./tabs";

// WF 3.3 · Member center → Profile: "Hi, name" + tier · points, the four tabs, then the form.
export default async function MemberPage() {
  const t = await getT();
  const me = await requireUser("/member");
  const [{ points }] = await db.select({ points: sum(pointsLedger.delta).mapWith(Number) }).from(pointsLedger).where(eq(pointsLedger.userId, me.id));
  return (
    <>
      <div className="flex flex-col gap-0.5 px-4 pt-5">
        <h1 className="text-[20px] font-bold">{t("Hi, {name}", { name: me.firstName || t("there") })}</h1>
        <span className="text-[12px] text-[#777] first-letter:uppercase">{me.tier === "member" ? t("Member") : `${me.tier} ${t("member")}`} · {points ?? 0} {t("points")}</span>
      </div>
      <MemberTabs />
      <ProfileForm me={me} legal={await liveLegal()} pickup={logisticsOn()} />
    </>
  );
}
