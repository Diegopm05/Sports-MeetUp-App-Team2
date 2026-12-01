import { withAuth } from "@workos-inc/authkit-nextjs";
import { getAllSports, getProfile, levelFor, PLAY_STYLES, SKILL_LEVELS, GROUP_SIZES, DISTANCE_RANGES } from "@/lib/db";
import { CITIES } from "@/lib/cities";
import { savePreferences } from "./actions";
import SportsPicker from "./SportsPicker";
import { CheckIcon } from "../components/icons";
import { PageShell, Section } from "../components/ui";

export default async function PreferencesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { user } = await withAuth({ ensureSignedIn: true });
  const [profile, sports] = await Promise.all([getProfile(user.id), getAllSports()]);
  const { saved, error } = await searchParams;
  // Locations saved as free text before the city list existed.
  const oldLocation = profile?.location && !CITIES.includes(profile.location) ? profile.location : "";

  return (
    <PageShell title="Sport preferences" description="Tell other players what you play and how you like to play.">
      <form action={savePreferences} className="divide-y divide-slate-200/80">
        <Section
          side
          title="Sports"
          description="Pick every sport you'd play with someone, then your level, style, and group size for each."
        >
          {saved && (
            <p
              role="status"
              className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800"
            >
              <CheckIcon className="size-4" weight="bold" />
              Preferences saved.
            </p>
          )}
          <SportsPicker
            sports={sports.map(({ name, description }) => ({ name, description }))}
            initialSports={profile?.sports ?? []}
            initialLevels={Object.fromEntries((profile?.sports ?? []).map((sport) => [sport, levelFor(profile!, sport)]))}
            skillLevels={SKILL_LEVELS}
            playStyles={PLAY_STYLES}
            groupSizes={GROUP_SIZES}
          />
        </Section>

        <Section side title="Location" description="Used to find players near you.">
          <div className="grid gap-4 @lg:grid-cols-2">
            <div className="@lg:col-span-2">
              <label className="label">City</label>
              <select
                name="location"
                required
                defaultValue={oldLocation ? "" : profile?.location ?? ""}
                className="field"
              >
                <option value="">Select</option>
                {CITIES.map((city) => (
                  <option key={city}>{city}</option>
                ))}
              </select>
              {oldLocation && (
                <p className="mt-1.5 text-sm text-amber-800">
                  Your saved location &ldquo;{oldLocation}&rdquo; isn&apos;t in the list. Pick the closest city so
                  players can find you by distance.
                </p>
              )}
            </div>

            <div>
              <label className="label">Preferred distance</label>
              <select name="preferredDistance" defaultValue={profile?.preferredDistance} className="field">
                <option value="">Select</option>
                {DISTANCE_RANGES.map((distance) => (
                  <option key={distance}>{distance}</option>
                ))}
              </select>
            </div>

          </div>
        </Section>

        <div className="flex justify-end py-7">
          <button type="submit" className="btn btn-primary w-full @lg:w-auto">
            Save preferences
          </button>
        </div>
      </form>
    </PageShell>
  );
}
