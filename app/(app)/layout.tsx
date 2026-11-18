import { withAuth } from "@workos-inc/authkit-nextjs";
import { ensureProfile, getProfile } from "@/lib/db";
import { AutoRefresh } from "./components/AutoRefresh";
import { Sidebar } from "./components/Sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Make sure every signed-in user has a profile other players can find.
  const { user } = await withAuth({ ensureSignedIn: true });
  await ensureProfile(user);
  const profile = await getProfile(user.id);

  return (
    <div className="flex min-h-dvh flex-1 flex-col md:flex-row">
      <AutoRefresh />
      <Sidebar name={profile?.name ?? user.email} imageUrl={profile?.profileImageUrl} />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
