"use server";

import { revalidatePath } from "next/cache";
import * as db from "@/lib/db";
import type { PlayRequest } from "@/lib/db";
import { currentUserId, oneOf, text } from "@/lib/action-helpers";
import { findConflict, findPlayerConflict, playersOf, proposerOf, responderOf } from "@/lib/schedule";
import { DURATIONS, formatDate, formatTime, hasStartTimePassed, hasMatchEnded, isValidDate} from "@/lib/time";

export type RequestFormState = { error?: string; sent?: boolean };

const MAX_LOCATION_LENGTH = 100;
const MAX_MESSAGE_LENGTH = 300;
const MAX_RESULT_LENGTH = 100;

type Slot = { date: string; time: string; duration: number; location: string };

// Reads the date, time, length, and location fields, or returns what's wrong.
function readSlot(form: FormData): Slot | string {
  const date = text(form, "date");
  const time = text(form, "time");
  const duration = Number(text(form, "duration"));
  const location = text(form, "location");

  if (!isValidDate(date)) return "Choose a date.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return "Choose a valid time.";
  if (hasStartTimePassed(date, time)) return "Please choose a future date and time.";
  if (!DURATIONS.includes(duration)) return "Choose how long you want to play.";
  if (location.length > MAX_LOCATION_LENGTH) return `Location must be ${MAX_LOCATION_LENGTH} characters or less.`;
  return { date, time, duration, location };
}

// Explains which upcoming match gets in the way of meeting at this slot.
function conflictMessage(
  requests: PlayRequest[],
  userId: string,
  other: { id: string; name: string },
  slot: Slot,
  ignoreId?: string,
) {
  const conflict = findConflict(requests, [userId, other.id], slot, ignoreId);
  if (!conflict) return undefined;
  if (conflict.fromUserId === userId || conflict.toUserId === userId) {
    return `That overlaps your ${conflict.sport} match on ${formatDate(conflict.date)} at ${formatTime(conflict.time)}.`;
  }
  return `${other.name} already has a match at that time.`;
}

function revalidateRequests() {
  revalidatePath("/requests");
  revalidatePath("/players");
}

export async function sendRequest(_prev: RequestFormState, form: FormData): Promise<RequestFormState> {
  const userId = await currentUserId();
  const toUserId = text(form, "toUserId");
  const sport = oneOf(await db.getSportNames(), text(form, "sport"));
  const message = text(form, "message");

  const player = toUserId && toUserId !== userId ? await db.getProfile(toUserId) : undefined;
  if (!player) return { error: "That player could not be found." };
  if (!sport || !player.sports.includes(sport)) return { error: `Choose a sport ${player.name} plays.` };
  const slot = readSlot(form);
  if (typeof slot === "string") return { error: slot };
  if (message.length > MAX_MESSAGE_LENGTH) return { error: `Message must be ${MAX_MESSAGE_LENGTH} characters or less.` };

  // Only one pending request at a time between two players (ones for dates
  // that have passed don't count).
  const players = [userId, toUserId];
  const hasPending = (requests: PlayRequest[]) =>
    requests.some(
      (r) =>
        r.status === "pending" &&
        !hasStartTimePassed(r.date, r.time) &&
        players.includes(r.fromUserId) &&
        players.includes(r.toUserId),
    );

  const requests = await db.getRequests();
  if (hasPending(requests)) return { error: `You already have a pending request with ${player.name}.` };
  const conflict = conflictMessage(requests, userId, player, slot);
  if (conflict) return { error: conflict };

  const created = await db.createRequest(
    { fromUserId: userId, toUserId, sport, message, ...slot },
    (current) => !hasPending(current) && !findConflict(current, players, slot),
  );
  if (!created) return { error: "Something changed while sending. Please try again." };

  revalidateRequests();
  return { sent: true };
}

// Suggests a new time. On a pending request this replaces its time and the
// other player becomes the one who needs to respond. On an accepted match the
// new time waits for the other player to accept it.
export async function proposeNewTime(_prev: RequestFormState, form: FormData): Promise<RequestFormState> {
  const userId = await currentUserId();
  const id = text(form, "id");
  const slot = readSlot(form);
  if (typeof slot === "string") return { error: slot };

  const canChange = (r: PlayRequest) =>
    (r.fromUserId === userId || r.toUserId === userId) && (r.status === "pending" || r.status === "accepted");

  const requests = await db.getRequests();
  const request = requests.find((r) => r.id === id);
  if (!request || !canChange(request)) return { error: "This request can't be changed anymore." };

  const otherId = request.fromUserId === userId ? request.toUserId : request.fromUserId;
  const other = { id: otherId, name: (await db.getProfile(otherId))?.name ?? "The other player" };
  const conflict = conflictMessage(requests, userId, other, slot, id);
  if (conflict) return { error: conflict };

  const changed = await db.updateRequest(
    id,
    (r, current) => canChange(r) && !findConflict(current, [r.fromUserId, r.toUserId], slot, r.id),
    (r) =>
      r.status === "pending"
        ? { ...slot, proposedBy: userId }
        : { reschedule: { ...slot, proposedBy: userId } },
  );
  if (!changed) return { error: "Something changed. Please try again." };

  revalidateRequests();
  return { sent: true };
}

