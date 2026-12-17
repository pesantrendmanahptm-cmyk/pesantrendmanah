import { NextResponse } from "next/server";
import { isDevDemoModeActive, isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET() {
  return NextResponse.json({
    ok: true,
    application: "PesanTrendManah",
    timezone: "Asia/Jakarta",
    supabaseConfigured: isSupabaseConfigured(),
    devDemoMode: isDevDemoModeActive(),
    timestamp: new Date().toISOString(),
  });
}
