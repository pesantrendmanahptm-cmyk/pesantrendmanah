-- =============================================================================
-- PesanTrendManah — Migration 004: Skoring Individu, Skoring Bersama & 10-Ring PERPATRI
-- Mendukung judul sesi kustom, jarak/arrow/rambahan/kategori busur kustom,
-- mode Skoring Bersama multi-peserta (scoring_session_participants), dan target Perpatri_10ring.
-- Aman dijalankan ulang (idempotent).
-- =============================================================================

-- 1. Izinkan target_face 'Perpatri_10ring' pada scoring_rules
ALTER TABLE public.scoring_rules DROP CONSTRAINT IF EXISTS scoring_rules_target_face_check;
ALTER TABLE public.scoring_rules ADD CONSTRAINT scoring_rules_target_face_check CHECK (
  target_face IN (
    'Perpatri_10ring',
    'WA_122cm_10ring',
    'WA_80cm_10ring',
    'WA_80cm_6ring',
    'WA_40cm_3spot',
    'Indonesian_Traditional',
    'Field_Target',
    'Custom'
  )
);

-- 2. Kolom sesi kustom pada scoring_sessions
ALTER TABLE public.scoring_sessions ADD COLUMN IF NOT EXISTS session_title TEXT NOT NULL DEFAULT 'Sesi Skoring';
ALTER TABLE public.scoring_sessions ADD COLUMN IF NOT EXISTS scoring_mode TEXT NOT NULL DEFAULT 'individual';
ALTER TABLE public.scoring_sessions DROP CONSTRAINT IF EXISTS scoring_sessions_scoring_mode_check;
ALTER TABLE public.scoring_sessions ADD CONSTRAINT scoring_sessions_scoring_mode_check CHECK (
  scoring_mode IN ('individual', 'group')
);
ALTER TABLE public.scoring_sessions ALTER COLUMN scoring_rule_id DROP NOT NULL;
ALTER TABLE public.scoring_sessions ALTER COLUMN athlete_id DROP NOT NULL;
ALTER TABLE public.scoring_sessions ALTER COLUMN target_face SET DEFAULT 'Perpatri_10ring';

-- 3. Tabel peserta per sesi (dipakai untuk Individu maupun Skoring Bersama multi-nama)
CREATE TABLE IF NOT EXISTS public.scoring_session_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scoring_session_id UUID NOT NULL REFERENCES public.scoring_sessions(id) ON DELETE CASCADE,
  participant_order INTEGER NOT NULL DEFAULT 1 CHECK (participant_order >= 1),
  participant_name TEXT NOT NULL,
  athlete_id UUID REFERENCES public.athlete_profiles(id) ON DELETE SET NULL,
  total_score INTEGER NOT NULL DEFAULT 0 CHECK (total_score >= 0),
  x_count INTEGER NOT NULL DEFAULT 0 CHECK (x_count >= 0),
  ten_count INTEGER NOT NULL DEFAULT 0 CHECK (ten_count >= 0),
  miss_count INTEGER NOT NULL DEFAULT 0 CHECK (miss_count >= 0),
  average_arrow NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (scoring_session_id, participant_order)
);

CREATE INDEX IF NOT EXISTS idx_scoring_session_participants_session
  ON public.scoring_session_participants(scoring_session_id, participant_order);

DROP TRIGGER IF EXISTS trg_scoring_session_participants_updated_at ON public.scoring_session_participants;
CREATE TRIGGER trg_scoring_session_participants_updated_at
  BEFORE UPDATE ON public.scoring_session_participants
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Hubungkan scoring_ends dan arrow_scores ke participant_id
ALTER TABLE public.scoring_ends ADD COLUMN IF NOT EXISTS participant_id UUID REFERENCES public.scoring_session_participants(id) ON DELETE CASCADE;
ALTER TABLE public.arrow_scores ADD COLUMN IF NOT EXISTS participant_id UUID REFERENCES public.scoring_session_participants(id) ON DELETE CASCADE;

ALTER TABLE public.scoring_ends DROP CONSTRAINT IF EXISTS scoring_ends_scoring_session_id_end_number_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_scoring_ends_unique_participant
  ON public.scoring_ends(scoring_session_id, participant_id, end_number)
  WHERE participant_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_scoring_ends_unique_legacy
  ON public.scoring_ends(scoring_session_id, end_number)
  WHERE participant_id IS NULL;

-- 5. RLS scoring_sessions, scoring_session_participants, scoring_ends, arrow_scores
ALTER TABLE public.scoring_session_participants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "scoring_sessions_select" ON public.scoring_sessions;
CREATE POLICY "scoring_sessions_select" ON public.scoring_sessions
  FOR SELECT USING (
    public.is_super_admin()
    OR recorded_by = auth.uid()
    OR (athlete_id IS NOT NULL AND public.owns_athlete_profile(athlete_id))
    OR (public.is_coach() AND athlete_id IS NOT NULL AND public.coach_owns_athlete(athlete_id))
    OR (public.is_active_member_or_staff() AND competition_id IS NOT NULL)
  );

DROP POLICY IF EXISTS "scoring_sessions_insert" ON public.scoring_sessions;
CREATE POLICY "scoring_sessions_insert" ON public.scoring_sessions
  FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR (public.is_coach() AND (recorded_by = auth.uid() OR (athlete_id IS NOT NULL AND public.coach_owns_athlete(athlete_id))))
    OR (public.is_active_member_or_staff() AND recorded_by = auth.uid() AND (athlete_id IS NULL OR public.owns_athlete_profile(athlete_id)))
  );

