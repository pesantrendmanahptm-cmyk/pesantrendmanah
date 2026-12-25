import crypto from "node:crypto";
import { PERMISSIONS, ROLES } from "@/lib/permissions/constants";
import { assertPermission } from "@/lib/permissions/guard";
import { getDummyStore } from "@/lib/store/dummy-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mapTrainingRow } from "@/lib/supabase/mappers";

export async function listTrainingSessions(actor) {
  assertPermission(actor, PERMISSIONS.TRAINING_READ);
  const isGuestViewer = actor.role === ROLES.GUEST;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const selectCols = isGuestViewer
      ? "id, title, description, session_type, discipline, session_date, start_time, end_time, location, coach_id, max_participants, status"
      : "*, coach:coach_profiles(id, profile:profiles(full_name)), participants:training_participants(athlete_id, attendance_status, athlete:athlete_profiles(full_name, member_code, primary_discipline))";

    const { data, error } = await supabase
      .from("training_sessions")
      .select(selectCols)
      .order("session_date", { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map((row) =>
      mapTrainingRow(isGuestViewer ? { ...row, participants: [] } : row)
    );
  }

  const store = getDummyStore();
  return store.trainingSessions
    .map((session) => {
      const coach = isGuestViewer
        ? null
        : store.coaches.find((c) => c.id === session.coachId);
      const participants = isGuestViewer
        ? []
        : session.participants.map((p) => {
            const ath = store.athletes.find((a) => a.id === p.athleteId);
            return {
              ...p,
              athleteName: ath?.fullName || "Atlet",
              memberCode: ath?.memberCode || "-",
              discipline: ath?.primaryDiscipline || "-",
            };
          });
      return {
        ...session,
        notes: isGuestViewer ? "" : session.notes,
        coachName: coach?.fullName || "Pelatih PesanTrendManah",
        participants,
      };
    })
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate));
}

export async function createTrainingSession(actor, payload) {
  assertPermission(actor, PERMISSIONS.TRAINING_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: created, error } = await supabase
      .from("training_sessions")
      .insert({
        title: payload.title,
        description: payload.description || "",
        session_type: payload.sessionType || "regular",
        discipline: payload.discipline || "Barebow Standart",
        session_date: payload.sessionDate,
        start_time: payload.startTime,
        end_time: payload.endTime,
        location: payload.location,
        coach_id: payload.coachId || actor.coachId || null,
        max_participants: payload.maxParticipants || 20,
        status: payload.status || "scheduled",
        notes: payload.notes || "",
        created_by: actor.userId,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);

    if (Array.isArray(payload.participantIds) && payload.participantIds.length > 0) {
      await supabase.from("training_participants").insert(
        payload.participantIds.map((athleteId) => ({
          training_session_id: created.id,
          athlete_id: athleteId,
          attendance_status: "registered",
        }))
      );
    }

    return mapTrainingRow({ ...created, participants: [] });
  }

  const store = getDummyStore();
  const newSession = {
    id: `trn-${crypto.randomUUID().slice(0, 8)}`,
    title: payload.title,
    description: payload.description || "",
    sessionType: payload.sessionType || "regular",
    discipline: payload.discipline || "Barebow Standart",
    sessionDate: payload.sessionDate,
    startTime: payload.startTime,
    endTime: payload.endTime,
    location: payload.location,
    coachId: payload.coachId || actor.coachId || "coach-1",
    maxParticipants: payload.maxParticipants || 20,
    status: payload.status || "scheduled",
    notes: payload.notes || "",
    participants: (payload.participantIds || []).map((athleteId) => ({
      athleteId,
      attendanceStatus: "registered",
    })),
  };

  store.trainingSessions.push(newSession);
  store.activityLogs.unshift({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    actorId: actor.userId,
    actorRole: actor.role,
    action: "TRAINING_CREATED",
    entityType: "training_session",
    entityId: newSession.id,
    details: { athleteName: newSession.title, category: newSession.discipline, result: newSession.location },
    statusLabel: "Terjadwal",
    statusTone: "green",
    createdAt: new Date().toISOString(),
  });

  return newSession;
}

