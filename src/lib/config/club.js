/**
 * Konfigurasi identitas resmi klub, media sosial, WhatsApp, & daftar kategori busur PesanTrendManah.
 */

export const ARCHERY_DISCIPLINES = Object.freeze([
  "Barebow Standart",
  "Barebow Tradisi",
  "Horsebow",
  "Jemparingan",
  "Busur Perpani",
]);

export const DEFAULT_ARCHERY_DISCIPLINE = "Barebow Standart";

export const CLUB_INFO = Object.freeze({
  name: "PesanTrendManah",
  cityShort: "Pasuruan",
  cityProvince: "Kota Pasuruan, Jawa Timur",
  address:
    "Jl. Veteran No. 9a, Kelurahan Bugul Lor, Kecamatan Panggungrejo, Kota Pasuruan, Jawa Timur 67129",
  pickupAddress:
    "Ambil di Klub — Jl. Veteran No. 9a, Kel. Bugul Lor, Kec. Panggungrejo, Kota Pasuruan, Jawa Timur 67129",
  whatsappNumber: "0895632343447",
  instagramUrl: "https://www.instagram.com/pesantrendmanah.klub?jplx=dzZnZnZ2OGNmdXdj",
  youtubeUrl: "https://youtube.com/@pesantrendmanah?si=sTFmTubt1buyY2CJ",
  tiktokUrl: "https://www.tiktok.com/@pesantrendmanah?_r=1&_t=ZS-9CSyrD712sG",
});

/**
 * Mengubah nomor WhatsApp lokal (08...) menjadi format internasional 628... untuk tautan wa.me.
 * @param {string|null|undefined} rawPhone
 * @returns {string}
 */
export function normalizeWhatsappE164(rawPhone) {
  const digits = String(rawPhone || CLUB_INFO.whatsappNumber).replace(/[^\d]/g, "");
  if (!digits) return "62895632343447";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  return `62${digits}`;
}

/**
 * Membangun URL WhatsApp dengan pesan awal opsional.
 * @param {string|null|undefined} rawPhone
 * @param {string} [message]
 * @returns {string}
 */
export function buildWhatsAppUrl(rawPhone, message = "") {
  const e164 = normalizeWhatsappE164(rawPhone);
  const cleanMsg = String(message || "").trim();
  if (!cleanMsg) return `https://wa.me/${e164}`;
  return `https://wa.me/${e164}?text=${encodeURIComponent(cleanMsg)}`;
}

/**
 * Mengambil konfigurasi kontak & media sosial aktif dari konten klub (`contact`) dengan fallback bawaan.
 * @param {Array<object>} [contents]
 */
export function resolveClubContactSocial(contents = []) {
  const contactContent = (contents || []).find((c) => c.contentType === "contact") || null;
  const meta = contactContent?.metadata && typeof contactContent.metadata === "object"
    ? contactContent.metadata
    : {};

  const whatsappNumber = String(meta.whatsappNumber || CLUB_INFO.whatsappNumber).trim();
  const instagramUrl = String(meta.instagramUrl || CLUB_INFO.instagramUrl).trim();
  const youtubeUrl = String(meta.youtubeUrl || CLUB_INFO.youtubeUrl).trim();
  const tiktokUrl = String(meta.tiktokUrl || CLUB_INFO.tiktokUrl).trim();

  return {
    title: contactContent?.title || `Sekretariat ${CLUB_INFO.name}`,
    address: contactContent?.body || CLUB_INFO.address,
    summary: contactContent?.summary || CLUB_INFO.cityProvince,
    whatsappNumber,
    whatsappUrl: buildWhatsAppUrl(
      whatsappNumber,
      `Assalamu'alaikum Admin ${CLUB_INFO.name}, saya ingin bertanya mengenai keanggotaan dan kegiatan klub.`
    ),
    instagramUrl,
    youtubeUrl,
    tiktokUrl,
  };
}
