import crypto from "node:crypto";
import { PERMISSIONS, ROLES } from "@/lib/permissions/constants";
import { assertPermission, canAccessAthleteRecord } from "@/lib/permissions/guard";
import { getDummyStore, hashPasswordLocal } from "@/lib/store/dummy-store";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { mapAthleteRow, mapCoachRow, mapProfileRow, mapSuperAdminRow } from "@/lib/supabase/mappers";

function getRoleTableName(role) {
  if (role === ROLES.SUPER_ADMIN) return "super_admin_profiles";
  if (role === ROLES.COACH) return "coach_profiles";
  if (role === ROLES.MEMBER) return "athlete_profiles";
  return null;
}

function attachDummyRoleMeta(store, safeUser) {
  const roleTable = getRoleTableName(safeUser.primaryRole);
  let roleCode = null;
  if (safeUser.primaryRole === ROLES.SUPER_ADMIN) {
    roleCode =
      (store.superAdmins || []).find((a) => a.profileId === safeUser.id)?.adminCode || null;
  } else if (safeUser.primaryRole === ROLES.COACH) {
    roleCode = (store.coaches || []).find((c) => c.profileId === safeUser.id)?.coachCode || null;
  } else if (safeUser.primaryRole === ROLES.MEMBER) {
    roleCode =
      (store.athletes || []).find((a) => a.profileId === safeUser.id)?.memberCode || null;
  }
  return { ...safeUser, roleTable, roleCode };
}

function syncDummyRoleTables(store, user) {
  if (!store.superAdmins) store.superAdmins = [];

  if (user.primaryRole === ROLES.SUPER_ADMIN) {
    let adminRec = store.superAdmins.find((a) => a.profileId === user.id);
    if (!adminRec) {
      const num = String(store.superAdmins.length + 1).padStart(3, "0");
      adminRec = {
        id: `adm-${crypto.randomUUID().slice(0, 8)}`,
        profileId: user.id,
        adminCode: `ADM-${num}`,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone || null,
        avatarUrl: user.avatarUrl || null,
        positionTitle: "Administrator Utama",
        status: user.status,
        joinedAt: new Date().toISOString().slice(0, 10),
      };
      store.superAdmins.push(adminRec);
    } else {
      Object.assign(adminRec, {
        fullName: user.fullName,
        email: user.email,
        phone: user.phone || null,
        avatarUrl: user.avatarUrl || adminRec.avatarUrl,
        status: user.status,
      });
    }

    // Hapus profil role lain bila belum punya riwayat aktivitas
    store.athletes = store.athletes.filter(
      (ath) =>
        ath.profileId !== user.id ||
        store.scoringSessions.some((s) => s.athleteId === ath.id) ||
        store.trainingSessions.some((t) => t.participants.some((p) => p.athleteId === ath.id)) ||
        store.competitions.some((c) => c.participants.some((p) => p.athleteId === ath.id))
    );

    store.coaches.forEach((c) => {
      if (c.profileId === user.id) c.status = "inactive";
    });
    return;
  }

  // Bukan super_admin -> hapus dari superAdmins
  store.superAdmins = store.superAdmins.filter((a) => a.profileId !== user.id);

  if (user.primaryRole === ROLES.COACH) {
    let coachRec = store.coaches.find((c) => c.profileId === user.id);
    if (!coachRec) {
      const coachNum = String(store.coaches.length + 1).padStart(3, "0");
      coachRec = {
        id: `coach-${crypto.randomUUID().slice(0, 8)}`,
        profileId: user.id,
        coachCode: `PLT-${coachNum}`,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone || null,
        specialization: "Barebow Standart",
        certificationLevel: "Pelatih Klub",
        experienceYears: 1,
        bio: "",
        status: user.status === "active" ? "active" : "inactive",
        joinedAt: new Date().toISOString().slice(0, 10),
      };
      store.coaches.push(coachRec);
    } else {
      Object.assign(coachRec, {
        fullName: user.fullName,
        email: user.email,
        phone: user.phone || null,
        status: user.status === "active" ? "active" : "inactive",
      });
    }

    store.athletes = store.athletes.filter(
      (ath) =>
        ath.profileId !== user.id ||
        store.scoringSessions.some((s) => s.athleteId === ath.id) ||
        store.trainingSessions.some((t) => t.participants.some((p) => p.athleteId === ath.id)) ||
        store.competitions.some((c) => c.participants.some((p) => p.athleteId === ath.id))
    );
    return;
  }

  if (user.primaryRole === ROLES.GUEST) {
    store.coaches.forEach((c) => {
      if (c.profileId === user.id) c.status = "inactive";
    });
    store.athletes = store.athletes.filter(
      (ath) =>
        ath.profileId !== user.id ||
        store.scoringSessions.some((s) => s.athleteId === ath.id) ||
        store.trainingSessions.some((t) => t.participants.some((p) => p.athleteId === ath.id)) ||
        store.competitions.some((c) => c.participants.some((p) => p.athleteId === ath.id))
    );
    return;
  }

  if (user.primaryRole === ROLES.MEMBER) {
    store.coaches.forEach((c) => {
      if (c.profileId === user.id) c.status = "inactive";
    });

    let athRec = store.athletes.find((a) => a.profileId === user.id);
    if (!athRec) {
      const memberNum = String(store.athletes.length + 1).padStart(3, "0");
      athRec = {
        id: `ath-${crypto.randomUUID().slice(0, 8)}`,
        profileId: user.id,
        memberCode: `PTM-2026-${memberNum}`,
        fullName: user.fullName,
        gender: null,
        dateOfBirth: null,
        phone: user.phone || null,
        email: user.email,
        address: null,
        joinDate: new Date().toISOString().slice(0, 10),
        membershipStatus: user.status,
        primaryDiscipline: "Barebow Standart",
        coachId: "coach-1",
        notes: "",
      };
      store.athletes.push(athRec);
    } else {
      Object.assign(athRec, {
        fullName: user.fullName,
        email: user.email,
        phone: user.phone || null,
        membershipStatus:
          athRec.membershipStatus === "alumni" ? "alumni" : user.status,
      });
    }
  }
}

