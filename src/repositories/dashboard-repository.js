import { PERMISSIONS, ROLES } from "@/lib/permissions/constants";
import { assertPermission } from "@/lib/permissions/guard";
import { resolveClubContactSocial } from "@/lib/config/club";
import { getDummyStore } from "@/lib/store/dummy-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatScheduleDisplay } from "./public-repository";
import { getAssignedAthleteIdsForCoach } from "./users-repository";
import {
  listMembershipApplications,
  listMembershipPackages,
} from "./membership-repository";

export async function getAdminDashboardData(actor) {
  assertPermission(actor, PERMISSIONS.DASHBOARD_ADMIN_VIEW);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const [
      { data: athletes },
      { count: totalCoaches },
      { data: trainings },
      { data: scoringSessions },
      { count: totalCompetitions },
      { count: totalProducts },
      { data: orders },
      { data: logs },
      { count: pendingApplicationsCount },
    ] = await Promise.all([
      supabase.from("athlete_profiles").select("id, membership_status"),
      supabase.from("coach_profiles").select("id", { count: "exact", head: true }),
      supabase
        .from("training_sessions")
        .select("id, title, location, session_date, start_time, max_participants, status")
        .order("session_date", { ascending: true }),
      supabase
        .from("scoring_sessions")
        .select("id, total_score, session_date, status, account_scope")
        .eq("account_scope", "club"),
      supabase.from("competitions").select("id", { count: "exact", head: true }),
      supabase.from("products").select("id", { count: "exact", head: true }),
      supabase.from("orders").select("id, order_number, total_idr, order_status, payment_status, created_at"),
      supabase.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(6),
      supabase
        .from("membership_applications")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
    ]);

    const doneSessions = (scoringSessions || []).filter(
      (s) => s.status === "verified" || s.status === "completed"
    );
    const avgScore =
      doneSessions.length > 0
        ? Math.round(
            doneSessions.reduce((sum, s) => sum + Number(s.total_score), 0) / doneSessions.length
          )
        : 0;

    const totalSalesIdr = (orders || [])
      .filter((o) => o.order_status !== "cancelled")
      .reduce((sum, o) => sum + Number(o.total_idr || 0), 0);

    const upcomingSchedules = (trainings || [])
      .filter((t) => t.status === "scheduled" || t.status === "ongoing")
      .slice(0, 3)
      .map((s) => ({
        id: s.id,
        title: s.title,
        location: s.location,
        ...formatScheduleDisplay(s.session_date, s.start_time),
        badgeLabel: "Terjadwal",
        badgeTone: "green",
      }));

    return {
      kpis: {
        totalMembers: (athletes || []).length,
        activeMembers: (athletes || []).filter((a) => a.membership_status === "active").length,
        totalCoaches: totalCoaches || 0,
        activeSessionsCount: (trainings || []).filter((t) => t.status !== "cancelled").length,
        totalScoringSessions: (scoringSessions || []).length,
        totalCompetitions: totalCompetitions || 0,
        totalProducts: totalProducts || 0,
        totalOrders: (orders || []).length,
        averageScore: avgScore,
        totalSalesIdr,
        pendingApplicationsCount: pendingApplicationsCount || 0,
      },
      weeklyChart: doneSessions.slice(0, 7).map((s) => ({
        day: s.session_date,
        avgScore: Number(s.total_score),
      })),
      upcomingSchedules,
      recentActivities: (logs || []).map((l) => ({
        id: l.id,
        action: l.action,
        entityType: l.entity_type,
        details: l.details || {},
        statusLabel: l.status_label || "Tercatat",
        statusTone: l.status_tone || "green",
        createdAt: l.created_at,
      })),
      recentOrders: (orders || []).slice(0, 5),
    };
  }

  const store = getDummyStore();
  const clubSessions = store.scoringSessions.filter(
    (s) => s.accountScope !== "guest_trial"
  );
  const verifiedOrDoneSessions = clubSessions.filter(
    (s) => s.status === "verified" || s.status === "completed"
  );
  const avgScore =
    verifiedOrDoneSessions.length > 0
      ? Math.round(
          verifiedOrDoneSessions.reduce((sum, s) => sum + s.totalScore, 0) /
            verifiedOrDoneSessions.length
        )
      : 0;

  const totalSalesIdr = store.orders
    .filter((o) => o.orderStatus !== "cancelled")
    .reduce((sum, o) => sum + o.totalIdr, 0);

  const upcomingSchedules = store.trainingSessions
    .filter((s) => s.status === "scheduled" || s.status === "ongoing")
    .slice(0, 3)
    .map((s) => {
      const quotaLeft = (s.maxParticipants || 20) - s.participants.length;
      const isAlmostFull = quotaLeft <= 5 || s.id === "trn-3";
      return {
        id: s.id,
        title: s.title,
        location: s.location,
        ...formatScheduleDisplay(s.sessionDate, s.startTime),
        badgeLabel: isAlmostFull ? "Kuota hampir penuh" : "Terjadwal",
        badgeTone: isAlmostFull ? "red" : "green",
      };
    });

  return {
    kpis: {
      totalMembers: store.athletes.length,
      activeMembers: store.athletes.filter((a) => a.membershipStatus === "active").length,
      totalCoaches: store.coaches.length,
      activeSessionsCount: store.trainingSessions.filter((t) => t.status !== "cancelled").length,
      totalScoringSessions: clubSessions.length,
      totalCompetitions: store.competitions.length,
      totalProducts: store.products.length,
      totalOrders: store.orders.length,
      averageScore: avgScore,
      totalSalesIdr,
      pendingApplicationsCount: (store.membershipApplications || []).filter(
        (a) => a.status === "pending"
      ).length,
    },
    weeklyChart: store.weeklyPerformanceBaseline,
    upcomingSchedules,
    recentActivities: store.activityLogs.slice(0, 6),
    recentOrders: store.orders.slice(0, 5),
  };
}

