import Link from "next/link";
import { withAuth } from "@workos-inc/authkit-nextjs";
import { getProfile } from "@/lib/db";
import { updateProfile } from "./actions";
import { CheckIcon } from "../components/icons";
import { Avatar, PageShell, Section } from "../components/ui";

const ERRORS: Record<string, string> = {
  name: "Enter your name.",
  username: "Usernames are 3-20 characters: lowercase letters, numbers, and underscores.",
  taken: "That username is taken. Try another one.",
  image: "The picture link must start with http:// or https://.",
};

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { user } = await withAuth({ ensureSignedIn: true });
  const profile = await getProfile(user.id);
  const { saved, error } = await searchParams;

  return (
    <PageShell title="Profile" description="How other players see you.">
      <form action={updateProfile} className="divide-y divide-slate-200/80">
        <Section side title="About you" description="Your name, username, and a short bio.">
          {saved && (
            <p
              role="status"
              className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800"
            >
              <CheckIcon className="size-4" weight="bold" />
              Profile saved.
            </p>
          )}
          {error && ERRORS[error] && (
            <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2.5 text-sm font-medium text-red-800">
              {ERRORS[error]}
            </p>
          )}

          <div className="grid gap-4 @lg:grid-cols-2">
            <div>
              <label htmlFor="name" className="label">
                Name
              </label>
              <input id="name" name="name" required maxLength={60} defaultValue={profile?.name} className="field" />
            </div>

            <div>
              <label htmlFor="username" className="label">
                Username
              </label>
              <input
                id="username"
                name="username"
                placeholder="e.g. hoops_omar"
                pattern="[a-z0-9_]{3,20}"
                title="3-20 characters: lowercase letters, numbers, and underscores"
                maxLength={20}
                defaultValue={profile?.username}
                className="field"
              />
            </div>

            <div className="@lg:col-span-2">
              <label htmlFor="bio" className="label">
                Bio
              </label>
              <textarea
                id="bio"
                name="bio"
                rows={3}
                maxLength={300}
                placeholder="What you like to play, when, and what you're looking for."
                defaultValue={profile?.bio}
                className="field h-auto py-2"
              />
            </div>
          </div>
        </Section>

        <Section side title="Picture" description="A link to a photo of you. Leave it empty to show your initials.">
          <div className="flex items-center gap-4">
            <Avatar name={profile?.name ?? ""} imageUrl={profile?.profileImageUrl} />
            <div className="min-w-0 flex-1">
              <label htmlFor="profileImageUrl" className="label">
                Picture URL
              </label>
              <input
                id="profileImageUrl"
                name="profileImageUrl"
                type="url"
                placeholder="https://…"
                defaultValue={profile?.profileImageUrl}
                className="field"
              />
            </div>
          </div>
        </Section>

        <div className="flex flex-wrap items-center justify-end gap-3 py-7">
          <Link href={`/players/${encodeURIComponent(user.id)}`} className="btn btn-secondary w-full @lg:w-auto">
            View public profile
          </Link>
          <button type="submit" className="btn btn-primary w-full @lg:w-auto">
            Save profile
          </button>
        </div>
      </form>
    </PageShell>
  );
}