export async function listSuperAdminsForAdmin(actor) {
  assertPermission(actor, PERMISSIONS.USERS_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("super_admin_profiles")
      .select("*, profile:profiles(full_name, email, phone, avatar_url)")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(mapSuperAdminRow);
  }

  const store = getDummyStore();
  return [...(store.superAdmins || [])];
}

export async function getAssignedAthleteIdsForCoach(coachId) {
  if (!coachId) return [];

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const [{ data: pivot }, { data: direct }] = await Promise.all([
      supabase
        .from("coach_athletes")
        .select("athlete_id")
        .eq("coach_id", coachId)
        .eq("status", "active"),
      supabase.from("athlete_profiles").select("id").eq("coach_id", coachId),
    ]);
    return Array.from(
      new Set([
        ...(pivot || []).map((r) => r.athlete_id),
        ...(direct || []).map((r) => r.id),
      ])
    );
  }

  const store = getDummyStore();
  const fromPivot = store.coachAthletes
    .filter((ca) => ca.coachId === coachId && ca.status === "active")
    .map((ca) => ca.athleteId);
  const fromDirect = store.athletes
    .filter((a) => a.coachId === coachId)
    .map((a) => a.id);
  return Array.from(new Set([...fromPivot, ...fromDirect]));
}

export async function listUsersForAdmin(actor, { search = "", role = "", status = "" } = {}) {
  assertPermission(actor, PERMISSIONS.USERS_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("profiles")
      .select("id, email, full_name, phone, avatar_url, primary_role, status, created_at")
      .order("created_at", { ascending: false });

    if (role) query = query.eq("primary_role", role);
    if (status) query = query.eq("status", status);
    const [
      { data, error },
      { data: adminRows },
      { data: coachRows },
      { data: athleteRows },
    ] = await Promise.all([
      query,
      supabase.from("super_admin_profiles").select("profile_id, admin_code"),
      supabase.from("coach_profiles").select("profile_id, coach_code"),
      supabase.from("athlete_profiles").select("profile_id, member_code"),
    ]);
    if (error) throw new Error(error.message);

    const adminMap = new Map((adminRows || []).map((r) => [r.profile_id, r.admin_code]));
    const coachMap = new Map((coachRows || []).map((r) => [r.profile_id, r.coach_code]));
    const athleteMap = new Map((athleteRows || []).map((r) => [r.profile_id, r.member_code]));

    const q = search.trim().toLowerCase();
    return (data || [])
      .map((row) => {
        const base = mapProfileRow(row);
        const roleTable = getRoleTableName(base.primaryRole);
        const roleCode =
          base.primaryRole === ROLES.SUPER_ADMIN
            ? adminMap.get(base.id) || null
            : base.primaryRole === ROLES.COACH
            ? coachMap.get(base.id) || null
            : athleteMap.get(base.id) || null;
        return { ...base, roleTable, roleCode };
      })
      .filter(
        (u) => !q || u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
      );
  }

  const store = getDummyStore();
  const q = search.trim().toLowerCase();

  return store.users
    .filter((u) => {
      if (q && !u.fullName.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      if (role && u.primaryRole !== role) return false;
      if (status && u.status !== status) return false;
      return true;
    })
    .map(({ passwordHash: _ignored, ...safeUser }) => attachDummyRoleMeta(store, safeUser));
}

export async function createUserByAdmin(actor, payload) {
  assertPermission(actor, PERMISSIONS.USERS_MANAGE);
  const cleanEmail = payload.email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    if (!isSupabaseAdminConfigured()) {
      throw new Error(
        "SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY belum diisi di .env.local untuk membuat user baru dari panel admin."
      );
    }
    const admin = createSupabaseAdminClient();
    const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
      email: cleanEmail,
      password: payload.password || "PesanTrend2026!",
      email_confirm: true,
      app_metadata: {
        initial_role: payload.primaryRole,
      },
      user_metadata: {
        full_name: payload.fullName.trim(),
        phone: payload.phone || null,
      },
    });
    if (authErr || !createdAuth?.user) {
      throw new Error(authErr?.message || "Gagal membuat akun di Supabase Auth.");
    }

    const userId = createdAuth.user.id;
    // Update profiles memicu trigger trg_profiles_sync_role_tables agar tabel role spesifik
    // (super_admin_profiles / coach_profiles / athlete_profiles) + user_roles tersinkron otomatis.
    const { data: profile, error: profErr } = await admin
      .from("profiles")
      .update({
        full_name: payload.fullName.trim(),
        primary_role: payload.primaryRole,
        status: payload.status || "active",
        phone: payload.phone || null,
      })
      .eq("id", userId)
      .select("*")
      .single();
    if (profErr) throw new Error(profErr.message);

    let roleCode = null;
    if (payload.primaryRole === ROLES.SUPER_ADMIN) {
      const { data: row } = await admin
        .from("super_admin_profiles")
        .select("admin_code")
        .eq("profile_id", userId)
        .maybeSingle();
      roleCode = row?.admin_code || null;
    } else if (payload.primaryRole === ROLES.COACH) {
      const { data: row } = await admin
        .from("coach_profiles")
        .select("coach_code")
        .eq("profile_id", userId)
        .maybeSingle();
      roleCode = row?.coach_code || null;
    } else {
      const { data: row } = await admin
        .from("athlete_profiles")
        .select("member_code")
        .eq("profile_id", userId)
        .maybeSingle();
      roleCode = row?.member_code || null;
    }

    return {
      ...mapProfileRow(profile),
      roleTable: getRoleTableName(payload.primaryRole),
      roleCode,
    };
  }

  const store = getDummyStore();
  if (store.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    throw new Error("Email sudah terdaftar pada pengguna lain.");
  }

  const newUser = {
    id: `user-${crypto.randomUUID().slice(0, 8)}`,
    email: cleanEmail,
    fullName: payload.fullName.trim(),
    phone: payload.phone || null,
    avatarUrl: null,
    primaryRole: payload.primaryRole,
    status: payload.status || "active",
    passwordHash: hashPasswordLocal(payload.password || "PesanTrend2026!"),
    createdAt: new Date().toISOString(),
  };

  store.users.push(newUser);
  syncDummyRoleTables(store, newUser);

  store.activityLogs.unshift({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    actorId: actor.userId,
    actorRole: actor.role,
    action: "USER_CREATED",
    entityType: "user",
    entityId: newUser.id,
    details: { athleteName: newUser.fullName, category: "Manajemen Pengguna", result: newUser.primaryRole },
    statusLabel: "Aktif",
    statusTone: "green",
    createdAt: new Date().toISOString(),
  });

  const { passwordHash: _ignored, ...safeUser } = newUser;
  return attachDummyRoleMeta(store, safeUser);
}