export async function acceptRequest(form: FormData) {
  const userId = await currentUserId();
  await db.updateRequest(
    text(form, "id"),
    (r, requests) =>
      r.status === "pending" &&
      responderOf(r) === userId &&
      !hasStartTimePassed(r.date, r.time) &&
      !findConflict(requests, [r.fromUserId, r.toUserId], r, r.id),
    { status: "accepted" },
  );
  revalidateRequests();
}

export async function declineRequest(form: FormData) {
  const userId = await currentUserId();
  await db.updateRequest(
    text(form, "id"),
    (r) => r.status === "pending" && responderOf(r) === userId,
    { status: "declined" },
  );
  revalidateRequests();
}

// Whoever suggested a pending request's time can withdraw it, and either
// player can cancel a match that hasn't been played yet.
export async function cancelRequest(form: FormData) {
  const userId = await currentUserId();
  await db.updateRequest(
    text(form, "id"),
    (r) =>
      (r.status === "pending" && proposerOf(r) === userId) ||
      (r.status === "accepted" && (r.fromUserId === userId || r.toUserId === userId)),
    { status: "cancelled", cancelledBy: userId, reschedule: undefined },
  );
  revalidateRequests();
}

// Moves an accepted match to the time the other player suggested.
export async function acceptNewTime(form: FormData) {
  const userId = await currentUserId();
  await db.updateRequest(
    text(form, "id"),
    (r, requests) =>
      r.status === "accepted" &&
      !!r.reschedule &&
      r.reschedule.proposedBy !== userId &&
      (r.fromUserId === userId || r.toUserId === userId) &&
      !hasStartTimePassed(r.reschedule.date, r.reschedule.time) &&
      !findConflict(requests, [r.fromUserId, r.toUserId], r.reschedule, r.id),
    (r) => ({
      date: r.reschedule!.date,
      time: r.reschedule!.time,
      duration: r.reschedule!.duration,
      location: r.reschedule!.location,
      reschedule: undefined,
    }),
  );
  revalidateRequests();
}

// Keeps an accepted match at its current time, dropping a suggested new one.
// The player who suggested it can withdraw it the same way.
export async function keepCurrentTime(form: FormData) {
  const userId = await currentUserId();
  await db.updateRequest(
    text(form, "id"),
    (r) => r.status === "accepted" && !!r.reschedule && (r.fromUserId === userId || r.toUserId === userId),
    { reschedule: undefined },
  );
  revalidateRequests();
}

// Marks a match as completed, with an optional winner and score.
export async function completeMatch(form: FormData) {
  const userId = await currentUserId();
  const id = text(form, "id");
  const winnerId = text(form, "winnerId");
  // The form limits this too, but don't trust it.
  const result = text(form, "result").slice(0, MAX_RESULT_LENGTH);

  await db.updateRequest(
    id,
    (r) =>
      r.status === "accepted" &&
      hasMatchEnded(r.date, r.time, r.duration ?? 60) &&
      (r.fromUserId === userId || r.toUserId === userId) &&
      (winnerId === "" || winnerId === r.fromUserId || winnerId === r.toUserId) &&
      (r.sport !== "Running" || winnerId === ""),
    {
      status: "completed",
      completedAt: new Date().toISOString(),
      winnerId: winnerId || undefined,
      result,
      reschedule: undefined,
    },
  );

  revalidateRequests();
  revalidatePath("/matches");
}

export type AddPlayerState = { error?: string };

// Adds another player to an accepted match. Anyone already playing in it can
// add someone, up until the match ends.
export async function addPlayer(_prev: AddPlayerState, form: FormData): Promise<AddPlayerState> {
  const userId = await currentUserId();
  const id = text(form, "id");
  const playerId = text(form, "playerId");

  const player = playerId ? await db.getProfile(playerId) : undefined;
  if (!player || player.accountStatus !== "active") return { error: "Choose a player to add." };

  const canAdd = (r: PlayRequest, guests: db.MatchGuest[]) =>
    r.status === "accepted" &&
    !hasMatchEnded(r.date, r.time, r.duration ?? 60) &&
    playersOf(r, guests).includes(userId) &&
    !playersOf(r, guests).includes(playerId);

  const [requests, guests] = await Promise.all([db.getRequests(), db.getMatchGuests()]);
  const request = requests.find((r) => r.id === id);
  if (!request || !canAdd(request, guests)) return { error: "Players can't be added to this match anymore." };
  if (findPlayerConflict(requests, guests, playerId, request, id)) {
    return { error: `${player.name} already has a match at that time.` };
  }

  const added = await db.addMatchGuest(
    id,
    playerId,
    userId,
    (r, current, currentGuests) => canAdd(r, currentGuests) && !findPlayerConflict(current, currentGuests, playerId, r, r.id),
  );
  if (!added) return { error: "Something changed. Please try again." };

  revalidateRequests();
  return {};
}

// Takes an added player off a match. The two players who made the match can
// remove anyone added, and added players can leave on their own.
export async function removePlayer(form: FormData) {
  const userId = await currentUserId();
  const id = text(form, "id");
  const playerId = text(form, "playerId");

  const request = (await db.getRequests()).find((r) => r.id === id);
  const isOrganizer = request && (request.fromUserId === userId || request.toUserId === userId);
  if (!request || request.status !== "accepted" || (!isOrganizer && playerId !== userId)) return;

  await db.removeMatchGuest(id, playerId);
  revalidateRequests();
}
