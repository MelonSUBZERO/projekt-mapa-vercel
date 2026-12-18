import "server-only";
import { db } from "./supabase";
import {
  ROUNDS_PER_GAME, TIME_LIMIT_SEC, GRACE_SEC,
  haversineKm, calcScore, timeFactor, inPoland,
} from "./geo";

export class GameError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function assertUuid(id: string) {
  if (!UUID_RE.test(id)) throw new GameError("Nieprawidlowe id gry", 400);
}

export function validateNick(raw: unknown): string {
  if (typeof raw !== "string") throw new GameError("Nick jest wymagany");
  const nick = raw.trim();
  if (nick.length < 2) throw new GameError("Nick musi miec co najmniej 2 znaki");
  if (nick.length > 20) throw new GameError("Nick moze miec maksymalnie 20 znakow");
  return nick;
}

type RoundRow = {
  id: string; game_id: string; round_number: number;
  city_name: string; city_lat: number; city_lng: number;
  guess_lat: number | null; guess_lng: number | null;
  started_at: string; answered_at: string | null;
};

/** Do przegladarki: tylko numer i nazwa miasta (bez wspolrzednych). */
function publicRound(r: RoundRow) {
  return {
    roundId: r.id,
    number: r.round_number,
    city: r.city_name,
    startedAt: r.started_at,
    serverNow: new Date().toISOString(),
    timeLimitSec: TIME_LIMIT_SEC,
  };
}

async function getGame(gameId: string) {
  assertUuid(gameId);
  const { data, error } = await db().from("games").select("*").eq("id", gameId).maybeSingle();
  if (error) throw new GameError(error.message, 500);
  if (!data) throw new GameError("Nie znaleziono gry", 404);
  return data as {
    id: string; nick: string; total_score: number; rounds_played: number; finished: boolean;
  };
}

async function listRounds(gameId: string) {
  const { data, error } = await db()
    .from("rounds").select("*").eq("game_id", gameId).order("round_number");
  if (error) throw new GameError(error.message, 500);
  return (data ?? []) as (RoundRow & { score: number | null })[];
}

async function pickCity(exclude: Set<string>) {
  for (let i = 0; i < 40; i++) {
    const { data, error } = await db().rpc("random_city");
    if (error) throw new GameError("random_city: " + error.message, 500);
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) throw new GameError("random_city nic nie zwrocilo", 500);
    if (!exclude.has(row.name)) {
      return { name: String(row.name), lat: Number(row.lat), lng: Number(row.lng) };
    }
  }
  throw new GameError("Nie udalo sie wylosowac nowego miasta", 500);
}

export async function createGame(rawNick: unknown) {
  const nick = validateNick(rawNick);
  const { data, error } = await db().from("games").insert({ nick }).select("id").single();
  if (error) throw new GameError(error.message, 500);
  return data.id as string;
}

export async function getState(gameId: string) {
  const game = await getGame(gameId);
  const rounds = await listRounds(gameId);
  const pending = rounds.find((r) => !r.answered_at);
  return {
    game: {
      id: game.id, nick: game.nick, totalScore: game.total_score,
      roundsPlayed: game.rounds_played, finished: game.finished,
      totalRounds: ROUNDS_PER_GAME,
    },
    round: pending ? publicRound(pending) : null,
    history: rounds.filter((r) => r.answered_at).map((r) => ({
      number: r.round_number,
      city: r.city_name,
      score: r.score ?? 0,
      guess: r.guess_lat == null || r.guess_lng == null
        ? null
        : { lat: Number(r.guess_lat), lng: Number(r.guess_lng) },
      actual: { lat: Number(r.city_lat), lng: Number(r.city_lng) },
    })),
  };
}