DROP POLICY IF EXISTS "scoring_sessions_update" ON public.scoring_sessions;
CREATE POLICY "scoring_sessions_update" ON public.scoring_sessions
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR (public.is_coach() AND (recorded_by = auth.uid() OR (athlete_id IS NOT NULL AND public.coach_owns_athlete(athlete_id))))
    OR (public.is_active_member_or_staff() AND ((athlete_id IS NOT NULL AND public.owns_athlete_profile(athlete_id)) OR (athlete_id IS NULL AND recorded_by = auth.uid())) AND status = 'in_progress')
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_coach() AND (recorded_by = auth.uid() OR (athlete_id IS NOT NULL AND public.coach_owns_athlete(athlete_id))))
    OR (public.is_active_member_or_staff() AND ((athlete_id IS NOT NULL AND public.owns_athlete_profile(athlete_id)) OR (athlete_id IS NULL AND recorded_by = auth.uid())) AND status IN ('in_progress', 'completed', 'cancelled'))
  );

DROP POLICY IF EXISTS "scoring_session_participants_select" ON public.scoring_session_participants;
CREATE POLICY "scoring_session_participants_select" ON public.scoring_session_participants
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR ss.recorded_by = auth.uid()
          OR (ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id))
          OR (public.is_coach() AND ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))
          OR (public.is_active_member_or_staff() AND ss.competition_id IS NOT NULL)
        )
    )
  );

DROP POLICY IF EXISTS "scoring_session_participants_manage" ON public.scoring_session_participants;
CREATE POLICY "scoring_session_participants_manage" ON public.scoring_session_participants
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR (public.is_coach() AND (ss.recorded_by = auth.uid() OR (ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))))
          OR (public.is_active_member_or_staff() AND ((ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id)) OR (ss.athlete_id IS NULL AND ss.recorded_by = auth.uid())) AND ss.status = 'in_progress')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR (public.is_coach() AND (ss.recorded_by = auth.uid() OR (ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))))
          OR (public.is_active_member_or_staff() AND ((ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id)) OR (ss.athlete_id IS NULL AND ss.recorded_by = auth.uid())) AND ss.status = 'in_progress')
        )
    )
  );

DROP POLICY IF EXISTS "scoring_ends_select" ON public.scoring_ends;
CREATE POLICY "scoring_ends_select" ON public.scoring_ends
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR ss.recorded_by = auth.uid()
          OR (ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id))
          OR (public.is_coach() AND ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))
          OR (public.is_active_member_or_staff() AND ss.competition_id IS NOT NULL)
        )
    )
  );

DROP POLICY IF EXISTS "scoring_ends_manage" ON public.scoring_ends;
CREATE POLICY "scoring_ends_manage" ON public.scoring_ends
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR (public.is_coach() AND (ss.recorded_by = auth.uid() OR (ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))))
          OR (public.is_active_member_or_staff() AND ((ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id)) OR (ss.athlete_id IS NULL AND ss.recorded_by = auth.uid())) AND ss.status = 'in_progress')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR (public.is_coach() AND (ss.recorded_by = auth.uid() OR (ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))))
          OR (public.is_active_member_or_staff() AND ((ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id)) OR (ss.athlete_id IS NULL AND ss.recorded_by = auth.uid())) AND ss.status = 'in_progress')
        )
    )
  );

DROP POLICY IF EXISTS "arrow_scores_select" ON public.arrow_scores;
CREATE POLICY "arrow_scores_select" ON public.arrow_scores
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR ss.recorded_by = auth.uid()
          OR (ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id))
          OR (public.is_coach() AND ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))
          OR (public.is_active_member_or_staff() AND ss.competition_id IS NOT NULL)
        )
    )
  );

DROP POLICY IF EXISTS "arrow_scores_manage" ON public.arrow_scores;
CREATE POLICY "arrow_scores_manage" ON public.arrow_scores
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR (public.is_coach() AND (ss.recorded_by = auth.uid() OR (ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))))
          OR (public.is_active_member_or_staff() AND ((ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id)) OR (ss.athlete_id IS NULL AND ss.recorded_by = auth.uid())) AND ss.status = 'in_progress')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR (public.is_coach() AND (ss.recorded_by = auth.uid() OR (ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))))
          OR (public.is_active_member_or_staff() AND ((ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id)) OR (ss.athlete_id IS NULL AND ss.recorded_by = auth.uid())) AND ss.status = 'in_progress')
        )
    )
  );

-- 6. Seed aturan default PERPATRI 10-Ring
INSERT INTO public.scoring_rules (
  code, name, discipline, target_face, distance_meters,
  arrows_per_end, total_ends, score_format, x_value,
  allow_target_tap, ring_values, competition_rule_notes, is_active
)
VALUES (
  'PTM-PERPATRI-10',
  'PERPATRI 10-Ring Tradisional (6 Panah x 5 Rambahan)',
  'Barebow Standart',
  'Perpatri_10ring',
  30,
  6,
  5,
  'x_10_to_1_m',
  10,
  TRUE,
  '["X","10","9","8","7","6","5","4","3","2","1","M"]'::JSONB,
  'Target face resmi 10 Ring PERPATRI (Biru 1-2, Putih 3-4, Merah 5-6, Hitam 7-8, Kuning 9-10-X).',
  TRUE
)
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    target_face = EXCLUDED.target_face,
    distance_meters = EXCLUDED.distance_meters,
    arrows_per_end = EXCLUDED.arrows_per_end,
    total_ends = EXCLUDED.total_ends,
    score_format = EXCLUDED.score_format,
    ring_values = EXCLUDED.ring_values,
    is_active = EXCLUDED.is_active;

-- 7. Grants untuk tabel baru
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.scoring_session_participants TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.scoring_session_participants TO service_role;
