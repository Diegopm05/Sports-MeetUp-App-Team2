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
  const profileImageUrl = text(form, "profileImageUrl");

  // The form checks these too, but don't trust it.
  if (!name) redirect("/profile?error=name");
  if (username && !/^[a-z0-9_]{3,20}$/.test(username)) redirect("/profile?error=username");
  if (profileImageUrl && !/^https?:\/\/\S+$/.test(profileImageUrl)) redirect("/profile?error=image");

  const saved = await db.updateProfile(userId, { name, username, bio, profileImageUrl });
  if (!saved) redirect("/profile?error=taken");

  revalidatePath("/", "layout");
  redirect("/profile?saved=1");
}
