import crypto from "node:crypto";
import { PERMISSIONS, ROLES } from "@/lib/permissions/constants";
import {
  assertPermission,
  AuthorizationError,
  canAccessScoringSession,
} from "@/lib/permissions/guard";
import { getDummyStore } from "@/lib/store/dummy-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mapScoringRuleRow, mapScoringSessionRow } from "@/lib/supabase/mappers";
import { getTodayJakartaISO } from "@/lib/utils/formatters";
import {
  addArrowToEnds,
  buildEffectiveRule,
  editArrowInEnds,
  recalculateScoringSession,
  saveEndToEnds,
  undoLastArrow,
} from "@/features/scoring/engine";
import { getAssignedAthleteIdsForCoach } from "./users-repository";

const SESSION_SELECT =
  "*, athlete:athlete_profiles(full_name, member_code), rule:scoring_rules(*), scoring_session_participants(*), scoring_ends(*, arrow_scores(*))";

function buildSessionSummaryFromParticipants(participants, plannedEnds, arrowsPerEnd) {
  if (!Array.isArray(participants) || participants.length === 0) {
    return {
      totalScore: 0,
      xCount: 0,
      tenCount: 0,
      missCount: 0,
      averageArrow: 0,
    };
  }
  if (participants.length === 1) {
    const p = participants[0];
    return {
      totalScore: Number(p.totalScore || 0),
      xCount: Number(p.xCount || 0),
      tenCount: Number(p.tenCount || 0),
      missCount: Number(p.missCount || 0),
      averageArrow: Number(p.averageArrow || 0),
    };
  }

  // Untuk Skoring Bersama, ambil ringkasan skor tertinggi peserta di sesi tersebut
  const leader = [...participants].sort((a, b) => {
    if ((b.totalScore || 0) !== (a.totalScore || 0)) return (b.totalScore || 0) - (a.totalScore || 0);
    if ((b.xCount || 0) !== (a.xCount || 0)) return (b.xCount || 0) - (a.xCount || 0);
    return (b.tenCount || 0) - (a.tenCount || 0);
  })[0];

  const totalArrowsAll = participants.reduce(
    (sum, p) => sum + (p.ends || []).reduce((s2, e) => s2 + (e.arrows || []).length, 0),
    0
  );
  const totalScoreAll = participants.reduce((sum, p) => sum + Number(p.totalScore || 0), 0);

  return {
    totalScore: Number(leader?.totalScore || 0),
    xCount: participants.reduce((sum, p) => sum + Number(p.xCount || 0), 0),
    tenCount: participants.reduce((sum, p) => sum + Number(p.tenCount || 0), 0),
    missCount: participants.reduce((sum, p) => sum + Number(p.missCount || 0), 0),
    averageArrow:
      totalArrowsAll > 0
        ? Number((totalScoreAll / totalArrowsAll).toFixed(2))
        : 0,
  };
}

function formatDummySession(session, store) {
  const ath = store.athletes.find((a) => a.id === session.athleteId);
  const rule = store.scoringRules.find((r) => r.id === session.scoringRuleId) || null;
  const effectiveRule = buildEffectiveRule({
    ...(rule || {}),
    discipline: session.discipline,
    distanceMeters: session.distanceMeters,
    targetFace: session.targetFace || rule?.targetFace || "Perpatri_10ring",
    arrowsPerEnd: session.arrowsPerEnd,
    plannedEnds: session.plannedEnds,
  });

  const participants =
    Array.isArray(session.participants) && session.participants.length > 0
      ? session.participants.map((p) => {
          const pEnds = p.ends || [];
          const pArrowsCount = pEnds.reduce((sum, e) => sum + (e.arrows || []).length, 0);
          return {
            ...p,
            ends: pEnds,
            totalArrowsRecorded: pArrowsCount,
            isComplete:
              pEnds.length === session.plannedEnds &&
              pEnds.every((e) => (e.arrows || []).length === session.arrowsPerEnd),
          };
        })
      : [
          {
            id: "part-1",
            participantOrder: 1,
            participantName: ath?.fullName || "Atlet",
            athleteId: session.athleteId || null,
            ends: session.ends || [],
            totalScore: Number(session.totalScore || 0),
            xCount: Number(session.xCount || 0),
            tenCount: Number(session.tenCount || 0),
            missCount: Number(session.missCount || 0),
            averageArrow: Number(session.averageArrow || 0),
            totalArrowsRecorded: (session.ends || []).reduce((sum, e) => sum + e.arrows.length, 0),
            isComplete:
              (session.ends || []).length === session.plannedEnds &&
              (session.ends || []).every((e) => e.arrows.length === session.arrowsPerEnd),
          },
        ];

  const scoringMode = session.scoringMode || "individual";
  const primaryEnds = participants[0]?.ends || session.ends || [];

  return {
    ...session,
    sessionTitle:
      session.sessionTitle ||
      rule?.name ||
      `${session.discipline} · ${session.distanceMeters}m`,
    scoringMode,
    athleteName: ath?.fullName || participants[0]?.participantName || "Atlet",
    memberCode: ath?.memberCode || "-",
    rule: effectiveRule,
    ruleName: rule?.name || session.discipline,
    targetFace: effectiveRule.targetFace,
    ends: primaryEnds,
    participants,
    maxPossibleArrows: session.plannedEnds * session.arrowsPerEnd,
    maxPossibleScore:
      session.plannedEnds * session.arrowsPerEnd * Number(effectiveRule.xValue || 10),
    isComplete:
      scoringMode === "group" && participants.length > 0
        ? participants.every((p) => p.isComplete)
        : primaryEnds.length === session.plannedEnds &&
          primaryEnds.every((e) => e.arrows.length === session.arrowsPerEnd),
  };
}

