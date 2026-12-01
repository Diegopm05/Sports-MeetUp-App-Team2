import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { Pool, type PoolClient } from "pg";

// All PostgreSQL access goes through this module. The tables are defined in
// db/schema.sql, which runs automatically the first time the app queries.

export const SKILL_LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;
export const PLAY_STYLES = ["Casual", "Competitive", "Either"] as const;
export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const DISTANCE_RANGES = ["Any", "5 miles", "10 miles", "25 miles", "50+ miles"] as const;
export const GROUP_SIZES = ["1-on-1", "Small Group", "Large Group", "Any"] as const;

export type Sport = {
  id: string;
  name: string;
  description: string;
  iconUrl?: string;
};

// How someone plays one sport.
export type SportLevel = { skill: string; style: string; group: string };

export type Profile = {
  id: string; // WorkOS user id
  email: string;
  accountStatus: string;
  lastLoginAt?: string;
  name: string;
  username?: string;
  bio: string;
  profileImageUrl: string;
  sports: string[];
  sportLevels: Record<string, SportLevel>;
  skillLevel: string; // old single skill level, only used when a sport has none
  location: string;
  playStyle: string; // old single play style, only used when a sport has none
  preferredDistance: string;
  preferredGroupSize: string; // old single group size, only used when a sport has none
  createdAt: string;
  updatedAt: string;
};

export type Availability = {
  id: string;
  userId: string;
  day: string;
  startTime: string;
  endTime: string;
  createdAt: string;
  updatedAt: string;
};

export type RequestStatus = "pending" | "accepted" | "declined" | "cancelled" | "completed";

// A new time one player suggested for an accepted match. The match keeps its
// current time until the other player accepts.
export type Reschedule = {
  date: string;
  time: string;
  duration: number;
  location: string;
  proposedBy: string;
};

export type PlayRequest = {
  id: string;
  fromUserId: string;
  toUserId: string;
  sport: string;
  date: string;
  time: string;
  duration?: number; // minutes
  location: string;
  message: string;
  status: RequestStatus;
  proposedBy?: string; // who suggested the current time if it isn't fromUserId
  reschedule?: Reschedule;
  createdAt: string;
  updatedAt?: string;
  cancelledBy?: string;
  completedAt?: string;
  result?: string;
  winnerId?: string; // ID of the player who won the match
};

// Connection

// Reuse one pool across hot reloads in development.
const globalForDb = globalThis as unknown as { pool?: Pool; ready?: Promise<unknown> };
const pool = (globalForDb.pool ??= new Pool({ connectionString: process.env.DATABASE_URL }));

// Creates the tables on first use. The lock stops two processes from running
// the schema at the same time.
function ready() {
  globalForDb.ready ??= fs
    .readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8")
    .then((schema) => transaction(async (client) => {
      await client.query("select pg_advisory_xact_lock(0)");
      await client.query(schema);
    }))
    .catch((error) => {
      globalForDb.ready = undefined; // try again on the next query
      throw error;
    });
  return globalForDb.ready;
}

async function transaction<T>(fn: (client: PoolClient) => Promise<T>) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

// Turns NULLs into undefined and timestamps into ISO strings, so rows match
// the types above.
function clean<T>(row: Record<string, unknown>): T {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      value === null ? undefined : value instanceof Date ? value.toISOString() : value,
    ]),
  ) as T;
}

async function query<T>(sql: string, params: unknown[] = [], client?: PoolClient) {
  if (!client) await ready();
  const { rows } = await (client ?? pool).query(sql, params);
  return rows.map((row) => clean<T>(row));
}

// Sports

export async function getAllSports() {
  return query<Sport>(`select id, name, description, icon_url as "iconUrl" from sports order by name`);
}

export async function getSportNames() {
  return (await getAllSports()).map((sport) => sport.name);
}

// Profiles

const PROFILE_COLUMNS = `
  id, email, account_status as "accountStatus", last_login_at as "lastLoginAt",
  name, username, bio, profile_image_url as "profileImageUrl",
  sports, sport_levels as "sportLevels", skill_level as "skillLevel", location, play_style as "playStyle",
  preferred_distance as "preferredDistance", preferred_group_size as "preferredGroupSize",
  created_at as "createdAt", updated_at as "updatedAt"`;

type WorkOSUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  profilePictureUrl?: string | null;
};

