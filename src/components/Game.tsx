"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import MapLoader from "./MapLoader";
import type { LatLng } from "./LeafletMap";
import { inPoland, timeFactor } from "@/lib/geo";

const SUMMARY_COLORS = ["#e11d48", "#7c3aed", "#2563eb", "#d97706", "#0891b2"];

type PublicRound = {
  roundId: string; number: number; city: string;
  startedAt: string; serverNow: string; timeLimitSec: number;
};
type State = {
  game: { id: string; nick: string; totalScore: number; roundsPlayed: number; finished: boolean; totalRounds: number };
  round: PublicRound | null;
  history: { number: number; city: string; score: number; guess: LatLng | null; actual: LatLng }[];
};
type Result = {
  roundNumber: number; city: string; actual: LatLng; guess: LatLng | null;
  distanceKm: number | null; baseScore: number; timeFactor: number;
  score: number; totalScore: number; finished: boolean;
};

export default function Game({ gameId }: { gameId: string }) {
  const [state, setState] = useState<State | null>(null);
  const [round, setRound] = useState<PublicRound | null>(null);
  const [guess, setGuess] = useState<LatLng | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [history, setHistory] = useState<State["history"]>([]);
  const [total, setTotal] = useState(0);
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [left, setLeft] = useState<number | null>(null);
  const offsetRef = useRef(0); // serwer - klient (ms)
  const submittedRef = useRef(false);
  const timeoutAttemptedRef = useRef(false);

  const applyRound = useCallback((r: PublicRound) => {
    offsetRef.current = new Date(r.serverNow).getTime() - Date.now();
    submittedRef.current = false;
    timeoutAttemptedRef.current = false;
    setRound(r);
    setGuess(null);
    setResult(null);
  }, []);

  const startNext = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const res = await fetch(`/api/games/${gameId}/next`, { method: "POST" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      applyRound(j.round);
    } catch (e: any) { setError(e.message); }
    setBusy(false);
  }, [gameId, applyRound]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/games/${gameId}`, { cache: "no-store" });
        const j: State = await res.json();
        if (!res.ok) throw new Error((j as any).error);
        setState(j); setTotal(j.game.totalScore); setHistory(j.history);
        setFinished(j.game.finished);
        if (j.round) applyRound(j.round);
        else if (!j.game.finished) await startNext();
      } catch (e: any) { setError(e.message); }
    })();
  }, [gameId, applyRound, startNext]);

  const submit = useCallback(async (timeout = false) => {
    if (submittedRef.current || !round) return;
    if (!timeout && !guess) return;
    submittedRef.current = true;
    setBusy(true); setError("");
    try {
      const res = await fetch(`/api/games/${gameId}/guess`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(guess ? { lat: guess.lat, lng: guess.lng, timeout } : { timeout: true }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setResult(j);
      setTotal(j.totalScore);
      setHistory((h) => [...h, {
        number: j.roundNumber, city: j.city, score: j.score, guess: j.guess, actual: j.actual,
      }]);
      if (j.finished) setFinished(true);
    } catch (e: any) { setError(e.message); submittedRef.current = false; }
    setBusy(false);
  }, [gameId, guess, round]);

  // Odliczanie czasu rundy
  useEffect(() => {
    if (!round || result) { setLeft(null); return; }
    const tick = () => {
      const elapsed = (Date.now() + offsetRef.current - new Date(round.startedAt).getTime()) / 1000;
      const remaining = Math.max(0, round.timeLimitSec - elapsed);
      setLeft(remaining);
      if (remaining === 0 && !timeoutAttemptedRef.current) {
        timeoutAttemptedRef.current = true;
        submit(true);
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [round, result, submit]);

  if (error && !state && !round) {
    return <main className="center"><p className="err">{error}</p><Link href="/">Wróć</Link></main>;
  }

  const totalRounds = state?.game.totalRounds ?? 5;
  const roundNo = result?.roundNumber ?? round?.number ?? history.length;

  return (
    <GameView
      nick={state?.game.nick ?? ""}
      roundNo={roundNo} totalRounds={totalRounds} total={total}
      round={round} guess={guess} setGuess={setGuess}
      result={result} finished={finished} history={history}
      busy={busy} error={error} left={left}
      onSubmit={() => submit(left !== null && left <= 0)} onNext={startNext}
    />
  );
}

function GameView(p: {
  nick: string; roundNo: number; totalRounds: number; total: number;
  round: PublicRound | null; guess: LatLng | null; setGuess: (g: LatLng) => void;
  result: Result | null; finished: boolean; history: State["history"];
  busy: boolean; error: string; left: number | null;
  onSubmit: () => void; onNext: () => void;
}) {
  const [summary, setSummary] = useState(false);
  const [hoveredRound, setHoveredRound] = useState<number | null>(null);
  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [manualError, setManualError] = useState("");
  const [selectionError, setSelectionError] = useState("");
  const { result } = p;
  const gameOver = p.finished && (!result || summary);
  const activeSummaryRound = hoveredRound ?? selectedRound;

  const setManualGuess = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const lat = Number(manualLat);
    const lng = Number(manualLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inPoland(lat, lng)) {
      setManualError("Podaj prawidłowe współrzędne w obrębie Polski.");
      return;
    }
    p.setGuess({ lat, lng });
    setManualError("");
    setSelectionError("");
  };

  if (gameOver) {
    return (
      <main className="summary-page">
        <header className="summary-heading">
          <div>
            <span className="home-kicker"><span className="kicker-dot" />Podsumowanie gry</span>
            <h1>Koniec gry, {p.nick}!</h1>
            <p>Wszystkie strzały, miasta i zdobyte punkty z pięciu rund.</p>
          </div>
          <div className="summary-total"><span>Łączny wynik</span><strong>{p.total}<small> pkt</small></strong></div>
        </header>

        <section className="summary-layout" aria-label="Podsumowanie rund">
          <div className="summary-map-wrap">
            <div className="summary-map-legend">
              <span><i className="legend-dot legend-guess" />Twój strzał</span>
              <span><i className="legend-dot legend-actual" />Faktyczne miasto</span>
              {p.history.map((round) => (
                <span key={round.number}>
                  <i className="round-swatch" style={{ backgroundColor: SUMMARY_COLORS[(round.number - 1) % SUMMARY_COLORS.length] }} />
                  Runda {round.number}
                </span>
              ))}
            </div>
            <div className="summary-map">
              <MapLoader
                guess={null} actual={null} roundId="summary" canPick={false} onPick={() => {}}
                summaryRounds={p.history}
                hoveredRound={activeSummaryRound}
              />
            </div>
          </div>

          <div className="summary-results">
            <h2>Wyniki rund</h2>
            <ol className="summary-list">
              {p.history.map((h) => (
                <li key={h.number}>
                  <button
                    type="button"
                    className={`summary-round-card${activeSummaryRound === h.number ? " is-active" : ""}`}
                    onMouseEnter={() => setHoveredRound(h.number)}
                    onMouseLeave={() => setHoveredRound(null)}
                    onFocus={() => setHoveredRound(h.number)}
                    onBlur={() => setHoveredRound(null)}
                    onClick={() => setSelectedRound((selected) => selected === h.number ? null : h.number)}
                    aria-pressed={selectedRound === h.number}
                    aria-label={`Runda ${h.number}: ${h.city}, ${h.score} punktów${selectedRound === h.number ? ", zaznaczona" : ""}`}
                  >
                    <span className="summary-round-number">{h.number}</span>
                    <span className="summary-city"><strong>{h.city}</strong><small>{h.guess ? "Strzał zapisany" : "Brak strzału"}</small></span>
                    <strong className="summary-round-score">{h.score}<small> pkt</small></strong>
                  </button>
                </li>
              ))}
            </ol>
            <Link className="btn" href="/">Zagraj ponownie / ranking</Link>
          </div>
        </section>
      </main>
    );
  }

  const canPick = !!p.round && !result && !p.busy && (p.left === null || p.left > 0);
  const expired = p.left !== null && p.left <= 0;
  const timeLimit = p.round?.timeLimitSec ?? 0;
  const displayLeft = p.left === null ? null : Math.ceil(p.left);
  const multiplier = p.left === null ? 1 : timeFactor(timeLimit - p.left);
  const progress = p.left === null || !timeLimit ? 0 : Math.max(0, Math.min(1, p.left / timeLimit));
  const urgent = p.left !== null && p.left <= 15;

  return (
    <div className="game">
      <header className="bar">
        <div className="game-stats">
          <div className="bar-stat">
            <span className="bar-label">Runda</span>
            <strong>{p.roundNo}<span className="stat-divider">/</span>{p.totalRounds}</strong>
          </div>
          <div className="bar-separator" />
          <div className="bar-stat">
            <span className="bar-label">Wynik</span>
            <strong>{p.total}<span className="stat-unit">pkt</span></strong>
          </div>
        </div>
        {p.left !== null && p.round && displayLeft !== null && (
          <div className={`timer${urgent ? " timer--urgent" : ""}`}>
            <div className="timer-copy">
              <span className="bar-label">Pozostały czas</span>
              <strong className="timer-value">{displayLeft}<span>s</span></strong>
              <span className="timer-factor">×{multiplier} pkt</span>
            </div>
            <div
              className="timer-track"
              role="progressbar"
              aria-label="Pozostały czas rundy"
              aria-valuemin={0}
              aria-valuemax={timeLimit}
              aria-valuenow={displayLeft}
              aria-valuetext={`${displayLeft} sekund, mnożnik ×${multiplier}`}
            >
              <span
                style={{
                  transform: `scaleX(${progress})`,
                  backgroundColor: `hsl(${Math.round(progress * 145)}, 72%, 40%)`,
                }}
              />
            </div>
          </div>
        )}
      </header>

      <div className="prompt" role="status" aria-live="polite" aria-atomic="true">
        {result ? (
          <>
            <b>{result.city}</b>:{" "}
            {result.distanceKm === null
              ? "brak strzału (czas minął) – 0 pkt"
              : <>{result.distanceKm} km – <b>{result.score} pkt</b>
                  {result.timeFactor < 1 && <span className="muted"> ({result.baseScore} × {result.timeFactor} za czas)</span>}</>}
          </>
        ) : (
          <>Gdzie leży: <b className="city">{p.round?.city ?? "..."}</b>?</>
        )}
      </div>

      <div className="map">
        <MapLoader
          guess={result ? result.guess : p.guess}
          actual={result ? result.actual : null}
          actualLabel={result?.city}
          roundId={p.round?.roundId ?? ""}
          canPick={canPick}
          onPick={(point) => { p.setGuess(point); setSelectionError(""); setManualError(""); }}
          onInvalidPick={() => setSelectionError("Wybierz punkt znajdujący się w Polsce.")}
        />
      </div>

      <details className="coordinate-entry">
        <summary>Wprowadź strzał ze współrzędnych</summary>
        <form className="coordinate-form" onSubmit={setManualGuess}>
          <label>
            Szerokość geograficzna
            <input type="number" step="any" inputMode="decimal" value={manualLat}
              onChange={(event) => setManualLat(event.target.value)} disabled={!canPick} required />
          </label>
          <label>
            Długość geograficzna
            <input type="number" step="any" inputMode="decimal" value={manualLng}
              onChange={(event) => setManualLng(event.target.value)} disabled={!canPick} required />
          </label>
          <button className="btn btn-secondary" type="submit" disabled={!canPick}>Ustaw strzał</button>
          {manualError && <p className="err" role="alert">{manualError}</p>}
        </form>
      </details>

      <footer className="actions">
        {p.error && <span className="err">{p.error}</span>}
        {selectionError && <span className="err" role="alert">{selectionError}</span>}
        {!result ? (
          <button className="btn" disabled={(!p.guess && !expired) || p.busy} onClick={p.onSubmit}>
            {p.busy ? "Wysyłanie..." : expired && !p.guess ? "Zatwierdź bez strzału" : "Zatwierdź"}
          </button>
        ) : p.finished ? (
          <button className="btn" onClick={() => setSummary(true)}>Zobacz podsumowanie</button>
        ) : (
          <button className="btn" disabled={p.busy} onClick={p.onNext}>Następne miasto</button>
        )}
      </footer>
    </div>
  );
}