export async function updateUserByAdmin(actor, userId, updates) {
  assertPermission(actor, PERMISSIONS.USERS_MANAGE);

  if (isSupabaseConfigured()) {
    const dbClient = createSupabaseAdminClient() || (await createSupabaseServerClient());
    const patch = {};
    if (updates.fullName) patch.full_name = updates.fullName.trim();
    if (updates.phone !== undefined) patch.phone = updates.phone;
    if (updates.primaryRole) patch.primary_role = updates.primaryRole;
    if (updates.status) patch.status = updates.status;

    const { data: updated, error } = await dbClient
      .from("profiles")
      .update(patch)
      .eq("id", userId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    let roleCode = null;
    if (updated.primary_role === ROLES.SUPER_ADMIN) {
      const { data: row } = await dbClient
        .from("super_admin_profiles")
        .select("admin_code")
        .eq("profile_id", userId)
        .maybeSingle();
      roleCode = row?.admin_code || null;
    } else if (updated.primary_role === ROLES.COACH) {
      const { data: row } = await dbClient
        .from("coach_profiles")
        .select("coach_code")
        .eq("profile_id", userId)
        .maybeSingle();
      roleCode = row?.coach_code || null;
    } else {
      const { data: row } = await dbClient
        .from("athlete_profiles")
        .select("member_code")
        .eq("profile_id", userId)
        .maybeSingle();
      roleCode = row?.member_code || null;
    }

    return {
      ...mapProfileRow(updated),
      roleTable: getRoleTableName(updated.primary_role),
      roleCode,
    };
  }

  const store = getDummyStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) throw new Error("Pengguna tidak ditemukan.");

  if (updates.fullName) user.fullName = updates.fullName.trim();
  if (updates.phone !== undefined) user.phone = updates.phone;
  if (updates.primaryRole) user.primaryRole = updates.primaryRole;
  if (updates.status) user.status = updates.status;

  syncDummyRoleTables(store, user);

  store.activityLogs.unshift({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    actorId: actor.userId,
    actorRole: actor.role,
    action: "USER_UPDATED",
    entityType: "user",
    entityId: user.id,
    details: { athleteName: user.fullName, category: "Manajemen Pengguna", result: user.status },
    statusLabel: user.status === "active" ? "Aktif" : "Nonaktif",
    statusTone: user.status === "active" ? "green" : "red",
    createdAt: new Date().toISOString(),
  });

  const { passwordHash: _ignored, ...safeUser } = user;
  return attachDummyRoleMeta(store, safeUser);
}

