export function mapProfileRow(row) {
  if (!row) return null;
  const superAdminRec = Array.isArray(row.super_admin_profile)
    ? row.super_admin_profile[0]
    : row.super_admin_profile;
  const coachRec = Array.isArray(row.coach_profile) ? row.coach_profile[0] : row.coach_profile;
  const athleteRec = Array.isArray(row.athlete_profile)
    ? row.athlete_profile[0]
    : row.athlete_profile;

  let roleTable = null;
  let roleCode = null;
  if (row.primary_role === "super_admin") {
    roleTable = "super_admin_profiles";
    roleCode = superAdminRec?.admin_code || null;
  } else if (row.primary_role === "coach") {
    roleTable = "coach_profiles";
    roleCode = coachRec?.coach_code || null;
  } else if (row.primary_role === "member") {
    roleTable = "athlete_profiles";
    roleCode = athleteRec?.member_code || null;
  }

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone,
    avatarUrl: row.avatar_url,
    primaryRole: row.primary_role,
    status: row.status,
    roleTable,
    roleCode,
    createdAt: row.created_at,
  };
}

export function mapSuperAdminRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    profileId: row.profile_id,
    adminCode: row.admin_code,
    fullName: row.full_name || row.profile?.full_name || "Super Admin",
    email: row.email || row.profile?.email || "",
    phone: row.phone || row.profile?.phone || null,
    avatarUrl: row.avatar_url || row.profile?.avatar_url || null,
    positionTitle: row.position_title || "Administrator Utama",
    status: row.status || "active",
    joinedAt: row.joined_at,
  };
}

export function mapCoachRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    profileId: row.profile_id,
    coachCode: row.coach_code,
    fullName: row.full_name || row.profile?.full_name || "Pelatih",
    email: row.email || row.profile?.email || "",
    phone: row.phone || row.profile?.phone || null,
    avatarUrl: row.avatar_url || row.profile?.avatar_url || null,
    specialization: row.specialization,
    certificationLevel: row.certification_level,
    experienceYears: Number(row.experience_years ?? 0),
    bio: row.bio,
    status: row.status,
    joinedAt: row.joined_at,
  };
}

export function mapAthleteRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    profileId: row.profile_id,
    memberCode: row.member_code,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    gender: row.gender,
    dateOfBirth: row.date_of_birth,
    ageYears: row.age_years ?? null,
    schoolOrigin: row.school_origin ?? null,
    registrationPackageId: row.registration_package_id ?? null,
    phone: row.phone,
    email: row.email,
    address: row.address,
    joinDate: row.join_date,
    membershipStatus: row.membership_status,
    primaryDiscipline: row.primary_discipline,
    coachId: row.coach_id,
    coachName: row.coach?.profile?.full_name || row.coachName || "Belum ditentukan",
    notes: row.notes,
  };
}

export function mapTrainingRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    sessionType: row.session_type,
    discipline: row.discipline,
    sessionDate: row.session_date,
    startTime: String(row.start_time || "08:00").slice(0, 5),
    endTime: String(row.end_time || "10:00").slice(0, 5),
    location: row.location,
    coachId: row.coach_id,
    coachName: row.coach?.profile?.full_name || "Belum ditentukan",
    maxParticipants: row.max_participants,
    status: row.status,
    notes: row.notes,
    participants: (row.participants || []).map((p) => ({
      athleteId: p.athlete_id,
      attendanceStatus: p.attendance_status,
      athleteName: p.athlete?.full_name || "Atlet",
      memberCode: p.athlete?.member_code || "-",
      discipline: p.athlete?.primary_discipline || "-",
    })),
  };
}

export function mapScoringRuleRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    discipline: row.discipline,
    targetFace: row.target_face,
    distanceMeters: Number(row.distance_meters),
    arrowsPerEnd: Number(row.arrows_per_end),
    totalEnds: Number(row.total_ends),
    scoreFormat: row.score_format,
    xValue: Number(row.x_value ?? 10),
    allowTargetTap: Boolean(row.allow_target_tap),
    ringValues: Array.isArray(row.ring_values) ? row.ring_values : [],
    competitionRuleNotes: row.competition_rule_notes,
    isActive: Boolean(row.is_active),
  };
}

function mapRawEnd(end) {
  return {
    id: end.id,
    participantId: end.participant_id || null,
    endNumber: Number(end.end_number),
    endTotal: Number(end.end_total),
    runningTotal: Number(end.running_total),
    xCount: Number(end.x_count),
    tenCount: Number(end.ten_count),
    missCount: Number(end.miss_count),
    arrows: [...(end.arrow_scores || [])]
      .sort((a, b) => a.arrow_number - b.arrow_number)
      .map((a) => ({
        id: a.id,
        arrowNumber: Number(a.arrow_number),
        label: a.label,
        numericValue: Number(a.numeric_value),
        isX: Boolean(a.is_x),
        isMiss: Boolean(a.is_miss),
        inputMethod: a.input_method,
        coordX: a.coord_x !== null && a.coord_x !== undefined ? Number(a.coord_x) : null,
        coordY: a.coord_y !== null && a.coord_y !== undefined ? Number(a.coord_y) : null,
      })),
  };
}