export async function getCoachDashboardData(actor) {
  assertPermission(actor, PERMISSIONS.DASHBOARD_COACH_VIEW);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const assignedIds = await getAssignedAthleteIdsForCoach(actor.coachId);
    const [{ data: athRows }, { data: sessionRows }, { data: trainingRows }, { data: comps }] =
      await Promise.all([
        assignedIds.length > 0
          ? supabase.from("athlete_profiles").select("*").in("id", assignedIds)
          : Promise.resolve({ data: [] }),
        supabase
          .from("scoring_sessions")
          .select("*, athlete:athlete_profiles(full_name)")
          .eq("account_scope", "club")
          .order("created_at", { ascending: false })
          .limit(10),
        supabase.from("training_sessions").select("*").order("session_date", { ascending: true }),
        supabase.from("competitions").select("*"),
      ]);

    const avgScore =
      (sessionRows || []).length > 0
        ? Math.round(
            sessionRows.reduce((sum, s) => sum + Number(s.total_score), 0) / sessionRows.length
          )
        : 0;

    return {
      kpis: {
        assignedAthletesCount: (athRows || []).length,
        activeTrainingsCount: (trainingRows || []).filter((t) => t.status !== "cancelled").length,
        scoringSessionsCount: (sessionRows || []).length,
        averageAthleteScore: avgScore,
        pendingEvaluationCount: (sessionRows || []).filter((s) => s.status === "completed").length,
      },
      assignedAthletes: (athRows || []).map((a) => ({
        id: a.id,
        memberCode: a.member_code,
        fullName: a.full_name,
        primaryDiscipline: a.primary_discipline,
        membershipStatus: a.membership_status,
      })),
      upcomingTrainings: (trainingRows || []).slice(0, 4),
      recentScoring: (sessionRows || []).slice(0, 6).map((s) => ({
        id: s.id,
        athleteName: s.athlete?.full_name || "Atlet",
        discipline: s.discipline,
        sessionDate: s.session_date,
        totalScore: Number(s.total_score),
        status: s.status,
      })),
      competitions: comps || [],
    };
  }

  const store = getDummyStore();
  const assignedIds = await getAssignedAthleteIdsForCoach(actor.coachId);
  const assignedAthletes = store.athletes.filter((a) => assignedIds.includes(a.id));
  const athleteSessions = store.scoringSessions.filter(
    (s) =>
      s.accountScope !== "guest_trial" &&
      (assignedIds.includes(s.athleteId) || s.recordedBy === actor.userId)
  );

  const avgScore =
    athleteSessions.length > 0
      ? Math.round(
          athleteSessions.reduce((sum, s) => sum + s.totalScore, 0) /
            athleteSessions.length
        )
      : 0;

  const coachTrainings = store.trainingSessions
    .filter((t) => !actor.coachId || t.coachId === actor.coachId)
    .map((s) => ({
      ...s,
      ...formatScheduleDisplay(s.sessionDate, s.startTime),
    }));

  return {
    kpis: {
      assignedAthletesCount: assignedAthletes.length,
      activeTrainingsCount: coachTrainings.filter((t) => t.status !== "cancelled").length,
      scoringSessionsCount: athleteSessions.length,
      averageAthleteScore: avgScore,
      pendingEvaluationCount: athleteSessions.filter((s) => s.status === "completed").length,
    },
    assignedAthletes,
    upcomingTrainings: coachTrainings.slice(0, 4),
    recentScoring: athleteSessions.slice(0, 6).map((s) => {
      const ath = store.athletes.find((a) => a.id === s.athleteId);
      return { ...s, athleteName: ath?.fullName || "Atlet" };
    }),
    competitions: store.competitions,
  };
}

