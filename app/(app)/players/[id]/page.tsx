import Link from "next/link";
import { notFound } from "next/navigation";
import { getAvailability, getProfile, levelFor } from "@/lib/db";
import { formatTime } from "@/lib/time";
import { CalendarIcon } from "../../components/icons";
import { Avatar, Empty, PageShell, Section } from "../../components/ui";

// A player's public profile: what other players see about them.
export default async function PlayerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProfile(decodeURIComponent(id));
  if (!profile || profile.accountStatus !== "active") notFound();

  const availability = await getAvailability(profile.id);
  const memberSince = new Date(profile.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <PageShell title={profile.name} description={`Member since ${memberSince}`}>
      <Section>
        <div className="flex gap-4">
          <Avatar name={profile.name} imageUrl={profile.profileImageUrl} />
          <div className="min-w-0 flex-1">
            {profile.username && <p className="text-sm font-medium text-slate-500">@{profile.username}</p>}
            <p className="mt-1 text-sm text-slate-700">{profile.bio || "No bio yet."}</p>
            <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <Detail label="City" value={profile.location} />
              <Detail label="Travels" value={profile.preferredDistance} />
            </dl>
          </div>
        </div>
      </Section>

      <Section title="Sports">
        {profile.sports.length === 0 ? (
          <Empty>No sports picked yet.</Empty>
        ) : (
          <ul className="-my-2 divide-y divide-slate-100">
            {profile.sports.map((sport) => {
              const { skill, style, group } = levelFor(profile, sport);
              return (
                <li key={sport} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
                  <span className="chip">{sport}</span>
                  <span className="text-slate-700">
                    {[skill, style, group === "Any" ? "Any group size" : group].filter(Boolean).join(", ") || "Level not set"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title="Usually free" count={availability.length}>
        {availability.length === 0 ? (
          <Empty>No availability added yet.</Empty>
        ) : (
          <ul className="-my-2 divide-y divide-slate-100">
            {availability.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-2.5 text-sm">
                <CalendarIcon className="size-5 shrink-0 text-brand-700" />
                <span className="font-semibold text-slate-900">{a.day}</span>
                <span className="text-slate-500 tabular-nums">
                  {formatTime(a.startTime)} - {formatTime(a.endTime)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <div className="py-7">
        <Link href="/players" className="btn btn-secondary">
          Back to Find players
        </Link>
      </div>
    </PageShell>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900">
        {value || <span className="font-normal text-slate-400">Not set</span>}
      </dd>
    </div>
  );
}
