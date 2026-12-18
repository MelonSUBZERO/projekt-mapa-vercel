"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function StartForm() {
  const [nick, setNick] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function start(e: React.FormEvent) {
    e.preventDefault();
    const n = nick.trim();
    if (n.length < 2 || n.length > 20) { setErr("Nick musi mieć 2–20 znaków"); return; }
    setBusy(true); setErr("");
    try {
      const res = await fetch("/api/games", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nick: n }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      router.push(`/game/${j.gameId}`);
    } catch (e: any) { setErr(e.message); setBusy(false); }
  }

  return (
    <form onSubmit={start} className="start">
      <label htmlFor="player-nick">Twój nick</label>
      <input id="player-nick" value={nick} onChange={(e) => setNick(e.target.value)}
        name="nickname" placeholder="np. Odkrywca" minLength={2} maxLength={20}
        autoComplete="nickname" required />
      <button className="btn" disabled={busy}>{busy ? "Tworzenie gry..." : "Zagraj"}</button>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}
