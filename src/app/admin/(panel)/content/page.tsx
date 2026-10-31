import { asc } from "drizzle-orm";
import { db } from "@/db";
import { navLink } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { getSettings } from "@/lib/settings";
import { AnnouncementCard } from "./announcement-card";
import { LinksCard } from "./links-card";
import { PopularCard } from "./popular-card";
import { PopupCard, SocialCard } from "./popup-card";

export default async function ContentPage() {
  await requireAdmin();
  const { announcement, popup, social, popular } = await getSettings();
  const links = await db.select().from(navLink).orderBy(asc(navLink.sort), asc(navLink.id)); // hidden ones too
  const of = (g: string) => links.filter((l) => l.navGroup === g).map(({ id, label, href, active }) => ({ id, label, href, active }));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Announcement &amp; menus</h1>
        <p className="text-sm text-muted-foreground">What shoppers see around every page. Each card saves on its own and goes live straight away.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-6 [&>div>*]:h-full">
        <div className="lg:col-span-4"><AnnouncementCard items={announcement} /></div>
        <div className="lg:col-span-2"><SocialCard social={social} /></div>
        <div className="lg:col-span-3"><PopupCard popup={popup} /></div>
        <div className="lg:col-span-3"><PopularCard items={popular} /></div>
        <div className="lg:col-span-6"><LinksCard group="member_menu" title="Member menu" description="The dropdown under Account. “Sign out” is always added at the bottom." links={of("member_menu")} /></div>
        <div className="lg:col-span-6"><LinksCard group="footer" title="Footer links" description="Shown at the bottom of every page. A link to a content page stays hidden until that page is switched on." links={of("footer")} /></div>
      </div>
    </div>
  );
}
