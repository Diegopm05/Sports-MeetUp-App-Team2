import Link from "next/link";
import RestoreSearch from "./RestoreSearch";
import ClearFilters from "./ClearFilters";
import { withAuth } from "@workos-inc/authkit-nextjs";
import {
  DAYS,
  getAvailability,
  getProfile,
  getProfiles,
  getRequestsFor,
  getSportNames,
  levelFor,
  type Availability,
  type PlayRequest,
  type Profile,
  type SportLevel,
} from "@/lib/db";
import { compareLevels } from "@/lib/matching";
import { CITIES, distanceMiles } from "@/lib/cities";
import { durationOf, proposerOf } from "@/lib/schedule";
import { formatDate, formatTime, hasMatchEnded, hasStartTimePassed } from "@/lib/time";
import { CheckIcon, ChevronIcon, SearchIcon, SendIcon } from "../components/icons";
import { Avatar, Empty, PageShell, Section } from "../components/ui";
import RequestForm from "./RequestForm";

type Filters = {
  sport?: string | string[];
  near?: string;
  distance?: string;
  day?: string | string[];
  search?: string;
};

const DISTANCE_OPTIONS = ["5", "10", "25", "50"];

// A saved preferred distance as a search radius. "50+ miles" means no limit.
function preferredMiles(preference = "") {
  return preference.endsWith("+ miles") ? "" : String(parseInt(preference) || "");
}

function formatDistance(miles: number) {
  return miles < 1 ? "Same city" : `~${Math.round(miles)} mi away`;
}

function describeLevel(level: SportLevel) {
  return [level.skill, level.style, level.group === "Any" ? "Any group size" : level.group]
    .filter(Boolean)
    .join(", ") || "Level not set";
}