export async function getMemberDashboardData(actor) {
  assertPermission(actor, PERMISSIONS.DASHBOARD_MEMBER_VIEW);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: athleteRow } = await supabase
      .from("athlete_profiles")
      .select("*")
      .eq("profile_id", actor.userId)
      .maybeSingle();

    const sessionsPromise = athleteRow
      ? supabase
          .from("scoring_sessions")
          .select("*")
          .or(`athlete_id.eq.${athleteRow.id},recorded_by.eq.${actor.userId}`)
          .order("created_at", { ascending: false })
      : supabase
          .from("scoring_sessions")
          .select("*")
          .eq("recorded_by", actor.userId)
          .order("created_at", { ascending: false });

    const [{ data: sessions }, { data: orders }, { data: trainings }, { data: contents }] =
      await Promise.all([
        sessionsPromise,
        supabase
          .from("orders")
          .select("*")
          .eq("user_id", actor.userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("training_sessions")
          .select("*")
          .in("status", ["scheduled", "ongoing"])
          .order("session_date", { ascending: true })
          .limit(3),
        supabase
          .from("club_contents")
          .select("*")
          .eq("status", "published")
          .in("content_type", ["news", "announcement"]),
      ]);

    const mySessions = (sessions || []).map((s) => ({
      id: s.id,
      sessionTitle: s.session_title,
      discipline: s.discipline,
      distanceMeters: s.distance_meters,
      sessionDate: s.session_date,
      totalScore: Number(s.total_score),
      averageArrow: Number(s.average_arrow),
      accountScope: s.account_scope || "club",
    }));

    const officialClubSessions = mySessions.filter((s) => s.accountScope !== "guest_trial");

    return {
      athlete: athleteRow
        ? {
            id: athleteRow.id,
            memberCode: athleteRow.member_code,
            primaryDiscipline: athleteRow.primary_discipline,
          }
        : null,
      kpis: {
        latestScore: officialClubSessions[0]?.totalScore || 0,
        personalBest:
          officialClubSessions.length > 0
            ? Math.max(...officialClubSessions.map((s) => s.totalScore))
            : 0,
        totalSessions: officialClubSessions.length,
        guestTrialCount: mySessions.length - officialClubSessions.length,
        ordersCount: (orders || []).length,
      },
      scoringHistory: mySessions.slice(0, 6),
      performanceSeries: [...officialClubSessions]
        .reverse()
        .map((s, idx) => ({ label: `Sesi ${idx + 1}`, score: s.totalScore })),
      upcomingTrainings: (trainings || []).map((t) => ({
        id: t.id,
        title: t.title,
        location: t.location,
        ...formatScheduleDisplay(t.session_date, t.start_time),
      })),
      announcements: contents || [],
      recentOrders: (orders || []).slice(0, 4).map((o) => ({
        id: o.id,
        orderNumber: o.order_number,
        totalIdr: Number(o.total_idr),
        paymentStatus: o.payment_status,
        orderStatus: o.order_status,
        createdAt: o.created_at,
      })),
    };
  }

  const store = getDummyStore();
  const athlete = store.athletes.find(
    (a) => a.id === actor.athleteId || a.profileId === actor.userId
  );
  const mySessions = store.scoringSessions
    .filter(
      (s) =>
        (athlete && s.athleteId === athlete.id) ||
        s.recordedBy === actor.userId
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const clubSessions = mySessions.filter((s) => s.accountScope !== "guest_trial");
  const personalBest =
    clubSessions.length > 0 ? Math.max(...clubSessions.map((s) => s.totalScore)) : 0;

  const latestSession = clubSessions[0] || null;
  const myOrders = store.orders.filter((o) => o.userId === actor.userId);
  const upcomingTrainings = store.trainingSessions
    .filter((t) => t.status === "scheduled" || t.status === "ongoing")
    .slice(0, 3)
    .map((s) => ({
      ...s,
      ...formatScheduleDisplay(s.sessionDate, s.startTime),
    }));

  const announcements = store.clubContents.filter(
    (c) => c.status === "published" && (c.contentType === "news" || c.contentType === "announcement")
  );

  return {
    athlete,
    kpis: {
      latestScore: latestSession?.totalScore || 0,
      personalBest,
      totalSessions: clubSessions.length,
      guestTrialCount: mySessions.length - clubSessions.length,
      ordersCount: myOrders.length,
    },
    scoringHistory: mySessions.slice(0, 6),
    performanceSeries: [...clubSessions].reverse().map((s, idx) => ({
      label: `Sesi ${idx + 1}`,
      score: s.totalScore,
      avgArrow: s.averageArrow,
    })),
    upcomingTrainings,
    announcements,
    recentOrders: myOrders.slice(0, 4),
  };
}

