import crypto from "node:crypto";
import { resolveClubContactSocial } from "@/lib/config/club";
import { PERMISSIONS, ROLES } from "@/lib/permissions/constants";
import { assertPermission } from "@/lib/permissions/guard";
import { getDummyStore } from "@/lib/store/dummy-store";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";

function mapPackageRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    tagline: row.tagline || "",
    priceLabel: row.price_label || "Konsultasi via WhatsApp Admin",
    benefits: Array.isArray(row.benefits) ? row.benefits : [],
    sortOrder: Number(row.sort_order ?? 0),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapApplicationRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    packageId: row.package_id || null,
    packageName: row.package_name,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    address: row.address,
    ageYears: Number(row.age_years ?? 0),
    dateOfBirth: row.date_of_birth || null,
    schoolOrigin: row.school_origin,
    gender: row.gender || null,
    preferredDiscipline: row.preferred_discipline,
    notes: row.notes || "",
    status: row.status,
    adminNotes: row.admin_notes || "",
    reviewedBy: row.reviewed_by || null,
    reviewedAt: row.reviewed_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listMembershipPackages(actor, { includeInactive = false } = {}) {
  if (!actor || !actor.isAuthenticated) {
    throw new Error("Autentikasi diperlukan untuk melihat paket pendaftaran.");
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("membership_packages")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (!includeInactive || actor.role !== ROLES.SUPER_ADMIN) {
      query = query.eq("is_active", true);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []).map(mapPackageRow);
  }

  const store = getDummyStore();
  return [...(store.membershipPackages || [])]
    .filter((pkg) => includeInactive && actor.role === ROLES.SUPER_ADMIN ? true : pkg.isActive)
    .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
}

