-- RidePack Supabase Schema
-- Run this entire script once in your Supabase project's SQL Editor:
-- https://supabase.com/dashboard -> SQL Editor -> New Query -> Run
--
-- Note: Policies below allow anon-key read/write for quick multi-phone testing.
-- Before wide public launch, enable Supabase Auth and restrict update/delete
-- policies to authenticated users (e.g. `auth.uid() = owner_id`).

-- 1. Active Convoy Trips (synced by invite code)
create table if not exists public.trips (
  join_code text primary key,
  trip_data jsonb not null,
  updated_at timestamptz not null default now()
);

-- 2. Riding Clubs
create table if not exists public.clubs (
  id text primary key,
  name text not null,
  city text not null default 'India',
  member_count integer not null default 1 check (member_count >= 0),
  weekly_ride_day text not null default 'Sundays • 6:00 AM',
  description text not null default '',
  accent text not null default '#f97316',
  last_message text not null default '',
  created_at timestamptz not null default now()
);

-- 3. Community Posts
create table if not exists public.posts (
  id text primary key,
  author_name text not null,
  author_username text not null,
  author_emoji text not null default '🏍️',
  text text not null,
  route_tag text,
  distance_km integer,
  likes integer not null default 0 check (likes >= 0),
  comments integer not null default 0 check (comments >= 0),
  accent_from text not null default '#f97316',
  accent_to text not null default '#ea580c',
  created_at timestamptz not null default now()
);

-- 4. Club Group Chat Messages
create table if not exists public.club_messages (
  id text primary key,
  club_id text not null references public.clubs(id) on delete cascade,
  sender_name text not null,
  text text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_club_messages_club_created
  on public.club_messages (club_id, created_at asc);

-- 5. Public Rides (Discover map)
create table if not exists public.public_rides (
  id text primary key,
  code text not null,
  name text not null,
  leader_name text not null,
  leader_username text not null,
  start_name text not null,
  end_name text not null,
  lat double precision not null,
  lng double precision not null,
  distance_km integer not null default 0,
  rider_count integer not null default 1 check (rider_count >= 1),
  max_riders integer not null default 50 check (max_riders >= 1),
  when_bucket text not null default 'today' check (when_bucket in ('today', 'tomorrow', 'weekend')),
  time_label text not null default 'Starting soon',
  tags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_public_rides_created
  on public.public_rides (created_at desc);

-- Enable Row Level Security
alter table public.trips enable row level security;
alter table public.clubs enable row level security;
alter table public.posts enable row level security;
alter table public.club_messages enable row level security;
alter table public.public_rides enable row level security;

-- Anon-key starter policies (drop & recreate safely if re-running)
drop policy if exists "Allow public read/write trips by code" on public.trips;
create policy "Allow public read/write trips by code"
  on public.trips for all using (true) with check (true);

drop policy if exists "Allow public read/write clubs" on public.clubs;
create policy "Allow public read/write clubs"
  on public.clubs for all using (true) with check (true);

drop policy if exists "Allow public read/write posts" on public.posts;
create policy "Allow public read/write posts"
  on public.posts for all using (true) with check (true);

drop policy if exists "Allow public read/write club_messages" on public.club_messages;
create policy "Allow public read/write club_messages"
  on public.club_messages for all using (true) with check (true);

drop policy if exists "Allow public read/write public_rides" on public.public_rides;
create policy "Allow public read/write public_rides"
  on public.public_rides for all using (true) with check (true);
