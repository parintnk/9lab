import { requireUser } from "@/lib/session";
import { MemberSidebar } from "./tabs";

// WF 3.3–3.6 · every member page needs a signed-in customer; each page draws its own title (prototype).
export default async function MemberLayout({ children }: LayoutProps<"/member">) {
  await requireUser("/member");
  return (
    <main className="mx-auto w-full max-w-2xl pb-6 lg:flex lg:max-w-6xl lg:items-start lg:gap-12 lg:px-8 lg:py-10">
      <MemberSidebar />
      <div className="min-w-0 flex-1 lg:max-w-3xl">{children}</div>
    </main>
  );
}
