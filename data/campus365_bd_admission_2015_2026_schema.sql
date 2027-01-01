-- ============================================================================
-- Campus365 Bangladesh University Admission Master SQL (v2.3 — 2015-2026 Flagship + All 85+ Public & Private Universities)
-- Covers ALL 96 Bangladesh Universities (Public + Private), full 10-point
-- campus profiles (maps, halls, facilities, travel routes, helplines, circulars),
-- 2026-27 admission schedules, 2015-2026 QBank, repetition graph & `/mcqassets/` routes.
-- Generated: 2027-01-01T10:59:46.947Z
-- Compatible with SQLite 3.35+ and PostgreSQL 14+ / Supabase
-- ============================================================================

CREATE TABLE universities (
  university_id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_bn TEXT,
  cluster_type TEXT,
  exam_count INTEGER DEFAULT 0,
  unit_count INTEGER DEFAULT 0,
  total_appearances INTEGER DEFAULT 0,
  unique_questions INTEGER DEFAULT 0,
  written_question_count INTEGER DEFAULT 0,
  earliest_year INTEGER,
  latest_year INTEGER
, sector TEXT DEFAULT 'Public', logo_asset_route TEXT, banner_asset_route TEXT);

CREATE TABLE university_profiles (
  university_id               INTEGER PRIMARY KEY,
  university_code             TEXT NOT NULL UNIQUE,
  name_en                     TEXT NOT NULL,
  name_bn                     TEXT NOT NULL,
  sector                      TEXT NOT NULL,
  cluster_type                TEXT NOT NULL,
  founded_year                INTEGER,
  faculties_count             INTEGER,
  departments_count           INTEGER,
  total_seats_approx          INTEGER,
  ranking_note                TEXT,
  brief_bn                    TEXT NOT NULL,
  brief_en                    TEXT NOT NULL,
  logo_asset_route            TEXT NOT NULL,
  banner_asset_route          TEXT NOT NULL,
  media_folder                TEXT NOT NULL,
  campus_address              TEXT NOT NULL,
  district                    TEXT NOT NULL,
  division                    TEXT NOT NULL,
  latitude                    REAL,
  longitude                   REAL,
  google_maps_url             TEXT NOT NULL,
  admission_system            TEXT NOT NULL,
  units_summary_bn            TEXT NOT NULL,
  units_summary_en            TEXT NOT NULL,
  exam_format_summary         TEXT,
  latest_session              TEXT,
  application_opens           TEXT,
  application_closes          TEXT,
  recent_exam_dates           TEXT,
  application_fee_bdt         TEXT,
  eligibility_bn              TEXT,
  eligibility_en              TEXT,
  website_url                 TEXT NOT NULL,
  admission_portal_url        TEXT NOT NULL,
  official_circular_url       TEXT,
  official_sample_question_url TEXT,
  wikipedia_url               TEXT,
  residential_halls_count     INTEGER DEFAULT 0,
  staying_facilities_bn       TEXT NOT NULL,
  staying_facilities_en       TEXT NOT NULL,
  facilities_bn               TEXT NOT NULL,
  facilities_en               TEXT NOT NULL,
  routes_to_campus_bn         TEXT NOT NULL,
  routes_to_campus_en         TEXT NOT NULL,
  helpline_phones             TEXT,
  admission_email             TEXT,
  registrar_email             TEXT,
  mcq_count_in_db             INTEGER DEFAULT 0,
  appearances_in_db           INTEGER DEFAULT 0,
  written_count_in_db         INTEGER DEFAULT 0,
  exams_count_in_db           INTEGER DEFAULT 0,
  units_in_qbank              TEXT,
  years_covered               TEXT,
  question_bank_status        TEXT NOT NULL,
  checked_on                  TEXT NOT NULL,
  FOREIGN KEY (university_id) REFERENCES universities(university_id)
);

CREATE TABLE university_admission_schedules (
  schedule_id         INTEGER PRIMARY KEY AUTOINCREMENT,
  university_id       INTEGER NOT NULL,
  university_code     TEXT NOT NULL,
  unit_name           TEXT NOT NULL,
  session             TEXT NOT NULL,
  application_opens   TEXT,
  application_closes  TEXT,
  exam_date           TEXT,
  seats_approx        INTEGER,
  application_fee_bdt INTEGER,
  eligibility_bn      TEXT,
  eligibility_en      TEXT,
  circular_url        TEXT NOT NULL,
  checked_on          TEXT NOT NULL,
  FOREIGN KEY (university_id) REFERENCES universities(university_id)
);