export async function updateTrainingSession(actor, sessionId, payload) {
  assertPermission(actor, PERMISSIONS.TRAINING_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("training_sessions")
      .update({
        title: payload.title,
        description: payload.description,
        session_type: payload.sessionType,
        discipline: payload.discipline,
        session_date: payload.sessionDate,
        start_time: payload.startTime,
        end_time: payload.endTime,
        location: payload.location,
        coach_id: payload.coachId,
        status: payload.status,
        notes: payload.notes,
      })
      .eq("id", sessionId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapTrainingRow({ ...data, participants: [] });
  }

  const store = getDummyStore();
  const session = store.trainingSessions.find((s) => s.id === sessionId);
  if (!session) throw new Error("Sesi latihan tidak ditemukan.");

  Object.assign(session, {
    title: payload.title ?? session.title,
    description: payload.description ?? session.description,
    sessionType: payload.sessionType ?? session.sessionType,
    discipline: payload.discipline ?? session.discipline,
    sessionDate: payload.sessionDate ?? session.sessionDate,
    startTime: payload.startTime ?? session.startTime,
    endTime: payload.endTime ?? session.endTime,
    location: payload.location ?? session.location,
    coachId: payload.coachId ?? session.coachId,
    status: payload.status ?? session.status,
    notes: payload.notes ?? session.notes,
  });

  if (Array.isArray(payload.participants)) {
    session.participants = payload.participants;
  }

  return session;
}

export async function deleteTrainingSession(actor, sessionId) {
  assertPermission(actor, PERMISSIONS.TRAINING_DELETE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("training_sessions")
      .delete()
      .eq("id", sessionId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapTrainingRow({ ...data, participants: [] });
  }

  const store = getDummyStore();
  const idx = store.trainingSessions.findIndex((s) => s.id === sessionId);
  if (idx === -1) throw new Error("Sesi latihan tidak ditemukan.");
  const [removed] = store.trainingSessions.splice(idx, 1);
  return removed;
}

export async function listLatberEvents(actor) {
  assertPermission(actor, PERMISSIONS.LATBER_READ);
  const isGuestViewer = actor.role === ROLES.GUEST;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const selectCols = isGuestViewer
      ? "id, title, description, event_date, start_time, end_time, location, discipline, distance_meters, status"
      : "*, organizer:coach_profiles(id, profile:profiles(full_name)), participants:latber_participants(athlete_id, total_score, rank, athlete:athlete_profiles(full_name, primary_discipline))";

    const { data, error } = await supabase
      .from("latber_events")
      .select(selectCols)
      .order("event_date", { ascending: false });
    if (error) throw new Error(error.message);

    return (data || []).map((ev) => ({
      id: ev.id,
      title: ev.title,
      description: ev.description,
      eventDate: ev.event_date,
      startTime: String(ev.start_time || "08:00").slice(0, 5),
      endTime: String(ev.end_time || "11:00").slice(0, 5),
      location: ev.location,
      discipline: ev.discipline,
      distanceMeters: ev.distance_meters,
      organizerCoachId: ev.organizer_coach_id || null,
      organizerName: ev.organizer?.profile?.full_name || "Tim Pelatih",
      status: ev.status,
      notes: isGuestViewer ? "" : ev.notes,
      participants: isGuestViewer
        ? []
        : (ev.participants || []).map((p) => ({
            athleteId: p.athlete_id,
            totalScore: p.total_score,
            rank: p.rank,
            athleteName: p.athlete?.full_name || "Atlet",
            discipline: p.athlete?.primary_discipline || "-",
          })),
    }));
  }

  const store = getDummyStore();
  return store.latberEvents.map((ev) => {
    const coach = isGuestViewer
      ? null
      : store.coaches.find((c) => c.id === ev.organizerCoachId);
    return {
      ...ev,
      notes: isGuestViewer ? "" : ev.notes,
      organizerName: coach?.fullName || "Tim Pelatih",
      participants: isGuestViewer
        ? []
        : ev.participants.map((p) => {
            const ath = store.athletes.find((a) => a.id === p.athleteId);
            return {
              ...p,
              athleteName: ath?.fullName || "Atlet",
              discipline: ath?.primaryDiscipline || "-",
            };
          }),
    };
  });
}

export async function createLatberEvent(actor, payload) {
  assertPermission(actor, PERMISSIONS.LATBER_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("latber_events")
      .insert({
        title: payload.title,
        description: payload.description || "",
        event_date: payload.eventDate,
        start_time: payload.startTime,
        end_time: payload.endTime,
        location: payload.location,
        discipline: payload.discipline || "All",
        distance_meters: payload.distanceMeters || 30,
        organizer_coach_id: payload.organizerCoachId || actor.coachId || null,
        status: payload.status || "upcoming",
        notes: payload.notes || "",
        created_by: actor.userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    return {
      id: data.id,
      title: data.title,
      eventDate: data.event_date,
      startTime: String(data.start_time).slice(0, 5),
      endTime: String(data.end_time).slice(0, 5),
      location: data.location,
      discipline: data.discipline,
      distanceMeters: data.distance_meters,
      status: data.status,
      participants: [],
    };
  }

  const store = getDummyStore();
  const ev = {
    id: `lat-${crypto.randomUUID().slice(0, 8)}`,
    title: payload.title,
    description: payload.description || "",
    eventDate: payload.eventDate,
    startTime: payload.startTime,
    endTime: payload.endTime,
    location: payload.location,
    discipline: payload.discipline || "All",
    distanceMeters: payload.distanceMeters || 30,
    organizerCoachId: payload.organizerCoachId || actor.coachId || "coach-1",
    status: payload.status || "upcoming",
    notes: payload.notes || "",
    participants: [],
  };
  store.latberEvents.unshift(ev);
  return ev;
}

export async function listCompetitions(actor) {
  assertPermission(actor, PERMISSIONS.COMPETITIONS_READ);
  const isGuestViewer = actor.role === ROLES.GUEST;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const selectCols = isGuestViewer
      ? "id, title, slug, description, level, discipline, start_date, end_date, registration_deadline, location, rules_summary, status"
      : "*, participants:competition_participants(*, athlete:athlete_profiles(full_name, member_code))";

    const { data, error } = await supabase
      .from("competitions")
      .select(selectCols)
      .order("start_date", { ascending: false });
    if (error) throw new Error(error.message);

    return (data || []).map((comp) => ({
      id: comp.id,
      title: comp.title,
      slug: comp.slug,
      description: comp.description,
      level: comp.level,
      discipline: comp.discipline,
      startDate: comp.start_date,
      endDate: comp.end_date,
      registrationDeadline: comp.registration_deadline,
      location: comp.location,
      rulesSummary: comp.rules_summary,
      status: comp.status,
      participants: isGuestViewer
        ? []
        : [...(comp.participants || [])]
            .sort((a, b) => (b.final_score || 0) - (a.final_score || 0))
            .map((p, idx) => ({
              athleteId: p.athlete_id,
              categoryName: p.category_name,
              division: p.division,
              distanceMeters: p.distance_meters,
              targetNumber: p.target_number,
              finalScore: p.final_score,
              xCount: p.x_count,
              tenCount: p.ten_count,
              rank: idx + 1,
              athleteName: p.athlete?.full_name || "Atlet",
              memberCode: p.athlete?.member_code || "-",
            })),
    }));
  }

  const store = getDummyStore();
  return store.competitions.map((comp) => ({
    ...comp,
    participants: isGuestViewer
      ? []
      : [...comp.participants]
          .sort((a, b) => (b.finalScore || 0) - (a.finalScore || 0))
          .map((p, idx) => {
            const ath = store.athletes.find((a) => a.id === p.athleteId);
            return {
              ...p,
              rank: idx + 1,
              athleteName: ath?.fullName || "Atlet",
              memberCode: ath?.memberCode || "-",
            };
          }),
  }));
}

export async function createCompetition(actor, payload) {
  assertPermission(actor, PERMISSIONS.COMPETITIONS_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("competitions")
      .insert({
        title: payload.title,
        slug: payload.slug,
        description: payload.description || "",
        level: payload.level || "internal",
        discipline: payload.discipline || "Barebow Standart",
        start_date: payload.startDate,
        end_date: payload.endDate,
        registration_deadline: payload.registrationDeadline || null,
        location: payload.location,
        rules_summary: payload.rulesSummary || "",
        status: payload.status || "upcoming",
        created_by: actor.userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    return {
      id: data.id,
      title: data.title,
      slug: data.slug,
      level: data.level,
      discipline: data.discipline,
      startDate: data.start_date,
      endDate: data.end_date,
      location: data.location,
      status: data.status,
      participants: [],
    };
  }

  const store = getDummyStore();
  const comp = {
    id: `comp-${crypto.randomUUID().slice(0, 8)}`,
    title: payload.title,
    slug: payload.slug,
    description: payload.description || "",
    level: payload.level || "internal",
    discipline: payload.discipline || "Barebow Standart",
    startDate: payload.startDate,
    endDate: payload.endDate,
    registrationDeadline: payload.registrationDeadline || null,
    location: payload.location,
    rulesSummary: payload.rulesSummary || "",
    status: payload.status || "upcoming",
    participants: [],
  };
  store.competitions.unshift(comp);
  return comp;
}

export async function listClubContents(actor) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const [{ data: contents }, { data: gallery }] = await Promise.all([
      supabase.from("club_contents").select("*").order("created_at", { ascending: false }),
      supabase.from("club_gallery").select("*").order("sort_order", { ascending: true }),
    ]);
    return {
      contents: (contents || []).map((c) => ({
        id: c.id,
        contentType: c.content_type,
        title: c.title,
        slug: c.slug,
        summary: c.summary,
        body: c.body,
        metadata: c.metadata || {},
        status: c.status,
        publishedAt: c.published_at,
      })),
      gallery: (gallery || []).map((g) => ({
        id: g.id,
        title: g.title,
        caption: g.caption,
        imageUrl: g.image_url,
        category: g.category,
        takenAt: g.taken_at,
        status: g.status,
      })),
    };
  }

  const store = getDummyStore();
  if (!actor || actor.role === "guest") {
    return {
      contents: store.clubContents.filter((c) => c.status === "published"),
      gallery: store.clubGallery.filter((g) => g.status === "published"),
    };
  }
  return {
    contents: store.clubContents,
    gallery: store.clubGallery,
  };
}

export async function upsertClubContent(actor, payload) {
  const isCore = ["club_profile", "vision_mission", "contact"].includes(payload.contentType);
  assertPermission(
    actor,
    isCore ? PERMISSIONS.CONTENT_MANAGE_CLUB_CORE : PERMISSIONS.CONTENT_MANAGE_EDITORIAL
  );

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (payload.id) {
      const updateFields = {
        title: payload.title,
        summary: payload.summary,
        body: payload.body,
        status: payload.status,
        published_at: payload.status === "published" ? new Date().toISOString() : null,
      };
      if (payload.metadata !== undefined) {
        updateFields.metadata = payload.metadata || {};
      }
      const { data, error } = await supabase
        .from("club_contents")
        .update(updateFields)
        .eq("id", payload.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        contentType: data.content_type,
        title: data.title,
        slug: data.slug,
        summary: data.summary,
        body: data.body,
        metadata: data.metadata || {},
        status: data.status,
        publishedAt: data.published_at,
      };
    }

    const { data, error } = await supabase
      .from("club_contents")
      .insert({
        content_type: payload.contentType || "news",
        title: payload.title,
        slug:
          payload.slug ||
          `${payload.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}`,
        summary: payload.summary || "",
        body: payload.body || "",
        metadata: payload.metadata || {},
        status: payload.status || "draft",
        published_at: payload.status === "published" ? new Date().toISOString() : null,
        author_id: actor.userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      contentType: data.content_type,
      title: data.title,
      slug: data.slug,
      summary: data.summary,
      body: data.body,
      metadata: data.metadata || {},
      status: data.status,
      publishedAt: data.published_at,
    };
  }

  const store = getDummyStore();
  if (payload.id) {
    const existing = store.clubContents.find((c) => c.id === payload.id);
    if (!existing) throw new Error("Konten tidak ditemukan.");
    Object.assign(existing, {
      title: payload.title ?? existing.title,
      summary: payload.summary ?? existing.summary,
      body: payload.body ?? existing.body,
      metadata: payload.metadata !== undefined ? payload.metadata || {} : existing.metadata || {},
      status: payload.status ?? existing.status,
      publishedAt:
        payload.status === "published" && !existing.publishedAt
          ? new Date().toISOString().slice(0, 10)
          : existing.publishedAt,
    });
    return existing;
  }

  const created = {
    id: `cnt-${crypto.randomUUID().slice(0, 8)}`,
    contentType: payload.contentType || "news",
    title: payload.title,
    slug:
      payload.slug ||
      `${payload.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}`,
    summary: payload.summary || "",
    body: payload.body || "",
    metadata: payload.metadata || {},
    status: payload.status || "draft",
    publishedAt: payload.status === "published" ? new Date().toISOString().slice(0, 10) : null,
  };
  store.clubContents.unshift(created);
  return created;
}
