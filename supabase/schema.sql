-- Uruchom w Supabase: SQL Editor -> New query -> wklej -> Run.
-- Tabela cities i funkcja random_city() juz istnieja.

create table if not exists public.games (
  id            uuid primary key default gen_random_uuid(),
  nick          text not null check (char_length(nick) between 2 and 20),
  total_score   integer not null default 0,
  rounds_played integer not null default 0,
  finished      boolean not null default false,
  created_at    timestamptz not null default now(),
  finished_at   timestamptz
);

create table if not exists public.rounds (
  id           uuid primary key default gen_random_uuid(),
  game_id      uuid not null references public.games(id) on delete cascade,
  round_number smallint not null check (round_number between 1 and 5),
  city_name    text not null,
  city_lat     double precision not null,
  city_lng     double precision not null,
  guess_lat    double precision,
  guess_lng    double precision,
  distance_km  double precision,
  score        integer,
  started_at   timestamptz not null default now(),
  answered_at  timestamptz,
  unique (game_id, round_number)
);

create index if not exists games_ranking_idx on public.games (finished, total_score desc);
create index if not exists rounds_game_idx on public.rounds (game_id);

-- Dostep tylko przez serwer (service_role omija RLS). Anon nie ma dostepu do niczego.
alter table public.games  enable row level security;
alter table public.rounds enable row level security;
