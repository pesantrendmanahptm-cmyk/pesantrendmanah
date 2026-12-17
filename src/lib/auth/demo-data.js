import { ROLES } from "../permissions/constants.js";

export const DEV_DEMO_COOKIE_NAME = "ptm_dev_demo_actor";

/**
 * Aktor demo khusus mode development saat Supabase belum dikonfigurasi.
 * Tidak menyimpan password dan tidak aktif di production.
 */
export const DEV_DEMO_ACTORS = Object.freeze({
  [ROLES.SUPER_ADMIN]: {
    userId: "demo-admin-001",
    email: "admin.demo@pesantrendmanah.local",
    fullName: "Ustadz Ahmad Fauzi (Demo Super Admin)",
    role: ROLES.SUPER_ADMIN,
    status: "active",
    athleteId: null,
    coachId: null,
    isDemo: true,
  },
  [ROLES.COACH]: {
    userId: "demo-coach-001",
    email: "pelatih.demo@pesantrendmanah.local",
    fullName: "Coach Rizky Pratama (Demo Pelatih)",
    role: ROLES.COACH,
    status: "active",
    athleteId: null,
    coachId: "demo-coach-profile-001",
    isDemo: true,
  },
  [ROLES.MEMBER]: {
    userId: "demo-member-001",
    email: "atlet.demo@pesantrendmanah.local",
    fullName: "Zaidan Al-Farizi (Demo Anggota)",
    role: ROLES.MEMBER,
    status: "active",
    athleteId: "demo-athlete-profile-001",
    coachId: null,
    isDemo: true,
  },
});

/**
 * Mengambil aktor demo dari cookie development jika valid.
 * @param {string|undefined|null} cookieValue
 */
export function resolveDevDemoActor(cookieValue) {
  if (!cookieValue) return null;
  return DEV_DEMO_ACTORS[cookieValue] || null;
}
