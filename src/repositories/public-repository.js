import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDummyStore } from "@/lib/store/dummy-store";

const BULAN_PENDEK = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MEI",
  "JUN",
  "JUL",
  "AGU",
  "SEP",
  "OKT",
  "NOV",
  "DES",
];

const HARI_PANJANG = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

/**
 * Memformat tanggal ISO YYYY-MM-DD menjadi bagian kartu kalender Figma ("19", "DES", "Sabtu · 08.00 WIB").
 * @param {string} dateISO
 * @param {string} startTime
 */
export function formatScheduleDisplay(dateISO, startTime) {
  const [y, m, d] = String(dateISO || "2026-12-19").split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dayName = HARI_PANJANG[dt.getUTCDay()] || "Sabtu";
  const monthShort = BULAN_PENDEK[(m || 1) - 1] || "DES";
  const timeFormatted = String(startTime || "08:00").slice(0, 5).replace(":", ".");
  return {
    dayNumber: String(d || 1).padStart(2, "0"),
    monthShort,
    dayTimeLabel: `${dayName} · ${timeFormatted} WIB`,
  };
}

/**
 * Mengambil data publik yang aman untuk Beranda Publik (`/`).
 * Pada mode Supabase, memanggil RPC SECURITY DEFINER `get_public_home_showcase`
 * yang hanya mengembalikan ringkasan publik tanpa PII atau data privat.
 */
export async function getPublicHomeData() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_public_home_showcase");

    if (!error && data) {
      const upcomingSessions = (data.upcomingSessions || []).map((s) => ({
        id: s.id,
        title: s.title,
        location: s.location,
        ...formatScheduleDisplay(s.session_date, s.start_time),
      }));

      const leaderboardPreview = (data.leaderboardPreview || []).map((row) => ({
        rank: row.rank,
        name: row.name,
        discipline: row.discipline,
        score: Number(row.score || 0),
      }));

      const featuredProducts = (data.featuredProducts || []).map((p) => ({
        id: p.id,
        categoryLabel: p.category_label || "PERLENGKAPAN",
        name: p.name,
        priceIdr: Number(p.price_idr || 0),
        imageUrl: p.image_url || "/images/figma/product-barebow-core-25.png",
      }));

      const contents = (data.contents || []).map((c) => ({
        id: c.id,
        contentType: c.content_type,
        title: c.title,
        slug: c.slug,
        summary: c.summary,
        body: c.body,
        metadata: c.metadata || {},
        publishedAt: c.published_at,
      }));

      const gallery = (data.gallery || []).map((g) => ({
        id: g.id,
        title: g.title,
        caption: g.caption,
        imageUrl: g.image_url,
        category: g.category,
        takenAt: g.taken_at,
      }));

      return {
        upcomingSessions,
        leaderboardPreview,
        featuredProducts,
        contents,
        gallery,
      };
    }
  }

  const store = getDummyStore();

  const upcomingSessions = store.trainingSessions
    .filter((s) => s.status === "scheduled" || s.status === "ongoing")
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate))
    .slice(0, 3)
    .map((s) => ({
      id: s.id,
      title: s.title,
      location: s.location,
      ...formatScheduleDisplay(s.sessionDate, s.startTime),
    }));

  const verifiedSessions = store.scoringSessions
    .filter(
      (s) =>
        s.athleteId &&
        s.accountScope !== "guest_trial" &&
        (s.status === "verified" || s.status === "completed")
    )
    .sort((a, b) => b.totalScore - a.totalScore);

  const seenAthletes = new Set();
  const leaderboardPreview = [];
  for (const session of verifiedSessions) {
    if (seenAthletes.has(session.athleteId)) continue;
    seenAthletes.add(session.athleteId);
    const athlete = store.athletes.find((a) => a.id === session.athleteId);
    if (!athlete) continue;
    leaderboardPreview.push({
      rank: String(leaderboardPreview.length + 1).padStart(2, "0"),
      name: athlete.fullName,
      discipline: session.discipline || athlete.primaryDiscipline,
      score: session.totalScore,
    });
    if (leaderboardPreview.length >= 3) break;
  }

  const featuredProducts = store.products
    .filter((p) => p.isFeatured && p.isActive)
    .slice(0, 3)
    .map((p) => ({
      id: p.id,
      categoryLabel: p.categoryLabel,
      name: p.name,
      priceIdr: p.priceIdr,
      imageUrl: p.imageUrl,
    }));

  return {
    upcomingSessions,
    leaderboardPreview,
    featuredProducts,
    contents: store.clubContents.filter((c) => c.status === "published"),
    gallery: store.clubGallery.filter((g) => g.status === "published"),
  };
}