export async function listScoringRules(actor) {
  assertPermission(actor, PERMISSIONS.SCORING_RULES_READ);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase.from("scoring_rules").select("*").order("created_at", { ascending: true });
    if (actor.role !== ROLES.SUPER_ADMIN) {
      query = query.eq("is_active", true);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []).map(mapScoringRuleRow);
  }

  const store = getDummyStore();
  return store.scoringRules.filter((r) => actor.role === ROLES.SUPER_ADMIN || r.isActive);
}

export async function createScoringRule(actor, payload) {
  assertPermission(actor, PERMISSIONS.SCORING_RULES_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("scoring_rules")
      .insert({
        code: payload.code,
        name: payload.name,
        discipline: payload.discipline,
        target_face: payload.targetFace,
        distance_meters: payload.distanceMeters,
        arrows_per_end: payload.arrowsPerEnd,
        total_ends: payload.totalEnds,
        score_format: payload.scoreFormat,
        x_value: payload.xValue,
        allow_target_tap: payload.allowTargetTap,
        ring_values: payload.ringValues,
        competition_rule_notes: payload.competitionRuleNotes || null,
        is_active: payload.isActive ?? true,
        created_by: actor.userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapScoringRuleRow(data);
  }

  const store = getDummyStore();
  if (store.scoringRules.some((r) => r.code === payload.code)) {
    throw new Error("Kode aturan scoring sudah digunakan.");
  }

  const rule = {
    id: `rule-${crypto.randomUUID().slice(0, 8)}`,
    ...payload,
  };
  store.scoringRules.push(rule);
  return rule;
}

export async function updateScoringRule(actor, ruleId, payload) {
  assertPermission(actor, PERMISSIONS.SCORING_RULES_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("scoring_rules")
      .update({
        name: payload.name,
        is_active: payload.isActive,
        competition_rule_notes: payload.competitionRuleNotes,
      })
      .eq("id", ruleId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapScoringRuleRow(data);
  }

  const store = getDummyStore();
  const rule = store.scoringRules.find((r) => r.id === ruleId);
  if (!rule) throw new Error("Aturan scoring tidak ditemukan.");
  Object.assign(rule, payload);
  return rule;
}

export async function listScoringSessionsForActor(
  actor,
  { athleteId = "", activityType = "", discipline = "", dateFrom = "", dateTo = "" } = {}
) {
  if (!actor || !actor.isAuthenticated) {
    assertPermission(actor, PERMISSIONS.SCORING_SESSION_READ_OWN);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("scoring_sessions")
      .select(SESSION_SELECT)
      .order("created_at", { ascending: false });

    if (actor.role === ROLES.GUEST) {
      query = query
        .eq("recorded_by", actor.userId)
        .is("athlete_id", null)
        .eq("account_scope", "guest_trial");
    } else if (actor.role === ROLES.SUPER_ADMIN || actor.role === ROLES.COACH) {
      query = query.eq("account_scope", "club");
    }

    if (athleteId) query = query.eq("athlete_id", athleteId);
    if (activityType) query = query.eq("activity_type", activityType);
    if (discipline) query = query.eq("discipline", discipline);
    if (dateFrom) query = query.gte("session_date", dateFrom);
    if (dateTo) query = query.lte("session_date", dateTo);

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const assignedIds =
      actor.role === ROLES.COACH ? await getAssignedAthleteIdsForCoach(actor.coachId) : [];

    return (data || [])
      .filter((s) =>
        canAccessScoringSession({
          actor,
          session: s,
          assignedAthleteIds: assignedIds,
          mode: "read",
        })
      )
      .map(mapScoringSessionRow);
  }

  const store = getDummyStore();
  const assignedIds =
    actor.role === ROLES.COACH ? await getAssignedAthleteIdsForCoach(actor.coachId) : [];

  return store.scoringSessions
    .filter((session) => {
      if (
        (actor.role === ROLES.SUPER_ADMIN || actor.role === ROLES.COACH) &&
        session.accountScope === "guest_trial"
      ) {
        return false;
      }
      const allowed = canAccessScoringSession({
        actor,
        session: {
          athlete_id: session.athleteId,
          recorded_by: session.recordedBy,
          coach_id: session.coachId,
          competition_id: session.competitionId,
          status: session.status,
        },
        assignedAthleteIds: assignedIds,
        mode: "read",
      });
      if (!allowed) return false;
      if (athleteId && session.athleteId !== athleteId) return false;
      if (activityType && session.activityType !== activityType) return false;
      if (discipline && session.discipline !== discipline) return false;
      if (dateFrom && session.sessionDate < dateFrom) return false;
      if (dateTo && session.sessionDate > dateTo) return false;
      return true;
    })
    .map((session) => formatDummySession(session, store))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getScoringSessionById(actor, sessionId) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: row } = await supabase
      .from("scoring_sessions")
      .select(SESSION_SELECT)
      .eq("id", sessionId)
      .maybeSingle();

    if (!row) return null;

    const assignedIds =
      actor.role === ROLES.COACH ? await getAssignedAthleteIdsForCoach(actor.coachId) : [];

    const allowed = canAccessScoringSession({
      actor,
      session: row,
      assignedAthleteIds: assignedIds,
      mode: "read",
    });
    if (!allowed) return { forbidden: true };

    return mapScoringSessionRow(row);
  }

  const store = getDummyStore();
  const session = store.scoringSessions.find((s) => s.id === sessionId);
  if (!session) return null;

  const assignedIds =
    actor.role === ROLES.COACH ? await getAssignedAthleteIdsForCoach(actor.coachId) : [];

  const allowed = canAccessScoringSession({
    actor,
    session: {
      athlete_id: session.athleteId,
      recorded_by: session.recordedBy,
      coach_id: session.coachId,
      competition_id: session.competitionId,
      status: session.status,
    },
    assignedAthleteIds: assignedIds,
    mode: "read",
  });
  if (!allowed) return { forbidden: true };

  return formatDummySession(session, store);
}

export async function createScoringSession(actor, payload) {
  const scoringMode = payload.scoringMode || "individual";
  const sessionDate = payload.sessionDate || getTodayJakartaISO();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let ruleRow = null;
    if (payload.scoringRuleId) {
      const { data } = await supabase
        .from("scoring_rules")
        .select("*")
        .eq("id", payload.scoringRuleId)
        .maybeSingle();
      if (!data) throw new Error("Aturan scoring tidak ditemukan.");
      ruleRow = data;
    }

    let resolvedAthleteId = null;
    let athleteRow = null;
    const isGuestUser = actor.role === ROLES.GUEST;
    const accountScope = isGuestUser ? "guest_trial" : "club";

    if (isGuestUser) {
      assertPermission(actor, PERMISSIONS.SCORING_SESSION_CREATE_OWN);
      resolvedAthleteId = null;
    } else if (actor.role === ROLES.MEMBER) {
      assertPermission(actor, PERMISSIONS.SCORING_SESSION_CREATE_OWN);
      if (payload.athleteId && actor.athleteId && payload.athleteId !== actor.athleteId) {
        throw new Error("Anggota hanya dapat memulai sesi scoring untuk dirinya sendiri.");
      }
      resolvedAthleteId = actor.athleteId || payload.athleteId || null;
    } else if (actor.role === ROLES.COACH) {
      resolvedAthleteId = payload.athleteId || actor.athleteId || null;
      if (resolvedAthleteId) {
        const assigned = await getAssignedAthleteIdsForCoach(actor.coachId);
        if (actor.athleteId !== resolvedAthleteId && !assigned.includes(resolvedAthleteId)) {
          throw new Error("Pelatih hanya dapat membuat sesi scoring untuk atlet binaannya.");
        }
      }
    } else {
      assertPermission(actor, PERMISSIONS.SCORING_SESSION_CREATE_FOR_ATHLETE);
      resolvedAthleteId = payload.athleteId || actor.athleteId || null;
    }

    if (resolvedAthleteId) {
      const { data } = await supabase
        .from("athlete_profiles")
        .select("*")
        .eq("id", resolvedAthleteId)
        .maybeSingle();
      if (!data && payload.athleteId) {
        throw new Error("Profil atlet tidak ditemukan.");
      }
      athleteRow = data;
    }

    const discipline =
      payload.discipline || ruleRow?.discipline || athleteRow?.primary_discipline || "Barebow Standart";
    const distanceMeters = Number(payload.distanceMeters || ruleRow?.distance_meters || 30);
    const targetFace = payload.targetFace || ruleRow?.target_face || "Perpatri_10ring";
    const arrowsPerEnd = Number(payload.arrowsPerEnd || ruleRow?.arrows_per_end || 6);
    const plannedEnds = Number(payload.totalEnds || ruleRow?.total_ends || 5);
    const sessionTitle =
      payload.sessionTitle?.trim() ||
      ruleRow?.name ||
      `${scoringMode === "group" ? "Skoring Bersama" : "Scoring Individu"} · ${discipline} ${distanceMeters}m`;

    const cleanParticipantNames = (payload.participantNames || [])
      .map((n) => String(n || "").trim())
      .filter(Boolean);

    const participantInputs =
      scoringMode === "group"
        ? cleanParticipantNames.map((name, idx) => ({
            participant_order: idx + 1,
            participant_name: name,
            athlete_id: idx === 0 ? athleteRow?.id || null : null,
          }))
        : [
            {
              participant_order: 1,
              participant_name:
                cleanParticipantNames[0] || athleteRow?.full_name || actor.fullName || "Peserta 1",
              athlete_id: athleteRow?.id || null,
            },
          ];

    const { data: created, error } = await supabase
      .from("scoring_sessions")
      .insert({
        session_title: sessionTitle,
        scoring_mode: scoringMode,
        account_scope: accountScope,
        athlete_id: athleteRow?.id || null,
        recorded_by: actor.userId,
        coach_id: isGuestUser ? null : athleteRow?.coach_id || actor.coachId || null,
        scoring_rule_id: ruleRow?.id || null,
        training_session_id: isGuestUser ? null : payload.trainingSessionId || null,
        latber_event_id: isGuestUser ? null : payload.latberEventId || null,
        competition_id: isGuestUser ? null : payload.competitionId || null,
        activity_type: isGuestUser ? "practice" : payload.activityType || "practice",
        discipline,
        distance_meters: distanceMeters,
        target_face: targetFace,
        arrows_per_end: arrowsPerEnd,
        planned_ends: plannedEnds,
        session_date: sessionDate,
        status: "in_progress",
        notes: payload.notes || "",
      })
      .select("id")
      .single();

    if (error) throw new Error(error.message);

    const { error: partErr } = await supabase.from("scoring_session_participants").insert(
      participantInputs.map((p) => ({
        scoring_session_id: created.id,
        ...p,
      }))
    );
    if (partErr) throw new Error(partErr.message);

    return getScoringSessionById(actor, created.id);
  }

  const store = getDummyStore();
  let rule = null;
  if (payload.scoringRuleId) {
    rule = store.scoringRules.find((r) => r.id === payload.scoringRuleId);
    if (!rule) throw new Error("Aturan scoring tidak ditemukan.");
  }

  const isGuestUser = actor.role === ROLES.GUEST;
  const accountScope = isGuestUser ? "guest_trial" : "club";
  let targetAthleteId = payload.athleteId || null;
  if (isGuestUser) {
    assertPermission(actor, PERMISSIONS.SCORING_SESSION_CREATE_OWN);
    targetAthleteId = null;
  } else if (actor.role === ROLES.MEMBER) {
    assertPermission(actor, PERMISSIONS.SCORING_SESSION_CREATE_OWN);
    if (targetAthleteId && actor.athleteId && targetAthleteId !== actor.athleteId) {
      throw new Error("Anggota hanya dapat memulai sesi scoring untuk dirinya sendiri.");
    }
    targetAthleteId = actor.athleteId || targetAthleteId;
  } else if (actor.role === ROLES.COACH) {
    targetAthleteId = targetAthleteId || actor.athleteId || null;
    if (targetAthleteId) {
      const assigned = await getAssignedAthleteIdsForCoach(actor.coachId);
      if (actor.athleteId !== targetAthleteId && !assigned.includes(targetAthleteId)) {
        throw new Error("Pelatih hanya dapat membuat sesi scoring untuk atlet binaannya.");
      }
    }
  } else {
    assertPermission(actor, PERMISSIONS.SCORING_SESSION_CREATE_FOR_ATHLETE);
    targetAthleteId = targetAthleteId || actor.athleteId || null;
  }

  const athlete = targetAthleteId ? store.athletes.find((a) => a.id === targetAthleteId) : null;
  if (payload.athleteId && !isGuestUser && !athlete) {
    throw new Error("Profil atlet tidak ditemukan.");
  }

  const discipline =
    payload.discipline || rule?.discipline || athlete?.primaryDiscipline || "Barebow Standart";
  const distanceMeters = Number(payload.distanceMeters || rule?.distanceMeters || 30);
  const targetFace = payload.targetFace || rule?.targetFace || "Perpatri_10ring";
  const arrowsPerEnd = Number(payload.arrowsPerEnd || rule?.arrowsPerEnd || 6);
  const plannedEnds = Number(payload.totalEnds || rule?.totalEnds || 5);
  const sessionTitle =
    payload.sessionTitle?.trim() ||
    rule?.name ||
    `${scoringMode === "group" ? "Skoring Bersama" : "Scoring Individu"} · ${discipline} ${distanceMeters}m`;

  const effectiveRule = buildEffectiveRule({
    ...(rule || {}),
    discipline,
    distanceMeters,
    targetFace,
    arrowsPerEnd,
    totalEnds: plannedEnds,
  });

  const cleanNames = (payload.participantNames || [])
    .map((n) => String(n || "").trim())
    .filter(Boolean);

  const initialComputed = recalculateScoringSession({ ends: [], rule: effectiveRule });
  const participants =
    scoringMode === "group"
      ? cleanNames.map((name, idx) => ({
          id: `part-${crypto.randomUUID().slice(0, 8)}`,
          participantOrder: idx + 1,
          participantName: name,
          athleteId: idx === 0 ? athlete?.id || null : null,
          ...initialComputed,
        }))
      : [
          {
            id: `part-${crypto.randomUUID().slice(0, 8)}`,
            participantOrder: 1,
            participantName:
              cleanNames[0] || athlete?.fullName || actor.fullName || "Peserta 1",
            athleteId: athlete?.id || null,
            ...initialComputed,
          },
        ];

  const newSession = {
    id: `ses-${crypto.randomUUID().slice(0, 8)}`,
    sessionTitle,
    scoringMode,
    accountScope,
    athleteId: athlete?.id || null,
    recordedBy: actor.userId,
    coachId: isGuestUser ? null : athlete?.coachId || actor.coachId || null,
    scoringRuleId: rule?.id || null,
    trainingSessionId: isGuestUser ? null : payload.trainingSessionId || null,
    latberEventId: isGuestUser ? null : payload.latberEventId || null,
    competitionId: isGuestUser ? null : payload.competitionId || null,
    activityType: isGuestUser ? "practice" : payload.activityType || "practice",
    discipline,
    distanceMeters,
    targetFace,
    arrowsPerEnd,
    plannedEnds,
    sessionDate,
    ...initialComputed,
    participants,
    status: "in_progress",
    coachEvaluation: null,
    notes: payload.notes || "",
    createdAt: new Date().toISOString(),
  };

  store.scoringSessions.unshift(newSession);
  return getScoringSessionById(actor, newSession.id);
}

