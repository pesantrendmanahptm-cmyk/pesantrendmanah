import { NextResponse } from "next/server";
import { AuthorizationError } from "@/lib/permissions/guard";
import { RateLimitError } from "./rate-limit.js";

const DB_ERROR_PATTERNS = [
  {
    pattern: /invalid input syntax|invalid input value/i,
    message: "Format data yang dikirim tidak sesuai ketentuan.",
  },
  {
    pattern: /duplicate key value|unique constraint/i,
    message: "Data dengan kode atau identitas tersebut sudah terdaftar.",
  },
  {
    pattern: /violates foreign key constraint/i,
    message: "Data referensi yang dipilih tidak ditemukan atau masih terkait.",
  },
  {
    pattern: /row-level security|permission denied|42501/i,
    message: "Anda tidak memiliki izin akses untuk operasi ini.",
  },
  {
    pattern: /violates check constraint/i,
    message: "Nilai input tidak memenuhi batasan yang diizinkan.",
  },
  {
    pattern: /schema cache|PGRST/i,
    message: "Terjadi ketidaksesuaian skema database. Pastikan migrasi SQL terbaru sudah dijalankan.",
  },
];

function sanitizeErrorMessage(rawMessage) {
  if (!rawMessage || typeof rawMessage !== "string") {
    return "Terjadi kesalahan pada server.";
  }
  for (const rule of DB_ERROR_PATTERNS) {
    if (rule.pattern.test(rawMessage)) {
      return rule.message;
    }
  }
  return rawMessage;
}

/**
 * Mengonversi error menjadi NextResponse JSON dengan kode status HTTP yang aman.
 * Mencegah kebocoran pesan constraint/skema SQL mentah ke browser.
 * @param {unknown} error
 */
export function handleApiError(error) {
  if (error instanceof AuthorizationError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status }
    );
  }
  if (error instanceof RateLimitError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      {
        status: error.status,
        headers: { "Retry-After": String(error.retryAfterSeconds) },
      }
    );
  }
  const rawMessage = error instanceof Error ? error.message : "";
  const safeMessage = sanitizeErrorMessage(rawMessage);
  if (safeMessage !== rawMessage && rawMessage) {
    console.error("[API_ERROR_SANITIZED]", rawMessage);
  }
  return NextResponse.json({ error: safeMessage }, { status: 400 });
}
