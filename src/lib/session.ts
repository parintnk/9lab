import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

// Server-only: the signed-in user, or bounce to /login and come back.
export async function requireUser(next: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect(`/login?next=${encodeURIComponent(next)}`);
  return session.user;
}

// Server-only: the signed-in user's id, or null (for actions that answer with an error instead of redirecting).
export async function currentUserId() {
  return (await auth.api.getSession({ headers: await headers() }))?.user.id ?? null;
}
