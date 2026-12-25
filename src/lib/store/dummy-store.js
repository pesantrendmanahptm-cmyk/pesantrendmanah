import crypto from "node:crypto";
import { ROLES } from "@/lib/permissions/constants";
import { recalculateScoringSession } from "@/features/scoring/engine";

const DEV_COOKIE_SECRET =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  "ptm-local-dev-session-secret-2026";

export const DEV_SESSION_COOKIE = "ptm_dev_session";

/**
 * Menghasilkan hash password scrypt aman untuk mode dummy lokal.
 * @param {string} password
 * @returns {string}
 */
export function hashPasswordLocal(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

/**
 * Memverifikasi password terhadap hash scrypt.
 * @param {string} password
 * @param {string} storedHash
 * @returns {boolean}
 */
export function verifyPasswordLocal(password, storedHash) {
  if (!password || !storedHash || !storedHash.includes(":")) return false;
  const [salt, originalHex] = storedHash.split(":");
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, "hex");
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

/**
 * Menandatangani payload userId untuk cookie sesi development lokal.
 * @param {string} userId
 * @returns {string}
 */
export function signDevSessionToken(userId) {
  const sig = crypto
    .createHmac("sha256", DEV_COOKIE_SECRET)
    .update(userId)
    .digest("hex");
  return `${userId}.${sig}`;
}

/**
 * Memverifikasi dan mengekstrak userId dari token sesi development lokal.
 * @param {string|undefined|null} token
 * @returns {string|null}
 */
export function verifyDevSessionToken(token) {
  if (!token || !token.includes(".")) return null;
  const lastDot = token.lastIndexOf(".");
  const userId = token.slice(0, lastDot);
  const sig = token.slice(lastDot + 1);
  if (!userId || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", DEV_COOKIE_SECRET)
    .update(userId)
    .digest("hex");

  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return userId;
}

function createInitialDummyData() {
  const defaultDemoHash = hashPasswordLocal("PesanTrend2026!");

  const users = [
    {
      id: "user-admin-1",
      email: "dimas@pesantrendmanah.id",
      fullName: "Dimas H.",
      phone: "081210001001",
      avatarUrl: "/images/figma/avatar-dimas.png",
      primaryRole: ROLES.SUPER_ADMIN,
      status: "active",
      passwordHash: defaultDemoHash,
      createdAt: "2025-01-10T08:00:00+07:00",
    },
    {
      id: "user-coach-1",
      email: "rizky@pesantrendmanah.id",
      fullName: "Coach Rizky Pratama",
      phone: "081210002001",
      avatarUrl: null,
      primaryRole: ROLES.COACH,
      status: "active",
      passwordHash: defaultDemoHash,
      createdAt: "2025-02-01T08:00:00+07:00",
    },
    {
      id: "user-coach-2",
      email: "hendra@pesantrendmanah.id",
      fullName: "Coach Hendra Wijaya",
      phone: "081210002002",
      avatarUrl: null,
      primaryRole: ROLES.COACH,
      status: "active",
      passwordHash: defaultDemoHash,
      createdAt: "2025-03-14T08:00:00+07:00",
    },
    {
      id: "user-member-1",
      email: "rania@pesantrendmanah.id",
      fullName: "Rania Putri",
      phone: "081210003001",
      avatarUrl: null,
      primaryRole: ROLES.MEMBER,
      status: "active",
      passwordHash: defaultDemoHash,
      createdAt: "2025-06-05T08:00:00+07:00",
    },
    {
      id: "user-member-2",
      email: "fajar@pesantrendmanah.id",
      fullName: "Fajar Pratama",
      phone: "081210003002",
      avatarUrl: null,
      primaryRole: ROLES.MEMBER,
      status: "active",
      passwordHash: defaultDemoHash,
      createdAt: "2025-07-19T08:00:00+07:00",
    },
    {
      id: "user-member-3",
      email: "alya@pesantrendmanah.id",
      fullName: "Alya Nabila",
      phone: "081210003003",
      avatarUrl: null,
      primaryRole: ROLES.MEMBER,
      status: "active",
      passwordHash: defaultDemoHash,
      createdAt: "2025-09-12T08:00:00+07:00",
    },
    {
      id: "user-member-4",
      email: "zaidan@pesantrendmanah.id",
      fullName: "Zaidan Al-Farizi",
      phone: "081210003004",
      avatarUrl: null,
      primaryRole: ROLES.MEMBER,
      status: "active",
      passwordHash: defaultDemoHash,
      createdAt: "2026-01-08T08:00:00+07:00",
    },
    {
      id: "user-guest-1",
      email: "tamu@pesantrendmanah.id",
      fullName: "Nabil Pratama (Tamu)",
      phone: "081210004001",
      avatarUrl: null,
      primaryRole: ROLES.GUEST,
      status: "active",
      passwordHash: defaultDemoHash,
      createdAt: "2026-12-20T09:00:00+07:00",
    },
  ];

  const superAdmins = [
    {
      id: "adm-1",
      profileId: "user-admin-1",
      adminCode: "ADM-001",
      fullName: "Dimas H.",
      email: "dimas@pesantrendmanah.id",
      phone: "081210001001",
      avatarUrl: "/images/figma/avatar-dimas.png",
      positionTitle: "Administrator Utama",
      status: "active",
      joinedAt: "2025-01-10",
    },
  ];

  const coaches = [
    {
      id: "coach-1",
      profileId: "user-coach-1",
      coachCode: "PLT-001",
      fullName: "Coach Rizky Pratama",
      email: "rizky@pesantrendmanah.id",
      phone: "081210002001",
      specialization: "Busur Perpani",
      certificationLevel: "Perpani Tingkat Nasional B",
      experienceYears: 7,
      bio: "Spesialis teknik Busur Perpani, pengaturan draw length, dan persiapan kejuaraan regional.",
      status: "active",
      joinedAt: "2025-02-01",
    },
    {
      id: "coach-2",
      profileId: "user-coach-2",
      coachCode: "PLT-002",
      fullName: "Coach Hendra Wijaya",
      email: "hendra@pesantrendmanah.id",
      phone: "081210002002",
      specialization: "Barebow Standart",
      certificationLevel: "Pelatih Klub Bersertifikat",
      experienceYears: 5,
      bio: "Fokus pada penyetelan Barebow Standart, Barebow Tradisi, Horsebow, dan Jemparingan.",
      status: "active",
      joinedAt: "2025-03-14",
    },
  ];

  const athletes = [
    {
      id: "ath-1",
      profileId: "user-member-1",
      memberCode: "PTM-2026-001",
      fullName: "Rania Putri",
      gender: "female",
      dateOfBirth: "2006-05-14",
      phone: "081210003001",
      email: "rania@pesantrendmanah.id",
      address: "Jl. Veteran No. 12, Pasuruan",
      joinDate: "2025-06-05",
      membershipStatus: "active",
      primaryDiscipline: "Busur Perpani",
      coachId: "coach-1",
      notes: "Atlet tim inti Busur Perpani 30m–70m, konsisten di rambahan akhir.",
    },
    {
      id: "ath-2",
      profileId: "user-member-2",
      memberCode: "PTM-2026-002",
      fullName: "Fajar Pratama",
      gender: "male",
      dateOfBirth: "2003-11-22",
      phone: "081210003002",
      email: "fajar@pesantrendmanah.id",
      address: "Kel. Bugul Lor, Kota Pasuruan",
      joinDate: "2025-07-19",
      membershipStatus: "active",
      primaryDiscipline: "Barebow Standart",
      coachId: "coach-1",
      notes: "Fokus kelas Barebow Standart target 10-ring.",
    },
    {
      id: "ath-3",
      profileId: "user-member-3",
      memberCode: "PTM-2026-003",
      fullName: "Alya Nabila",
      gender: "female",
      dateOfBirth: "2008-03-09",
      phone: "081210003003",
      email: "alya@pesantrendmanah.id",
      address: "Kec. Panggungrejo, Kota Pasuruan",
      joinDate: "2025-09-12",
      membershipStatus: "active",
      primaryDiscipline: "Barebow Tradisi",
      coachId: "coach-2",
      notes: "Naik dari kelas dasar ke kelas pengembangan Barebow Tradisi.",
    },
    {
      id: "ath-4",
      profileId: "user-member-4",
      memberCode: "PTM-2026-004",
      fullName: "Zaidan Al-Farizi",
      gender: "male",
      dateOfBirth: "2005-08-17",
      phone: "081210003004",
      email: "zaidan@pesantrendmanah.id",
      address: "Kota Pasuruan, Jawa Timur",
      joinDate: "2026-01-08",
      membershipStatus: "active",
      primaryDiscipline: "Horsebow",
      coachId: "coach-2",
      notes: "Aktif di sesi Latber akhir pekan.",
    },
  ];

  const coachAthletes = [
    { id: "ca-1", coachId: "coach-1", athleteId: "ath-1", isPrimary: true, status: "active" },
    { id: "ca-2", coachId: "coach-1", athleteId: "ath-2", isPrimary: true, status: "active" },
    { id: "ca-3", coachId: "coach-2", athleteId: "ath-3", isPrimary: true, status: "active" },
    { id: "ca-4", coachId: "coach-2", athleteId: "ath-4", isPrimary: true, status: "active" },
  ];

  const trainingSessions = [
    {
      id: "trn-1",
      title: "Latber Akhir Pekan",
      description: "Latihan bersama seluruh divisi dengan simulasi rambahan resmi.",
      sessionType: "latber",
      discipline: "Barebow Standart",
      sessionDate: "2026-12-19",
      startTime: "08:00",
      endTime: "11:00",
      location: "Lapangan PesanTrendManah Pasuruan",
      coachId: "coach-1",
      maxParticipants: 30,
      status: "scheduled",
      notes: "Wajib membawa pelindung lengan dan 6 anak panah.",
      participants: [
        { athleteId: "ath-1", attendanceStatus: "registered" },
        { athleteId: "ath-2", attendanceStatus: "registered" },
        { athleteId: "ath-3", attendanceStatus: "registered" },
      ],
    },
    {
      id: "trn-2",
      title: "Sesi Teknik & Akurasi",
      description: "Penguatan anchor point, follow-through, dan evaluasi form.",
      sessionType: "regular",
      discipline: "Busur Perpani",
      sessionDate: "2026-12-23",
      startTime: "16:00",
      endTime: "18:00",
      location: "Lapangan PesanTrendManah Pasuruan",
      coachId: "coach-1",
      maxParticipants: 16,
      status: "scheduled",
      notes: "Fokus jarak 18m dan 30m.",
      participants: [
        { athleteId: "ath-1", attendanceStatus: "present" },
        { athleteId: "ath-4", attendanceStatus: "registered" },
      ],
    },
    {
      id: "trn-3",
      title: "Simulasi Skoring Klub",
      description: "Simulasi scoring 5 rambahan untuk evaluasi peringkat akhir bulan.",
      sessionType: "assessment",
      discipline: "Horsebow",
      sessionDate: "2026-12-27",
      startTime: "08:00",
      endTime: "11:30",
      location: "Lapangan PesanTrendManah Pasuruan",
      coachId: "coach-2",
      maxParticipants: 20,
      status: "scheduled",
      notes: "Kuota hampir penuh, konfirmasi kehadiran H-1.",
      participants: [
        { athleteId: "ath-1", attendanceStatus: "registered" },
        { athleteId: "ath-2", attendanceStatus: "registered" },
        { athleteId: "ath-3", attendanceStatus: "registered" },
        { athleteId: "ath-4", attendanceStatus: "registered" },
      ],
    },
  ];

  const latberEvents = [
    {
      id: "lat-1",
      title: "Latber Akhir Pekan Desember",
      description: "Latihan bersama lintas divisi untuk mengukur konsistensi skor akhir tahun.",
      eventDate: "2026-12-19",
      startTime: "08:00",
      endTime: "11:30",
      location: "Lapangan Utama",
      discipline: "All",
      distanceMeters: 30,
      organizerCoachId: "coach-1",
      status: "upcoming",
      notes: "Terbuka untuk seluruh anggota aktif PesanTrendManah.",
      participants: [
        { athleteId: "ath-1", totalScore: 282, rank: 1 },
        { athleteId: "ath-2", totalScore: 276, rank: 2 },
        { athleteId: "ath-3", totalScore: 268, rank: 3 },
      ],
    },
  ];

  const competitions = [
    {
      id: "comp-1",
      title: "Piala PesanTrendManah Akhir Tahun 2026",
      slug: "piala-pesantrendmanah-2026",
      description: "Kejuaraan internal dan undangan antar klub Pasuruan Raya.",
      level: "internal",
      discipline: "Busur Perpani",
      startDate: "2026-12-28",
      endDate: "2026-12-29",
      registrationDeadline: "2026-12-24",
      location: "Jl. Veteran No. 9a, Kota Pasuruan",
      rulesSummary: "Kualifikasi 30m (5 rambahan x 3 panah) / 70m sesuai divisi.",
      status: "upcoming",
      participants: [
        {
          athleteId: "ath-1",
          categoryName: "Busur Perpani 30m",
          division: "Busur Perpani",
          distanceMeters: 30,
          targetNumber: "01A",
          finalScore: 282,
          xCount: 8,
          tenCount: 15,
          finalRank: 1,
          status: "confirmed",
        },
        {
          athleteId: "ath-2",
          categoryName: "Barebow Standart 30m",
          division: "Barebow Standart",
          distanceMeters: 30,
          targetNumber: "02A",
          finalScore: 276,
          xCount: 6,
          tenCount: 13,
          finalRank: 2,
          status: "confirmed",
        },
        {
          athleteId: "ath-3",
          categoryName: "Barebow Tradisi 30m",
          division: "Barebow Tradisi",
          distanceMeters: 30,
          targetNumber: "03A",
          finalScore: 268,
          xCount: 4,
          tenCount: 10,
          finalRank: 3,
          status: "confirmed",
        },
      ],
    },
  ];

  const scoringRules = [
    {
      id: "rule-perpatri-10",
      code: "PTM-PERPATRI-10",
      name: "Barebow Standart · 10 Ring PERPATRI (6 Panah x 5 Rambahan)",
      discipline: "Barebow Standart",
      targetFace: "Perpatri_10ring",
      distanceMeters: 30,
      arrowsPerEnd: 6,
      totalEnds: 5,
      scoreFormat: "x_10_to_1_m",
      xValue: 10,
      allowTargetTap: true,
      ringValues: ["X", "10", "9", "8", "7", "6", "5", "4", "3", "2", "1", "M"],
      competitionRuleNotes:
        "Target face resmi 10 Ring PERPATRI (Biru 1-2, Putih 3-4, Merah 5-6, Hitam 7-8, Kuning 9-10-X).",
      isActive: true,
    },
    {
      id: "rule-rec-30",
      code: "PTM-PERPANI-30M",
      name: "Busur Perpani · 30m (5 Rambahan x 3 Panah)",
      discipline: "Busur Perpani",
      targetFace: "WA_80cm_10ring",
      distanceMeters: 30,
      arrowsPerEnd: 3,
      totalEnds: 5,
      scoreFormat: "x_10_to_1_m",
      xValue: 10,
      allowTargetTap: true,
      ringValues: ["X", "10", "9", "8", "7", "6", "5", "4", "3", "2", "1", "M"],
      competitionRuleNotes:
        "Format sesi latihan cepat Busur Perpani (5 rambahan × 3 panah, maksimum 150 poin). X bernilai 10 poin.",
      isActive: true,
    },
    {
      id: "rule-rec-70",
      code: "PTM-PERPANI-70M",
      name: "Busur Perpani Outdoor 70m (WA 122cm)",
      discipline: "Busur Perpani",
      targetFace: "WA_122cm_10ring",
      distanceMeters: 70,
      arrowsPerEnd: 6,
      totalEnds: 6,
      scoreFormat: "x_10_to_1_m",
      xValue: 10,
      allowTargetTap: true,
      ringValues: ["X", "10", "9", "8", "7", "6", "5", "4", "3", "2", "1", "M"],
      competitionRuleNotes: "Standar kualifikasi Busur Perpani 70m (6 rambahan × 6 panah).",
      isActive: true,
    },
    {
      id: "rule-comp-50",
      code: "PTM-JEMP-30M",
      name: "Jemparingan · 30m (Target 10 Ring PERPATRI)",
      discipline: "Jemparingan",
      targetFace: "Perpatri_10ring",
      distanceMeters: 30,
      arrowsPerEnd: 6,
      totalEnds: 5,
      scoreFormat: "10_to_5_m",
      xValue: 10,
      allowTargetTap: true,
      ringValues: ["X", "10", "9", "8", "7", "6", "5", "M"],
      competitionRuleNotes: "Format latihan Jemparingan 6-ring (nilai 10–5, di luar ring 5 dihitung M).",
      isActive: true,
    },
    {
      id: "rule-std-30",
      code: "PTM-BBTRAD-30M",
      name: "Barebow Tradisi · 30m (10 Ring PERPATRI)",
      discipline: "Barebow Tradisi",
      targetFace: "Perpatri_10ring",
      distanceMeters: 30,
      arrowsPerEnd: 6,
      totalEnds: 5,
      scoreFormat: "x_10_to_1_m",
      xValue: 10,
      allowTargetTap: true,
      ringValues: ["X", "10", "9", "8", "7", "6", "5", "4", "3", "2", "1", "M"],
      competitionRuleNotes: "Kategori Barebow Tradisi pembinaan klub jarak 30m.",
      isActive: true,
    },
    {
      id: "rule-horse-30",
      code: "PTM-HORSE-30M",
      name: "Horsebow · 30m (10 Ring PERPATRI)",
      discipline: "Horsebow",
      targetFace: "Perpatri_10ring",
      distanceMeters: 30,
      arrowsPerEnd: 6,
      totalEnds: 5,
      scoreFormat: "x_10_to_1_m",
      xValue: 10,
      allowTargetTap: true,
      ringValues: ["X", "10", "9", "8", "7", "6", "5", "4", "3", "2", "1", "M"],
      competitionRuleNotes: "Aturan latihan & Latber Horsebow jarak 30 meter.",
      isActive: true,
    },
  ];

  // Sesi aktif sesuai layar Figma 03 · Sistem Skor Panahan (74 poin, Rambahan 03 menunggu panah ke-3)
  const activeRule = scoringRules.find((r) => r.id === "rule-rec-30");
  const liveComputed = recalculateScoringSession({
    ends: [
      {
        endNumber: 1,
        arrows: [
          { arrowNumber: 1, label: "9", inputMethod: "button" },
          { arrowNumber: 2, label: "8", inputMethod: "button" },
          { arrowNumber: 3, label: "10", inputMethod: "button" },
        ],
      },
      {
        endNumber: 2,
        arrows: [
          { arrowNumber: 1, label: "10", inputMethod: "button" },
          { arrowNumber: 2, label: "9", inputMethod: "button" },
          { arrowNumber: 3, label: "9", inputMethod: "button" },
        ],
      },
      {
        endNumber: 3,
        arrows: [
          { arrowNumber: 1, label: "9", inputMethod: "button" },
          { arrowNumber: 2, label: "10", inputMethod: "button" },
        ],
      },
    ],
    rule: activeRule,
  });

  const completedRuleRec70 = scoringRules.find((r) => r.id === "rule-rec-70");
  const completedRania = recalculateScoringSession({
    ends: [
      { endNumber: 1, arrows: [{ label: "10" }, { label: "9" }, { label: "9" }, { label: "10" }, { label: "X" }, { label: "9" }] },
      { endNumber: 2, arrows: [{ label: "10" }, { label: "10" }, { label: "9" }, { label: "9" }, { label: "8" }, { label: "10" }] },
      { endNumber: 3, arrows: [{ label: "X" }, { label: "9" }, { label: "9" }, { label: "10" }, { label: "9" }, { label: "10" }] },
      { endNumber: 4, arrows: [{ label: "10" }, { label: "10" }, { label: "9" }, { label: "10" }, { label: "9" }, { label: "9" }] },
      { endNumber: 5, arrows: [{ label: "9" }, { label: "9" }, { label: "10" }, { label: "10" }, { label: "9" }, { label: "10" }] },
    ],
    rule: completedRuleRec70,
  });

  const completedRuleComp50 = scoringRules.find((r) => r.id === "rule-comp-50");
  const completedFajar = recalculateScoringSession({
    ends: [
      { endNumber: 1, arrows: [{ label: "10" }, { label: "9" }, { label: "9" }, { label: "9" }, { label: "9" }, { label: "9" }] },
      { endNumber: 2, arrows: [{ label: "10" }, { label: "9" }, { label: "10" }, { label: "9" }, { label: "9" }, { label: "8" }] },
      { endNumber: 3, arrows: [{ label: "9" }, { label: "9" }, { label: "10" }, { label: "10" }, { label: "9" }, { label: "9" }] },
      { endNumber: 4, arrows: [{ label: "10" }, { label: "9" }, { label: "9" }, { label: "9" }, { label: "9" }, { label: "9" }] },
      { endNumber: 5, arrows: [{ label: "10" }, { label: "9" }, { label: "9" }, { label: "9" }, { label: "9" }, { label: "9" }] },
    ],
    rule: completedRuleComp50,
  });

  const completedRuleStd30 = scoringRules.find((r) => r.id === "rule-std-30");
  const completedAlya = recalculateScoringSession({
    ends: [
      { endNumber: 1, arrows: [{ label: "9" }, { label: "9" }, { label: "9" }, { label: "9" }, { label: "9" }, { label: "9" }] },
      { endNumber: 2, arrows: [{ label: "10" }, { label: "9" }, { label: "9" }, { label: "9" }, { label: "8" }, { label: "9" }] },
      { endNumber: 3, arrows: [{ label: "9" }, { label: "9" }, { label: "9" }, { label: "9" }, { label: "9" }, { label: "9" }] },
      { endNumber: 4, arrows: [{ label: "9" }, { label: "10" }, { label: "9" }, { label: "8" }, { label: "9" }, { label: "9" }] },
      { endNumber: 5, arrows: [{ label: "9" }, { label: "9" }, { label: "9" }, { label: "8" }, { label: "8" }, { label: "9" }] },
    ],
    rule: completedRuleStd30,
  });

  const scoringSessions = [
    {
      id: "ses-live-1",
      athleteId: "ath-1",
      recordedBy: "user-admin-1",
      coachId: "coach-1",
      scoringRuleId: activeRule.id,
      trainingSessionId: "trn-1",
      latberEventId: null,
      competitionId: null,
      activityType: "training",
      discipline: activeRule.discipline,
      distanceMeters: activeRule.distanceMeters,
      targetFace: activeRule.targetFace,
      arrowsPerEnd: activeRule.arrowsPerEnd,
      plannedEnds: activeRule.totalEnds,
      sessionDate: "2026-12-16",
      ...liveComputed,
      status: "in_progress",
      coachEvaluation: null,
      notes: "Catat anak panah ketiga pada rambahan 03. Gunakan Undo untuk mencoba nilai lain.",
      createdAt: "2026-12-16T10:45:00+07:00",
    },
    {
      id: "ses-hist-1",
      athleteId: "ath-1",
      recordedBy: "user-coach-1",
      coachId: "coach-1",
      scoringRuleId: completedRuleRec70.id,
      trainingSessionId: null,
      latberEventId: "lat-1",
      competitionId: "comp-1",
      activityType: "competition",
      discipline: "Busur Perpani",
      distanceMeters: 70,
      targetFace: completedRuleRec70.targetFace,
      arrowsPerEnd: completedRuleRec70.arrowsPerEnd,
      plannedEnds: completedRuleRec70.totalEnds,
      sessionDate: "2026-12-16",
      ...completedRania,
      status: "verified",
      coachEvaluation: "Grouping sangat rapat pada rambahan 4–5.",
      notes: "Sesi kualifikasi pekan ini.",
      createdAt: "2026-12-16T10:42:00+07:00",
    },
    {
      id: "ses-hist-2",
      athleteId: "ath-2",
      recordedBy: "user-coach-1",
      coachId: "coach-1",
      scoringRuleId: completedRuleComp50.id,
      trainingSessionId: null,
      latberEventId: "lat-1",
      competitionId: "comp-1",
      activityType: "competition",
      discipline: "Jemparingan",
      distanceMeters: 30,
      targetFace: completedRuleComp50.targetFace,
      arrowsPerEnd: completedRuleComp50.arrowsPerEnd,
      plannedEnds: completedRuleComp50.totalEnds,
      sessionDate: "2026-12-16",
      ...completedFajar,
      status: "verified",
      coachEvaluation: "Release stabil, perlu jaga konsistensi anchor saat angin samping.",
      notes: "Evaluasi Jemparingan 30m.",
      createdAt: "2026-12-16T10:31:00+07:00",
    },
    {
      id: "ses-hist-3",
      athleteId: "ath-3",
      recordedBy: "user-coach-2",
      coachId: "coach-2",
      scoringRuleId: completedRuleStd30.id,
      trainingSessionId: null,
      latberEventId: "lat-1",
      competitionId: "comp-1",
      activityType: "latber",
      discipline: "Barebow Tradisi",
      distanceMeters: 30,
      targetFace: completedRuleStd30.targetFace,
      arrowsPerEnd: completedRuleStd30.arrowsPerEnd,
      plannedEnds: completedRuleStd30.totalEnds,
      sessionDate: "2026-12-16",
      ...completedAlya,
      status: "verified",
      coachEvaluation: "Peningkatan stabilitas bahu dibanding pekan lalu.",
      notes: "Latihan rutin Barebow Tradisi.",
      createdAt: "2026-12-16T09:58:00+07:00",
    },
  ];

  const productCategories = [
    { id: "cat-busur", name: "Busur", slug: "busur", description: "Busur Recurve, Barebow, dan perlengkapan utama." },
    { id: "cat-panah", name: "Anak Panah", slug: "anak-panah", description: "Anak panah karbon dan latihan terkalibrasi." },
    { id: "cat-aksesori", name: "Aksesori", slug: "aksesori", description: "Quiver, arm guard, dan perlengkapan penunjang latihan." },
  ];

  const products = [
    {
      id: "prod-1",
      categoryId: "cat-busur",
      categoryLabel: "BUSUR",
      name: "Recurve Start 24",
      slug: "recurve-start-24",
      sku: "PTM-BOW-024",
      subtitle: "Kidal / Kanan · 20–24 lbs",
      description: "Busur recurve seimbang untuk atlet pemula hingga menengah dengan riser ringan dan tarikan halus.",
      priceIdr: 1450000,
      stockQuantity: 10,
      imageUrl: "/images/figma/product-recurve-start-24.png",
      isFeatured: true,
      isActive: true,
    },
    {
      id: "prod-2",
      categoryId: "cat-panah",
      categoryLabel: "ANAK PANAH",
      name: "Arrow Carbon 600",
      slug: "arrow-carbon-600",
      sku: "PTM-ARW-600",
      subtitle: "Spine 600 · Set 6",
      description: "Set 6 anak panah karbon spine 600 dengan kelurusan presisi untuk latihan jarak 30m–50m.",
      priceIdr: 780000,
      stockQuantity: 16,
      imageUrl: "/images/figma/product-arrow-carbon-600.png",
      isFeatured: true,
      isActive: true,
    },
    {
      id: "prod-3",
      categoryId: "cat-aksesori",
      categoryLabel: "AKSESORI",
      name: "Quiver Field Pro",
      slug: "quiver-field-pro",
      sku: "PTM-QVR-001",
      subtitle: "Hitam / Olive",
      description: "Quiver pinggang lapangan berbahan kanvas tahan cuaca dengan pembagi tabung anak panah.",
      priceIdr: 325000,
      stockQuantity: 2,
      imageUrl: "/images/figma/product-quiver-field-pro.png",
      isFeatured: true,
      isActive: true,
    },
    {
      id: "prod-4",
      categoryId: "cat-busur",
      categoryLabel: "BUSUR",
      name: "Barebow Core 25",
      slug: "barebow-core-25",
      sku: "PTM-BOW-025",
      subtitle: "Kanan · Riser 25 inci",
      description: "Riser CNC aluminium 25 inci khusus divisi Barebow dengan keseimbangan bobot bawah.",
      priceIdr: 1850000,
      stockQuantity: 7,
      imageUrl: "/images/figma/product-barebow-core-25.png",
      isFeatured: false,
      isActive: true,
    },
    {
      id: "prod-5",
      categoryId: "cat-panah",
      categoryLabel: "ANAK PANAH",
      name: "Arrow Practice 800",
      slug: "arrow-practice-800",
      sku: "PTM-ARW-800",
      subtitle: "Spine 800 · Set 6",
      description: "Anak panah latihan harian spine 800 dengan vane hijau terang agar mudah ditemukan di lapangan.",
      priceIdr: 420000,
      stockQuantity: 24,
      imageUrl: "/images/figma/product-arrow-practice-800.png",
      isFeatured: false,
      isActive: true,
    },
    {
      id: "prod-6",
      categoryId: "cat-aksesori",
      categoryLabel: "AKSESORI",
      name: "Arm Guard Flex",
      slug: "arm-guard-flex",
      sku: "PTM-ARM-001",
      subtitle: "Hitam · S / M / L",
      description: "Pelindung lengan ergonomis dengan ventilasi udara dan tali velcro yang nyaman dipakai lama.",
      priceIdr: 125000,
      stockQuantity: 18,
      imageUrl: "/images/figma/product-arm-guard-flex.png",
      isFeatured: false,
      isActive: true,
    },
  ];

  const clubContents = [
    {
      id: "cnt-1",
      contentType: "club_profile",
      title: "Tentang PesanTrendManah",
      slug: "tentang-pesantrendmanah",
      summary:
        "Klub panahan PesanTrendManah di Kota Pasuruan, Jawa Timur yang membina kategori Barebow Standart, Barebow Tradisi, Horsebow, Jemparingan, dan Busur Perpani.",
      body: "PesanTrendManah berlokasi di Jl. Veteran No. 9a, Kelurahan Bugul Lor, Kecamatan Panggungrejo, Kota Pasuruan, Jawa Timur 67129.",
      status: "published",
      publishedAt: "2026-12-01",
    },
    {
      id: "cnt-2",
      contentType: "vision_mission",
      title: "Visi & Misi Pembinaan Klub",
      slug: "visi-misi-klub",
      summary: "Membangun komunitas panahan berprestasi dan berkarakter di Kota Pasuruan.",
      body: "Visi & Misi klub PesanTrendManah Pasuruan.",
      status: "published",
      publishedAt: "2026-12-01",
    },
    {
      id: "cnt-5",
      contentType: "contact",
      title: "Sekretariat & Lapangan PesanTrendManah",
      slug: "kontak-lokasi",
      summary: "Jl. Veteran No. 9a, Kel. Bugul Lor, Kec. Panggungrejo, Kota Pasuruan, Jawa Timur 67129.",
      body: "Alamat: Jl. Veteran No. 9a, Kelurahan Bugul Lor, Kecamatan Panggungrejo, Kota Pasuruan, Jawa Timur 67129.",
      metadata: {
        whatsappNumber: "0895632343447",
        instagramUrl: "https://www.instagram.com/pesantrendmanah.klub?jplx=dzZnZnZ2OGNmdXdj",
        youtubeUrl: "https://youtube.com/@pesantrendmanah?si=sTFmTubt1buyY2CJ",
        tiktokUrl: "https://www.tiktok.com/@pesantrendmanah?_r=1&_t=ZS-9CSyrD712sG",
      },
      status: "published",
      publishedAt: "2026-12-01",
    },
  ];

  const membershipPackages = [
    {
      id: "pkg-pelajar",
      code: "PKG-PELAJAR",
      name: "Paket Pelajar / Pemula",
      tagline: "Program pembinaan dasar panahan untuk pelajar, santri, dan pemula.",
      priceLabel: "Konsultasi biaya via WhatsApp Admin",
      benefits: [
        "Latihan rutin terjadwal bersama pelatih klub",
        "Peminjaman perlengkapan busur dasar selama sesi latihan",
        "Akses skoring 10 Ring PERPATRI & pantauan grafik progres",
        "Konsultasi pemilihan busur sesuai kategori resmi",
      ],
      sortOrder: 1,
      isActive: true,
    },
    {
      id: "pkg-reguler",
      code: "PKG-REGULER",
      name: "Paket Reguler / Prestasi",
      tagline: "Keanggotaan penuh untuk pemanah umum yang ingin latihan rutin, Latber, dan kompetisi.",
      priceLabel: "Konsultasi biaya via WhatsApp Admin",
      benefits: [
        "Akses seluruh jadwal latihan rutin & kegiatan Latber klub",
        "Pendampingan intensif pelatih sesuai kategori busur pilihan",
        "Keikutsertaan kompetisi internal, seleksi, dan leaderboard klub",
        "Kartu ID Anggota PesanTrendManah & statistik performa lengkap",
      ],
      sortOrder: 2,
      isActive: true,
    },
  ];

  const membershipApplications = [];

  const clubGallery = [
    {
      id: "gal-1",
      title: "Sesi Latihan Lapangan Pasuruan",
      caption: "Pembinaan panahan PesanTrendManah di Kota Pasuruan, Jawa Timur.",
      imageUrl: "/images/figma/hero-archery.png",
      category: "Latihan",
      takenAt: "2026-12-14",
      status: "published",
    },
  ];

  const orders = [
    {
      id: "ord-1",
      orderNumber: "ORD-20261215-PTM001",
      userId: "user-member-1",
      customerName: "Rania Putri",
      customerPhone: "081210003001",
      customerEmail: "rania@pesantrendmanah.id",
      shippingAddress:
        "Ambil di Klub — Jl. Veteran No. 9a, Kel. Bugul Lor, Kec. Panggungrejo, Kota Pasuruan, Jawa Timur 67129",
      shippingNotes: "Ambil saat Latber Sabtu pagi",
      subtotalIdr: 780000,
      shippingCostIdr: 0,
      totalIdr: 780000,
      orderStatus: "completed",
      paymentStatus: "verified",
      paymentMethod: "bank_transfer_manual",
      items: [
        {
          productId: "prod-2",
          productName: "Arrow Carbon 600",
          unitPriceIdr: 780000,
          quantity: 1,
          lineTotalIdr: 780000,
        },
      ],
      createdAt: "2026-12-15T09:30:00+07:00",
    },
    {
      id: "ord-2",
      orderNumber: "ORD-20261216-PTM002",
      userId: "user-member-2",
      customerName: "Fajar Pratama",
      customerPhone: "081210003002",
      customerEmail: "fajar@pesantrendmanah.id",
      shippingAddress:
        "Ambil di Klub — Jl. Veteran No. 9a, Kel. Bugul Lor, Kec. Panggungrejo, Kota Pasuruan, Jawa Timur 67129",
      shippingNotes: "Konfirmasi transfer BCA a.n. Fajar Pratama",
      subtotalIdr: 325000,
      shippingCostIdr: 0,
      totalIdr: 325000,
      orderStatus: "awaiting_verification",
      paymentStatus: "pending_verification",
      paymentMethod: "bank_transfer_manual",
      items: [
        {
          productId: "prod-3",
          productName: "Quiver Field Pro",
          unitPriceIdr: 325000,
          quantity: 1,
          lineTotalIdr: 325000,
        },
      ],
      createdAt: "2026-12-16T09:15:00+07:00",
    },
  ];

  const carts = {};

  const activityLogs = [
    {
      id: "log-1",
      actorId: "user-coach-1",
      actorRole: ROLES.COACH,
      action: "SCORING_RECORDED",
      entityType: "scoring_session",
      entityId: "ses-hist-1",
      details: { athleteName: "Rania Putri", category: "Busur Perpani", result: "282 poin" },
      statusLabel: "Tercatat",
      statusTone: "green",
      createdAt: "2026-12-16T10:42:00+07:00",
    },
    {
      id: "log-2",
      actorId: "user-coach-1",
      actorRole: ROLES.COACH,
      action: "SCORING_RECORDED",
      entityType: "scoring_session",
      entityId: "ses-hist-2",
      details: { athleteName: "Fajar Pratama", category: "Jemparingan", result: "276 poin" },
      statusLabel: "Tercatat",
      statusTone: "green",
      createdAt: "2026-12-16T10:31:00+07:00",
    },
    {
      id: "log-3",
      actorId: "user-coach-2",
      actorRole: ROLES.COACH,
      action: "SCORING_RECORDED",
      entityType: "scoring_session",
      entityId: "ses-hist-3",
      details: { athleteName: "Alya Nabila", category: "Barebow Tradisi", result: "268 poin" },
      statusLabel: "Tercatat",
      statusTone: "green",
      createdAt: "2026-12-16T09:58:00+07:00",
    },
    {
      id: "log-4",
      actorId: "user-admin-1",
      actorRole: ROLES.SUPER_ADMIN,
      action: "LOW_STOCK_ALERT",
      entityType: "product",
      entityId: "prod-3",
      details: { athleteName: "Cek stok Quiver Field Pro", category: "Toko Klub", result: "2 tersisa" },
      statusLabel: "Stok rendah",
      statusTone: "red",
      createdAt: "2026-12-16T09:15:00+07:00",
    },
  ];

  // Data grafik performa mingguan sesuai Figma (Sen..Min, skala 200..300)
  const weeklyPerformanceBaseline = [
    { day: "Sen", avgScore: 235 },
    { day: "Sel", avgScore: 248 },
    { day: "Rab", avgScore: 244 },
    { day: "Kam", avgScore: 268 },
    { day: "Jum", avgScore: 261 },
    { day: "Sab", avgScore: 282 },
    { day: "Min", avgScore: 290 },
  ];

  return {
    users,
    superAdmins,
    coaches,
    athletes,
    coachAthletes,
    trainingSessions,
    latberEvents,
    competitions,
    scoringRules,
    scoringSessions,
    productCategories,
    products,
    clubContents,
    clubGallery,
    membershipPackages,
    membershipApplications,
    orders,
    carts,
    activityLogs,
    weeklyPerformanceBaseline,
  };
}

/**
 * Mengembalikan singleton store dummy in-memory di sisi server.
 */
export function getDummyStore() {
  if (!globalThis.__ptmDummyStore) {
    globalThis.__ptmDummyStore = createInitialDummyData();
  }
  return globalThis.__ptmDummyStore;
}

export function resetDummyStore() {
  globalThis.__ptmDummyStore = createInitialDummyData();
  return globalThis.__ptmDummyStore;
}
