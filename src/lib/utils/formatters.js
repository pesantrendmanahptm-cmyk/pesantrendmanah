const JAKARTA_TIMEZONE = "Asia/Jakarta";

const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/**
 * Memformat angka menjadi format Rupiah (IDR), misalnya Rp 245.000.
 * @param {number|string|null|undefined} amount
 * @returns {string}
 */
export function formatIDR(amount) {
  const numeric = Number(amount ?? 0);
  if (!Number.isFinite(numeric)) {
    return idrFormatter.format(0);
  }
  return idrFormatter.format(Math.round(numeric));
}

/**
 * Memformat tanggal ke format DD/MM/YYYY sesuai zona waktu Asia/Jakarta.
 * @param {string|Date|null|undefined} value
 * @returns {string}
 */
export function formatDateID(value) {
  if (!value) return "-";

  // Pertahankan tanggal ISO YYYY-MM-DD tanpa pergeseran hari lintas timezone
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const [year, month, day] = value.trim().split("-");
    return `${day}/${month}/${year}`;
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: JAKARTA_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);

  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  return `${day}/${month}/${year}`;
}

/**
 * Memformat timestamp ke DD/MM/YYYY HH:mm WIB (Asia/Jakarta).
 * @param {string|Date|null|undefined} value
 * @returns {string}
 */
export function formatDateTimeID(value) {
  if (!value) return "-";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  const dateStr = formatDateID(date);
  const timeStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: JAKARTA_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);

  return `${dateStr} ${timeStr} WIB`;
}

/**
 * Mengembalikan tanggal hari ini di zona waktu Asia/Jakarta (YYYY-MM-DD).
 * @returns {string}
 */
export function getTodayJakartaISO() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}