// Creates a profile the first time someone signs in. After that the name and
// picture belong to the player, so only the email is kept in sync.
export async function ensureProfile(user: WorkOSUser) {
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
  await query(
    `insert into profiles (id, email, name, profile_image_url) values ($1, $2, $3, $4)
     on conflict (id) do update set email = excluded.email
     where profiles.email is distinct from excluded.email`,
    [user.id, user.email, name, user.profilePictureUrl ?? ""],
  );
}

export async function recordLogin(userId: string) {
  await query(`update profiles set last_login_at = now() where id = $1`, [userId]);
}

export async function getProfile(userId: string) {
  const [profile] = await query<Profile>(`select ${PROFILE_COLUMNS} from profiles where id = $1`, [userId]);
  return profile;
}

export async function getProfiles() {
  return query<Profile>(`select ${PROFILE_COLUMNS} from profiles where account_status = 'active' order by name`);
}

// Returns false if someone else already has the username.
export async function updateProfile(
  userId: string,
  profile: Pick<Profile, "name" | "username" | "bio" | "profileImageUrl">,
) {
  try {
    await query(
      `update profiles set name = $2, username = $3, bio = $4, profile_image_url = $5, updated_at = now()
       where id = $1`,
      [userId, profile.name, profile.username || null, profile.bio, profile.profileImageUrl],
    );
    return true;
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return false; // unique violation
    throw error;
  }
}

// A player's skill and style for one sport. Players who saved preferences
// before levels were per sport fall back to their old single answers.
export function levelFor(profile: Profile, sport: string): SportLevel {
  const level = profile.sportLevels?.[sport];
  return {
    skill: level?.skill ?? profile.skillLevel,
    style: level?.style ?? profile.playStyle,
    group: level?.group ?? profile.preferredGroupSize,
  };
}

export async function savePreferences(
  userId: string,
  prefs: Pick<Profile, "sports" | "sportLevels" | "location" | "preferredDistance">,
) {
  await query(
    `update profiles set sports = $2, sport_levels = $3, location = $4,
       preferred_distance = $5, updated_at = now()
     where id = $1`,
    [userId, prefs.sports, JSON.stringify(prefs.sportLevels), prefs.location, prefs.preferredDistance],
  );
}

// Profile pictures

export async function saveAvatar(userId: string, contentType: string, data: Buffer) {
  await query(
    `insert into avatars (user_id, content_type, data) values ($1, $2, $3)
     on conflict (user_id) do update set content_type = $2, data = $3, updated_at = now()`,
    [userId, contentType, data],
  );
}

export async function getAvatar(userId: string) {
  const [avatar] = await query<{ contentType: string; data: Buffer }>(
    `select content_type as "contentType", data from avatars where user_id = $1`,
    [userId],
  );
  return avatar;
}

export async function removeAvatar(userId: string) {
  await query(`delete from avatars where user_id = $1`, [userId]);
}

// Availability

const AVAILABILITY_COLUMNS = `
  id, user_id as "userId", day,
  to_char(start_time, 'HH24:MI') as "startTime", to_char(end_time, 'HH24:MI') as "endTime",
  created_at as "createdAt", updated_at as "updatedAt"`;

// Sorted Monday to Sunday, then by start time.
const DAY_ORDER = `array_position(array['${DAYS.join("','")}'], day), start_time`;

export async function getAvailability(userId?: string) {
  return userId
    ? query<Availability>(`select ${AVAILABILITY_COLUMNS} from availability where user_id = $1 order by ${DAY_ORDER}`, [userId])
    : query<Availability>(`select ${AVAILABILITY_COLUMNS} from availability order by ${DAY_ORDER}`);
}

type AvailabilityEntry = Pick<Availability, "userId" | "day" | "startTime" | "endTime">;

export async function addAvailability(entry: AvailabilityEntry) {
  await query(`insert into availability (user_id, day, start_time, end_time) values ($1, $2, $3, $4)`, [
    entry.userId,
    entry.day,
    entry.startTime,
    entry.endTime,
  ]);
}

export async function updateAvailability(id: string, entry: AvailabilityEntry) {
  await query(
    `update availability set day = $3, start_time = $4, end_time = $5, updated_at = now()
     where id::text = $1 and user_id = $2`,
    [id, entry.userId, entry.day, entry.startTime, entry.endTime],
  );
}

export async function removeAvailability(userId: string, id: string) {
  await query(`delete from availability where id::text = $1 and user_id = $2`, [id, userId]);
}

// Play requests

