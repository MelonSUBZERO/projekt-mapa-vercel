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

-- Zapis odpowiedzi i aktualizacja wyniku gry w jednej transakcji.
create or replace function public.submit_guess_atomic(
  p_game_id uuid,
  p_round_id uuid,
  p_guess_lat double precision,
  p_guess_lng double precision,
  p_distance_km double precision,
  p_score integer
)
returns table(total_score integer, finished boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games%rowtype;
  v_round public.rounds%rowtype;
  v_total integer;
  v_finished boolean;
begin
  if p_score is null or p_score < 0 then
    raise exception 'invalid score';
  end if;
  if (p_guess_lat is null) <> (p_guess_lng is null) then
    raise exception 'incomplete guess coordinates';
  end if;
  if p_guess_lat is null and (p_score <> 0 or p_distance_km is not null) then
    raise exception 'invalid timeout result';
  end if;

  select * into v_game
    from public.games
    where id = p_game_id
    for update;
  if not found then
    raise exception 'game not found';
  end if;
  if v_game.finished then
    raise exception 'game already finished';
  end if;

  select * into v_round
    from public.rounds
    where id = p_round_id and game_id = p_game_id
    for update;
  if not found then
    raise exception 'round not found';
  end if;
  if v_round.answered_at is not null then
    raise exception 'round already answered';
  end if;
  if v_round.round_number <> v_game.rounds_played + 1 then
    raise exception 'round is not the active round';
  end if;

  v_finished := v_round.round_number >= 5;
  update public.rounds
    set guess_lat = p_guess_lat,
        guess_lng = p_guess_lng,
        distance_km = p_distance_km,
        score = p_score,
        answered_at = now()
    where id = v_round.id;

  v_total := v_game.total_score + p_score;
  update public.games
    set total_score = v_total,
        rounds_played = v_round.round_number,
        finished = v_finished,
        finished_at = case when v_finished then now() else null end
    where id = p_game_id;
  
  return query select v_total, v_finished;
end;
$$;

revoke all on function public.submit_guess_atomic(uuid, uuid, double precision, double precision, double precision, integer)
  from public, anon, authenticated;
grant execute on function public.submit_guess_atomic(uuid, uuid, double precision, double precision, double precision, integer)
  to service_role;
