import { NextResponse } from "next/server";
import { getState } from "@/lib/game";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    return NextResponse.json(await getState(id));
  } catch (e) { return fail(e); }
}