export async function getGuestDashboardData(actor) {
  assertPermission(actor, PERMISSIONS.DASHBOARD_GUEST_VIEW);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const [
      { data: sessions },
      { data: orders },
      { data: trainings },
      { data: contents },
      packages,
      applications,
    ] = await Promise.all([
      supabase
        .from("scoring_sessions")
        .select("id, session_title, discipline, distance_meters, session_date, total_score, average_arrow, account_scope")
        .eq("recorded_by", actor.userId)
        .is("athlete_id", null)
        .eq("account_scope", "guest_trial")
        .order("created_at", { ascending: false }),
      supabase
        .from("orders")
        .select("id, order_number, total_idr, payment_status, order_status, created_at")
        .eq("user_id", actor.userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("training_sessions")
        .select("id, title, location, session_date, start_time, discipline, status")
        .in("status", ["scheduled", "ongoing"])
        .order("session_date", { ascending: true })
        .limit(3),
      supabase
        .from("club_contents")
        .select("id, content_type, title, summary, body, metadata, status")
        .eq("status", "published")
        .in("content_type", ["news", "announcement", "contact"]),
      listMembershipPackages(actor),
      listMembershipApplications(actor),
    ]);

    const mySessions = (sessions || []).map((s) => ({
      id: s.id,
      sessionTitle: s.session_title,
      discipline: s.discipline,
      distanceMeters: Number(s.distance_meters),
      sessionDate: s.session_date,
      totalScore: Number(s.total_score),
      averageArrow: Number(s.average_arrow),
      accountScope: "guest_trial",
    }));

    return {
      kpis: {
        latestScore: mySessions[0]?.totalScore || 0,
        personalBest:
          mySessions.length > 0 ? Math.max(...mySessions.map((s) => s.totalScore)) : 0,
        totalSessions: mySessions.length,
        ordersCount: (orders || []).length,
      },
      scoringHistory: mySessions.slice(0, 5),
      performanceSeries: [...mySessions]
        .reverse()
        .map((s, idx) => ({ label: `Uji Coba ${idx + 1}`, score: s.totalScore })),
      upcomingTrainings: (trainings || []).map((t) => ({
        id: t.id,
        title: t.title,
        discipline: t.discipline,
        location: t.location,
        ...formatScheduleDisplay(t.session_date, t.start_time),
      })),
      recentOrders: (orders || []).slice(0, 4).map((o) => ({
        id: o.id,
        orderNumber: o.order_number,
        totalIdr: Number(o.total_idr),
        paymentStatus: o.payment_status,
        orderStatus: o.order_status,
        createdAt: o.created_at,
      })),
      packages,
      latestApplication: applications[0] || null,
      contactSocial: resolveClubContactSocial(
        (contents || []).map((c) => ({
          contentType: c.content_type,
          title: c.title,
          summary: c.summary,
          body: c.body,
          metadata: c.metadata || {},
        }))
      ),
    };
  }

  const store = getDummyStore();
  const mySessions = store.scoringSessions
    .filter((s) => s.recordedBy === actor.userId && s.athleteId == null && s.accountScope === "guest_trial")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const myOrders = store.orders.filter((o) => o.userId === actor.userId);
  const upcomingTrainings = store.trainingSessions
    .filter((t) => t.status === "scheduled" || t.status === "ongoing")
    .slice(0, 3)
    .map((s) => ({
      id: s.id,
      title: s.title,
      discipline: s.discipline,
      location: s.location,
      ...formatScheduleDisplay(s.sessionDate, s.startTime),
    }));

  const [packages, applications] = await Promise.all([
    listMembershipPackages(actor),
    listMembershipApplications(actor),
  ]);

  return {
    kpis: {
      latestScore: mySessions[0]?.totalScore || 0,
      personalBest:
        mySessions.length > 0 ? Math.max(...mySessions.map((s) => s.totalScore)) : 0,
      totalSessions: mySessions.length,
      ordersCount: myOrders.length,
    },
    scoringHistory: mySessions.slice(0, 5),
    performanceSeries: [...mySessions].reverse().map((s, idx) => ({
      label: `Uji Coba ${idx + 1}`,
      score: s.totalScore,
    })),
    upcomingTrainings,
    recentOrders: myOrders.slice(0, 4),
    packages,
    latestApplication: applications[0] || null,
    contactSocial: resolveClubContactSocial(
      (store.clubContents || []).filter((c) => c.status === "published")
    ),
  };
}

