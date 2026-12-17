import { NextResponse } from "next/server";
import { submitGuess } from "@/lib/game";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    return NextResponse.json(await submitGuess(id, body));
  } catch (e) { return fail(e); }
}
