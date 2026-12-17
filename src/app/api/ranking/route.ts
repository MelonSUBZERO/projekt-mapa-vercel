import { NextResponse } from "next/server";
import { getRanking } from "@/lib/game";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try { return NextResponse.json(await getRanking()); } catch (e) { return fail(e); }
}
