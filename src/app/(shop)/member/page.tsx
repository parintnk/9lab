import { requireUser } from "@/lib/session";
import { liveLegal } from "@/lib/content";
import { ProfileForm } from "./profile-form";

// WF 3.3 · Member center → Profile (header + tabs in layout.tsx)
export default async function MemberPage() {
  return <ProfileForm me={await requireUser("/member")} legal={await liveLegal()} />;
}