export async function listAthletesForActor(actor, { search = "", discipline = "", status = "" } = {}) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("athlete_profiles")
      .select("*, coach:coach_profiles(id, profile:profiles(full_name))")
      .order("created_at", { ascending: false });

    if (discipline) query = query.eq("primary_discipline", discipline);
    if (status) query = query.eq("membership_status", status);

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const q = search.trim().toLowerCase();
    return (data || [])
      .map(mapAthleteRow)
      .filter(
        (ath) =>
          !q ||
          ath.fullName.toLowerCase().includes(q) ||
          ath.memberCode.toLowerCase().includes(q)
      );
  }

  const store = getDummyStore();
  const assignedIds =
    actor.role === ROLES.COACH ? await getAssignedAthleteIdsForCoach(actor.coachId) : [];
  const q = search.trim().toLowerCase();

  return store.athletes
    .filter((ath) => {
      const allowed = canAccessAthleteRecord({
        actor,
        athleteProfile: { ...ath, profile_id: ath.profileId, coach_id: ath.coachId },
        assignedAthleteIds: assignedIds,
        mode: "read",
      });
      if (!allowed) return false;
      if (
        q &&
        !ath.fullName.toLowerCase().includes(q) &&
        !ath.memberCode.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (discipline && ath.primaryDiscipline !== discipline) return false;
      if (status && ath.membershipStatus !== status) return false;
      return true;
    })
    .map((ath) => {
      const coach = store.coaches.find((c) => c.id === ath.coachId);
      return {
        ...ath,
        coachName: coach?.fullName || "Belum ditentukan",
      };
    });
}