/** Tworzy kolejna runde (idempotentnie). Nie pozwala pominac niezakonczonej rundy. */
export async function nextRound(gameId: string) {
  const game = await getGame(gameId);
  if (game.finished) throw new GameError("Gra jest juz zakonczona", 409);
  const rounds = await listRounds(gameId);
  const pending = rounds.find((r) => !r.answered_at);
  if (pending) return publicRound(pending);
  if (rounds.length >= ROUNDS_PER_GAME) throw new GameError("Gra jest juz zakonczona", 409);

  const city = await pickCity(new Set(rounds.map((r) => r.city_name)));
  const { data, error } = await db().from("rounds").insert({
    game_id: gameId, round_number: rounds.length + 1,
    city_name: city.name, city_lat: city.lat, city_lng: city.lng,
  }).select("*").single();

  if (error) {
    if (error.code === "23505") {
      // rownolegle zadanie utworzylo te runde pierwsze
      const again = (await listRounds(gameId)).find((r) => !r.answered_at);
      if (again) return publicRound(again);
    }
    throw new GameError(error.message, 500);
  }
  return publicRound(data as RoundRow);
}

export async function submitGuess(gameId: string, body: any) {
  const game = await getGame(gameId);
  if (game.finished) throw new GameError("Gra jest juz zakonczona", 409);
  const rounds = await listRounds(gameId);
  const round = rounds.find((r) => !r.answered_at);
  if (!round) throw new GameError("Brak aktywnej rundy. Najpierw rozpocznij nastepna.", 409);

  const elapsed = (Date.now() - new Date(round.started_at).getTime()) / 1000;
  const timedOut = body?.timeout === true;

  let guessLat: number | null = null;
  let guessLng: number | null = null;
  let distance: number | null = null;
  let base = 0;
  let factor = 0;

  if (timedOut && (body.lat == null || body.lng == null)) {
    if (elapsed < TIME_LIMIT_SEC - 2) throw new GameError("Czas rundy jeszcze nie minal", 400);
  } else {
    guessLat = Number(body?.lat);
    guessLng = Number(body?.lng);
    if (!inPoland(guessLat, guessLng)) {
      throw new GameError("Wspolrzedne spoza Polski lub nieprawidlowe", 400);
    }
    distance = haversineKm(guessLat, guessLng, round.city_lat, round.city_lng);
    base = calcScore(distance);
    factor = timeFactor(elapsed);
  }
  const score = Math.round(base * factor);

  // Funkcja RPC atomowo blokuje rundę i aktualizuje wynik całej gry.
  const { data: saved, error: saveError } = await db().rpc("submit_guess_atomic", {
    p_game_id: gameId,
    p_round_id: round.id,
    p_guess_lat: guessLat,
    p_guess_lng: guessLng,
    p_distance_km: distance,
    p_score: score,
  });
  if (saveError) {
    if (saveError.message.includes("already answered") || saveError.message.includes("already finished")) {
      throw new GameError("Ta runda została już rozegrana", 409);
    }
    throw new GameError(saveError.message, 500);
  }
  const savedState = Array.isArray(saved) ? saved[0] : saved;
  if (!savedState) throw new GameError("Nie udało się zapisać wyniku rundy", 500);
  const total = Number(savedState.total_score);
  const finished = Boolean(savedState.finished);

  return {
    roundNumber: round.round_number,
    city: round.city_name,
    actual: { lat: round.city_lat, lng: round.city_lng },
    guess: guessLat == null ? null : { lat: guessLat, lng: guessLng },
    distanceKm: distance == null ? null : Math.round(distance * 10) / 10,
    baseScore: base,
    timeFactor: Math.round(factor * 100) / 100,
    score,
    totalScore: total,
    finished,
  };
}

export async function getRanking() {
  const { data, error } = await db().from("games")
    .select("id,nick,total_score,finished_at")
    .eq("finished", true)
    .order("total_score", { ascending: false })
    .order("finished_at", { ascending: true })
    .limit(20);
  if (error) throw new GameError(error.message, 500);
  return data ?? [];
}

export const _limits = { TIME_LIMIT_SEC, GRACE_SEC };