export async function mutateScoringSessionArrows(actor, sessionId, operation) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const existing = await getScoringSessionById(actor, sessionId);
    if (!existing) throw new Error("Sesi scoring tidak ditemukan.");
    if (existing.forbidden) {
      throw new AuthorizationError("Anda tidak memiliki izin mengubah sesi scoring ini.");
    }

    const assignedIds =
      actor.role === ROLES.COACH ? await getAssignedAthleteIdsForCoach(actor.coachId) : [];

    const allowed = canAccessScoringSession({
      actor,
      session: {
        athlete_id: existing.athleteId,
        recorded_by: existing.recordedBy,
        coach_id: existing.coachId,
        competition_id: existing.competitionId,
        status: existing.status,
      },
      assignedAthleteIds: assignedIds,
      mode: "write",
    });
    if (!allowed) {
      throw new AuthorizationError("Anda tidak memiliki izin mengubah sesi scoring ini.");
    }
    if (existing.status === "verified" && actor.role !== ROLES.SUPER_ADMIN) {
      throw new Error("Sesi yang sudah diverifikasi tidak dapat diubah.");
    }

    if (operation.type === "complete") {
      const { error } = await supabase
        .from("scoring_sessions")
        .update({ status: "completed", completed_at: new Date().toISOString() })
        .eq("id", sessionId);
      if (error) throw new Error(error.message);

      if (existing.accountScope !== "guest_trial") {
        await supabase.from("activity_logs").insert({
          actor_id: actor.userId,
          actor_role: actor.role,
          action: "SCORING_COMPLETED",
          entity_type: "scoring_session",
          entity_id: sessionId,
          details: {
            athleteName: existing.athleteName,
            category: existing.discipline,
            result: `${existing.totalScore} poin`,
          },
          status_label: "Tercatat",
          status_tone: "green",
        });
      }

      return getScoringSessionById(actor, sessionId);
    }

    if (operation.type === "evaluate") {
      assertPermission(actor, PERMISSIONS.SCORING_SESSION_EVALUATE);
      const { error } = await supabase
        .from("scoring_sessions")
        .update({
          coach_evaluation: operation.coachEvaluation || existing.coachEvaluation,
          status: operation.verify ? "verified" : existing.status,
        })
        .eq("id", sessionId);
      if (error) throw new Error(error.message);
      return getScoringSessionById(actor, sessionId);
    }

    const effectiveRule = buildEffectiveRule({
      ...(existing.rule || {}),
      targetFace: existing.targetFace,
      arrowsPerEnd: existing.arrowsPerEnd,
      plannedEnds: existing.plannedEnds,
    });

    const nextParticipants = existing.participants.map((p) => ({
      ...p,
      ends: [...(p.ends || [])],
    }));

    const syncParticipantEndsToDb = async (participant, computed) => {
      if (participant.id) {
        const { error: delErr } = await supabase
          .from("scoring_ends")
          .delete()
          .eq("scoring_session_id", sessionId)
          .eq("participant_id", participant.id);
        if (delErr) throw new Error(delErr.message);
      } else {
        const { error: delErr } = await supabase
          .from("scoring_ends")
          .delete()
          .eq("scoring_session_id", sessionId)
          .is("participant_id", null);
        if (delErr) throw new Error(delErr.message);
      }

      if (computed.ends.length > 0) {
        const { data: savedEnds, error: endErr } = await supabase
          .from("scoring_ends")
          .insert(
            computed.ends.map((end) => ({
              scoring_session_id: sessionId,
              participant_id: participant.id || null,
              end_number: end.endNumber,
              end_total: end.endTotal,
              running_total: end.runningTotal,
              x_count: end.xCount,
              ten_count: end.tenCount,
              miss_count: end.missCount,
            }))
          )
          .select("id, end_number");
        if (endErr) throw new Error(endErr.message);

        const endIdByNumber = new Map(
          (savedEnds || []).map((row) => [Number(row.end_number), row.id])
        );
        const allArrows = [];
        for (const end of computed.ends) {
          const savedEndId = endIdByNumber.get(Number(end.endNumber));
          if (!savedEndId) continue;
          for (const arrow of end.arrows) {
            allArrows.push({
              scoring_end_id: savedEndId,
              scoring_session_id: sessionId,
              participant_id: participant.id || null,
              arrow_number: arrow.arrowNumber,
              label: arrow.label,
              numeric_value: arrow.numericValue,
              is_x: arrow.isX,
              is_miss: arrow.isMiss,
              input_method: arrow.inputMethod || "button",
              coord_x: arrow.coordX,
              coord_y: arrow.coordY,
              recorded_by: actor.userId,
            });
          }
        }

        if (allArrows.length > 0) {
          const { error: arrowErr } = await supabase.from("arrow_scores").insert(allArrows);
          if (arrowErr) throw new Error(arrowErr.message);
        }
      }

      if (participant.id) {
        const { error: pErr } = await supabase
          .from("scoring_session_participants")
          .update({
            total_score: computed.totalScore,
            x_count: computed.xCount,
            ten_count: computed.tenCount,
            miss_count: computed.missCount,
            average_arrow: computed.averageArrow,
          })
          .eq("id", participant.id);
        if (pErr) throw new Error(pErr.message);
      }

      Object.assign(participant, computed);
    };

    if (operation.type === "save_end") {
      if (Array.isArray(operation.participantsEnds) && operation.participantsEnds.length > 0) {
        await Promise.all(
          operation.participantsEnds.map((item) => {
            const targetP = nextParticipants.find(
              (p) =>
                p.id === item.participantId ||
                String(p.participantOrder) === String(item.participantId)
            );
            if (!targetP) throw new Error("Peserta sesi skoring tidak ditemukan.");
            const computed = saveEndToEnds({
              ends: targetP.ends,
              endNumber: operation.endNumber,
              arrows: item.arrows,
              rule: effectiveRule,
            });
            return syncParticipantEndsToDb(targetP, computed);
          })
        );
      } else {
        const targetP =
          nextParticipants.find((p) => p.id === operation.participantId) ||
          nextParticipants[0];
        if (!targetP) throw new Error("Peserta sesi skoring tidak ditemukan.");
        const computed = saveEndToEnds({
          ends: targetP.ends,
          endNumber: operation.endNumber,
          arrows: operation.arrows,
          rule: effectiveRule,
        });
        await syncParticipantEndsToDb(targetP, computed);
      }
    } else {
      const targetP =
        nextParticipants.find((p) => p.id === operation.participantId) ||
        nextParticipants[0];
      if (!targetP) throw new Error("Peserta sesi skoring tidak ditemukan.");

      let computed;
      if (operation.type === "add") {
        computed = addArrowToEnds({
          ends: targetP.ends,
          endNumber: operation.endNumber,
          arrowInput: operation.arrowInput,
          rule: effectiveRule,
        });
      } else if (operation.type === "undo") {
        computed = undoLastArrow({ ends: targetP.ends, rule: effectiveRule });
      } else if (operation.type === "edit") {
        computed = editArrowInEnds({
          ends: targetP.ends,
          endNumber: operation.endNumber,
          arrowNumber: operation.arrowNumber,
          arrowInput: operation.arrowInput,
          rule: effectiveRule,
        });
      } else {
        throw new Error("Operasi scoring tidak dikenali.");
      }

      await syncParticipantEndsToDb(targetP, computed);
    }

    const sessionSummary = buildSessionSummaryFromParticipants(
      nextParticipants,
      existing.plannedEnds,
      existing.arrowsPerEnd
    );

    const { error: sesErr } = await supabase
      .from("scoring_sessions")
      .update({
        total_score: sessionSummary.totalScore,
        x_count: sessionSummary.xCount,
        ten_count: sessionSummary.tenCount,
        miss_count: sessionSummary.missCount,
        average_arrow: sessionSummary.averageArrow,
      })
      .eq("id", sessionId);
    if (sesErr) throw new Error(sesErr.message);

    return getScoringSessionById(actor, sessionId);
  }

  const store = getDummyStore();
  const session = store.scoringSessions.find((s) => s.id === sessionId);
  if (!session) throw new Error("Sesi scoring tidak ditemukan.");

  const assignedIds =
    actor.role === ROLES.COACH ? await getAssignedAthleteIdsForCoach(actor.coachId) : [];

  const allowed = canAccessScoringSession({
    actor,
    session: {
      athlete_id: session.athleteId,
      recorded_by: session.recordedBy,
      coach_id: session.coachId,
      competition_id: session.competitionId,
      status: session.status,
    },
    assignedAthleteIds: assignedIds,
    mode: "write",
  });
  if (!allowed) {
    throw new AuthorizationError("Anda tidak memiliki izin mengubah sesi scoring ini.");
  }

  if (session.status === "verified" && actor.role !== ROLES.SUPER_ADMIN) {
    throw new Error("Sesi yang sudah diverifikasi tidak dapat diubah.");
  }

  if (operation.type === "complete") {
    session.status = "completed";
    session.completedAt = new Date().toISOString();
    if (session.accountScope !== "guest_trial") {
      const ath = store.athletes.find((a) => a.id === session.athleteId);
      store.activityLogs.unshift({
        id: `log-${crypto.randomUUID().slice(0, 8)}`,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "SCORING_COMPLETED",
        entityType: "scoring_session",
        entityId: session.id,
        details: {
          athleteName: ath?.fullName || session.participants?.[0]?.participantName || "Atlet",
          category: session.discipline,
          result: `${session.totalScore} poin`,
        },
        statusLabel: "Tercatat",
        statusTone: "green",
        createdAt: new Date().toISOString(),
      });
    }
    return getScoringSessionById(actor, session.id);
  }

  if (operation.type === "evaluate") {
    assertPermission(actor, PERMISSIONS.SCORING_SESSION_EVALUATE);
    session.coachEvaluation = operation.coachEvaluation || session.coachEvaluation;
    session.status = operation.verify ? "verified" : session.status;
    return getScoringSessionById(actor, session.id);
  }

  const ruleFromStore = session.scoringRuleId
    ? store.scoringRules.find((r) => r.id === session.scoringRuleId)
    : null;
  const effectiveRule = buildEffectiveRule({
    ...(ruleFromStore || {}),
    targetFace: session.targetFace || ruleFromStore?.targetFace || "Perpatri_10ring",
    arrowsPerEnd: session.arrowsPerEnd,
    plannedEnds: session.plannedEnds,
  });

  if (!Array.isArray(session.participants) || session.participants.length === 0) {
    const ath = store.athletes.find((a) => a.id === session.athleteId);
    session.participants = [
      {
        id: "part-1",
        participantOrder: 1,
        participantName: ath?.fullName || "Atlet",
        athleteId: session.athleteId || null,
        ends: session.ends || [],
        totalScore: session.totalScore || 0,
        xCount: session.xCount || 0,
        tenCount: session.tenCount || 0,
        missCount: session.missCount || 0,
        averageArrow: session.averageArrow || 0,
      },
    ];
  }

  if (operation.type === "save_end") {
    if (Array.isArray(operation.participantsEnds) && operation.participantsEnds.length > 0) {
      for (const item of operation.participantsEnds) {
        const targetP = session.participants.find(
          (p) =>
            p.id === item.participantId ||
            String(p.participantOrder) === String(item.participantId)
        );
        if (!targetP) throw new Error("Peserta sesi skoring tidak ditemukan.");
        const computed = saveEndToEnds({
          ends: targetP.ends,
          endNumber: operation.endNumber,
          arrows: item.arrows,
          rule: effectiveRule,
        });
        Object.assign(targetP, computed);
      }
    } else {
      const targetP =
        session.participants.find((p) => p.id === operation.participantId) ||
        session.participants[0];
      const computed = saveEndToEnds({
        ends: targetP.ends,
        endNumber: operation.endNumber,
        arrows: operation.arrows,
        rule: effectiveRule,
      });
      Object.assign(targetP, computed);
    }
  } else {
    const targetP =
      session.participants.find((p) => p.id === operation.participantId) ||
      session.participants[0];
    let computed;
    if (operation.type === "add") {
      computed = addArrowToEnds({
        ends: targetP.ends,
        endNumber: operation.endNumber,
        arrowInput: operation.arrowInput,
        rule: effectiveRule,
      });
    } else if (operation.type === "undo") {
      computed = undoLastArrow({ ends: targetP.ends, rule: effectiveRule });
    } else if (operation.type === "edit") {
      computed = editArrowInEnds({
        ends: targetP.ends,
        endNumber: operation.endNumber,
        arrowNumber: operation.arrowNumber,
        arrowInput: operation.arrowInput,
        rule: effectiveRule,
      });
    } else {
      throw new Error("Operasi scoring tidak dikenali.");
    }
    Object.assign(targetP, computed);
  }

  session.ends = session.participants[0]?.ends || [];
  const summary = buildSessionSummaryFromParticipants(
    session.participants,
    session.plannedEnds,
    session.arrowsPerEnd
  );
  Object.assign(session, summary);
  return getScoringSessionById(actor, session.id);
}