export async function getAthleteDetailForActor(actor, athleteId) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: ath } = await supabase
      .from("athlete_profiles")
      .select("*, coach:coach_profiles(id, profile:profiles(full_name))")
      .eq("id", athleteId)
      .maybeSingle();

    if (!ath) return null;

    const assignedIds =
      actor.role === ROLES.COACH ? await getAssignedAthleteIdsForCoach(actor.coachId) : [];

    const allowed = canAccessAthleteRecord({
      actor,
      athleteProfile: ath,
      assignedAthleteIds: assignedIds,
      mode: "read",
    });
    if (!allowed) return { forbidden: true };

    const [{ data: sessions }, { data: trainings }, { data: comps }] = await Promise.all([
      supabase
        .from("scoring_sessions")
        .select("*")
        .eq("athlete_id", athleteId)
        .order("created_at", { ascending: false }),
      supabase
        .from("training_participants")
        .select("training_session:training_sessions(*)")
        .eq("athlete_id", athleteId),
      supabase
        .from("competition_participants")
        .select("*, competition:competitions(id, title, start_date)")
        .eq("athlete_id", athleteId),
    ]);

    return {
      athlete: mapAthleteRow(ath),
      scoringHistory: (sessions || []).map((s) => ({
        id: s.id,
        discipline: s.discipline,
        distanceMeters: s.distance_meters,
        sessionDate: s.session_date,
        averageArrow: Number(s.average_arrow),
        totalScore: Number(s.total_score),
        status: s.status,
      })),
      trainingHistory: (trainings || []).map((t) => t.training_session).filter(Boolean),
      competitionHistory: (comps || []).map((c) => ({
        competitionId: c.competition?.id,
        title: c.competition?.title,
        startDate: c.competition?.start_date,
        finalScore: c.final_score,
        finalRank: c.final_rank,
      })),
    };
  }

  const store = getDummyStore();
  const ath = store.athletes.find((a) => a.id === athleteId);
  if (!ath) return null;

  const assignedIds =
    actor.role === ROLES.COACH ? await getAssignedAthleteIdsForCoach(actor.coachId) : [];

  const allowed = canAccessAthleteRecord({
    actor,
    athleteProfile: { ...ath, profile_id: ath.profileId, coach_id: ath.coachId },
    assignedAthleteIds: assignedIds,
    mode: "read",
  });
  if (!allowed) return { forbidden: true };

  const coach = store.coaches.find((c) => c.id === ath.coachId);
  const scoringHistory = store.scoringSessions
    .filter((s) => s.athleteId === ath.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const trainingHistory = store.trainingSessions.filter((t) =>
    t.participants.some((p) => p.athleteId === ath.id)
  );

  const competitionHistory = store.competitions
    .map((c) => {
      const entry = c.participants.find((p) => p.athleteId === ath.id);
      if (!entry) return null;
      return { competitionId: c.id, title: c.title, startDate: c.startDate, ...entry };
    })
    .filter(Boolean);

  return {
    athlete: { ...ath, coachName: coach?.fullName || "Belum ditentukan" },
    scoringHistory,
    trainingHistory,
    competitionHistory,
  };
}

export async function createAthleteForActor(actor, payload) {
  assertPermission(actor, PERMISSIONS.MEMBERS_CREATE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const resolvedCoachId =
      actor.role === ROLES.COACH
        ? actor.coachId || payload.coachId || null
        : payload.coachId || null;

    const { data: created, error } = await supabase
      .from("athlete_profiles")
      .insert({
        member_code: payload.memberCode,
        full_name: payload.fullName,
        gender: payload.gender || null,
        date_of_birth: payload.dateOfBirth || null,
        phone: payload.phone || null,
        email: payload.email || null,
        address: payload.address || null,
        age_years: payload.ageYears ? Number(payload.ageYears) : null,
        school_origin: payload.schoolOrigin || null,
        join_date: payload.joinDate || new Date().toISOString().slice(0, 10),
        membership_status: payload.membershipStatus || "active",
        primary_discipline: payload.primaryDiscipline || "Barebow Standart",
        coach_id: resolvedCoachId,
        notes: payload.notes || "",
      })
      .select("*, coach:coach_profiles(id, profile:profiles(full_name))")
      .single();

    if (error) throw new Error(error.message);

    if (resolvedCoachId) {
      await supabase.from("coach_athletes").upsert({
        coach_id: resolvedCoachId,
        athlete_id: created.id,
        is_primary: true,
        status: "active",
        assigned_by: actor.userId,
      });
    }

    return mapAthleteRow(created);
  }

  const store = getDummyStore();
  if (store.athletes.some((a) => a.memberCode === payload.memberCode)) {
    throw new Error("Member ID sudah digunakan.");
  }

  const newAth = {
    id: `ath-${crypto.randomUUID().slice(0, 8)}`,
    profileId: null,
    memberCode: payload.memberCode,
    fullName: payload.fullName,
    gender: payload.gender || null,
    dateOfBirth: payload.dateOfBirth || null,
    phone: payload.phone || null,
    email: payload.email || null,
    address: payload.address || null,
    ageYears: payload.ageYears ? Number(payload.ageYears) : null,
    schoolOrigin: payload.schoolOrigin || null,
    joinDate: payload.joinDate || new Date().toISOString().slice(0, 10),
    membershipStatus: payload.membershipStatus || "active",
    primaryDiscipline: payload.primaryDiscipline || "Barebow Standart",
    coachId:
      actor.role === ROLES.COACH
        ? actor.coachId || payload.coachId || "coach-1"
        : payload.coachId || null,
    notes: payload.notes || "",
  };

  store.athletes.push(newAth);
  if (newAth.coachId) {
    store.coachAthletes.push({
      id: `ca-${crypto.randomUUID().slice(0, 8)}`,
      coachId: newAth.coachId,
      athleteId: newAth.id,
      isPrimary: true,
      status: "active",
    });
  }

  store.activityLogs.unshift({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    actorId: actor.userId,
    actorRole: actor.role,
    action: "ATHLETE_CREATED",
    entityType: "athlete_profile",
    entityId: newAth.id,
    details: { athleteName: newAth.fullName, category: newAth.primaryDiscipline, result: newAth.memberCode },
    statusLabel: "Tercatat",
    statusTone: "green",
    createdAt: new Date().toISOString(),
  });

  return newAth;
}