export function mapScoringSessionRow(row) {
  if (!row) return null;
  const plannedEnds = Number(row.planned_ends);
  const arrowsPerEnd = Number(row.arrows_per_end);
  const ruleObj = row.rule ? mapScoringRuleRow(row.rule) : null;
  const allMappedEnds = [...(row.scoring_ends || [])]
    .sort((a, b) => a.end_number - b.end_number)
    .map(mapRawEnd);

  const rawParticipants = [...(row.scoring_session_participants || [])].sort(
    (a, b) => Number(a.participant_order) - Number(b.participant_order)
  );

  const hasExplicitParticipants = rawParticipants.length > 0;
  const participants = hasExplicitParticipants
    ? rawParticipants.map((p, index) => {
        const pEnds = allMappedEnds.filter(
          (e) => e.participantId === p.id || (index === 0 && !e.participantId)
        );
        const pArrowsCount = pEnds.reduce((sum, e) => sum + e.arrows.length, 0);
        return {
          id: p.id,
          participantOrder: Number(p.participant_order),
          participantName: p.participant_name,
          athleteId: p.athlete_id || null,
          ends: pEnds,
          totalScore: Number(p.total_score ?? 0),
          xCount: Number(p.x_count ?? 0),
          tenCount: Number(p.ten_count ?? 0),
          missCount: Number(p.miss_count ?? 0),
          averageArrow: Number(p.average_arrow ?? 0),
          totalArrowsRecorded: pArrowsCount,
          isComplete:
            pEnds.length === plannedEnds &&
            pEnds.every((e) => e.arrows.length === arrowsPerEnd),
        };
      })
    : [
        {
          id: null,
          participantOrder: 1,
          participantName: row.athlete?.full_name || "Atlet",
          athleteId: row.athlete_id || null,
          ends: allMappedEnds,
          totalScore: Number(row.total_score ?? 0),
          xCount: Number(row.x_count ?? 0),
          tenCount: Number(row.ten_count ?? 0),
          missCount: Number(row.miss_count ?? 0),
          averageArrow: Number(row.average_arrow ?? 0),
          totalArrowsRecorded: allMappedEnds.reduce((sum, e) => sum + e.arrows.length, 0),
          isComplete:
            allMappedEnds.length === plannedEnds &&
            allMappedEnds.every((e) => e.arrows.length === arrowsPerEnd),
        },
      ];

  const primaryEnds = participants[0]?.ends || allMappedEnds;
  const totalArrowsRecorded = primaryEnds.reduce((sum, e) => sum + e.arrows.length, 0);
  const maxPossibleArrows = plannedEnds * arrowsPerEnd;
  const scoringMode = row.scoring_mode || "individual";

  return {
    id: row.id,
    sessionTitle:
      row.session_title ||
      ruleObj?.name ||
      `${row.discipline || "Panahan"} · ${row.distance_meters || 30}m`,
    scoringMode,
    accountScope: row.account_scope || "club",
    athleteId: row.athlete_id,
    athleteName: row.athlete?.full_name || participants[0]?.participantName || "Atlet",
    memberCode: row.athlete?.member_code || "-",
    recordedBy: row.recorded_by,
    coachId: row.coach_id,
    scoringRuleId: row.scoring_rule_id,
    rule: ruleObj,
    ruleName: ruleObj?.name || row.discipline,
    trainingSessionId: row.training_session_id,
    latberEventId: row.latber_event_id,
    competitionId: row.competition_id,
    activityType: row.activity_type,
    discipline: row.discipline,
    distanceMeters: Number(row.distance_meters),
    targetFace: row.target_face || "Perpatri_10ring",
    arrowsPerEnd,
    plannedEnds,
    sessionDate: row.session_date,
    totalScore: Number(row.total_score),
    xCount: Number(row.x_count),
    tenCount: Number(row.ten_count),
    missCount: Number(row.miss_count),
    averageArrow: Number(row.average_arrow),
    totalArrowsRecorded,
    maxPossibleArrows,
    maxPossibleScore:
      plannedEnds * arrowsPerEnd * Number(ruleObj?.xValue ?? 10),
    isComplete:
      scoringMode === "group" && participants.length > 0
        ? participants.every((p) => p.isComplete)
        : primaryEnds.length === plannedEnds &&
          primaryEnds.every((e) => e.arrows.length === arrowsPerEnd),
    ends: primaryEnds,
    participants,
    status: row.status,
    coachEvaluation: row.coach_evaluation,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

export function mapProductRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    categoryId: row.category_id,
    categoryLabel: row.category_label || "PERLENGKAPAN",
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    subtitle: row.subtitle || "",
    description: row.description || "",
    priceIdr: Number(row.price_idr),
    stockQuantity: Number(row.stock_quantity),
    imageUrl: row.image_url || "/images/figma/product-quiver-field-pro.png",
    isFeatured: Boolean(row.is_featured),
    isActive: Boolean(row.is_active),
  };
}

export function mapOrderRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    orderNumber: row.order_number,
    userId: row.user_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerEmail: row.customer_email,
    shippingAddress: row.shipping_address,
    shippingNotes: row.shipping_notes,
    subtotalIdr: Number(row.subtotal_idr),
    shippingCostIdr: Number(row.shipping_cost_idr),
    totalIdr: Number(row.total_idr),
    orderStatus: row.order_status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    paymentReference: row.payment_reference,
    paymentNotes: row.payment_notes,
    verificationNotes: row.verification_notes,
    items: (row.order_items || []).map((item) => ({
      productId: item.product_id,
      productName: item.product_name,
      variantName: item.variant_name,
      unitPriceIdr: Number(item.unit_price_idr),
      quantity: Number(item.quantity),
      lineTotalIdr: Number(item.line_total_idr),
    })),
    createdAt: row.created_at,
  };
}