CREATE TABLE units (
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

CREATE TABLE subjects (
  subject_id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_bn TEXT,
  stream TEXT,
  question_count INTEGER DEFAULT 0,
  chapter_count INTEGER DEFAULT 0
);

CREATE TABLE chapters (
  chapter_id INTEGER PRIMARY KEY,
  subject_id INTEGER NOT NULL,
  chapter_name TEXT NOT NULL,
  question_count INTEGER DEFAULT 0,
  total_appearances INTEGER DEFAULT 0,
  high_yield_count INTEGER DEFAULT 0,
  UNIQUE(subject_id, chapter_name),
  FOREIGN KEY (subject_id) REFERENCES subjects(subject_id)
);

CREATE TABLE exams (
  exam_id TEXT PRIMARY KEY,
  university_id INTEGER NOT NULL,
  unit_id INTEGER NOT NULL,
  university TEXT NOT NULL,
  unit TEXT NOT NULL,
  session TEXT NOT NULL,
  exam_year INTEGER,
  exam_type TEXT NOT NULL DEFAULT 'MCQ',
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

CREATE TABLE canonical_questions (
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
  distinct_exams INTEGER DEFAULT 1,
  distinct_universities INTEGER DEFAULT 1,
  distinct_units INTEGER DEFAULT 1,
  distinct_years INTEGER DEFAULT 1,
  universities_list TEXT,
  units_list TEXT,
  years_list TEXT,
  first_year INTEGER,
  last_year INTEGER,
  importance_score INTEGER DEFAULT 0,
  importance_tier TEXT,
  repeated_in_summary TEXT, primary_asset_route TEXT, stem_asset_route TEXT, option_a_asset_route TEXT, option_b_asset_route TEXT, option_c_asset_route TEXT, option_d_asset_route TEXT, explanation_asset_route TEXT, mcqassets_routes_json TEXT,
  FOREIGN KEY (subject_id) REFERENCES subjects(subject_id),
  FOREIGN KEY (chapter_id) REFERENCES chapters(chapter_id)
);

CREATE TABLE question_appearances (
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
  source_ref TEXT, has_media INTEGER NOT NULL DEFAULT 0, mcqassets_route TEXT, mcqassets_routes_json TEXT,
  FOREIGN KEY (canonical_id) REFERENCES canonical_questions(canonical_id),
  FOREIGN KEY (exam_id) REFERENCES exams(exam_id),
  FOREIGN KEY (university_id) REFERENCES universities(university_id),
  FOREIGN KEY (unit_id) REFERENCES units(unit_id),
  FOREIGN KEY (subject_id) REFERENCES subjects(subject_id)
);

CREATE TABLE question_relations (
  relation_id INTEGER PRIMARY KEY,
  canonical_id TEXT NOT NULL,
  source_appearance_id INTEGER NOT NULL,
  target_appearance_id INTEGER NOT NULL,
  source_exam_id TEXT NOT NULL,
  target_exam_id TEXT NOT NULL,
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
  FOREIGN KEY (source_exam_id) REFERENCES exams(exam_id),
  FOREIGN KEY (target_exam_id) REFERENCES exams(exam_id),
  FOREIGN KEY (source_university_id) REFERENCES universities(university_id),
  FOREIGN KEY (target_university_id) REFERENCES universities(university_id)
);

CREATE TABLE written_questions (
  written_id INTEGER PRIMARY KEY,
  exam_id TEXT NOT NULL,
  university_id INTEGER NOT NULL,
  unit_id INTEGER NOT NULL,
  university TEXT NOT NULL,
  unit TEXT NOT NULL,
  session TEXT NOT NULL,
  exam_year INTEGER,
  question_no INTEGER,
  subject TEXT,
  question_text TEXT NOT NULL,
  solution_or_answer TEXT,
  repeat_tags TEXT,
  source_file TEXT,
  FOREIGN KEY (exam_id) REFERENCES exams(exam_id),
  FOREIGN KEY (university_id) REFERENCES universities(university_id),
  FOREIGN KEY (unit_id) REFERENCES units(unit_id)
);

CREATE TABLE question_media (
  media_id INTEGER PRIMARY KEY,
  canonical_id TEXT NOT NULL,
  section TEXT NOT NULL,
  position_index INTEGER NOT NULL DEFAULT 0,
  local_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER DEFAULT 0,
  sha256 TEXT,
  origin_type TEXT NOT NULL,
  alt_text TEXT, asset_route TEXT, asset_folder TEXT, asset_filename TEXT, university_code TEXT, unit_code TEXT, session_code TEXT, subject_code TEXT,
  FOREIGN KEY (canonical_id) REFERENCES canonical_questions(canonical_id)
);

CREATE TABLE question_cross_checks (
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

CREATE TABLE chapter_weightage (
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

-- Indexes
CREATE INDEX idx_cq_has_media ON canonical_questions(has_media);
CREATE INDEX idx_cq_primary_asset_route ON canonical_questions(primary_asset_route);
CREATE INDEX idx_q_distinct_unis ON canonical_questions(distinct_universities DESC, repetition_count DESC);
CREATE INDEX idx_q_lang_subj ON canonical_questions(language, subject_id);
CREATE INDEX idx_q_lastyr_imp ON canonical_questions(last_year DESC, importance_score DESC);
CREATE INDEX idx_q_media ON canonical_questions(has_media, subject_id);
CREATE INDEX idx_q_subj_chap_imp ON canonical_questions(subject_id, chapter_id, importance_score DESC);
CREATE INDEX idx_q_tier_rep ON canonical_questions(importance_tier, distinct_universities DESC, repetition_count DESC);
CREATE INDEX idx_q_ver_exp ON canonical_questions(verification_status, explanation_quality);
CREATE INDEX idx_chap_subj ON chapters(subject_id, high_yield_count DESC);
CREATE INDEX idx_exam_type ON exams(exam_type, exam_year DESC);
CREATE INDEX idx_exam_uni_sess ON exams(university, session);
CREATE INDEX idx_exam_uni_unit_yr ON exams(university_id, unit_id, exam_year DESC);
CREATE INDEX idx_app_canon ON question_appearances(canonical_id, exam_year);
CREATE INDEX idx_app_exam_qno ON question_appearances(exam_id, question_no);
CREATE INDEX idx_app_subj ON question_appearances(subject_id, university_id);
CREATE INDEX idx_app_uni_unit_sess ON question_appearances(university, unit, session);
CREATE INDEX idx_app_uni_unit_yr ON question_appearances(university_id, unit_id, exam_year DESC);
CREATE INDEX idx_qa_has_media ON question_appearances(has_media);
CREATE INDEX idx_cc_canon ON question_cross_checks(canonical_id, agreed_with_final);
CREATE INDEX idx_cc_source ON question_cross_checks(source_name);
CREATE INDEX idx_media_canon_sec ON question_media(canonical_id, section, position_index);
CREATE INDEX idx_qm_asset_folder ON question_media(asset_folder);
CREATE INDEX idx_qm_asset_route ON question_media(asset_route);
CREATE INDEX idx_qm_uni_unit_sess ON question_media(university_code, unit_code, session_code);
CREATE INDEX idx_rel_canon_type ON question_relations(canonical_id, relation_type);
CREATE INDEX idx_rel_exams ON question_relations(source_exam_id, target_exam_id);
CREATE INDEX idx_rel_src_tgt_uni ON question_relations(source_university, target_university);
CREATE INDEX idx_rel_tgt_src_uni ON question_relations(target_university, source_university);
CREATE INDEX idx_rel_type_gap ON question_relations(relation_type, year_gap);
CREATE INDEX idx_rel_uni_unit_pair ON question_relations(source_university, source_unit, target_university, target_unit);
CREATE INDEX idx_unit_uni ON units(university_id, unit_code);
CREATE INDEX idx_uni_cluster ON universities(cluster_type);
CREATE INDEX idx_uas_exam_date ON university_admission_schedules(exam_date);
CREATE INDEX idx_uas_uni ON university_admission_schedules(university_code);
CREATE INDEX idx_up_cluster ON university_profiles(cluster_type);
CREATE INDEX idx_up_division ON university_profiles(division);
CREATE INDEX idx_up_sector ON university_profiles(sector);
CREATE INDEX idx_written_uni_yr ON written_questions(university, exam_year DESC);

-- Views
DROP VIEW IF EXISTS v_answer_audit_summary;
CREATE VIEW v_answer_audit_summary AS
SELECT
  verification_status,
  explanation_quality,
  COUNT(*) AS question_count,
  SUM(CASE WHEN correct_key IN ('A','B','C','D') THEN 1 ELSE 0 END) AS keyed_count,
  SUM(CASE WHEN distinct_universities >= 2 THEN 1 ELSE 0 END) AS cross_uni_repeats
FROM canonical_questions
GROUP BY verification_status, explanation_quality
ORDER BY question_count DESC;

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
  q.cross_check_agreements,
  q.explanation_short,
  q.explanation_detailed,
  q.explanation_quality,
  q.has_media,
  q.media_count,
  q.primary_media_path,
  q.primary_asset_route,
  q.stem_asset_route,
  q.option_a_asset_route,
  q.option_b_asset_route,
  q.option_c_asset_route,
  q.option_d_asset_route,
  q.explanation_asset_route,
  q.mcqassets_routes_json,
  q.repetition_count,
  q.distinct_exams,
  q.distinct_universities,
  q.distinct_units,
  q.distinct_years,
  q.universities_list,
  q.units_list,
  q.years_list,
  q.first_year,
  q.last_year,
  q.importance_score,
  q.importance_tier,
  q.repeated_in_summary
FROM canonical_questions q
JOIN subjects s ON s.subject_id = q.subject_id
JOIN chapters c ON c.chapter_id = q.chapter_id;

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

DROP VIEW IF EXISTS v_cross_university_repeats;
CREATE VIEW v_cross_university_repeats AS
SELECT
  canonical_id,
  subject_group,
  chapter,
  importance_tier,
  importance_score,
  repetition_count,
  distinct_exams,
  distinct_universities,
  distinct_units,
  distinct_years,
  universities_list,
  units_list,
  years_list,
  first_year,
  last_year,
  verification_status,
  explanation_quality,
  stem,
  correct_key,
  correct_answer,
  explanation_short,
  repeated_in_summary
FROM canonical_questions
WHERE distinct_universities >= 2
ORDER BY distinct_universities DESC, repetition_count DESC, importance_score DESC;

DROP VIEW IF EXISTS v_mcqassets_manifest;
CREATE VIEW v_mcqassets_manifest AS
SELECT
  m.asset_route,
  m.local_path,
  m.asset_folder,
  m.asset_filename,
  m.university_code,
  m.unit_code,
  m.session_code,
  m.subject_code,
  m.section,
  m.origin_type,
  m.mime_type,
  m.file_size_bytes,
  m.sha256,
  COUNT(DISTINCT m.canonical_id) AS linked_questions_count,
  MIN(m.canonical_id) AS sample_canonical_id
FROM question_media m
GROUP BY m.asset_route, m.local_path, m.asset_folder, m.asset_filename,
         m.university_code, m.unit_code, m.session_code, m.subject_code,
         m.section, m.origin_type, m.mime_type, m.file_size_bytes, m.sha256
ORDER BY m.asset_route;

DROP VIEW IF EXISTS v_media_mapped_questions;
CREATE VIEW v_media_mapped_questions AS
SELECT
  m.media_id,
  m.canonical_id,
  q.subject_group,
  q.chapter,
  m.university_code,
  m.unit_code,
  m.session_code,
  m.subject_code,
  m.section,
  m.position_index,
  m.asset_route,
  m.local_path,
  m.asset_folder,
  m.asset_filename,
  m.mime_type,
  m.file_size_bytes,
  m.sha256,
  m.origin_type,
  m.alt_text,
  q.stem
FROM question_media m
JOIN canonical_questions q ON q.canonical_id = m.canonical_id
ORDER BY m.university_code, m.unit_code, m.session_code, m.canonical_id, m.section, m.position_index;

DROP VIEW IF EXISTS v_question_repetition_by_exam_unit_uni_year;
CREATE VIEW v_question_repetition_by_exam_unit_uni_year AS
SELECT
  r.relation_id,
  r.canonical_id,
  q.subject_group,
  q.chapter,
  q.stem,
  q.correct_key,
  q.correct_answer,
  q.explanation_short,
  r.relation_type,
  r.source_exam_id,
  r.source_university,
  r.source_unit,
  r.source_session,
  r.source_year,
  r.target_exam_id,
  r.target_university,
  r.target_unit,
  r.target_session,
  r.target_year,
  r.year_gap,
  r.relation_label
FROM question_relations r
JOIN canonical_questions q ON q.canonical_id = r.canonical_id
ORDER BY q.distinct_universities DESC, q.repetition_count DESC, r.source_year ASC, r.target_year ASC;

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

DROP VIEW IF EXISTS v_university_admission_calendar;
CREATE VIEW v_university_admission_calendar AS
SELECT
  s.schedule_id,
  s.university_code,
  p.name_en,
  p.name_bn,
  p.sector,
  s.unit_name,
  s.session,
  s.application_opens,
  s.application_closes,
  s.exam_date,
  s.seats_approx,
  s.application_fee_bdt,
  s.eligibility_bn,
  s.eligibility_en,
  s.circular_url,
  p.google_maps_url,
  p.helpline_phones,
  s.checked_on
FROM university_admission_schedules s
JOIN university_profiles p ON p.university_id = s.university_id
ORDER BY COALESCE(s.exam_date, '9999-99-99'), s.university_code, s.unit_name;

DROP VIEW IF EXISTS v_university_full_directory;
CREATE VIEW v_university_full_directory AS
SELECT
  p.university_id,
  p.university_code,
  p.name_en,
  p.name_bn,
  p.sector,
  p.cluster_type,
  p.founded_year,
  p.faculties_count,
  p.departments_count,
  p.total_seats_approx,
  p.ranking_note,
  p.brief_bn,
  p.brief_en,
  p.logo_asset_route,
  p.banner_asset_route,
  p.campus_address,
  p.district,
  p.division,
  p.latitude,
  p.longitude,
  p.google_maps_url,
  p.admission_system,
  p.units_summary_bn,
  p.units_summary_en,
  p.exam_format_summary,
  p.latest_session,
  p.recent_exam_dates,
  p.application_fee_bdt,
  p.website_url,
  p.admission_portal_url,
  p.official_circular_url,
  p.official_sample_question_url,
  p.wikipedia_url,
  p.residential_halls_count,
  p.staying_facilities_bn,
  p.staying_facilities_en,
  p.facilities_bn,
  p.facilities_en,
  p.routes_to_campus_bn,
  p.routes_to_campus_en,
  p.helpline_phones,
  p.admission_email,
  p.registrar_email,
  p.mcq_count_in_db,
  p.appearances_in_db,
  p.written_count_in_db,
  p.exams_count_in_db,
  p.units_in_qbank,
  p.years_covered,
  p.question_bank_status,
  p.checked_on
FROM university_profiles p
ORDER BY p.sector DESC, p.appearances_in_db DESC, p.university_code;

DROP VIEW IF EXISTS v_university_overview;
CREATE VIEW v_university_overview AS
SELECT
  code AS university,
  name_en,
  name_bn,
  cluster_type,
  unit_count,
  exam_count,
  total_appearances AS mcq_appearances,
  unique_questions AS unique_mcqs,
  written_question_count AS written_questions,
  earliest_year,
  latest_year
FROM universities
ORDER BY total_appearances DESC, written_question_count DESC;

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

DROP VIEW IF EXISTS v_written_questions_feed;
CREATE VIEW v_written_questions_feed AS
SELECT
  w.written_id,
  w.exam_id,
  w.university,
  u.name_en AS university_name,
  w.unit,
  w.session,
  w.exam_year,
  w.question_no,
  w.subject,
  w.question_text,
  w.solution_or_answer,
  w.repeat_tags
FROM written_questions w
JOIN universities u ON u.university_id = w.university_id
ORDER BY w.university, w.exam_year DESC, w.question_no ASC;