export default async function PlayersPage({
  searchParams,
}: {
  searchParams: Promise<Filters>;
}) {
  const { user } = await withAuth({ ensureSignedIn: true });
  const filters = await searchParams;
  const sports = await getSportNames();

  const picked = [filters.sport ?? []].flat();
  const selectedSports = sports.filter((sport) => picked.includes(sport));
  const pickedDays = [filters.day ?? []].flat();
  const selectedDays: string[] = DAYS.filter((day) => pickedDays.includes(day));
  const hasSearched = filters.search === "true";
  const shouldShowResults = hasSearched && selectedSports.length > 0;

  // Skill, play style, and group size come from your sport preferences. Near
  // and distance start from them too until you pick something else.
  const me = await getProfile(user.id);
  const myLevel = (sport: string) => (me?.sports.includes(sport) ? levelFor(me, sport) : undefined);
  const near = CITIES.find((city) => city === (filters.near ?? me?.location));
  const distance = DISTANCE_OPTIONS.find(
    (miles) => miles === (filters.distance ?? preferredMiles(me?.preferredDistance))
  );
  const maxMiles = near && distance ? Number(distance) : undefined;

  const [profiles, availability, requests] = shouldShowResults
    ? await Promise.all([getProfiles(), getAvailability(), getRequestsFor(user.id)])
    : [[], [], []];

  const matches = profiles
    .filter((p) => p.id !== user.id)
    .map((p) => {
      // How this player fits you in each searched sport they play.
      const fits = selectedSports
        .filter((sport) => p.sports.includes(sport))
        .map((sport) => {
          const level = levelFor(p, sport);
          return { sport, level, ...compareLevels(myLevel(sport), level) };
        })
        .filter((f) => f.fit !== "no");
      const best = fits.find((f) => f.fit === "match") ?? fits[0];
      return {
        ...p,
        fits,
        best,
        miles: near ? distanceMiles(near, p.location) : undefined,
        availability: availability.filter((a) => a.userId === p.id),
        requests: requests.filter(
          (r) => r.fromUserId === p.id || r.toUserId === p.id
        ),
      };
    })
    .filter(
      (p) =>
        p.best &&
        // Free on at least one of the picked days. No days picked means any day.
        (selectedDays.length === 0 ||
          p.availability.some((a) => selectedDays.includes(a.day)))
    );

  const players = matches.filter(
    (p) => !maxMiles || (p.miles !== undefined && p.miles <= maxMiles)
  );
  const playersWithoutCity = maxMiles
    ? matches.filter((p) => p.miles === undefined).length
    : 0;
  if (near) {
    players.sort((a, b) => (a.miles ?? Infinity) - (b.miles ?? Infinity));
  }
  const bestMatches = players.filter((p) => p.best.fit === "match");
  const closeMatches = players.filter((p) => p.best.fit === "close");
  const sportsWithoutLevel = selectedSports.filter((sport) => !myLevel(sport)?.skill);

  const renderPlayer = (p: (typeof players)[number]) => (
    <li key={p.id} className="flex gap-3.5 py-5">
      <Avatar name={p.name} imageUrl={p.profileImageUrl} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h3 className="text-[15px] font-semibold text-slate-900">
            <Link href={`/players/${encodeURIComponent(p.id)}`} className="hover:underline">
              {p.name}
            </Link>
          </h3>
          {p.username && <p className="text-sm text-slate-500">@{p.username}</p>}
          <p className="text-sm text-slate-500">
            {[
              p.location || "No city set",
              p.miles !== undefined && formatDistance(p.miles),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        <ul className="mt-2 space-y-1 text-sm">
          {p.fits.map((f) => (
            <li key={f.sport} className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="chip chip-brand">{f.sport}</span>
              <span className="font-medium text-slate-900">{describeLevel(f.level)}</span>
              {f.notes.map((note) => (
                <span key={note} className="text-amber-800">
                  · {note}
                </span>
              ))}
            </li>
          ))}
        </ul>

        <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <Detail label="Travels" value={p.preferredDistance} />
        </dl>

        {p.sports.some((sport) => !selectedSports.includes(sport)) && (
          <p className="mt-2 text-sm text-slate-500">
            <span className="font-medium text-slate-700">Also plays: </span>
            {p.sports.filter((sport) => !selectedSports.includes(sport)).join(", ")}
          </p>
        )}

        <p className="mt-2 text-sm text-slate-500">
          <span className="font-medium text-slate-700">Free: </span>
          {p.availability.length === 0
            ? "No times added yet"
            : p.availability
                .map(
                  (a) =>
                    `${a.day.slice(0, 3)} ${formatTime(a.startTime)} - ${formatTime(a.endTime)}`
                )
                .join(", ")}
        </p>

        <RequestStatus
          player={p}
          userId={user.id}
          sport={p.best.sport}
        />
      </div>
    </li>
  );

  return (
    <>
      <RestoreSearch userId={user.id} />
      <PageShell
      title="Find players"
      description="Search by sport, distance, and availability. Skill, play style, and group size come from your preferences."
    >
      <Section>
        <form
          key={shouldShowResults ? "searched" : "cleared"}
          className="grid grid-cols-2 gap-x-3 gap-y-4 @2xl:grid-cols-3"
        >
          <input type="hidden" name="search" value="true" />

          <fieldset className="col-span-2 @2xl:col-span-3">
            <legend className="label">
              Sports <span className="text-brand-700">*</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {sports.map((sport) => (
                <label
                  key={sport}
                  className="group inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-slate-300 bg-white pr-3.5 pl-2.5 text-sm font-medium text-slate-700 transition-colors select-none hover:border-slate-400 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-100 has-[:checked]:text-brand-900 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-brand-300"
                >
                  <input
                    type="checkbox"
                    name="sport"
                    value={sport}
                    defaultChecked={selectedSports.includes(sport)}
                    className="sr-only"
                  />
                  <span className="grid size-4 place-items-center rounded-full border border-slate-300 bg-white group-has-[:checked]:border-brand-400 group-has-[:checked]:bg-brand-400">
                    <CheckIcon className="size-2.5 text-white opacity-0 group-has-[:checked]:opacity-100" weight="bold" />
                  </span>
                  {sport}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="col-span-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg bg-slate-50 px-3.5 py-3 text-sm @2xl:col-span-3">
            <p className="text-slate-600">
              <span className="font-medium text-slate-900">Your levels: </span>
              {me?.sports.length
                ? me.sports.map((sport) => `${sport} (${describeLevel(levelFor(me, sport))})`).join(" · ")
                : "No sports set yet"}
            </p>
            <Link href="/preferences" className="btn btn-secondary btn-sm">
              Change skill, style & group
            </Link>
          </div>

          <fieldset className="col-span-2 @2xl:col-span-3">
            <legend className="label">
              Availability{" "}
              <span className="font-normal text-slate-500">(free on any of these days; leave empty for any day)</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => (
                <label
                  key={day}
                  title={day}
                  className="group inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-slate-300 bg-white pr-3.5 pl-2.5 text-sm font-medium text-slate-700 transition-colors select-none hover:border-slate-400 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-100 has-[:checked]:text-brand-900 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-brand-300"
                >
                  <input
                    type="checkbox"
                    name="day"
                    value={day}
                    aria-label={day}
                    defaultChecked={selectedDays.includes(day)}
                    className="sr-only"
                  />
                  <span className="grid size-4 place-items-center rounded-full border border-slate-300 bg-white group-has-[:checked]:border-brand-400 group-has-[:checked]:bg-brand-400">
                    <CheckIcon className="size-2.5 text-white opacity-0 group-has-[:checked]:opacity-100" weight="bold" />
                  </span>
                  {day.slice(0, 3)}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label className="label">Near</label>
            <select
              name="near"
              defaultValue={near ?? ""}
              className="field"
            >
              <option value="">Anywhere</option>
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Distance</label>
            <select
              name="distance"
              defaultValue={distance ?? ""}
              className="field"
            >
              <option value="">Any distance</option>
              {DISTANCE_OPTIONS.map((miles) => (
                <option key={miles} value={miles}>
                  Within {miles} miles
                </option>
              ))}
            </select>
          </div>


          <div className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-2 @2xl:col-span-3">
            <button type="submit" className="btn btn-primary">
              <SearchIcon className="size-4" weight="bold" />
              Search
            </button>
            <ClearFilters userId={user.id} />
          </div>
        </form>
      </Section>

      {!shouldShowResults ? (
        <Section>
          <Empty>
            {hasSearched
              ? "Pick at least one sport to search."
              : "Pick one or more sports and click Search to find players."}
          </Empty>
        </Section>
      ) : (
        <>
          <Section
            title={`${bestMatches.length} ${bestMatches.length === 1 ? "match" : "matches"} for your level`}
            description={[
              sportsWithoutLevel.length > 0 &&
                `You haven't set a skill level for ${sportsWithoutLevel.join(", ")}, so everyone who plays ${sportsWithoutLevel.length === 1 ? "it" : "them"} is shown.`,
              playersWithoutCity > 0 &&
                `${playersWithoutCity} more ${playersWithoutCity === 1 ? "player hasn't" : "players haven't"} set a city, so they don't show up when searching by distance.`,
            ]
              .filter(Boolean)
              .join(" ") || undefined}
          >
            {bestMatches.length === 0 ? (
              <Empty>
                {closeMatches.length > 0
                  ? "No exact matches. Take a look at the close matches below."
                  : "No players match your search."}
              </Empty>
            ) : (
              <ul className="-my-5 divide-y divide-slate-100">{bestMatches.map(renderPlayer)}</ul>
            )}
          </Section>

          {closeMatches.length > 0 && (
            <Section
              title={`${closeMatches.length} close ${closeMatches.length === 1 ? "match" : "matches"}`}
              description="One skill level away from you, or a different play style or group size."
            >
              <ul className="-my-5 divide-y divide-slate-100">{closeMatches.map(renderPlayer)}</ul>
            </Section>
          )}
        </>
      )}
    </PageShell>
  </>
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

// Shows any pending or upcoming match with this player, or the request form
// when there isn't an active pending request between you.
function RequestStatus({
  player,
  userId,
  sport,
}: {
  player: Profile & { availability: Availability[]; requests: PlayRequest[] };
  userId: string;
  sport: string;
}) {
  const pending = player.requests.find(
    (r) => r.status === "pending" && !hasStartTimePassed(r.date, r.time)
  );
  const upcoming = player.requests
    .filter((r) => r.status === "accepted" && !hasMatchEnded(r.date, r.time, durationOf(r)))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const when = (r: { date: string; time: string }) =>
    `${formatDate(r.date)} at ${formatTime(r.time)}`;

  return (
    <div className="mt-4 space-y-3">
      {upcoming.map((r) => (
        <p
          key={r.id}
          className="flex items-center gap-2 text-sm font-medium text-emerald-700"
        >
          <CheckIcon className="size-4 shrink-0" weight="bold" />
          Upcoming: {r.sport} on {when(r)}
        </p>
      ))}

      {pending ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg bg-brand-50 px-3.5 py-3 text-sm text-brand-900">
          <p>
            {proposerOf(pending) === userId
              ? `You sent a request for ${pending.sport} on ${when(pending)}. Waiting for ${player.name} to respond.`
              : `${player.name} sent you a request for ${pending.sport} on ${when(pending)}.`}
          </p>
          <Link href="/requests" className="btn btn-secondary btn-sm">
            {proposerOf(pending) === userId ? "View request" : "Respond"}
          </Link>
        </div>
      ) : (
        <details className="group">
          <summary className="btn btn-primary btn-sm">
            <SendIcon className="size-4" />
            Request to play
            <ChevronIcon className="size-4 transition group-open:rotate-90" />
          </summary>

          <RequestForm
            player={{
              id: player.id,
              name: player.name,
              sports: player.sports,
              location: player.location,
              availability: player.availability,
            }}
            defaultSport={sport}
          />
        </details>
      )}
    </div>
  );
}
