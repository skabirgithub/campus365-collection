-- ============================================================================
-- Campus365 Bangladesh University Admission Master Relational Database (v2.0)
-- Interactive App-Ready Schema (SQLite 3 & PostgreSQL 14+ / Supabase Compatible)
-- Generated: 2026-12-27T08:25:14.691Z
-- ============================================================================
-- Highlights:
--   * 11 Normalized Relational Tables + 26 Composite Indexes + 8 App Views
--   * Explicit Question Repetition Graph (question_relations) across Universities, Units & Years
--   * 100% Local Media Mapping (question_media) with Section + Position Index (ZERO external URLs)
--   * Multi-Source Answer Cross-Check Audit Trail (question_cross_checks)
--   * Student-Friendly Multi-Tier Explanations (explanation_short, explanation_detailed, explanation_quality)
-- ============================================================================
-- Quick Import:
--   SQLite 3   : sqlite3 campus365_app_master.db < campus365_app_master.sql
--   PostgreSQL : psql -d campus365_app -f campus365_app_master.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS universities (
  university_id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_bn TEXT,
  cluster_type TEXT,
  exam_count INTEGER DEFAULT 0,
  total_appearances INTEGER DEFAULT 0,
  unique_questions INTEGER DEFAULT 0,
  earliest_year INTEGER,
  latest_year INTEGER
);

CREATE TABLE IF NOT EXISTS units (
  unit_id INTEGER PRIMARY KEY,
  university_id INTEGER NOT NULL,
  university_code TEXT NOT NULL,
  unit_code TEXT NOT NULL,
  display_name TEXT NOT NULL,
  exam_count INTEGER DEFAULT 0,
  total_appearances INTEGER DEFAULT 0,
  unique_questions INTEGER DEFAULT 0,
  UNIQUE(university_id, unit_code),
  FOREIGN KEY (university_id) REFERENCES universities(university_id)
);