export async function updateAthleteForActor(actor, athleteId, payload) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: ath } = await supabase
      .from("athlete_profiles")
      .select("*")
      .eq("id", athleteId)
      .maybeSingle();
    if (!ath) throw new Error("Data atlet tidak ditemukan.");

    const assignedIds =
      actor.role === ROLES.COACH ? await getAssignedAthleteIdsForCoach(actor.coachId) : [];
    const allowed = canAccessAthleteRecord({
      actor,
      athleteProfile: ath,
      assignedAthleteIds: assignedIds,
      mode: "write",
    });
    if (!allowed) throw new Error("Anda tidak berwenang mengubah profil atlet ini.");

    const patch =
      actor.role === ROLES.MEMBER
        ? {
            full_name: payload.fullName ?? ath.full_name,
            phone: payload.phone !== undefined ? payload.phone || null : ath.phone,
            address: payload.address !== undefined ? payload.address || null : ath.address,
            date_of_birth:
              payload.dateOfBirth !== undefined ? payload.dateOfBirth || null : ath.date_of_birth,
            age_years:
              payload.ageYears !== undefined ? payload.ageYears || null : ath.age_years,
            school_origin:
              payload.schoolOrigin !== undefined
                ? payload.schoolOrigin || null
                : ath.school_origin,
            gender: payload.gender !== undefined ? payload.gender || null : ath.gender,
            primary_discipline: payload.primaryDiscipline ?? ath.primary_discipline,
          }
        : {
            full_name: payload.fullName ?? ath.full_name,
            gender: payload.gender !== undefined ? payload.gender || null : ath.gender,
            date_of_birth:
              payload.dateOfBirth !== undefined ? payload.dateOfBirth || null : ath.date_of_birth,
            age_years:
              payload.ageYears !== undefined ? payload.ageYears || null : ath.age_years,
            school_origin:
              payload.schoolOrigin !== undefined
                ? payload.schoolOrigin || null
                : ath.school_origin,
            phone: payload.phone !== undefined ? payload.phone || null : ath.phone,
            email: payload.email !== undefined ? payload.email || null : ath.email,
            address: payload.address !== undefined ? payload.address || null : ath.address,
            membership_status: payload.membershipStatus ?? ath.membership_status,
            primary_discipline: payload.primaryDiscipline ?? ath.primary_discipline,
            coach_id: payload.coachId !== undefined ? payload.coachId || null : ath.coach_id,
            notes: payload.notes !== undefined ? payload.notes || null : ath.notes,
          };

    const { data: updated, error } = await supabase
      .from("athlete_profiles")
      .update(patch)
      .eq("id", athleteId)
      .select("*, coach:coach_profiles(id, profile:profiles(full_name))")
      .single();
    if (error) throw new Error(error.message);
    return mapAthleteRow(updated);
  }

  const store = getDummyStore();
  const ath = store.athletes.find((a) => a.id === athleteId);
  if (!ath) throw new Error("Data atlet tidak ditemukan.");

  const assignedIds =
    actor.role === ROLES.COACH ? await getAssignedAthleteIdsForCoach(actor.coachId) : [];
  const allowed = canAccessAthleteRecord({
    actor,
    athleteProfile: { ...ath, profile_id: ath.profileId, coach_id: ath.coachId },
    assignedAthleteIds: assignedIds,
    mode: "write",
  });
  if (!allowed) throw new Error("Anda tidak berwenang mengubah profil atlet ini.");

  if (actor.role === ROLES.MEMBER) {
    if (payload.fullName) ath.fullName = payload.fullName;
    if (payload.phone !== undefined) ath.phone = payload.phone;
    if (payload.address !== undefined) ath.address = payload.address;
    if (payload.dateOfBirth !== undefined) ath.dateOfBirth = payload.dateOfBirth;
    if (payload.ageYears !== undefined) ath.ageYears = payload.ageYears;
    if (payload.schoolOrigin !== undefined) ath.schoolOrigin = payload.schoolOrigin;
    if (payload.gender !== undefined) ath.gender = payload.gender;
    if (payload.primaryDiscipline) ath.primaryDiscipline = payload.primaryDiscipline;
    return ath;
  }

  Object.assign(ath, {
    fullName: payload.fullName ?? ath.fullName,
    gender: payload.gender ?? ath.gender,
    dateOfBirth: payload.dateOfBirth ?? ath.dateOfBirth,
    ageYears: payload.ageYears ?? ath.ageYears,
    schoolOrigin: payload.schoolOrigin ?? ath.schoolOrigin,
    phone: payload.phone ?? ath.phone,
    email: payload.email ?? ath.email,
    address: payload.address ?? ath.address,
    membershipStatus: payload.membershipStatus ?? ath.membershipStatus,
    primaryDiscipline: payload.primaryDiscipline ?? ath.primaryDiscipline,
    coachId: payload.coachId !== undefined ? payload.coachId : ath.coachId,
    notes: payload.notes ?? ath.notes,
  });

  return ath;
}

