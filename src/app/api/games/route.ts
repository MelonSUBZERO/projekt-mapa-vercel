import { NextResponse } from "next/server";
import { createGame, nextRound } from "@/lib/game";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const id = await createGame(body?.nick);
    const round = await nextRound(id);
    return NextResponse.json({ gameId: id, round });
  } catch (e) { return fail(e); }
}