CREATE TABLE IF NOT EXISTS subjects (
  subject_id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_bn TEXT,
  stream TEXT,
  question_count INTEGER DEFAULT 0,
  chapter_count INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS chapters (
  chapter_id INTEGER PRIMARY KEY,
  subject_id INTEGER NOT NULL,
  chapter_name TEXT NOT NULL,
  question_count INTEGER DEFAULT 0,
  total_appearances INTEGER DEFAULT 0,
  high_yield_count INTEGER DEFAULT 0,
  UNIQUE(subject_id, chapter_name),
  FOREIGN KEY (subject_id) REFERENCES subjects(subject_id)
);

CREATE TABLE IF NOT EXISTS exams (
  exam_id TEXT PRIMARY KEY,
  university_id INTEGER NOT NULL,
  unit_id INTEGER NOT NULL,
  university TEXT NOT NULL,
  unit TEXT NOT NULL,
  session TEXT NOT NULL,
  exam_year INTEGER,
  shift_or_group TEXT,
  version_lang TEXT,
  exam_date TEXT,
  duration_min INTEGER,
  total_marks REAL,
  negative_marking REAL,
  question_count INTEGER,
  qa_status TEXT,
  source_file TEXT,
  FOREIGN KEY (university_id) REFERENCES universities(university_id),
  FOREIGN KEY (unit_id) REFERENCES units(unit_id)
);

CREATE TABLE IF NOT EXISTS canonical_questions (
  canonical_id TEXT PRIMARY KEY,
  subject_id INTEGER NOT NULL,
  chapter_id INTEGER NOT NULL,
  subject_group TEXT NOT NULL,
  raw_subject TEXT,
  chapter TEXT NOT NULL,
  topic TEXT,
  chapter_method TEXT,
  language TEXT,
  stem TEXT NOT NULL,
  stem_rich TEXT,
  option_a TEXT,
  option_b TEXT,
  option_c TEXT,
  option_d TEXT,
  correct_key TEXT,
  correct_answer TEXT,
  verification_status TEXT NOT NULL,
  cross_check_count INTEGER DEFAULT 0,
  cross_check_agreements INTEGER DEFAULT 0,
  conflict_details TEXT,
  explanation TEXT,
  explanation_short TEXT,
  explanation_detailed TEXT,
  explanation_quality TEXT NOT NULL,
  explanation_source TEXT,
  has_media INTEGER DEFAULT 0,
  media_count INTEGER DEFAULT 0,
  primary_media_path TEXT,
  repetition_count INTEGER DEFAULT 1,
  distinct_universities INTEGER DEFAULT 1,
  distinct_units INTEGER DEFAULT 1,
  distinct_years INTEGER DEFAULT 1,
  universities_list TEXT,
  first_year INTEGER,
  last_year INTEGER,
  importance_score INTEGER DEFAULT 0,
  importance_tier TEXT,
  repeated_in_summary TEXT,
  FOREIGN KEY (subject_id) REFERENCES subjects(subject_id),
  FOREIGN KEY (chapter_id) REFERENCES chapters(chapter_id)
);

CREATE TABLE IF NOT EXISTS question_appearances (
  appearance_id INTEGER PRIMARY KEY,
  canonical_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  university_id INTEGER NOT NULL,
  unit_id INTEGER NOT NULL,
  subject_id INTEGER,
  university TEXT NOT NULL,
  unit TEXT NOT NULL,
  session TEXT NOT NULL,
  exam_year INTEGER,
  shift_or_group TEXT,
  version_lang TEXT,
  question_no INTEGER,
  source_type TEXT,
  source_ref TEXT,
  FOREIGN KEY (canonical_id) REFERENCES canonical_questions(canonical_id),
  FOREIGN KEY (exam_id) REFERENCES exams(exam_id),
  FOREIGN KEY (university_id) REFERENCES universities(university_id),
  FOREIGN KEY (unit_id) REFERENCES units(unit_id),
  FOREIGN KEY (subject_id) REFERENCES subjects(subject_id)
);

CREATE TABLE IF NOT EXISTS question_relations (
  relation_id INTEGER PRIMARY KEY,
  canonical_id TEXT NOT NULL,
  source_appearance_id INTEGER NOT NULL,
  target_appearance_id INTEGER NOT NULL,
  source_university_id INTEGER NOT NULL,
  target_university_id INTEGER NOT NULL,
  source_university TEXT NOT NULL,
  target_university TEXT NOT NULL,
  source_unit TEXT NOT NULL,
  target_unit TEXT NOT NULL,
  source_session TEXT NOT NULL,
  target_session TEXT NOT NULL,
  source_year INTEGER,
  target_year INTEGER,
  year_gap INTEGER,
  relation_type TEXT NOT NULL,
  relation_label TEXT,
  FOREIGN KEY (canonical_id) REFERENCES canonical_questions(canonical_id),
  FOREIGN KEY (source_appearance_id) REFERENCES question_appearances(appearance_id),
  FOREIGN KEY (target_appearance_id) REFERENCES question_appearances(appearance_id),
  FOREIGN KEY (source_university_id) REFERENCES universities(university_id),
  FOREIGN KEY (target_university_id) REFERENCES universities(university_id)
);

CREATE TABLE IF NOT EXISTS question_media (
  media_id INTEGER PRIMARY KEY,
  canonical_id TEXT NOT NULL,
  section TEXT NOT NULL,
  position_index INTEGER NOT NULL DEFAULT 0,
  local_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER DEFAULT 0,
  sha256 TEXT,
  origin_type TEXT NOT NULL,
  alt_text TEXT,
  FOREIGN KEY (canonical_id) REFERENCES canonical_questions(canonical_id)
);

CREATE TABLE IF NOT EXISTS question_cross_checks (
  check_id INTEGER PRIMARY KEY,
  canonical_id TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_key TEXT,
  source_answer TEXT,
  agreed_with_final INTEGER NOT NULL DEFAULT 1,
  has_explanation INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  FOREIGN KEY (canonical_id) REFERENCES canonical_questions(canonical_id)
);

CREATE TABLE IF NOT EXISTS chapter_weightage (
  university_id INTEGER NOT NULL,
  university TEXT NOT NULL,
  subject_id INTEGER NOT NULL,
  subject_group TEXT NOT NULL,
  chapter_id INTEGER NOT NULL,
  chapter TEXT NOT NULL,
  question_count INTEGER NOT NULL,
  PRIMARY KEY (university_id, subject_id, chapter_id),
  FOREIGN KEY (university_id) REFERENCES universities(university_id),
  FOREIGN KEY (subject_id) REFERENCES subjects(subject_id),
  FOREIGN KEY (chapter_id) REFERENCES chapters(chapter_id)
);

-- ============================================================================
-- Performance & App Query Indexes (26 Indexes)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_uni_cluster ON universities(cluster_type);
CREATE INDEX IF NOT EXISTS idx_unit_uni ON units(university_id, unit_code);
CREATE INDEX IF NOT EXISTS idx_chap_subj ON chapters(subject_id, high_yield_count DESC);
CREATE INDEX IF NOT EXISTS idx_exam_uni_unit_yr ON exams(university_id, unit_id, exam_year DESC);
CREATE INDEX IF NOT EXISTS idx_exam_uni_sess ON exams(university, session);

CREATE INDEX IF NOT EXISTS idx_q_subj_chap_imp ON canonical_questions(subject_id, chapter_id, importance_score DESC);
CREATE INDEX IF NOT EXISTS idx_q_tier_rep ON canonical_questions(importance_tier, distinct_universities DESC, repetition_count DESC);
CREATE INDEX IF NOT EXISTS idx_q_ver_exp ON canonical_questions(verification_status, explanation_quality);
CREATE INDEX IF NOT EXISTS idx_q_media ON canonical_questions(has_media, subject_id);
CREATE INDEX IF NOT EXISTS idx_q_lang_subj ON canonical_questions(language, subject_id);
CREATE INDEX IF NOT EXISTS idx_q_lastyr_imp ON canonical_questions(last_year DESC, importance_score DESC);
CREATE INDEX IF NOT EXISTS idx_q_distinct_unis ON canonical_questions(distinct_universities DESC, repetition_count DESC);

CREATE INDEX IF NOT EXISTS idx_app_canon ON question_appearances(canonical_id, exam_year);
CREATE INDEX IF NOT EXISTS idx_app_exam_qno ON question_appearances(exam_id, question_no);
CREATE INDEX IF NOT EXISTS idx_app_uni_unit_yr ON question_appearances(university_id, unit_id, exam_year DESC);
CREATE INDEX IF NOT EXISTS idx_app_uni_unit_sess ON question_appearances(university, unit, session);
CREATE INDEX IF NOT EXISTS idx_app_subj ON question_appearances(subject_id, university_id);

CREATE INDEX IF NOT EXISTS idx_rel_canon_type ON question_relations(canonical_id, relation_type);
CREATE INDEX IF NOT EXISTS idx_rel_type_gap ON question_relations(relation_type, year_gap);
CREATE INDEX IF NOT EXISTS idx_rel_src_tgt_uni ON question_relations(source_university, target_university);
CREATE INDEX IF NOT EXISTS idx_rel_tgt_src_uni ON question_relations(target_university, source_university);
CREATE INDEX IF NOT EXISTS idx_rel_uni_unit_pair ON question_relations(source_university, source_unit, target_university, target_unit);

CREATE INDEX IF NOT EXISTS idx_media_canon_sec ON question_media(canonical_id, section, position_index);
CREATE INDEX IF NOT EXISTS idx_media_origin ON question_media(origin_type);

CREATE INDEX IF NOT EXISTS idx_cc_canon ON question_cross_checks(canonical_id, agreed_with_final);
CREATE INDEX IF NOT EXISTS idx_cc_source ON question_cross_checks(source_name);


-- ============================================================================
-- Interactive App Ready-to-Use SQL Views (8 Views)
-- ============================================================================

DROP VIEW IF EXISTS v_app_question_feed;
CREATE VIEW v_app_question_feed AS
SELECT
  q.canonical_id,
  s.code AS subject_code,
  s.name_en AS subject_en,
  s.name_bn AS subject_bn,
  s.stream,
  c.chapter_name AS chapter,
  q.topic,
  q.language,
  q.stem,
  q.option_a,
  q.option_b,
  q.option_c,
  q.option_d,
  q.correct_key,
  q.correct_answer,
  q.verification_status,
  q.cross_check_count,
  q.explanation_short,
  q.explanation_detailed,
  q.explanation_quality,
  q.has_media,
  q.media_count,
  q.primary_media_path,
  q.repetition_count,
  q.distinct_universities,
  q.distinct_units,
  q.distinct_years,
  q.universities_list,
  q.first_year,
  q.last_year,
  q.importance_score,
  q.importance_tier,
  q.repeated_in_summary
FROM canonical_questions q
JOIN subjects s ON s.subject_id = q.subject_id
JOIN chapters c ON c.chapter_id = q.chapter_id;

DROP VIEW IF EXISTS v_cross_university_repeats;
CREATE VIEW v_cross_university_repeats AS
SELECT
  q.canonical_id,
  q.subject_group,
  q.chapter,
  q.importance_tier,
  q.importance_score,
  q.repetition_count,
  q.distinct_universities,
  q.universities_list,
  q.first_year,
  q.last_year,
  q.verification_status,
  q.explanation_quality,
  q.has_media,
  q.stem,
  q.correct_key,
  q.correct_answer,
  q.explanation_short,
  q.repeated_in_summary
FROM canonical_questions q
WHERE q.distinct_universities >= 2
ORDER BY q.distinct_universities DESC, q.repetition_count DESC, q.importance_score DESC;

DROP VIEW IF EXISTS v_repetition_network_edges;
CREATE VIEW v_repetition_network_edges AS
SELECT
  source_university,
  target_university,
  relation_type,
  COUNT(DISTINCT canonical_id) AS shared_unique_questions,
  COUNT(*) AS total_repeat_links,
  MIN(year_gap) AS min_year_gap,
  MAX(year_gap) AS max_year_gap,
  ROUND(AVG(year_gap), 2) AS avg_year_gap
FROM question_relations
GROUP BY source_university, target_university, relation_type
ORDER BY shared_unique_questions DESC;

DROP VIEW IF EXISTS v_university_unit_year_matrix;
CREATE VIEW v_university_unit_year_matrix AS
SELECT
  u.code AS university,
  u.name_en AS university_name,
  u.cluster_type,
  a.unit,
  a.exam_year,
  COUNT(DISTINCT a.exam_id) AS exam_count,
  COUNT(*) AS total_appearances,
  COUNT(DISTINCT a.canonical_id) AS unique_questions
FROM question_appearances a
JOIN universities u ON u.university_id = a.university_id
GROUP BY u.code, u.name_en, u.cluster_type, a.unit, a.exam_year
ORDER BY u.code, a.unit, a.exam_year DESC;

DROP VIEW IF EXISTS v_chapter_hotspots;
CREATE VIEW v_chapter_hotspots AS
SELECT
  s.code AS subject_code,
  s.name_en AS subject_en,
  s.name_bn AS subject_bn,
  c.chapter_id,
  c.chapter_name,
  c.question_count,
  c.total_appearances,
  c.high_yield_count
FROM chapters c
JOIN subjects s ON s.subject_id = c.subject_id
ORDER BY c.high_yield_count DESC, c.total_appearances DESC;

DROP VIEW IF EXISTS v_media_mapped_questions;
CREATE VIEW v_media_mapped_questions AS
SELECT
  m.media_id,
  m.canonical_id,
  q.subject_group,
  q.chapter,
  m.section,
  m.position_index,
  m.local_path,
  m.mime_type,
  m.file_size_bytes,
  m.origin_type,
  m.alt_text,
  q.stem
FROM question_media m
JOIN canonical_questions q ON q.canonical_id = m.canonical_id
ORDER BY m.canonical_id, m.section, m.position_index;

DROP VIEW IF EXISTS v_answer_audit_summary;
CREATE VIEW v_answer_audit_summary AS
SELECT
  verification_status,
  explanation_quality,
  COUNT(*) AS question_count,
  SUM(CASE WHEN correct_key IN ('A','B','C','D') THEN 1 ELSE 0 END) AS keyed_count,
  SUM(CASE WHEN has_media = 1 THEN 1 ELSE 0 END) AS with_local_media,
  SUM(CASE WHEN distinct_universities >= 2 THEN 1 ELSE 0 END) AS cross_uni_repeats
FROM canonical_questions
GROUP BY verification_status, explanation_quality
ORDER BY question_count DESC;

DROP VIEW IF EXISTS v_conflict_and_qa_queue;
CREATE VIEW v_conflict_and_qa_queue AS
SELECT
  canonical_id,
  subject_group,
  chapter,
  verification_status,
  conflict_details,
  repetition_count,
  distinct_universities,
  universities_list,
  stem,
  option_a,
  option_b,
  option_c,
  option_d,
  correct_key,
  correct_answer
FROM canonical_questions
WHERE verification_status IN ('held', 'needs_key', 'conflict')
ORDER BY distinct_universities DESC, repetition_count DESC, importance_score DESC;

