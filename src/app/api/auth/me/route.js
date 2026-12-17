import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";

export async function GET() {
  const actor = await getCurrentActor();
  return NextResponse.json({ actor });
}