export async function getLeaderboardData(actor, { discipline = "" } = {}) {
  assertPermission(actor, PERMISSIONS.LEADERBOARD_READ);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("scoring_sessions")
      .select(
        "athlete_id, scoring_mode, account_scope, discipline, distance_meters, total_score, x_count, ten_count, average_arrow, session_date, status, athlete:athlete_profiles(full_name, member_code)"
      )
      .eq("account_scope", "club")
      .neq("status", "cancelled");
    if (error) throw new Error(error.message);

    const bestByAthlete = new Map();
    for (const s of data || []) {
      if (!s.athlete_id || s.scoring_mode === "group" || s.account_scope === "guest_trial") continue;
      if (discipline && !s.discipline.toLowerCase().includes(discipline.toLowerCase())) {
        continue;
      }
      const existing = bestByAthlete.get(s.athlete_id);
      if (
        !existing ||
        s.total_score > existing.total_score ||
        (s.total_score === existing.total_score && s.x_count > existing.x_count)
      ) {
        bestByAthlete.set(s.athlete_id, s);
      }
    }

    return Array.from(bestByAthlete.values())
      .sort((a, b) => {
        if (b.total_score !== a.total_score) return b.total_score - a.total_score;
        if (b.x_count !== a.x_count) return b.x_count - a.x_count;
        return b.ten_count - a.ten_count;
      })
      .map((s, idx) => ({
        rank: idx + 1,
        rankLabel: String(idx + 1).padStart(2, "0"),
        athleteId: s.athlete_id,
        athleteName: s.athlete?.full_name || "Atlet",
        memberCode: s.athlete?.member_code || "-",
        discipline: s.discipline,
        distanceMeters: Number(s.distance_meters),
        totalScore: Number(s.total_score),
        xCount: Number(s.x_count),
        tenCount: Number(s.ten_count),
        averageArrow: Number(s.average_arrow),
        sessionDate: s.session_date,
      }));
  }

  const store = getDummyStore();
  const bestByAthlete = new Map();
  for (const session of store.scoringSessions) {
    if (
      session.status === "cancelled" ||
      !session.athleteId ||
      session.scoringMode === "group" ||
      session.accountScope === "guest_trial"
    ) {
      continue;
    }
    if (discipline && !session.discipline.toLowerCase().includes(discipline.toLowerCase())) {
      continue;
    }

    const existing = bestByAthlete.get(session.athleteId);
    if (
      !existing ||
      session.totalScore > existing.totalScore ||
      (session.totalScore === existing.totalScore && session.xCount > existing.xCount)
    ) {
      bestByAthlete.set(session.athleteId, session);
    }
  }

  return Array.from(bestByAthlete.values())
    .sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.xCount !== a.xCount) return b.xCount - a.xCount;
      return b.tenCount - a.tenCount;
    })
    .map((session, idx) => {
      const ath = store.athletes.find((a) => a.id === session.athleteId);
      return {
        rank: idx + 1,
        rankLabel: String(idx + 1).padStart(2, "0"),
        athleteId: session.athleteId,
        athleteName: ath?.fullName || "Atlet",
        memberCode: ath?.memberCode || "-",
        discipline: session.discipline,
        distanceMeters: session.distanceMeters,
        totalScore: session.totalScore,
        xCount: session.xCount,
        tenCount: session.tenCount,
        averageArrow: session.averageArrow,
        sessionDate: session.sessionDate,
      };
    });
}
