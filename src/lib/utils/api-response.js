import { NextResponse } from "next/server";
import { AuthorizationError } from "@/lib/permissions/guard";

/**
 * Mengonversi error menjadi NextResponse JSON dengan kode status HTTP yang tepat.
 * @param {unknown} error
 */
export function handleApiError(error) {
  if (error instanceof AuthorizationError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status }
    );
  }
  const message =
    error instanceof Error ? error.message : "Terjadi kesalahan pada server.";
  return NextResponse.json({ error: message }, { status: 400 });
}
