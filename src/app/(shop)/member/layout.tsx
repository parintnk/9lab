import { requireUser } from "@/lib/session";

// WF 3.3–3.6 · every member page needs a signed-in customer; each page draws its own title (prototype).
export default async function MemberLayout({ children }: LayoutProps<"/member">) {
  await requireUser("/member");
  return <main className="mx-auto w-full max-w-2xl pb-6 lg:max-w-4xl">{children}</main>;
}
