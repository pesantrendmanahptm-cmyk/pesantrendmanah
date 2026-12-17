import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/**
 * Mencatat log aktivitas ke tabel activity_logs untuk audit trail aksi sensitif.
 * Tidak melempar error ke alur utama jika logging non-kritis gagal.
 * @param {object} params
 */
export async function recordActivityLog({
  actorId,
  actorRole,
  action,
  entityType,
  entityId = null,
  details = {},
}) {
  if (!isSupabaseConfigured()) return;

  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return;

    await supabase.from("activity_logs").insert({
      actor_id: actorId,
      actor_role: actorRole,
      action,
      entity_type: entityType,
      entity_id: entityId ? String(entityId) : null,
      details,
    });
  } catch {
    // Sengaja diabaikan agar logging audit tidak membatalkan transaksi utama yang valid
  }
}
