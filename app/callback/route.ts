import { handleAuth } from "@workos-inc/authkit-nextjs";
import { ensureProfile, recordLogin } from "@/lib/db";

// After signing in, send users into the app unless they were heading somewhere specific.
export const GET = handleAuth({
  returnPathname: "/availability",
  onSuccess: async ({ user }) => {
    await ensureProfile(user);
    await recordLogin(user.id);
  },
});