export async function deleteAthleteByAdmin(actor, athleteId) {
  assertPermission(actor, PERMISSIONS.MEMBERS_DELETE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("athlete_profiles")
      .delete()
      .eq("id", athleteId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapAthleteRow(data);
  }

  const store = getDummyStore();
  const idx = store.athletes.findIndex((a) => a.id === athleteId);
  if (idx === -1) throw new Error("Data atlet tidak ditemukan.");
  const [removed] = store.athletes.splice(idx, 1);
  return removed;
}

export async function listCoachesForActor(actor) {
  if (actor.role !== ROLES.SUPER_ADMIN) {
    assertPermission(actor, PERMISSIONS.COACHES_READ_OWN);
    if (!actor.coachId) {
      return [];
    }
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("coach_profiles")
      .select("*, profile:profiles(full_name, email, phone)")
      .order("created_at", { ascending: false });
    if (actor.role !== ROLES.SUPER_ADMIN) {
      query = query.eq("id", actor.coachId);
    }
    const { data: coachesData, error } = await query;
    if (error) throw new Error(error.message);

    const results = [];
    for (const row of coachesData || []) {
      const assignedIds = await getAssignedAthleteIdsForCoach(row.id);
      const [{ data: athRows }, { count: sessionsCount }] = await Promise.all([
        assignedIds.length > 0
          ? supabase.from("athlete_profiles").select("*").in("id", assignedIds)
          : Promise.resolve({ data: [] }),
        supabase
          .from("training_sessions")
          .select("id", { count: "exact", head: true })
          .eq("coach_id", row.id),
      ]);
      results.push({
        ...mapCoachRow(row),
        athleteCount: (athRows || []).length,
        athletes: (athRows || []).map(mapAthleteRow),
        sessionsCount: sessionsCount || 0,
      });
    }
    return results;
  }

  const store = getDummyStore();
  const list = [];
  for (const coach of store.coaches) {
    if (actor.role !== ROLES.SUPER_ADMIN && coach.id !== actor.coachId) continue;
    const assignedIds = await getAssignedAthleteIdsForCoach(coach.id);
    const athletes = store.athletes.filter((a) => assignedIds.includes(a.id));
    const sessionsCount = store.trainingSessions.filter((t) => t.coachId === coach.id).length;
    list.push({
      ...coach,
      athleteCount: athletes.length,
      athletes,
      sessionsCount,
    });
  }
  return list;
}

export async function createCoachByAdmin(actor, payload) {
  assertPermission(actor, PERMISSIONS.COACHES_MANAGE);

  if (isSupabaseConfigured()) {
    if (!isSupabaseAdminConfigured()) {
      throw new Error(
        "SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY belum diisi di .env.local untuk membuat akun pelatih."
      );
    }
    const admin = createSupabaseAdminClient();
    const { data: authCreated, error: authErr } = await admin.auth.admin.createUser({
      email: payload.email.trim().toLowerCase(),
      password: payload.password || "PesanTrend2026!",
      email_confirm: true,
      app_metadata: {
        initial_role: ROLES.COACH,
      },
      user_metadata: {
        full_name: payload.fullName.trim(),
        phone: payload.phone || null,
      },
    });
    if (authErr || !authCreated?.user) {
      throw new Error(authErr?.message || "Gagal membuat akun pelatih.");
    }

    const userId = authCreated.user.id;
    await admin
      .from("profiles")
      .update({
        primary_role: ROLES.COACH,
        full_name: payload.fullName.trim(),
        phone: payload.phone || null,
      })
      .eq("id", userId);

    const { data: createdCoach, error: coachErr } = await admin
      .from("coach_profiles")
      .upsert(
        {
          profile_id: userId,
          coach_code: payload.coachCode,
          full_name: payload.fullName.trim(),
          email: payload.email.trim().toLowerCase(),
          phone: payload.phone || null,
          specialization: payload.specialization || "Barebow Standart",
          certification_level: payload.certificationLevel || "Pelatih Klub",
          experience_years: Number(payload.experienceYears || 0),
          bio: payload.bio || "",
          status: payload.status || "active",
        },
        { onConflict: "profile_id" }
      )
      .select("*, profile:profiles(full_name, email, phone)")
      .single();

    if (coachErr) throw new Error(coachErr.message);
    return mapCoachRow(createdCoach);
  }

  const store = getDummyStore();
  const userId = `user-coach-${crypto.randomUUID().slice(0, 8)}`;
  const coachId = `coach-${crypto.randomUUID().slice(0, 8)}`;

  store.users.push({
    id: userId,
    email: payload.email.trim().toLowerCase(),
    fullName: payload.fullName.trim(),
    phone: payload.phone || null,
    avatarUrl: null,
    primaryRole: ROLES.COACH,
    status: "active",
    passwordHash: hashPasswordLocal("PesanTrend2026!"),
    createdAt: new Date().toISOString(),
  });

  const newCoach = {
    id: coachId,
    profileId: userId,
    coachCode: payload.coachCode,
    fullName: payload.fullName.trim(),
    email: payload.email.trim().toLowerCase(),
    phone: payload.phone || null,
    specialization: payload.specialization || "Barebow Standart",
    certificationLevel: payload.certificationLevel || "Pelatih Klub",
    experienceYears: Number(payload.experienceYears || 0),
    bio: payload.bio || "",
    status: payload.status || "active",
    joinedAt: new Date().toISOString().slice(0, 10),
  };

  store.coaches.push(newCoach);
  return newCoach;
}

export async function updateCoachByAdmin(actor, coachId, payload) {
  assertPermission(actor, PERMISSIONS.COACHES_MANAGE);

  if (isSupabaseConfigured()) {
    const dbClient = createSupabaseAdminClient() || (await createSupabaseServerClient());
    const coachPatch = {};
    if (payload.fullName) coachPatch.full_name = payload.fullName.trim();
    if (payload.phone !== undefined) coachPatch.phone = payload.phone;
    if (payload.specialization !== undefined) coachPatch.specialization = payload.specialization;
    if (payload.certificationLevel !== undefined)
      coachPatch.certification_level = payload.certificationLevel;
    if (payload.experienceYears !== undefined)
      coachPatch.experience_years = Number(payload.experienceYears);
    if (payload.bio !== undefined) coachPatch.bio = payload.bio;
    if (payload.status !== undefined) coachPatch.status = payload.status;

    const { data, error } = await dbClient
      .from("coach_profiles")
      .update(coachPatch)
      .eq("id", coachId)
      .select("*, profile:profiles(full_name, email, phone)")
      .single();
    if (error) throw new Error(error.message);

    if (data?.profile_id && (payload.fullName || payload.phone !== undefined)) {
      const profileSync = {};
      if (payload.fullName) profileSync.full_name = payload.fullName.trim();
      if (payload.phone !== undefined) profileSync.phone = payload.phone;
      await dbClient.from("profiles").update(profileSync).eq("id", data.profile_id);
    }

    return mapCoachRow(data);
  }

  const store = getDummyStore();
  const coach = store.coaches.find((c) => c.id === coachId);
  if (!coach) throw new Error("Pelatih tidak ditemukan.");

  Object.assign(coach, {
    fullName: payload.fullName ?? coach.fullName,
    phone: payload.phone ?? coach.phone,
    specialization: payload.specialization ?? coach.specialization,
    certificationLevel: payload.certificationLevel ?? coach.certificationLevel,
    experienceYears:
      payload.experienceYears !== undefined
        ? Number(payload.experienceYears)
        : coach.experienceYears,
    bio: payload.bio ?? coach.bio,
    status: payload.status ?? coach.status,
  });

  return coach;
}
