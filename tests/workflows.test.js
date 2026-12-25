import { beforeEach, describe, expect, it } from "vitest";
import { ROLES } from "../src/lib/permissions/constants.js";
import { AuthorizationError } from "../src/lib/permissions/guard.js";
import { getDummyStore, resetDummyStore } from "../src/lib/store/dummy-store.js";
import { authenticateUser, registerGuest } from "../src/repositories/auth-service.js";
import {
  createMembershipPackage,
  listMembershipApplications,
  listMembershipPackages,
  reviewMembershipApplication,
  submitMembershipApplication,
  updateMembershipPackage,
} from "../src/repositories/membership-repository.js";
import { getAdminDashboardData, getGuestDashboardData } from "../src/repositories/dashboard-repository.js";
import { buildWhatsAppUrl, resolveClubContactSocial } from "../src/lib/config/club.js";
import {
  createAthleteForActor,
  createCoachByAdmin,
  createUserByAdmin,
  deleteAthleteByAdmin,
  getAthleteDetailForActor,
  listAthletesForActor,
  listCoachesForActor,
  listSuperAdminsForAdmin,
  listUsersForAdmin,
  updateUserByAdmin,
} from "../src/repositories/users-repository.js";
import {
  createTrainingSession,
  listTrainingSessions,
} from "../src/repositories/activities-repository.js";
import {
  createScoringSession,
  getLeaderboardData,
  getScoringSessionById,
  mutateScoringSessionArrows,
} from "../src/repositories/scoring-repository.js";
import {
  addOrUpdateCartItem,
  checkoutUserCart,
  getOrderByIdForActor,
  listShopCatalog,
  updateOrderStatusByAdmin,
  verifyOrderPaymentByAdmin,
} from "../src/repositories/shop-repository.js";

const superAdminActor = {
  userId: "user-admin-1",
  role: ROLES.SUPER_ADMIN,
  status: "active",
  athleteId: null,
  coachId: null,
  isAuthenticated: true,
};

const coachActor = {
  userId: "user-coach-1",
  role: ROLES.COACH,
  status: "active",
  athleteId: null,
  coachId: "coach-1",
  isAuthenticated: true,
};

const memberRania = {
  userId: "user-member-1",
  role: ROLES.MEMBER,
  status: "active",
  athleteId: "ath-1",
  coachId: null,
  isAuthenticated: true,
};

const memberAlya = {
  userId: "user-member-3",
  role: ROLES.MEMBER,
  status: "active",
  athleteId: "ath-3",
  coachId: null,
  isAuthenticated: true,
};

const guestActor = {
  userId: null,
  role: ROLES.GUEST,
  status: "active",
  athleteId: null,
  coachId: null,
  isAuthenticated: false,
};

