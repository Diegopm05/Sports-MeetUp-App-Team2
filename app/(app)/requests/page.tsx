import Link from "next/link";
import { withAuth } from "@workos-inc/authkit-nextjs";
import { getMatchGuests, getProfiles, getRequests, type PlayRequest } from "@/lib/db";
import { durationOf, findConflict, playersOf, proposerOf, responderOf } from "@/lib/schedule";
import { formatDate, formatShortDate, formatTime, formatTimeRange, hasStartTimePassed, hasMatchEnded } from "@/lib/time";
import {
  acceptNewTime,
  acceptRequest,
  cancelRequest,
  completeMatch,
  declineRequest,
  keepCurrentTime,
  removePlayer,
} from "./actions";
import AddPlayerForm from "./AddPlayerForm";
import EventDialog from "./EventDialog";
import ChangeTimeForm from "./ChangeTimeForm";
import { ClockIcon, PinIcon } from "../components/icons";
import { Avatar, Empty, PageShell, Section } from "../components/ui";

type Slot = { date: string; time: string; duration?: number };

// Soonest first.
const bySchedule = (a: PlayRequest, b: PlayRequest) => (a.date + a.time).localeCompare(b.date + b.time);
// Most recently changed first.
const byLastUpdate = (a: PlayRequest, b: PlayRequest) =>
  (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt);

const when = (slot: Slot) => `${formatDate(slot.date)}, ${formatTimeRange(slot.time, durationOf(slot))}`;
const currentSlot = (r: PlayRequest) => ({ date: r.date, time: r.time, duration: durationOf(r), location: r.location });
// Remounts the change-time form after each change so it closes and resets.
const formKey = (r: PlayRequest) => `${r.id}-${r.updatedAt ?? r.createdAt}`;

