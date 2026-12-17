import { NextResponse } from "next/server";
import { GameError } from "./game";

export function fail(e: unknown) {
  if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error(e);
  return NextResponse.json({ error: "Blad serwera" }, { status: 500 });
}
