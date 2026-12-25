import {
  AUTH_ENTRY_ROUTES,
  PERMISSIONS,
  PUBLIC_ROUTES,
  ROLE_HOME_ROUTES,
  ROLES,
  ROUTE_PERMISSION_RULES,
} from "./constants.js";
import { hasActorPermission, hasAnyActorPermission, hasPermission } from "./matrix.js";

export class AuthorizationError extends Error {
  /**
   * @param {string} message
   * @param {number} [status]
   * @param {string} [code]
   */
  constructor(message, status = 403, code = "FORBIDDEN") {
    super(message);
    this.name = "AuthorizationError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Menormalkan pathname agar perbandingan konsisten tanpa trailing slash berlebih.
 * @param {string} pathname
 * @returns {string}
 */
export function normalizePath(pathname) {
  if (!pathname || pathname === "/") return "/";
  return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

/**
 * Mengembalikan dashboard default sesuai role pengguna dan status autentikasi.
 * Pengunjung anonim diarahkan ke '/', sedangkan Tamu Terdaftar ke '/dashboard/guest'.
 * @param {string|null|undefined} role
 * @param {boolean} [isAuthenticated]
 * @returns {string}
 */
export function getDashboardPathForRole(role, isAuthenticated = false) {
  if (role === ROLES.GUEST && isAuthenticated) {
    return "/dashboard/guest";
  }
  return ROLE_HOME_ROUTES[role] || "/";
}

/**
 * Memeriksa apakah rute termasuk rute publik (Home, Login, Register).
 * @param {string} pathname
 * @returns {boolean}
 */
export function isPublicRoute(pathname) {
  const normalized = normalizePath(pathname);
  return PUBLIC_ROUTES.includes(normalized);
}

/**
 * Memeriksa apakah rute adalah titik masuk autentikasi (/login atau /register).
 * @param {string} pathname
 * @returns {boolean}
 */
export function isAuthEntryRoute(pathname) {
  const normalized = normalizePath(pathname);
  return AUTH_ENTRY_ROUTES.includes(normalized);
}

/**
 * Menentukan apakah pengguna dengan role dan status tertentu boleh mengakses sebuah URL rute.
 * @param {object} params
 * @param {string} params.role
 * @param {string} [params.status]
 * @param {boolean} [params.isAuthenticated]
 * @param {string} params.pathname
 * @returns {{ allowed: boolean, redirectTo: string|null, reason: string|null }}
 */
export function evaluateRouteAccess({ role, status = "active", isAuthenticated, pathname }) {
  const normalized = normalizePath(pathname);
  const effectiveRole = role || ROLES.GUEST;
  const effectiveAuth =
    typeof isAuthenticated === "boolean"
      ? isAuthenticated
      : effectiveRole !== ROLES.GUEST;

  // Rute Home publik selalu terbuka untuk semua role termasuk Guest
  if (normalized === "/") {
    return { allowed: true, redirectTo: null, reason: null };
  }

  // Pengguna aktif yang sudah login diarahkan keluar dari /login & /register ke dashboard rolenya
  if (isAuthEntryRoute(normalized)) {
    if (effectiveAuth && status === "active") {
      return {
        allowed: false,
        redirectTo: getDashboardPathForRole(effectiveRole, true),
        reason: "Sudah login",
      };
    }
    return { allowed: true, redirectTo: null, reason: null };
  }

  // Pengunjung belum login (anon) tidak boleh mengakses halaman internal apa pun
  if (!effectiveAuth) {
    return {
      allowed: false,
      redirectTo: `/login?redirectTo=${encodeURIComponent(normalized)}`,
      reason: "Autentikasi diperlukan",
    };
  }

  // Akun non-aktif/suspended diblokir dari semua modul internal
  if (status !== "active") {
    return {
      allowed: false,
      redirectTo: "/unauthorized?reason=account_inactive",
      reason: "Akun tidak aktif",
    };
  }

  if (normalized === "/unauthorized") {
    return { allowed: true, redirectTo: null, reason: null };
  }

  // /dashboard root -> arahkan ke dashboard role spesifik
  if (normalized === "/dashboard") {
    return {
      allowed: false,
      redirectTo: getDashboardPathForRole(effectiveRole, effectiveAuth),
      reason: "Arahkan ke dashboard role",
    };
  }

  const contextActor = {
    isAuthenticated: effectiveAuth,
    userId: effectiveAuth ? "route-check" : null,
    role: effectiveRole,
    status,
  };

  // Cocokkan rute spesifik dari ROUTE_PERMISSION_RULES
  const matchedRule = ROUTE_PERMISSION_RULES.find(
    (rule) => normalized === rule.prefix || normalized.startsWith(`${rule.prefix}/`)
  );

  if (matchedRule) {
    const allowed = hasAnyActorPermission(contextActor, matchedRule.anyOf);
    return {
      allowed,
      redirectTo: allowed ? null : "/unauthorized",
      reason: allowed ? null : "Role tidak memiliki izin akses halaman ini",
    };
  }

  // Rute dashboard lain yang belum terdaftar tetap memerlukan status login aktif
  if (normalized.startsWith("/dashboard")) {
    return {
      allowed: effectiveRole === ROLES.SUPER_ADMIN,
      redirectTo: effectiveRole === ROLES.SUPER_ADMIN ? null : "/unauthorized",
      reason: effectiveRole === ROLES.SUPER_ADMIN ? null : "Rute khusus Super Admin",
    };
  }

  return { allowed: true, redirectTo: null, reason: null };
}

function isActorAuthenticated(actor) {
  if (!actor || !actor.userId) return false;
  if (typeof actor.isAuthenticated === "boolean") return actor.isAuthenticated;
  return actor.role !== ROLES.GUEST;
}

/**
 * Memastikan aktor aktif dan memiliki permission yang diminta.
 * @param {object|null} actor
 * @param {string} permission
 * @returns {object}
 */
export function assertPermission(actor, permission) {
  if (!isActorAuthenticated(actor)) {
    throw new AuthorizationError("Silakan login terlebih dahulu.", 401, "UNAUTHENTICATED");
  }
  if (actor.status && actor.status !== "active") {
    throw new AuthorizationError("Akun Anda sedang nonaktif atau ditangguhkan.", 403, "ACCOUNT_INACTIVE");
  }
  if (!hasActorPermission(actor, permission)) {
    throw new AuthorizationError("Anda tidak memiliki izin untuk aksi ini.", 403, "FORBIDDEN");
  }
  return actor;
}

/**
 * Validasi kepemilikan data profil atlet.
 * - Super Admin: semua atlet
 * - Coach: hanya atlet dalam kewenangannya (assignedAthleteIds atau coachId cocok)
 * - Member: hanya profil miliknya sendiri (profile_id === actor.userId)
 * - Guest: tidak pernah boleh
 * @param {object} params
 * @param {object|null} params.actor
 * @param {object} params.athleteProfile
 * @param {string[]} [params.assignedAthleteIds]
 * @param {'read'|'write'} [params.mode]
 * @returns {boolean}
 */
export function canAccessAthleteRecord({
  actor,
  athleteProfile,
  assignedAthleteIds = [],
  mode = "read",
}) {
  if (!isActorAuthenticated(actor) || actor.status !== "active" || actor.role === ROLES.GUEST) {
    return false;
  }
  if (!athleteProfile) return false;

  if (actor.role === ROLES.SUPER_ADMIN) return true;

  const isOwnRecord =
    (athleteProfile.profile_id && athleteProfile.profile_id === actor.userId) ||
    (actor.athleteId && athleteProfile.id === actor.athleteId);

  if (actor.role === ROLES.MEMBER) {
    return isOwnRecord;
  }

  if (actor.role === ROLES.COACH) {
    if (isOwnRecord) return true;
    const isAssigned =
      assignedAthleteIds.includes(athleteProfile.id) ||
      (actor.coachId && athleteProfile.coach_id === actor.coachId);
    if (!isAssigned) return false;
    return mode === "read"
      ? hasPermission(actor.role, PERMISSIONS.MEMBERS_READ_ASSIGNED)
      : hasPermission(actor.role, PERMISSIONS.MEMBERS_UPDATE_ASSIGNED);
  }

  return false;
}

/**
 * Validasi kepemilikan dan ruang lingkup sesi scoring panahan.
 * @param {object} params
 * @param {object|null} params.actor
 * @param {object} params.session
 * @param {string[]} [params.assignedAthleteIds]
 * @param {'read'|'write'|'evaluate'} [params.mode]
 * @returns {boolean}
 */
export function canAccessScoringSession({
  actor,
  session,
  assignedAthleteIds = [],
  mode = "read",
}) {
  if (!isActorAuthenticated(actor) || actor.status !== "active") return false;
  if (!session) return false;

  if (actor.role === ROLES.SUPER_ADMIN) return true;

  const isOwnAthleteSession = Boolean(actor.athleteId && session.athlete_id === actor.athleteId);
  const isRecorder = session.recorded_by === actor.userId;

  if (actor.role === ROLES.MEMBER) {
    if (mode === "evaluate") return false;
    const isRecorderFallback = session.athlete_id == null && isRecorder;
    if (!isOwnAthleteSession && !isRecorderFallback) return false;
    if (mode === "write") {
      return session.status === "in_progress";
    }
    return true;
  }

  if (actor.role === ROLES.GUEST && actor.isAuthenticated && actor.userId) {
    if (mode === "evaluate") return false;
    // Tamu Terdaftar hanya boleh mengakses sesi uji coba pribadinya (tanpa athlete_id klub)
    if (session.athlete_id != null || session.competition_id != null || !isRecorder) {
      return false;
    }
    if (mode === "write") {
      return session.status === "in_progress";
    }
    return true;
  }

  if (actor.role === ROLES.COACH) {
    const isAssignedAthlete =
      assignedAthleteIds.includes(session.athlete_id) ||
      (actor.coachId && session.coach_id === actor.coachId);
    if (mode === "read") {
      return (
        isAssignedAthlete ||
        isRecorder ||
        isOwnAthleteSession ||
        Boolean(session.competition_id)
      );
    }
    return isAssignedAthlete || isRecorder || isOwnAthleteSession;
  }

  return false;
}

/**
 * Memastikan Pelatih tidak bisa melihat/mengelola akun Super Admin atau mengubah role sistem.
 * @param {object} params
 * @param {object|null} params.actor
 * @param {object} params.targetProfile
 * @returns {boolean}
 */
export function canManageUserTarget({ actor, targetProfile }) {
  if (!actor || actor.status !== "active") return false;
  if (!targetProfile) return false;
  if (actor.role === ROLES.SUPER_ADMIN) return true;
  // Role selain Super Admin tidak boleh mengubah atau menghapus akun mana pun di manajemen pengguna,
  // dan mutasi profil atlet oleh Pelatih tetap dilarang bila target adalah Super Admin.
  if (targetProfile.primary_role === ROLES.SUPER_ADMIN) return false;
  return false;
}

/**
 * Validasi kepemilikan pesanan toko e-commerce.
 * - Super Admin: seluruh pesanan & verifikasi pembayaran
 * - Member / Coach: hanya pesanan milik pribadi
 * - Guest: tidak pernah boleh
 * @param {object} params
 * @param {object|null} params.actor
 * @param {object} params.order
 * @param {'read'|'manage_status'} [params.mode]
 * @returns {boolean}
 */
export function canAccessOrder({ actor, order, mode = "read" }) {
  if (!isActorAuthenticated(actor) || actor.status !== "active") {
    return false;
  }
  if (!order) return false;

  if (actor.role === ROLES.SUPER_ADMIN) return true;
  if (mode === "manage_status") return false;

  return order.user_id === actor.userId;
}
