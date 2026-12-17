function resolvePublicKey() {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  );
}

function resolveServiceKey() {
  if (typeof window !== "undefined") return "";
  return (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  );
}

/**
 * Memeriksa apakah environment Supabase publik telah terkonfigurasi dengan nilai nyata.
 * Mendukung baik NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (sb_publishable_...) maupun
 * legacy NEXT_PUBLIC_SUPABASE_ANON_KEY.
 * @returns {boolean}
 */
export function isSupabaseConfigured() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicKey = resolvePublicKey();

  if (!url || !publicKey) return false;
  if (
    url.includes("your-project-id") ||
    publicKey.includes("your-supabase-anon") ||
    publicKey.includes("your-supabase-publishable")
  ) {
    return false;
  }

  return url.startsWith("https://") || url.startsWith("http://");
}

/**
 * Memeriksa apakah Secret / Service Role key tersedia di sisi server.
 * Mendukung baik SUPABASE_SECRET_KEY (sb_secret_...) maupun legacy SUPABASE_SERVICE_ROLE_KEY.
 * @returns {boolean}
 */
export function isSupabaseAdminConfigured() {
  if (typeof window !== "undefined") return false;
  const serviceKey = resolveServiceKey();
  if (
    !serviceKey ||
    serviceKey.includes("your-supabase-service-role") ||
    serviceKey.includes("your-supabase-secret")
  ) {
    return false;
  }
  return isSupabaseConfigured();
}

/**
 * Mode demo development HANYA aktif bila:
 * 1) NODE_ENV !== 'production'
 * 2) Supabase belum dikonfigurasi
 * 3) PTM_ENABLE_DEV_DEMO_MODE === 'true'
 * @returns {boolean}
 */
export function isDevDemoModeActive() {
  if (process.env.NODE_ENV === "production") return false;
  if (isSupabaseConfigured()) return false;
  return process.env.PTM_ENABLE_DEV_DEMO_MODE === "true";
}

export function getSupabasePublicConfig() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    anonKey: resolvePublicKey(),
  };
}

export function getSupabaseServiceKey() {
  return resolveServiceKey();
}
