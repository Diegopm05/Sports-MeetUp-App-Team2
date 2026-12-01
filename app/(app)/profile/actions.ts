"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as db from "@/lib/db";
import { currentUserId, text } from "@/lib/action-helpers";

export async function updateProfile(form: FormData) {
  const userId = await currentUserId();
  const name = text(form, "name").slice(0, 60);
  const username = text(form, "username").toLowerCase();
  const bio = text(form, "bio").slice(0, 300);
  const avatar = text(form, "avatar");
  const removeAvatar = text(form, "removeAvatar") === "1";

  // The form checks these too, but don't trust it.
  if (!name) redirect("/profile?error=name");
  if (username && !/^[a-z0-9_]{3,20}$/.test(username)) redirect("/profile?error=username");

  // The browser shrinks pictures to a small JPEG before sending them.
  let profileImageUrl = (await db.getProfile(userId))?.profileImageUrl ?? "";
  if (avatar) {
    const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(avatar);
    const data = match ? Buffer.from(match[1], "base64") : undefined;
    // JPEG files start with FF D8.
    if (!data || data.length > 500_000 || data[0] !== 0xff || data[1] !== 0xd8) redirect("/profile?error=image");
    await db.saveAvatar(userId, "image/jpeg", data);
    profileImageUrl = `/avatar/${encodeURIComponent(userId)}?v=${Date.now()}`;
  } else if (removeAvatar) {
    await db.removeAvatar(userId);
    profileImageUrl = "";
  }

  const saved = await db.updateProfile(userId, { name, username, bio, profileImageUrl });
  if (!saved) redirect("/profile?error=taken");

  revalidatePath("/", "layout");
  redirect("/profile?saved=1");
}
