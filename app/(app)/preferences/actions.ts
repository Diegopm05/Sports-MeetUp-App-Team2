"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as db from "@/lib/db";
import { currentUserId, oneOf, text } from "@/lib/action-helpers";
import { CITIES } from "@/lib/cities";

export async function savePreferences(form: FormData) {
  const userId = await currentUserId();
    // Require users to select a city before saving preferences.
    const location = oneOf(CITIES, text(form, "location"));
    if (!location) {
      redirect("/preferences?error=city");
    }
  const sportNames = await db.getSportNames();
  const sports = form.getAll("sports").map(String).filter((s) => oneOf(sportNames, s));
  const sportLevels = Object.fromEntries(
    sports.map((sport) => [
      sport,
      {
        skill: oneOf(db.SKILL_LEVELS, text(form, `skill:${sport}`)),
        style: oneOf(db.PLAY_STYLES, text(form, `style:${sport}`)),
        group: oneOf(db.GROUP_SIZES, text(form, `group:${sport}`)),
      },
    ]),
  );
  await db.savePreferences(userId, {
    sports,
    sportLevels,
    location,
    preferredDistance: oneOf(db.DISTANCE_RANGES, text(form, "preferredDistance")),
  });
  revalidatePath("/preferences");
  redirect("/preferences?saved=1");
}
