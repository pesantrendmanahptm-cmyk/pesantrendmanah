import crypto from "node:crypto";

const MAX_AGE_MS = 15_000;

function getSecret() {
  return (
    process.env.PTM_INTERNAL_ACTOR_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  );
}

/**
 * Menandatangani objek actor terverifikasi dari proxy.js ke Server Component / Route Handler
 * pada request yang sama agar getCurrentActor() tidak mengulang kueri auth & profil ke Supabase.
 * @param {object} actor
 * @returns {{ payload: string, signature: string } | null}
 */
export function signActorEnvelope(actor) {
  const secret = getSecret();
  if (!secret || !actor) return null;

  const envelope = {
    actor,
    exp: Date.now() + MAX_AGE_MS,
  };
  const payload = Buffer.from(JSON.stringify(envelope), "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  return { payload, signature };
}

/**
 * Memverifikasi envelope actor internal dari proxy.js dengan perbandingan waktu konstan.
 * @param {string|null|undefined} payload
 * @param {string|null|undefined} signature
 * @returns {object|null}
 */
export function verifyActorEnvelope(payload, signature) {
  const secret = getSecret();
  if (!secret || !payload || !signature) return null;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    return parsed.actor || null;
  } catch {
    return null;
  }
}