export async function getAnalyticsReportsData(actor) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const canViewAll = actor.role === ROLES.SUPER_ADMIN;

    const [{ data: athletes }, { data: sessions }, { count: trainingCount }, { data: orders }, { data: products }] =
      await Promise.all([
        supabase.from("athlete_profiles").select("id, primary_discipline"),
        supabase
          .from("scoring_sessions")
          .select("session_date, total_score, discipline")
          .eq("account_scope", "club"),
        supabase.from("training_participants").select("id", { count: "exact", head: true }),
        canViewAll
          ? supabase.from("orders").select("total_idr, order_status, payment_status")
          : Promise.resolve({ data: [] }),
        canViewAll
          ? supabase.from("products").select("name, stock_quantity, price_idr")
          : Promise.resolve({ data: [] }),
      ]);

    const disciplineCounts = {};
    for (const a of athletes || []) {
      disciplineCounts[a.primary_discipline] =
        (disciplineCounts[a.primary_discipline] || 0) + 1;
    }

    const salesSummary = canViewAll
      ? {
          totalRevenueIdr: (orders || [])
            .filter((o) => o.payment_status === "verified")
            .reduce((sum, o) => sum + Number(o.total_idr || 0), 0),
          pendingRevenueIdr: (orders || [])
            .filter((o) => o.payment_status !== "verified" && o.order_status !== "cancelled")
            .reduce((sum, o) => sum + Number(o.total_idr || 0), 0),
          totalOrders: (orders || []).length,
          ordersByStatus: (orders || []).reduce((acc, o) => {
            acc[o.order_status] = (acc[o.order_status] || 0) + 1;
            return acc;
          }, {}),
          topProducts: (products || []).map((p) => ({
            name: p.name,
            stockQuantity: p.stock_quantity,
            priceIdr: Number(p.price_idr),
          })),
        }
      : null;

    return {
      memberCount: (athletes || []).length,
      disciplineBreakdown: Object.entries(disciplineCounts).map(([name, count]) => ({
        name,
        count,
      })),
      scoringTrend: (sessions || []).map((s) => ({
        date: s.session_date,
        score: Number(s.total_score),
        discipline: s.discipline,
      })),
      trainingAttendanceCount: trainingCount || 0,
      salesSummary,
    };
  }

  const store = getDummyStore();
  const canViewAll = actor.role === ROLES.SUPER_ADMIN;
  const assignedIds =
    actor.role === ROLES.COACH ? await getAssignedAthleteIdsForCoach(actor.coachId) : [];

  const visibleAthletes = store.athletes.filter((a) => {
    if (canViewAll) return true;
    if (actor.role === ROLES.COACH) return assignedIds.includes(a.id);
    return a.id === actor.athleteId;
  });

  const visibleSessions = store.scoringSessions.filter((s) => {
    if (s.accountScope === "guest_trial") return false;
    if (canViewAll) return true;
    if (actor.role === ROLES.COACH) return assignedIds.includes(s.athleteId);
    return s.athleteId === actor.athleteId;
  });

  const disciplineCounts = {};
  for (const a of visibleAthletes) {
    disciplineCounts[a.primaryDiscipline] = (disciplineCounts[a.primaryDiscipline] || 0) + 1;
  }

  const salesSummary = canViewAll
    ? {
        totalRevenueIdr: store.orders
          .filter((o) => o.paymentStatus === "verified")
          .reduce((sum, o) => sum + o.totalIdr, 0),
        pendingRevenueIdr: store.orders
          .filter((o) => o.paymentStatus !== "verified" && o.orderStatus !== "cancelled")
          .reduce((sum, o) => sum + o.totalIdr, 0),
        totalOrders: store.orders.length,
        ordersByStatus: store.orders.reduce((acc, o) => {
          acc[o.orderStatus] = (acc[o.orderStatus] || 0) + 1;
          return acc;
        }, {}),
        topProducts: store.products.map((p) => ({
          name: p.name,
          stockQuantity: p.stockQuantity,
          priceIdr: p.priceIdr,
        })),
      }
    : null;

  return {
    memberCount: visibleAthletes.length,
    disciplineBreakdown: Object.entries(disciplineCounts).map(([name, count]) => ({
      name,
      count,
    })),
    scoringTrend: visibleSessions.map((s) => ({
      date: s.sessionDate,
      score: s.totalScore,
      discipline: s.discipline,
    })),
    trainingAttendanceCount: store.trainingSessions.reduce(
      (sum, t) => sum + t.participants.length,
      0
    ),
    salesSummary,
  };
}