export default async function RequestsPage() {
  const { user } = await withAuth({ ensureSignedIn: true });
  const [allRequests, profiles, guests] = await Promise.all([getRequests(), getProfiles(), getMatchGuests()]);
  // Your own requests, plus accepted matches someone added you to.
  const requests = allRequests.filter(
    (r) =>
      r.fromUserId === user.id ||
      r.toUserId === user.id ||
      (r.status === "accepted" && playersOf(r, guests).includes(user.id)),
  );
  const nameOf = (id: string) => profiles.find((p) => p.id === id)?.name ?? "Unknown player";
  const isGuest = (r: PlayRequest) => r.fromUserId !== user.id && r.toUserId !== user.id;
  const guestOf = (r: PlayRequest, id: string) => guests.find((g) => g.requestId === r.id && g.userId === id);

  // Everyone else playing in a match, e.g. "With Maya Chen, Sam Okafor, and 2 more".
  function withLabel(r: PlayRequest) {
    const names = playersOf(r, guests)
      .filter((id) => id !== user.id)
      .map(nameOf);
    if (names.length <= 2) return `With ${names.join(" and ")}`;
    if (names.length === 3) return `With ${names[0]}, ${names[1]}, and ${names[2]}`;
    return `With ${names[0]}, ${names[1]}, and ${names.length - 2} more`;
  }
  const otherPlayer = (r: PlayRequest) => nameOf(r.fromUserId === user.id ? r.toUserId : r.fromUserId);

  // Explains which accepted match gets in the way of playing `r` at `slot`.
  function conflictNote(r: PlayRequest, slot: Slot) {
    const conflict = findConflict(allRequests, [r.fromUserId, r.toUserId], slot, r.id);
    if (!conflict) return undefined;
    return conflict.fromUserId === user.id || conflict.toUserId === user.id
      ? `Overlaps your ${conflict.sport} match with ${otherPlayer(conflict)} at ${formatTime(conflict.time)}.`
      : `${otherPlayer(r)} already has a match then.`;
  }

  // Shown when the current time came from a suggestion instead of the original request.
  function suggestionNote(r: PlayRequest) {
    if (proposerOf(r) === r.fromUserId) return undefined;
    return proposerOf(r) === user.id ? "You suggested this time." : `${otherPlayer(r)} suggested this time instead.`;
  }

  function closedLabel(r: PlayRequest) {
    if (r.status === "declined") return responderOf(r) === user.id ? "You declined" : `${otherPlayer(r)} declined`;
    if (!r.cancelledBy) return "Cancelled";
    return r.cancelledBy === user.id ? "You cancelled" : `${otherPlayer(r)} cancelled`;
  }

  const incoming = requests.filter((r) => r.status === "pending" && responderOf(r) === user.id).sort(bySchedule);
  const sent = requests.filter((r) => r.status === "pending" && proposerOf(r) === user.id).sort(bySchedule);
  const upcoming = requests.filter((r) => r.status === "accepted").sort(bySchedule);
  const closed = requests.filter((r) => r.status === "declined" || r.status === "cancelled").sort(byLastUpdate);

  return (
    <PageShell title="Play requests" description="Send, accept, decline, reschedule, and cancel play requests.">
      <RequestList title="Incoming" count={incoming.length} empty="No incoming requests.">
        {incoming.map((r) => {
          const passed = hasStartTimePassed(r.date, r.time);
          const conflict = conflictNote(r, r);
          return (
            <Row
              key={r.id}
              request={r}
              who={`From ${otherPlayer(r)}`}
              note={suggestionNote(r)}
              status={
                passed ? (
                  <span className="text-slate-500">This date has passed.</span>
                ) : (
                  conflict && <span className="font-medium text-amber-800">{conflict}</span>
                )
              }
              extra={
                !passed && (
                  <ChangeTimeForm
                    key={formKey(r)}
                    id={r.id}
                    current={currentSlot(r)}
                    label="Suggest another time"
                    submitLabel="Send new time"
                  />
                )
              }
            >
              {!passed && !conflict && <ActionButton action={acceptRequest} id={r.id} label="Accept" primary />}
              <ActionButton action={declineRequest} id={r.id} label="Decline" />
            </Row>
          );
        })}
      </RequestList>

      <RequestList
        title="Sent"
        count={sent.length}
        empty={
          <>
            No pending requests you&apos;ve sent.{" "}
            <Link href="/players" className="link">
              Find players
            </Link>{" "}
            to send one.
          </>
        }
      >
        {sent.map((r) => {
          const passed = hasStartTimePassed(r.date, r.time);
          return (
            <Row
              key={r.id}
              request={r}
              who={`To ${otherPlayer(r)}`}
              note={suggestionNote(r)}
              status={
                <span className="text-slate-500">
                  {passed ? "This date has passed." : `Waiting for ${otherPlayer(r)} to respond.`}
                </span>
              }
              extra={
                !passed && (
                  <ChangeTimeForm
                    key={formKey(r)}
                    id={r.id}
                    current={currentSlot(r)}
                    label="Change time"
                    submitLabel="Update request"
                  />
                )
              }
            >
              <ActionButton action={cancelRequest} id={r.id} label="Cancel" />
            </Row>
          );
        })}
      </RequestList>

      <RequestList title="Upcoming matches" count={upcoming.length} empty="No accepted requests yet.">
        {upcoming.map((r) => {
          const ended = hasMatchEnded(r.date, r.time, durationOf(r));
          const going = playersOf(r, guests).length;
          const goingLabel = (
            <span className="font-medium text-brand-800">
              {going} going · See details
            </span>
          );

          // Added players can see the match and leave it. Changing, completing,
          // and cancelling stay with the two players who made it.
          if (isGuest(r)) {
            return (
              <Row
                key={r.id}
                request={r}
                who={withLabel(r)}
                note={`${nameOf(guestOf(r, user.id)?.addedBy ?? "")} added you.`}
                status={goingLabel}
                details={eventDetails(r)}
              >
                <LeaveButton id={r.id} userId={user.id} />
              </Row>
            );
          }

          return (
            <Row
              key={r.id}
              request={r}
              who={withLabel(r)}
              status={
                <>
                  {goingLabel}
                  {!ended && <span className="block text-slate-500">You can mark it completed after the match ends.</span>}
                </>
              }
              details={eventDetails(r)}
              extra={
                <>
                  {ended && (
                    <form action={completeMatch} className="mb-3 flex flex-wrap gap-2">
                      <input type="hidden" name="id" value={r.id} />
                      {/* Running doesn't need a winner */}
                      {r.sport !== "Running" && (
                        <select
                          name="winnerId"
                          defaultValue=""
                          className="field max-w-60 flex-1 sm:h-9"
                        >
                          <option value="">No winner (casual game)</option>
                          <option value={user.id}>Me</option>
                          <option value={r.fromUserId === user.id ? r.toUserId : r.fromUserId}>
                            {otherPlayer(r)}
                          </option>
                        </select>
                      )}

                      {/* Optional score or activity details */}
                      <input
                        name="result"
                        aria-label="Result"
                        placeholder={r.sport === "Running" ? "Distance / time (optional)" : "Score (optional)"}
                        maxLength={100}
                        className="field max-w-60 flex-1 sm:h-9"
                      />
                      <button type="submit" className="btn btn-primary btn-sm">
                        Mark completed
                      </button>
                    </form>
                  )}
                  {r.reschedule && rescheduleNotice(r)}
                  <ChangeTimeForm
                    key={formKey(r)}
                    id={r.id}
                    current={currentSlot(r)}
                    label="Propose a new time"
                    submitLabel="Send new time"
                  />
                </>
              }
            >
              <ActionButton action={cancelRequest} id={r.id} label="Cancel" />
            </Row>
          );
        })}
      </RequestList>

      <RequestList title="Declined & cancelled" count={closed.length} empty="Nothing here.">
        {closed.map((r) => (
          <Row key={r.id} request={r} who={`${r.fromUserId === user.id ? "To" : "From"} ${otherPlayer(r)}`} muted>
            <span className="chip">{closedLabel(r)}</span>
          </Row>
        ))}
      </RequestList>
    </PageShell>
  );

  // The pop-up for an upcoming match: when and where, who's coming, and a
  // way to add more players.
  function eventDetails(r: PlayRequest) {
    const players = playersOf(r, guests);
    const organizer = r.fromUserId === user.id || r.toUserId === user.id;
    const ended = hasMatchEnded(r.date, r.time, durationOf(r));
    const role = (id: string) => {
      if (id === r.fromUserId) return "Sent the request";
      if (id === r.toUserId) return "Accepted";
      const addedBy = guestOf(r, id)?.addedBy;
      return addedBy === user.id ? "Added by you" : `Added by ${nameOf(addedBy ?? "")}`;
    };
    const canAddFrom = profiles.filter((p) => !players.includes(p.id));

    return (
      <div className="space-y-5">
        <div className="pr-10">
          <h2 className="font-display text-xl font-bold tracking-tight">{r.sport}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
            <ClockIcon className="size-4 shrink-0" />
            {when(r)}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
            <PinIcon className="size-4 shrink-0" />
            {r.location || "Location not set"}
          </p>
          {r.message && <p className="mt-2 text-sm text-slate-600 italic">&ldquo;{r.message}&rdquo;</p>}
          {r.reschedule && (
            <p className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-900">
              {r.reschedule.proposedBy === user.id ? "You asked" : `${nameOf(r.reschedule.proposedBy)} asked`} to move
              this to {when(r.reschedule)}.
            </p>
          )}
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900">Who&apos;s coming ({players.length})</h3>
          <ul className="mt-2 divide-y divide-slate-100">
            {players.map((id) => {
              const p = profiles.find((profile) => profile.id === id);
              const removable = !!guestOf(r, id) && (organizer || id === user.id);
              return (
                <li key={id} className="flex items-center gap-3 py-2.5">
                  <Avatar name={p?.name ?? "?"} imageUrl={p?.profileImageUrl} small />
                  <div className="min-w-0 flex-1 text-sm">
                    <Link href={`/players/${encodeURIComponent(id)}`} className="font-semibold text-slate-900 hover:underline">
                      {nameOf(id)}
                    </Link>
                    {id === user.id && <span className="text-slate-500"> (you)</span>}
                    <span className="block text-slate-500">{role(id)}</span>
                  </div>
                  {removable && (
                    <form action={removePlayer}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="playerId" value={id} />
                      <button type="submit" className="btn btn-secondary btn-sm">
                        {id === user.id ? "Leave" : "Remove"}
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {!ended && (
          <AddPlayerForm
            // Remount after each change so the picker resets.
            key={players.join()}
            id={r.id}
            sport={r.sport}
            playsSport={canAddFrom.filter((p) => p.sports.includes(r.sport))}
            others={canAddFrom.filter((p) => !p.sports.includes(r.sport))}
          />
        )}
      </div>
    );
  }

  // A new time one player suggested for an accepted match.
  function rescheduleNotice(r: PlayRequest) {
    const proposal = r.reschedule!;
    const mine = proposal.proposedBy === user.id;
    const passed = hasStartTimePassed(proposal.date, proposal.time);
    const conflict = conflictNote(r, proposal);
    const place = proposal.location && proposal.location !== r.location ? ` at ${proposal.location}` : "";

    return (
      <div className="mb-3 rounded-lg bg-brand-50 px-3.5 py-3 text-sm text-brand-900">
        <p>
          {mine ? "You asked to move this to " : `${otherPlayer(r)} wants to move this to `}
          <span className="font-semibold">{when(proposal)}</span>
          {place}.
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {mine ? (
            <ActionButton action={keepCurrentTime} id={r.id} label="Withdraw" />
          ) : (
            <>
              {passed ? (
                <span className="text-slate-500">That date has passed.</span>
              ) : conflict ? (
                <span className="font-medium text-amber-800">{conflict}</span>
              ) : (
                <ActionButton action={acceptNewTime} id={r.id} label="Accept new time" primary />
              )}
              <ActionButton action={keepCurrentTime} id={r.id} label="Keep current time" />
            </>
          )}
        </div>
      </div>
    );
  }
}

function RequestList({
  title,
  count,
  empty,
  children,
}: {
  title: string;
  count: number;
  empty: React.ReactNode;
  children: React.ReactNode[];
}) {
  return (
    <Section title={title} count={count}>
      {children.length === 0 ? <Empty>{empty}</Empty> : <ul className="-my-4 divide-y divide-slate-100">{children}</ul>}
    </Section>
  );
}

// One request: date and time, then the details, then actions. The three
// columns stack when the page is narrow.
function Row({
  request: r,
  who,
  note,
  status,
  extra,
  details,
  muted,
  children,
}: {
  request: PlayRequest;
  who: string;
  note?: string;
  status?: React.ReactNode;
  extra?: React.ReactNode;
  details?: React.ReactNode; // shown in a pop-up when the row is pressed
  muted?: boolean;
  children: React.ReactNode;
}) {
  // Spans rather than paragraphs, so this can sit inside the pop-up's button.
  const summary = (
    <>
      <span className="block">
        <span className="block font-semibold text-slate-900">{formatShortDate(r.date)}</span>
        <span className="mt-0.5 flex items-center gap-1 text-sm whitespace-nowrap text-slate-500 tabular-nums">
          <ClockIcon className="size-4 shrink-0" />
          {formatTimeRange(r.time, durationOf(r))}
        </span>
      </span>

      <span className="block min-w-0 space-y-1 text-sm">
        <span className="block font-semibold text-slate-900">{r.sport}</span>
        <span className="block text-slate-600">
          {who}
          {r.location && ` · ${r.location}`}
        </span>
        {note && <span className="block text-slate-600">{note}</span>}
        {r.message && <span className="block text-slate-600 italic">&ldquo;{r.message}&rdquo;</span>}
        {status && <span className="block">{status}</span>}
      </span>
    </>
  );

  return (
    <li className={`py-4 ${muted ? "opacity-70" : ""}`}>
      <div className="grid gap-x-6 gap-y-3 @2xl:grid-cols-[10.5rem_1fr_auto]">
        {details ? (
          <EventDialog title={`${r.sport} on ${formatShortDate(r.date)}`} summary={summary}>
            {details}
          </EventDialog>
        ) : (
          summary
        )}

        <div className="flex flex-wrap items-start gap-2 @2xl:justify-end">{children}</div>
      </div>
      {extra && <div className="mt-3 @2xl:pl-[12rem]">{extra}</div>}
    </li>
  );
}

function ActionButton({
  action,
  id,
  label,
  primary,
}: {
  action: (form: FormData) => Promise<void>;
  id: string;
  label: string;
  primary?: boolean;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className={`btn btn-sm ${primary ? "btn-primary" : "btn-secondary"}`}>
        {label}
      </button>
    </form>
  );
}

function LeaveButton({ id, userId }: { id: string; userId: string }) {
  return (
    <form action={removePlayer}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="playerId" value={userId} />
      <button type="submit" className="btn btn-secondary btn-sm">
        Leave
      </button>
    </form>
  );
}
