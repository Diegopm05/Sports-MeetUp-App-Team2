-- SportMatch database schema. lib/db.ts runs this file once when the app
-- starts, so a new database gets its tables automatically. Every statement
-- is safe to run again.

create table if not exists sports (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  icon_url text
);

insert into sports (name, description) values
  ('Basketball', 'Pickup games, 1-on-1, or shooting around.'),
  ('Soccer', 'Small-sided games or a kickabout.'),
  ('Tennis', 'Singles or doubles, rallies or sets.'),
  ('Volleyball', 'Indoor or beach, any team size.'),
  ('Pickleball', 'Singles or doubles on a pickleball court.'),
  ('Badminton', 'Singles or doubles, casual or scored.'),
  ('Table Tennis', 'Ping pong, casual rallies or full games.'),
  ('Running', 'Group runs at an agreed pace and distance.')
on conflict (name) do nothing;

-- One row per signed-in user: their account (from WorkOS), public profile,
-- and sport preferences.
create table if not exists profiles (
  id text primary key, -- WorkOS user id
  email text not null,
  account_status text not null default 'active',
  last_login_at timestamptz,
  name text not null,
  username text unique,
  bio text not null default '',
  profile_image_url text not null default '',
  sports text[] not null default '{}',
  skill_level text not null default '',
  location text not null default '',
  play_style text not null default '',
  preferred_distance text not null default '',
  preferred_group_size text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists availability (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references profiles (id) on delete cascade,
  day text not null,
  start_time time not null,
  end_time time not null, -- 24:00 means midnight at the end of the day
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Play requests. An accepted request is a scheduled match, and a completed
-- one is part of both players' match history.
create table if not exists requests (
  id uuid primary key default gen_random_uuid(),
  from_user_id text not null references profiles (id),
  to_user_id text not null references profiles (id),
  sport text not null references sports (name),
  date date not null,
  time time not null,
  duration integer not null default 60, -- minutes
  location text not null default '',
  message text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled', 'completed')),
  proposed_by text references profiles (id),
  reschedule jsonb, -- a new time suggested for an accepted match
  cancelled_by text references profiles (id),
  completed_at timestamptz,
  result text,
  winner_id text references profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

-- Skill level, play style, and group size for each sport a player picked, e.g.
-- {"Tennis": {"skill": "Intermediate", "style": "Casual", "group": "1-on-1"}}.
-- Replaces the old single skill_level, play_style, and preferred_group_size,
-- which are only read as a fallback.
alter table profiles add column if not exists sport_levels jsonb not null default '{}';

-- Uploaded profile pictures, served at /avatar/<user id>.
create table if not exists avatars (
  user_id text primary key references profiles (id) on delete cascade,
  content_type text not null,
  data bytea not null,
  updated_at timestamptz not null default now()
);

-- Extra players added to an accepted match. The two players who made the
-- request are on the request itself, not here.
create table if not exists match_guests (
  request_id uuid not null references requests (id) on delete cascade,
  user_id text not null references profiles (id) on delete cascade,
  added_by text not null references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (request_id, user_id)
);

create index if not exists availability_user_idx on availability (user_id);
create index if not exists requests_from_idx on requests (from_user_id);
create index if not exists requests_to_idx on requests (to_user_id);