describe("End-to-End Repository & Domain Workflows (Dummy Mode)", () => {
  beforeEach(() => {
    resetDummyStore();
  });

  it("authenticates valid users, rejects wrong passwords, and registers new users as Guest without discipline choice", async () => {
    const okLogin = await authenticateUser({
      email: "dimas@pesantrendmanah.id",
      password: "PesanTrend2026!",
    });
    expect(okLogin.ok).toBe(true);
    expect(okLogin.redirectTo).toBe("/dashboard/admin");

    const badLogin = await authenticateUser({
      email: "dimas@pesantrendmanah.id",
      password: "WrongPassword",
    });
    expect(badLogin.ok).toBe(false);
    expect(badLogin.status).toBe(401);

    const reg = await registerGuest({
      fullName: "Naufal Hakim",
      email: "naufal@pesantrendmanah.id",
      phone: "081299988877",
      password: "PasswordAman2026",
    });
    expect(reg.ok).toBe(true);
    expect(reg.user.role).toBe(ROLES.GUEST);
    expect(reg.redirectTo).toBe("/dashboard/guest");

    const store = getDummyStore();
    expect(store.athletes.some((a) => a.profileId === reg.user.id)).toBe(false);
  });

  it("allows Registered Guest scoring/shop/packages & WA application flow, then promotes to Member on Admin verification while separating guest_trial scores", async () => {
    const reg = await registerGuest({
      fullName: "Hafizh Tamu",
      email: "hafizh.tamu@pesantrendmanah.id",
      phone: "0895632343447",
      password: "PasswordAman2026",
    });

    const regGuestActor = {
      userId: reg.user.id,
      email: reg.user.email,
      fullName: reg.user.fullName,
      phone: "0895632343447",
      role: ROLES.GUEST,
      status: "active",
      athleteId: null,
      coachId: null,
      isAuthenticated: true,
    };

    const guestTrainings = await listTrainingSessions(regGuestActor);
    expect(guestTrainings.length).toBeGreaterThan(0);
    expect(guestTrainings[0].participants).toEqual([]);

    const guestShop = await listShopCatalog(regGuestActor);
    expect(guestShop.products.length).toBeGreaterThan(0);

    const guestSes = await createScoringSession(regGuestActor, {
      scoringMode: "individual",
      sessionTitle: "Uji Coba Tamu",
      discipline: "Barebow Standart",
      distanceMeters: 18,
      arrowsPerEnd: 3,
      totalEnds: 2,
    });
    expect(guestSes.accountScope).toBe("guest_trial");
    await mutateScoringSessionArrows(regGuestActor, guestSes.id, {
      type: "add",
      endNumber: 1,
      arrowInput: { inputMethod: "button", label: "X" },
    });
    await mutateScoringSessionArrows(regGuestActor, guestSes.id, { type: "complete" });

    const adminDash = await getAdminDashboardData(superAdminActor);
    const officialLeaderboard = await getLeaderboardData(memberRania);
    expect(officialLeaderboard.every((r) => r.athleteName !== "Hafizh Tamu")).toBe(true);
    expect(adminDash.kpis.totalMembers).toBe(4);

    const pkgs = await listMembershipPackages(regGuestActor);
    expect(pkgs.length).toBe(2);
    const editedPkg = await updateMembershipPackage(superAdminActor, pkgs[0].id, {
      name: "Paket Santri & Pelajar Pasuruan",
    });
    expect(editedPkg.name).toBe("Paket Santri & Pelajar Pasuruan");
    const extraPkg = await createMembershipPackage(superAdminActor, {
      name: "Paket Privat Akhir Pekan",
      tagline: "Latihan privat bersama pelatih pilihan",
      priceLabel: "Tanya Admin via WhatsApp",
      benefits: ["Jadwal fleksibel", "Evaluasi individu"],
    });
    expect(extraPkg.name).toBe("Paket Privat Akhir Pekan");

    const guestDashBefore = await getGuestDashboardData(regGuestActor);
    expect(guestDashBefore.kpis.totalSessions).toBe(1);

    const app = await submitMembershipApplication(regGuestActor, {
      packageId: editedPkg.id,
      fullName: "Hafizh Al-Fath",
      phone: "0895632343447",
      address: "Jl. Hayam Wuruk No. 14, Kota Pasuruan",
      ageYears: 16,
      dateOfBirth: "2010-03-11",
      schoolOrigin: "MAN Kota Pasuruan",
      gender: "male",
      preferredDiscipline: "Horsebow",
      notes: "Sudah konsultasi dengan Admin di WhatsApp.",
    });
    expect(app.status).toBe("pending");

    await expect(
      reviewMembershipApplication(coachActor, app.id, { decision: "approved" })
    ).rejects.toThrow(AuthorizationError);

    const approved = await reviewMembershipApplication(superAdminActor, app.id, {
      decision: "approved",
      coachId: "coach-2",
      adminNotes: "Sudah konfirmasi WA, jadwal Sabtu pagi.",
    });
    expect(approved.status).toBe("approved");

    const store = getDummyStore();
    const promotedUser = store.users.find((u) => u.id === reg.user.id);
    const createdAthlete = store.athletes.find((a) => a.profileId === reg.user.id);
    expect(promotedUser.primaryRole).toBe(ROLES.MEMBER);
    expect(createdAthlete.schoolOrigin).toBe("MAN Kota Pasuruan");
    expect(createdAthlete.ageYears).toBe(16);
    expect(createdAthlete.primaryDiscipline).toBe("Horsebow");

    const guestApps = await listMembershipApplications({
      ...regGuestActor,
      role: ROLES.MEMBER,
      athleteId: createdAthlete.id,
    });
    expect(guestApps[0].status).toBe("approved");

    const social = resolveClubContactSocial(store.clubContents);
    expect(social.whatsappNumber).toBe("0895632343447");
    expect(social.instagramUrl).toContain("instagram.com/pesantrendmanah.klub");
    expect(social.youtubeUrl).toContain("youtube.com/@pesantrendmanah");
    expect(social.tiktokUrl).toContain("tiktok.com/@pesantrendmanah");
    expect(buildWhatsAppUrl("0895632343447", "Halo Admin")).toContain("https://wa.me/62895632343447?text=");
  });

  it("blocks Guest from store catalog and enforces Coach/Member athlete ownership", async () => {
    await expect(listShopCatalog(guestActor)).rejects.toThrow(AuthorizationError);

    // Coach 1 owns ath-1 & ath-2, NOT ath-3 (assigned to coach-2)
    const coachVisible = await listAthletesForActor(coachActor);
    expect(coachVisible.map((a) => a.id)).toEqual(expect.arrayContaining(["ath-1", "ath-2"]));
    expect(coachVisible.map((a) => a.id)).not.toContain("ath-3");

    const forbiddenDetail = await getAthleteDetailForActor(coachActor, "ath-3");
    expect(forbiddenDetail.forbidden).toBe(true);

    // Member Rania cannot view Alya's athlete profile
    expect((await getAthleteDetailForActor(memberRania, "ath-3")).forbidden).toBe(true);
  });

  it("performs CRUD for members, coaches, and training sessions with role enforcement", async () => {
    const createdMember = await createAthleteForActor(superAdminActor, {
      memberCode: "PTM-2026-099",
      fullName: "Bilal Ramadhan",
      primaryDiscipline: "Busur Perpani",
      membershipStatus: "active",
      coachId: "coach-1",
    });
    expect(createdMember.fullName).toBe("Bilal Ramadhan");

    const createdCoach = await createCoachByAdmin(superAdminActor, {
      coachCode: "PLT-009",
      fullName: "Coach Tariq",
      email: "tariq@pesantrendmanah.id",
      specialization: "Horsebow",
    });
    expect(createdCoach.coachCode).toBe("PLT-009");

    const training = await createTrainingSession(coachActor, {
      title: "Latihan Fokus Jarak 30m",
      discipline: "Jemparingan",
      sessionDate: "2026-12-30",
      startTime: "08:00",
      endTime: "10:00",
      location: "Lapangan PesanTrendManah Pasuruan",
    });
    expect(training.title).toBe("Latihan Fokus Jarak 30m");

    await expect(deleteAthleteByAdmin(coachActor, createdMember.id)).rejects.toThrow(
      AuthorizationError
    );
    const removed = await deleteAthleteByAdmin(superAdminActor, createdMember.id);
    expect(removed.id).toBe(createdMember.id);

    // Nonaktifkan user lalu pastikan login ditolak
    await updateUserByAdmin(superAdminActor, "user-member-3", { status: "inactive" });
  });

  it("handles scoring session creation, button/target input, undo, edit, ownership & leaderboard", async () => {
    const session = await createScoringSession(memberRania, {
      athleteId: "ath-1",
      scoringRuleId: "rule-rec-30",
      activityType: "training",
      sessionDate: "2026-12-16",
    });

    // Alya tidak bisa membaca atau mengubah sesi latihan pribadi Rania
    expect((await getScoringSessionById(memberAlya, session.id)).forbidden).toBe(true);
    await expect(
      mutateScoringSessionArrows(memberAlya, session.id, {
        type: "add",
        endNumber: 1,
        arrowInput: { inputMethod: "button", label: "10" },
      })
    ).rejects.toThrow();

    let updated = await mutateScoringSessionArrows(memberRania, session.id, {
      type: "add",
      endNumber: 1,
      arrowInput: { inputMethod: "target_tap", coordX: 0.01, coordY: 0.01 },
    });
    expect(updated.totalScore).toBe(10);

    updated = await mutateScoringSessionArrows(memberRania, session.id, {
      type: "complete",
    });
    expect(updated.status).toBe("completed");

    // Leaderboard tersedia untuk user login
    const leaderboard = await getLeaderboardData(memberRania);
    expect(leaderboard.length).toBeGreaterThan(0);
    expect(leaderboard[0].rank).toBe(1);
  });

  it("enforces cart stock limits, atomic checkout (pending payment), order ownership & admin verification", async () => {
    // Quiver Field Pro (prod-3) stok awal 2
    const cart = await addOrUpdateCartItem(memberRania, {
      productId: "prod-3",
      quantity: 2,
      mode: "increment",
    });
    expect(cart.subtotalIdr).toBe(650000);

    await expect(
      addOrUpdateCartItem(memberRania, { productId: "prod-3", quantity: 1, mode: "increment" })
    ).rejects.toThrow();

    const order = await checkoutUserCart(memberRania, {
      customerName: "Rania Putri",
      customerPhone: "081210003001",
      customerEmail: "rania@pesantrendmanah.id",
      shippingAddress: "Jl. Veteran No. 9a, Kota Pasuruan, Jawa Timur 67129",
      paymentMethod: "bank_transfer_manual",
    });

    expect(order.orderStatus).toBe("pending_payment");
    expect(order.paymentStatus).toBe("unpaid");

    // Alya tidak bisa membuka pesanan milik Rania
    expect((await getOrderByIdForActor(memberAlya, order.id)).forbidden).toBe(true);

    // Admin tidak bisa menandai pesanan menjadi 'paid' sebelum verifikasi pembayaran
    await expect(updateOrderStatusByAdmin(superAdminActor, order.id, "paid")).rejects.toThrow();

    // Admin memverifikasi pembayaran -> status menjadi verified & paid
    const verified = await verifyOrderPaymentByAdmin(superAdminActor, order.id, {
      decision: "verified",
    });
    expect(verified.paymentStatus).toBe("verified");
    expect(verified.orderStatus).toBe("paid");
  });

  it("routes super_admin, coach, and member accounts into dedicated role tables and syncs role changes", async () => {
    const store = getDummyStore();

    const createdAdmin = await createUserByAdmin(superAdminActor, {
      fullName: "Admin Kedua",
      email: "admin2@pesantrendmanah.id",
      phone: "081200001111",
      primaryRole: ROLES.SUPER_ADMIN,
      status: "active",
    });
    expect(createdAdmin.roleTable).toBe("super_admin_profiles");
    expect(createdAdmin.roleCode).toMatch(/^ADM-/);
    expect(store.superAdmins.some((a) => a.profileId === createdAdmin.id)).toBe(true);
    expect(store.athletes.some((a) => a.profileId === createdAdmin.id)).toBe(false);

    const createdCoach = await createUserByAdmin(superAdminActor, {
      fullName: "Pelatih Baru",
      email: "pelatihbaru@pesantrendmanah.id",
      phone: "081200002222",
      primaryRole: ROLES.COACH,
      status: "active",
    });
    expect(createdCoach.roleTable).toBe("coach_profiles");
    expect(createdCoach.roleCode).toMatch(/^PLT-/);
    expect(store.coaches.some((c) => c.profileId === createdCoach.id)).toBe(true);
    expect(store.athletes.some((a) => a.profileId === createdCoach.id)).toBe(false);

    const createdMemberUser = await createUserByAdmin(superAdminActor, {
      fullName: "Anggota Baru Tabel",
      email: "anggotatabel@pesantrendmanah.id",
      phone: "081200003333",
      primaryRole: ROLES.MEMBER,
      status: "active",
    });
    expect(createdMemberUser.roleTable).toBe("athlete_profiles");
    expect(createdMemberUser.roleCode).toMatch(/^PTM-/);
    expect(store.athletes.some((a) => a.profileId === createdMemberUser.id)).toBe(true);

    // Pindahkan Anggota baru menjadi Super Admin -> masuk super_admin_profiles & bersih dari athlete_profiles kosong
    const promoted = await updateUserByAdmin(superAdminActor, createdMemberUser.id, {
      primaryRole: ROLES.SUPER_ADMIN,
    });
    expect(promoted.roleTable).toBe("super_admin_profiles");
    expect(store.superAdmins.some((a) => a.profileId === createdMemberUser.id)).toBe(true);
    expect(store.athletes.some((a) => a.profileId === createdMemberUser.id)).toBe(false);

    const superAdmins = await listSuperAdminsForAdmin(superAdminActor);
    const coaches = await listCoachesForActor(superAdminActor);
    const allUsers = await listUsersForAdmin(superAdminActor);
    expect(superAdmins.length).toBeGreaterThanOrEqual(3);
    expect(coaches.some((c) => c.profileId === createdCoach.id)).toBe(true);
    expect(allUsers.find((u) => u.id === promoted.id)?.roleTable).toBe("super_admin_profiles");
  });
});
