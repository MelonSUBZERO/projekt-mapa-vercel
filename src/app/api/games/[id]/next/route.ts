import { NextResponse } from "next/server";
import { nextRound } from "@/lib/game";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(_: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    return NextResponse.json({ round: await nextRound(id) });
  } catch (e) { return fail(e); }
}