export async function createMembershipPackage(actor, payload) {
  assertPermission(actor, PERMISSIONS.MEMBERSHIP_PACKAGES_MANAGE);

  const code =
    payload.code?.trim().toUpperCase() ||
    `PKG-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("membership_packages")
      .insert({
        code,
        name: payload.name,
        tagline: payload.tagline || "",
        price_label: payload.priceLabel || "Konsultasi via WhatsApp Admin",
        benefits: payload.benefits || [],
        sort_order: Number(payload.sortOrder ?? 1),
        is_active: payload.isActive ?? true,
        created_by: actor.userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapPackageRow(data);
  }

  const store = getDummyStore();
  if (!store.membershipPackages) store.membershipPackages = [];
  if (store.membershipPackages.some((p) => p.code.toUpperCase() === code)) {
    throw new Error("Kode paket sudah digunakan.");
  }

  const created = {
    id: `pkg-${crypto.randomUUID().slice(0, 8)}`,
    code,
    name: payload.name,
    tagline: payload.tagline || "",
    priceLabel: payload.priceLabel || "Konsultasi via WhatsApp Admin",
    benefits: payload.benefits || [],
    sortOrder: Number(payload.sortOrder ?? 1),
    isActive: payload.isActive ?? true,
  };
  store.membershipPackages.push(created);
  return created;
}

export async function updateMembershipPackage(actor, packageId, payload) {
  assertPermission(actor, PERMISSIONS.MEMBERSHIP_PACKAGES_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const patch = {};
    if (payload.code !== undefined && payload.code) patch.code = payload.code.trim().toUpperCase();
    if (payload.name !== undefined) patch.name = payload.name;
    if (payload.tagline !== undefined) patch.tagline = payload.tagline || "";
    if (payload.priceLabel !== undefined) patch.price_label = payload.priceLabel;
    if (payload.benefits !== undefined) patch.benefits = payload.benefits;
    if (payload.sortOrder !== undefined) patch.sort_order = Number(payload.sortOrder);
    if (payload.isActive !== undefined) patch.is_active = Boolean(payload.isActive);

    const { data, error } = await supabase
      .from("membership_packages")
      .update(patch)
      .eq("id", packageId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapPackageRow(data);
  }

  const store = getDummyStore();
  const pkg = (store.membershipPackages || []).find((p) => p.id === packageId);
  if (!pkg) throw new Error("Paket pendaftaran tidak ditemukan.");
  Object.assign(pkg, {
    ...(payload.code ? { code: payload.code.trim().toUpperCase() } : {}),
    ...(payload.name !== undefined ? { name: payload.name } : {}),
    ...(payload.tagline !== undefined ? { tagline: payload.tagline || "" } : {}),
    ...(payload.priceLabel !== undefined ? { priceLabel: payload.priceLabel } : {}),
    ...(payload.benefits !== undefined ? { benefits: payload.benefits } : {}),
    ...(payload.sortOrder !== undefined ? { sortOrder: Number(payload.sortOrder) } : {}),
    ...(payload.isActive !== undefined ? { isActive: Boolean(payload.isActive) } : {}),
  });
  return pkg;
}

export async function deleteMembershipPackage(actor, packageId) {
  assertPermission(actor, PERMISSIONS.MEMBERSHIP_PACKAGES_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("membership_packages")
      .delete()
      .eq("id", packageId);
    if (error) throw new Error(error.message);
    return { ok: true, id: packageId };
  }

  const store = getDummyStore();
  const before = (store.membershipPackages || []).length;
  store.membershipPackages = (store.membershipPackages || []).filter((p) => p.id !== packageId);
  if (store.membershipPackages.length === before) {
    throw new Error("Paket pendaftaran tidak ditemukan.");
  }
  return { ok: true, id: packageId };
}

export async function listMembershipApplications(actor) {
  if (!actor || !actor.isAuthenticated || !actor.userId) {
    throw new Error("Autentikasi diperlukan.");
  }

  const canVerifyAll = actor.role === ROLES.SUPER_ADMIN;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("membership_applications")
      .select("*")
      .order("created_at", { ascending: false });

    if (!canVerifyAll) {
      query = query.eq("user_id", actor.userId);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []).map(mapApplicationRow);
  }

  const store = getDummyStore();
  const apps = store.membershipApplications || [];
  return apps
    .filter((a) => canVerifyAll || a.userId === actor.userId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function submitMembershipApplication(actor, payload) {
  assertPermission(actor, PERMISSIONS.MEMBERSHIP_APPLY);

  if (actor.role !== ROLES.GUEST) {
    throw new Error("Akun Anda sudah memiliki status resmi di klub.");
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();

    const [{ data: pkg }, { data: existingPending }] = await Promise.all([
      supabase
        .from("membership_packages")
        .select("*")
        .eq("id", payload.packageId)
        .eq("is_active", true)
        .maybeSingle(),
      supabase
        .from("membership_applications")
        .select("id")
        .eq("user_id", actor.userId)
        .eq("status", "pending")
        .maybeSingle(),
    ]);

    if (!pkg) {
      throw new Error("Paket pendaftaran yang dipilih tidak ditemukan atau sudah nonaktif.");
    }

    if (existingPending) {
      throw new Error(
        "Pengajuan keanggotaan Anda sedang menunggu verifikasi Super Admin. Silakan hubungi Admin via WhatsApp untuk konfirmasi."
      );
    }

    const { data: created, error } = await supabase
      .from("membership_applications")
      .insert({
        user_id: actor.userId,
        package_id: pkg.id,
        package_name: pkg.name,
        full_name: payload.fullName,
        email: actor.email || "",
        phone: payload.phone,
        address: payload.address,
        age_years: Number(payload.ageYears),
        date_of_birth: payload.dateOfBirth || null,
        school_origin: payload.schoolOrigin,
        gender: payload.gender,
        preferred_discipline: payload.preferredDiscipline,
        notes: payload.notes || "",
        status: "pending",
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);

    await supabase.from("activity_logs").insert({
      actor_id: actor.userId,
      actor_role: actor.role,
      action: "MEMBERSHIP_APPLIED",
      entity_type: "membership_application",
      entity_id: created.id,
      details: {
        athleteName: payload.fullName,
        category: pkg.name,
        result: "Menunggu Verifikasi",
      },
      status_label: "Menunggu Verifikasi",
      status_tone: "yellow",
    });

    return mapApplicationRow(created);
  }

  const store = getDummyStore();
  if (!store.membershipApplications) store.membershipApplications = [];

  const pkg = (store.membershipPackages || []).find(
    (p) => p.id === payload.packageId && p.isActive
  );
  if (!pkg) {
    throw new Error("Paket pendaftaran yang dipilih tidak ditemukan atau sudah nonaktif.");
  }

  const hasPending = store.membershipApplications.some(
    (a) => a.userId === actor.userId && a.status === "pending"
  );
  if (hasPending) {
    throw new Error(
      "Pengajuan keanggotaan Anda sedang menunggu verifikasi Super Admin. Silakan hubungi Admin via WhatsApp."
    );
  }

  const created = {
    id: `app-${crypto.randomUUID().slice(0, 8)}`,
    userId: actor.userId,
    packageId: pkg.id,
    packageName: pkg.name,
    fullName: payload.fullName,
    email: actor.email || "",
    phone: payload.phone,
    address: payload.address,
    ageYears: Number(payload.ageYears),
    dateOfBirth: payload.dateOfBirth || null,
    schoolOrigin: payload.schoolOrigin,
    gender: payload.gender,
    preferredDiscipline: payload.preferredDiscipline,
    notes: payload.notes || "",
    status: "pending",
    adminNotes: "",
    reviewedBy: null,
    reviewedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  store.membershipApplications.unshift(created);
  store.activityLogs.unshift({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    actorId: actor.userId,
    actorRole: actor.role,
    action: "MEMBERSHIP_APPLIED",
    entityType: "membership_application",
    entityId: created.id,
    details: {
      athleteName: payload.fullName,
      category: pkg.name,
      result: "Menunggu Verifikasi",
    },
    statusLabel: "Menunggu Verifikasi",
    statusTone: "yellow",
    createdAt: new Date().toISOString(),
  });

  return created;
}

export async function reviewMembershipApplication(actor, applicationId, { decision, adminNotes = "", coachId = null }) {
  assertPermission(actor, PERMISSIONS.MEMBERSHIP_APPLICATIONS_VERIFY);

  if (isSupabaseConfigured()) {
    const admin = isSupabaseAdminConfigured()
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();

    const { data: app, error: fetchErr } = await admin
      .from("membership_applications")
      .select("*")
      .eq("id", applicationId)
      .maybeSingle();

    if (fetchErr || !app) {
      throw new Error("Data pengajuan keanggotaan tidak ditemukan.");
    }
    if (app.status !== "pending") {
      throw new Error("Pengajuan ini sudah pernah diproses sebelumnya.");
    }

    const nowIso = new Date().toISOString();

    if (decision === "approved") {
      // 1. Update profile menjadi member aktif (trigger membuat / menyinkronkan athlete_profiles)
      const { error: profErr } = await admin
        .from("profiles")
        .update({
          primary_role: ROLES.MEMBER,
          status: "active",
          full_name: app.full_name,
          phone: app.phone,
        })
        .eq("id", app.user_id);

      if (profErr) throw new Error(profErr.message);

      // 2. Lengkapi detail biodata atlet dari pengajuan (alamat, usia, asal sekolah, paket, busur)
      const { data: athRow, error: athErr } = await admin
        .from("athlete_profiles")
        .update({
          full_name: app.full_name,
          email: app.email,
          phone: app.phone,
          address: app.address,
          age_years: app.age_years,
          date_of_birth: app.date_of_birth || null,
          school_origin: app.school_origin,
          gender: app.gender || null,
          primary_discipline: app.preferred_discipline,
          registration_package_id: app.package_id || null,
          coach_id: coachId || null,
          membership_status: "active",
          notes: app.notes
            ? `Paket ${app.package_name} · Asal ${app.school_origin}. ${app.notes}`
            : `Paket ${app.package_name} · Asal ${app.school_origin}.`,
        })
        .eq("profile_id", app.user_id)
        .select("id")
        .maybeSingle();

      if (athErr) throw new Error(athErr.message);

      if (coachId && athRow?.id) {
        await admin.from("coach_athletes").upsert({
          coach_id: coachId,
          athlete_id: athRow.id,
          is_primary: true,
          status: "active",
          assigned_by: actor.userId,
        });
      }
    }

    const { data: updatedApp, error: upErr } = await admin
      .from("membership_applications")
      .update({
        status: decision,
        admin_notes: adminNotes || "",
        reviewed_by: actor.userId,
        reviewed_at: nowIso,
      })
      .eq("id", applicationId)
      .select("*")
      .single();

    if (upErr) throw new Error(upErr.message);

    await admin.from("activity_logs").insert({
      actor_id: actor.userId,
      actor_role: actor.role,
      action: decision === "approved" ? "MEMBERSHIP_APPROVED" : "MEMBERSHIP_REJECTED",
      entity_type: "membership_application",
      entity_id: applicationId,
      details: {
        athleteName: app.full_name,
        category: app.package_name,
        result: decision === "approved" ? "Resmi Jadi Anggota" : "Ditolak",
      },
      status_label: decision === "approved" ? "Disetujui" : "Ditolak",
      status_tone: decision === "approved" ? "green" : "red",
    });

    return mapApplicationRow(updatedApp);
  }

  const store = getDummyStore();
  const app = (store.membershipApplications || []).find((a) => a.id === applicationId);
  if (!app) throw new Error("Data pengajuan keanggotaan tidak ditemukan.");
  if (app.status !== "pending") {
    throw new Error("Pengajuan ini sudah pernah diproses sebelumnya.");
  }

  app.status = decision;
  app.adminNotes = adminNotes || "";
  app.reviewedBy = actor.userId;
  app.reviewedAt = new Date().toISOString();
  app.updatedAt = app.reviewedAt;

  if (decision === "approved") {
    const user = store.users.find((u) => u.id === app.userId);
    if (user) {
      user.primaryRole = ROLES.MEMBER;
      user.status = "active";
      user.fullName = app.fullName;
      user.phone = app.phone;
    }

    let ath = store.athletes.find((a) => a.profileId === app.userId);
    const memberNum = String(store.athletes.length + 1).padStart(3, "0");
    if (!ath) {
      ath = {
        id: `ath-${crypto.randomUUID().slice(0, 8)}`,
        profileId: app.userId,
        memberCode: `PTM-2026-${memberNum}`,
        joinDate: new Date().toISOString().slice(0, 10),
      };
      store.athletes.push(ath);
    }

    Object.assign(ath, {
      fullName: app.fullName,
      email: app.email,
      phone: app.phone,
      address: app.address,
      ageYears: app.ageYears,
      dateOfBirth: app.dateOfBirth || null,
      schoolOrigin: app.schoolOrigin,
      gender: app.gender,
      primaryDiscipline: app.preferredDiscipline,
      registrationPackageId: app.packageId || null,
      coachId: coachId || ath.coachId || null,
      membershipStatus: "active",
      notes: app.notes
        ? `Paket ${app.packageName} · Asal ${app.schoolOrigin}. ${app.notes}`
        : `Paket ${app.packageName} · Asal ${app.schoolOrigin}.`,
    });

    if (coachId) {
      store.coachAthletes.push({
        id: `ca-${crypto.randomUUID().slice(0, 8)}`,
        coachId,
        athleteId: ath.id,
        isPrimary: true,
        status: "active",
      });
    }
  }

  store.activityLogs.unshift({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    actorId: actor.userId,
    actorRole: actor.role,
    action: decision === "approved" ? "MEMBERSHIP_APPROVED" : "MEMBERSHIP_REJECTED",
    entityType: "membership_application",
    entityId: applicationId,
    details: {
      athleteName: app.fullName,
      category: app.packageName,
      result: decision === "approved" ? "Resmi Jadi Anggota" : "Ditolak",
    },
    statusLabel: decision === "approved" ? "Disetujui" : "Ditolak",
    statusTone: decision === "approved" ? "green" : "red",
    createdAt: new Date().toISOString(),
  });

  return app;
}

export async function getClubContactMeta() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("club_contents")
      .select("id, content_type, title, summary, body, metadata, status")
      .eq("content_type", "contact")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(1);

    const mapped = (data || []).map((c) => ({
      contentType: c.content_type,
      title: c.title,
      summary: c.summary,
      body: c.body,
      metadata: c.metadata || {},
    }));
    return resolveClubContactSocial(mapped);
  }

  const store = getDummyStore();
  return resolveClubContactSocial(
    (store.clubContents || []).filter((c) => c.status === "published")
  );
}
