import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import {
  getSupabasePublicConfig,
  getSupabaseServiceKey,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "./config.js";

/**
 * Membuat Supabase SSR client untuk Server Components, Server Actions, dan Route Handlers.
 * @returns {Promise<import('@supabase/supabase-js').SupabaseClient|null>}
 */
export async function createSupabaseServerClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const cookieStore = await cookies();
  const { url, anonKey } = getSupabasePublicConfig();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Diabaikan bila dipanggil dari Server Component read-only;
          // proxy.js bertanggung jawab menyegarkan cookie sesi.
        }
      },
    },
  });
}

/**
 * Membuat Supabase Admin client (service_role) khusus server.
 * JANGAN PERNAH dipanggil dari kode browser atau Client Component.
 */
export function createSupabaseAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("createSupabaseAdminClient hanya boleh dipanggil di sisi server.");
  }
  if (!isSupabaseAdminConfigured()) {
    return null;
  }

  const { url } = getSupabasePublicConfig();
  const serviceRoleKey = getSupabaseServiceKey();

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
