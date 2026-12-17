import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Helper dasar repository untuk mengeksekusi query Supabase dengan penanganan error konsisten.
 * @param {string} contextLabel
 * @param {(supabase: any) => Promise<{ data: any, error: any }>} queryFn
 */
export async function executeSupabaseQuery(contextLabel, queryFn) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    throw new Error(
      `Supabase belum terkonfigurasi saat mengakses ${contextLabel}.`
    );
  }

  const { data, error } = await queryFn(supabase);
  if (error) {
    throw new Error(`[${contextLabel}] ${error.message}`);
  }
  return data;
}
