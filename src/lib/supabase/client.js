"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicConfig, isSupabaseConfigured } from "./config.js";

/**
 * Membuat Supabase client untuk Browser / Client Components.
 * Mengembalikan null bila Supabase belum dikonfigurasi.
 */
export function createSupabaseBrowserClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const { url, anonKey } = getSupabasePublicConfig();
  return createBrowserClient(url, anonKey);
}