const REQUEST_COLUMNS = `
  id, from_user_id as "fromUserId", to_user_id as "toUserId", sport,
  date::text as date, to_char(time, 'HH24:MI') as time, duration, location, message, status,
  proposed_by as "proposedBy", reschedule, cancelled_by as "cancelledBy",
  completed_at as "completedAt", result, winner_id as "winnerId",
  created_at as "createdAt", updated_at as "updatedAt"`;

export async function getRequests(client?: PoolClient) {
  return query<PlayRequest>(`select ${REQUEST_COLUMNS} from requests order by created_at`, [], client);
}

export async function getRequestsFor(userId: string) {
  return query<PlayRequest>(
    `select ${REQUEST_COLUMNS} from requests where from_user_id = $1 or to_user_id = $1 order by created_at`,
    [userId],
  );
}

// Extra players on accepted matches

// Someone added to an accepted match besides the two players who made it.
export type MatchGuest = {
  requestId: string;
  userId: string;
  addedBy: string;
  createdAt: string;
};

export async function getMatchGuests() {
  return query<MatchGuest>(
    `select request_id::text as "requestId", user_id as "userId", added_by as "addedBy", created_at as "createdAt"
     from match_guests order by created_at`,
  );
}

// Adds the player only if `allowed` approves it against the current requests
// and guests.
export async function addMatchGuest(
  requestId: string,
  userId: string,
  addedBy: string,
  allowed: (req: PlayRequest, requests: PlayRequest[], guests: MatchGuest[]) => boolean,
) {
  return lockedRequests(async (client, requests) => {
    const req = requests.find((r) => r.id === requestId);
    const guests = await query<MatchGuest>(
      `select request_id::text as "requestId", user_id as "userId", added_by as "addedBy", created_at as "createdAt"
       from match_guests`,
      [],
      client,
    );
    if (!req || !allowed(req, requests, guests)) return false;
    await client.query(
      `insert into match_guests (request_id, user_id, added_by) values ($1, $2, $3) on conflict do nothing`,
      [requestId, userId, addedBy],
    );
    return true;
  });
}

export async function removeMatchGuest(requestId: string, userId: string) {
  await query(`delete from match_guests where request_id::text = $1 and user_id = $2`, [requestId, userId]);
}

// Request changes are checked against all current requests (for example, to
// block overlapping matches). This lock makes those checks and the write happen
// one at a time, so two requests can't both slip through.
async function lockedRequests<T>(fn: (client: PoolClient, requests: PlayRequest[]) => Promise<T>) {
  await ready();
  return transaction(async (client) => {
    await client.query("select pg_advisory_xact_lock(1)");
    return fn(client, await getRequests(client));
  });
}

type NewRequest = Pick<PlayRequest, "fromUserId" | "toUserId" | "sport" | "date" | "time" | "duration" | "location" | "message">;

// Adds the request only if `allowed` approves it against the current requests.
export async function createRequest(req: NewRequest, allowed: (requests: PlayRequest[]) => boolean) {
  return lockedRequests(async (client, requests) => {
    if (!allowed(requests)) return false;
    await client.query(
      `insert into requests (from_user_id, to_user_id, sport, date, time, duration, location, message)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [req.fromUserId, req.toUserId, req.sport, req.date, req.time, req.duration ?? 60, req.location, req.message],
    );
    return true;
  });
}

type RequestChanges = Partial<Omit<PlayRequest, "id" | "fromUserId" | "toUserId" | "createdAt">>;

// Applies changes only if `allowed` approves them for this request, checked
// against the current requests.
export async function updateRequest(
  id: string,
  allowed: (req: PlayRequest, requests: PlayRequest[]) => boolean,
  changes: RequestChanges | ((req: PlayRequest) => RequestChanges),
) {
  return lockedRequests(async (client, requests) => {
    const req = requests.find((r) => r.id === id);
    if (!req || !allowed(req, requests)) return false;
    const r = { ...req, ...(typeof changes === "function" ? changes(req) : changes) };
    await client.query(
      `update requests set sport = $2, date = $3, time = $4, duration = $5, location = $6, message = $7,
         status = $8, proposed_by = $9, reschedule = $10, cancelled_by = $11, completed_at = $12,
         result = $13, winner_id = $14, updated_at = now()
       where id = $1`,
      [
        id, r.sport, r.date, r.time, r.duration ?? 60, r.location, r.message, r.status, r.proposedBy ?? null,
        r.reschedule ? JSON.stringify(r.reschedule) : null, r.cancelledBy ?? null, r.completedAt ?? null,
        r.result ?? null, r.winnerId ?? null,
      ],
    );
    return true;
  });
}
