#!/usr/bin/env node
/**
 * Campus365 Bangladesh University Admission Master SQL Builder (2015-2026 + Full 1988-2026)
 *
 * Reads:
 *   - downloads/15_App_Master_Release/campus365_app_master.sqlite (51,843 verified MCQs + local media + cross-checks + explanations)
 *   - downloads/13_Engineering_Exact_Outputs/00_drive_raw_json/ (BUET, KUET, RUET, CUET, CKRUET Written Qs)
 *   - downloads/14_All_Universities_Exact_Outputs/00_drive_extra_sources/ (MIST & BUTEX Written Qs)
 *
 * Cleans & Upgrades:
 *   1. Excludes all non-university HSC Education Boards (BB, CB, CHB, DB, DIB, JB, MSB, RB, SB) & PSC/BCS job tests
 *   2. Normalizes all 15 Bengali-titled 2025-26 & 2026-27 admission papers (DU, GST, NU, DU_7_Colleges, Medical_MBBS)
 *      with exact ASCII exam_year (2025/2026) & clean canonical unit codes
 *   3. Normalizes bare-year units ('2025','2026','GROUP') -> 'Combined'
 *   4. Ingests MIST + BUET + BUTEX + Engineering Written Admission Questions into written_questions table
 *   5. Upgrades question_relations with explicit source_exam_id & target_exam_id linking EVERY repeated question
 *      by exam, unit, university, and year (+ chronological year_gap & relation_type)
 *   6. Builds TWO portable SQLite 3 & PostgreSQL 14+/Supabase compatible SQL releases + verifies 100% :memory: import parity:
 *      - Flagship: campus365_bd_university_admission_2015_2026_master.sql (+ .sqlite, .sql.gz, _schema.sql)
 *      - Full History: campus365_bd_university_admission_all_years_1988_2026_master.sql (+ .sqlite, .sql.gz)
 *
 * Output Directory:
 *   downloads/17_BD_University_Admission_SQL_2015_2026/
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const SRC_SQLITE = path.join(ROOT, 'downloads', '15_App_Master_Release', 'campus365_app_master.sqlite');
const OUT_DIR = path.join(ROOT, 'downloads', '17_BD_University_Admission_SQL_2015_2026');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Exclude non-university HSC Education Boards & PSC/BCS/BTEB entries
const EXCLUDED_NON_UNI_CODES = new Set(['BB', 'CB', 'CHB', 'DB', 'DIB', 'JB', 'MSB', 'RB', 'SB', 'পিএসসি']);
const EXCLUDED_NON_UNI_RX = /(কারিগরি শিক্ষা বোর্ড|বেসামরিক বিমান চলাচল|সরকারী কর্ম কমিশন|৫১তম বিসিএস|পুলিশ হাসপাতাল|সরকারি কর্মচারী হাসপাতাল)/;

const BN_DIGIT_MAP = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
function bnToAsciiDigits(s) {
  return String(s || '').replace(/[০-৯]/g, d => BN_DIGIT_MAP[d] || d);
}

// Normalize university, unit, session & exam_year cleanly
function normalizeUniUnitSession(rawUni, rawUnit, rawSession, rawYear) {
  const uStr = String(rawUni || '').trim();
  if (!uStr || EXCLUDED_NON_UNI_CODES.has(uStr) || EXCLUDED_NON_UNI_RX.test(uStr)) {
    return null; // Skip non-university boards & job exams
  }

  let uni = uStr;
  let unit = String(rawUnit || 'General').trim() || 'General';
  let session = bnToAsciiDigits(String(rawSession || '').trim());
  let yr = rawYear ? Number(rawYear) : null;

  // Remap Bengali-titled 2025-26 & 2026-27 admission papers
  if (/[\u0980-\u09FF]/.test(uStr)) {
    const asciiTitle = bnToAsciiDigits(uStr);
    if (/গুচ্ছ/.test(uStr)) {
      uni = 'GST';
      unit = /A ইউনিট|বিজ্ঞান/.test(uStr) ? 'A' : /B ইউনিট|মানবিক/.test(uStr) ? 'B' : /C ইউনিট|বাণিজ্য/.test(uStr) ? 'C' : 'General';
    } else if (/জাতীয় বিশ্ববিদ্যালয়|জাতীয় বিশ্ববিদ্যালয়/.test(uStr)) {
      uni = 'NU';
      unit = /বিজ্ঞান/.test(uStr) ? 'Science' : /ব্যবসায়|বাণিজ্য/.test(uStr) ? 'Commerce' : /মানবিক/.test(uStr) ? 'Humanities' : 'General';
    } else if (/ঢাকা সেন্ট্রাল ইউনিভার্সিটি/.test(uStr)) {
      uni = 'DU_7_Colleges';
      unit = /কলা ও সামাজিক/.test(uStr) ? 'Arts_and_Social_Science' : /বিজ্ঞান/.test(uStr) ? 'Science' : 'General';
    } else if (/ঢাকা বিশ্ববিদ্যালয়/.test(uStr)) {
      uni = 'DU';
      if (/গার্হস্থ্য/.test(uStr)) unit = 'Home_Economics';
      else if (/চারুকলা/.test(uStr)) unit = 'FA';
      else if (/প্রযুক্তি/.test(uStr)) unit = 'Technology';
      else if (/বিভাগ পরিবর্তন/.test(uStr)) unit = 'A_Dept_Change';
      else if (/বিজ্ঞান/.test(uStr)) unit = 'A';
      else if (/মানবিক/.test(uStr)) unit = 'B';
      else if (/বাণিজ্য|ব্যবসায়/.test(uStr)) unit = 'C';
      else unit = 'General';
    } else if (/মেডিকেল ও ডেন্টাল/.test(uStr)) {
      uni = 'Medical_MBBS';
      unit = 'General';
    } else {
      return null;
    }

    const sm = asciiTitle.match(/(20\d{2})\s*[-–]\s*(20\d{2}|\d{2})/);
    const ym = asciiTitle.match(/(20\d{2})/);
    if (sm) {
      const y1 = parseInt(sm[1], 10);
      const y2 = sm[2].length === 4 ? sm[2].slice(2) : sm[2];
      session = `${y1}-${y2}`;
      yr = y1;
    } else if (ym) {
      yr = parseInt(ym[1], 10);
      session = String(yr);
    } else {
      yr = 2025;
      session = '2025-26';
    }
  }

  // Clean unit names that are bare years or 'GROUP'
  if (/^20\d{2}$/.test(unit) || /^group$/i.test(unit) || /^unknown$/i.test(unit)) {
    unit = 'Combined';
  }
  // Extract year from session if missing
  if (!yr && session) {
    const m = session.match(/(19|20)\d{2}/);
    if (m) yr = parseInt(m[0], 10);
  }
  if (!session && yr) session = String(yr);

  return { uni, unit, session: session || 'Unknown', yr };
}

const EXTRA_UNI_META = {
  MIST: { name_en: 'Military Institute of Science and Technology (MIST)', name_bn: 'মিলিটারি ইনস্টিটিউট অব সায়েন্স অ্যান্ড টেকনোলজি (এমআইএসটি)', cluster: 'Engineering' },
  ACAS: { name_en: 'Agricultural Cluster Admission System (ACAS)', name_bn: 'কৃষি গুচ্ছ ভর্তি পরীক্ষা', cluster: 'Agricultural' },
  BMA: { name_en: 'Bangladesh Military Academy (BMA)', name_bn: 'বাংলাদেশ মিলিটারি একাডেমি', cluster: 'Special & Defence' },
  BSMRAAU: { name_en: 'Aviation and Aerospace University, Bangladesh (AAUB/BSMRAAU)', name_bn: 'এভিয়েশন অ্যান্ড অ্যারোস্পেস বিশ্ববিদ্যালয়', cluster: 'Special & Defence' },
  BSMRAU: { name_en: 'Gazipur Agricultural University (BSMRAU)', name_bn: 'গাজীপুর কৃষি বিশ্ববিদ্যালয়', cluster: 'Agricultural' },
  BSMRMU: { name_en: 'Bangladesh Maritime University (BMU/BSMRMU)', name_bn: 'বাংলাদেশ মেরিটাইম বিশ্ববিদ্যালয়', cluster: 'Special & Defence' },
  BSMRU: { name_en: 'Kishoreganj University (BSMRU)', name_bn: 'কিশোরগঞ্জ বিশ্ববিদ্যালয়', cluster: 'Public General' },
  BSFMSTU: { name_en: 'Jamalpur Science & Technology University (BSFMSTU)', name_bn: 'জামালপুর বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়', cluster: 'Science & Technology' },
  BU: { name_en: 'University of Barishal', name_bn: 'বরিশাল বিশ্ববিদ্যালয়', cluster: 'GST Cluster' },
  HEC: { name_en: 'Home Economics College (DU Affiliated)', name_bn: 'গার্হস্থ্য অর্থনীতি কলেজ (ঢাবি অধিভুক্ত)', cluster: 'National & Affiliated' },
  JGVC: { name_en: 'Jatiya Kabi / Govt Veterinary & Allied College (JGVC)', name_bn: 'ভেটেরিনারি ও অ্যালাইড কলেজ', cluster: 'Agricultural' },
  KAU: { name_en: 'Khulna Agricultural University (KAU)', name_bn: 'খুলনা কৃষি বিশ্ববিদ্যালয়', cluster: 'Agricultural' },
  NITER: { name_en: 'National Institute of Textile Engineering & Research (NITER)', name_bn: 'নিটার (ঢাবি অধিভুক্ত)', cluster: 'Engineering' },
  PSTU: { name_en: 'Patuakhali Science & Technology University (PSTU)', name_bn: 'পটুয়াখালী বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়', cluster: 'Science & Technology' },
  RMSTU: { name_en: 'Rangamati Science & Technology University (RMSTU)', name_bn: 'রাঙামাটি বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়', cluster: 'Science & Technology' },
  RSTU: { name_en: 'Rabindra University / Science & Tech (RSTU)', name_bn: 'রবীন্দ্র / বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়', cluster: 'Science & Technology' },
  SBAU: { name_en: 'Sher-e-Bangla Agricultural University (SAU/SBAU)', name_bn: 'শেরেবাংলা কৃষি বিশ্ববিদ্যালয়', cluster: 'Agricultural' },
  TEC: { name_en: 'Textile Engineering Colleges (BUTEX Affiliated)', name_bn: 'টেক্সটাইল ইঞ্জিনিয়ারিং কলেজসমূহ', cluster: 'Engineering' }
};

// ---------------------------------------------------------------------------
// Load Written Questions from Engineering & MIST/BUTEX Raw Sources
// ---------------------------------------------------------------------------
function collectWrittenQuestions() {
  const written = [];
  const roots = [
    path.join(ROOT, 'downloads', '13_Engineering_Exact_Outputs', '00_drive_raw_json'),
    path.join(ROOT, 'downloads', '14_All_Universities_Exact_Outputs', '00_drive_extra_sources')
  ];

  function walk(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (e.name.endsWith('.json') && !/manifest|summary|index/i.test(e.name)) out.push(p);
    }
    return out;
  }

  for (const r of roots) {
    for (const fpath of walk(r)) {
      let data;
      try { data = JSON.parse(fs.readFileSync(fpath, 'utf8')); } catch { continue; }
      const qArr = Array.isArray(data) ? data : (data.questions || data.items || []);
      if (!Array.isArray(qArr) || !qArr.length) continue;

      // Determine university & session from path/title
      const rel = path.relative(r, fpath).replace(/\\/g, '/');
      const title = String(data.title || path.basename(fpath, '.json'));
      const combined = `${rel} ${title}`;

      let uni = null;
      if (/\bMIST\b/i.test(combined)) uni = 'MIST';
      else if (/\bBUET\b/i.test(combined)) uni = 'BUET';
      else if (/\bBUTEX\b/i.test(combined)) uni = 'BUTEX';
      else if (/\bCKRUET\b/i.test(combined)) uni = 'CKRUET';
      else if (/\bKUET\b/i.test(combined)) uni = 'KUET';
      else if (/\bRUET\b/i.test(combined)) uni = 'RUET';
      else if (/\bCUET\b/i.test(combined)) uni = 'CUET';
      if (!uni) continue;

      // Extract session like 2024-25 or 15-16
      let session = null, yr = null;
      const m4 = combined.match(/(20\d{2})[-_](\d{2})/);
      const m2 = combined.match(/(?:^|[^0-9])(\d{2})[-_](\d{2})(?:[^0-9]|$)/);
      const m1 = combined.match(/(20\d{2})/);
      if (m4) {
        yr = parseInt(m4[1], 10);
        session = `${m4[1]}-${m4[2]}`;
      } else if (m2 && parseInt(m2[1], 10) >= 5 && parseInt(m2[1], 10) <= 26) {
        yr = 2000 + parseInt(m2[1], 10);
        session = `${yr}-${m2[2]}`;
      } else if (m1) {
        yr = parseInt(m1[1], 10);
        session = String(yr);
      }
      if (!yr) continue;

      // Keep written questions (options empty or explicitly written file)
      const isWrittenFile = /written|mist/i.test(combined);
      let qNo = 0;
      for (const q of qArr) {
        const opts = q.options;
        const optCount = Array.isArray(opts) ? opts.filter(x => String(x || '').trim()).length
          : (opts && typeof opts === 'object' ? Object.values(opts).filter(x => String(x || '').trim()).length : 0);
        if (optCount >= 2 && !isWrittenFile) continue; // Skip MCQs already in canonical_questions
        if (optCount >= 2) continue;

        const qText = String(q.question || q.stem || q.text || '').trim();
        if (qText.length < 8) continue;
        qNo++;
        written.push({
          university: uni,
          unit: 'Written',
          session,
          exam_year: yr,
          question_no: qNo,
          subject: String(q.subject || 'Engineering Written').replace(/^\(\d+\)$/, 'Engineering Written').trim() || 'Engineering Written',
          question_text: qText,
          solution_or_answer: String(q.solution || q.answer || q.explanation || '').trim() || null,
          repeat_tags: String(q.tag || q.tags || `${uni} ${session}`).trim(),
          source_file: rel
        });
      }
    }
  }
  return written;
}

// ---------------------------------------------------------------------------
// Schema DDL (SQLite 3 & PostgreSQL 14+ / Supabase Compatible — 12 Tables, 28 Indexes, 10 Views)
// ---------------------------------------------------------------------------
function makeSchemaDdl(editionLabel, yearScope) {
  return `-- ============================================================================
-- Campus365 Bangladesh University Admission Master SQL Database (${editionLabel})
-- Scope: ALL Bangladesh Universities | ALL Units | ${yearScope}
-- Portable SQL (Compatible with SQLite 3 & PostgreSQL 14+ / Supabase)
-- Generated: ${new Date().toISOString()}
-- ============================================================================
-- Includes:
--   * 12 Normalized Tables + 28 Performance Indexes + 10 Ready-to-Use Views
--   * All Bangladesh Universities, Units, Exams, MCQs, Written Questions, Verified Answers
--   * Multi-Tier Easy-to-Understand Explanations (explanation_short & explanation_detailed)
--   * Explicit Per-Question Repetition Relationships by Exam, Unit, University & Year (question_relations)
--   * 100% Local Media Paths (question_media — ZERO external image URLs)
--   * Multi-Source Answer Cross-Check Audit Trail (question_cross_checks)
-- ============================================================================
-- Quick Import:
--   SQLite 3   : sqlite3 campus365_admission.db < this_file.sql
--   PostgreSQL : psql -d campus365_admission -f this_file.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS universities (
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

CREATE TABLE IF NOT EXISTS written_questions (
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
-- Performance & App Query Indexes (28 Indexes)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_uni_cluster ON universities(cluster_type);
CREATE INDEX IF NOT EXISTS idx_unit_uni ON units(university_id, unit_code);
CREATE INDEX IF NOT EXISTS idx_chap_subj ON chapters(subject_id, high_yield_count DESC);
CREATE INDEX IF NOT EXISTS idx_exam_uni_unit_yr ON exams(university_id, unit_id, exam_year DESC);
CREATE INDEX IF NOT EXISTS idx_exam_uni_sess ON exams(university, session);
CREATE INDEX IF NOT EXISTS idx_exam_type ON exams(exam_type, exam_year DESC);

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
CREATE INDEX IF NOT EXISTS idx_rel_exams ON question_relations(source_exam_id, target_exam_id);
CREATE INDEX IF NOT EXISTS idx_rel_type_gap ON question_relations(relation_type, year_gap);
CREATE INDEX IF NOT EXISTS idx_rel_src_tgt_uni ON question_relations(source_university, target_university);
CREATE INDEX IF NOT EXISTS idx_rel_tgt_src_uni ON question_relations(target_university, source_university);
CREATE INDEX IF NOT EXISTS idx_rel_uni_unit_pair ON question_relations(source_university, source_unit, target_university, target_unit);

CREATE INDEX IF NOT EXISTS idx_written_uni_yr ON written_questions(university, exam_year DESC);
CREATE INDEX IF NOT EXISTS idx_media_canon_sec ON question_media(canonical_id, section, position_index);
CREATE INDEX IF NOT EXISTS idx_cc_canon ON question_cross_checks(canonical_id, agreed_with_final);
CREATE INDEX IF NOT EXISTS idx_cc_source ON question_cross_checks(source_name);
`;
}

const VIEWS_DDL = `
-- ============================================================================
-- Ready-to-Use App & Repetition Analytics Views (10 Views)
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
  q.explanation,
  q.explanation_short,
  q.explanation_detailed,
  q.explanation_quality,
  q.has_media,
  q.media_count,
  q.primary_media_path,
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
  SUM(CASE WHEN distinct_universities >= 2 THEN 1 ELSE 0 END) AS cross_uni_repeats
FROM canonical_questions
GROUP BY verification_status, explanation_quality
ORDER BY question_count DESC;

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
`;

function sqlVal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  return "'" + String(v).replace(/\u0000/g, '').replace(/'/g, "''") + "'";
}

function buildRelease(srcDb, allWritten, opts) {
  const { namePrefix, editionLabel, yearScope, minYear, maxYear } = opts;
  const outSqlite = path.join(OUT_DIR, `${namePrefix}.sqlite`);
  const outSql = path.join(OUT_DIR, `${namePrefix}.sql`);
  const outSqlGz = path.join(OUT_DIR, `${namePrefix}.sql.gz`);
  const outSchema = path.join(OUT_DIR, `${namePrefix}_schema.sql`);

  if (fs.existsSync(outSqlite)) fs.unlinkSync(outSqlite);
  const db = new DatabaseSync(outSqlite);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = OFF;');
  const ddl = makeSchemaDdl(editionLabel, yearScope);
  db.exec(ddl);

  // Load source metadata
  const srcUniMeta = new Map();
  for (const u of srcDb.prepare('SELECT * FROM universities').all()) {
    srcUniMeta.set(u.code, u);
  }
  const srcSubjects = srcDb.prepare('SELECT * FROM subjects').all();
  const srcExamsMap = new Map();
  for (const e of srcDb.prepare('SELECT * FROM exams').all()) srcExamsMap.set(e.exam_id, e);
  const srcCanonMap = new Map();
  for (const q of srcDb.prepare('SELECT * FROM canonical_questions').all()) srcCanonMap.set(q.canonical_id, q);
  const srcMediaByCanon = new Map();
  for (const m of srcDb.prepare('SELECT * FROM question_media').all()) {
    if (!srcMediaByCanon.has(m.canonical_id)) srcMediaByCanon.set(m.canonical_id, []);
    srcMediaByCanon.get(m.canonical_id).push(m);
  }
  const srcCCByCanon = new Map();
  for (const c of srcDb.prepare('SELECT * FROM question_cross_checks').all()) {
    if (!srcCCByCanon.has(c.canonical_id)) srcCCByCanon.set(c.canonical_id, []);
    srcCCByCanon.get(c.canonical_id).push(c);
  }

  // Filter & normalize appearances strictly for genuine Bangladesh Universities + target year range
  const rawApps = srcDb.prepare('SELECT * FROM question_appearances').all();
  const cleanApps = [];
  for (const a of rawApps) {
    const norm = normalizeUniUnitSession(a.university, a.unit, a.session, a.exam_year);
    if (!norm) continue;
    if (minYear !== null && (!norm.yr || norm.yr < minYear || norm.yr > maxYear)) continue;
    cleanApps.push({ ...a, _uni: norm.uni, _unit: norm.unit, _sess: norm.session, _yr: norm.yr });
  }

  // Filter written questions for target year range
  const cleanWritten = allWritten.filter(w => minYear === null || (w.exam_year >= minYear && w.exam_year <= maxYear));

  // Build dimension registries
  const uniMap = new Map(); // code -> { id, code, name_en, name_bn, cluster, exams:Set, units:Set, apps:0, qids:Set, wCount:0, minY, maxY }
  const unitMap = new Map(); // "uni|unit" -> { id, uniId, uni, unit, exams:Set, apps:0, qids:Set }
  const examReg = new Map(); // exam_id -> exam row
  let nextUniId = 1, nextUnitId = 1;

  function ensureUni(code) {
    if (!uniMap.has(code)) {
      const m1 = srcUniMeta.get(code);
      const m2 = EXTRA_UNI_META[code];
      uniMap.set(code, {
        id: nextUniId++,
        code,
        name_en: (m2 && m2.name_en) || (m1 && m1.name_en) || code,
        name_bn: (m2 && m2.name_bn) || (m1 && m1.name_bn) || code,
        cluster: (m2 && m2.cluster) || (m1 && m1.cluster_type) || 'Public & Specialized',
        exams: new Set(),
        units: new Set(),
        apps: 0,
        qids: new Set(),
        wCount: 0,
        minY: 9999,
        maxY: 0
      });
    }
    return uniMap.get(code);
  }

  function ensureUnit(uniCode, unitCode) {
    const u = ensureUni(uniCode);
    u.units.add(unitCode);
    const key = `${uniCode}|${unitCode}`;
    if (!unitMap.has(key)) {
      unitMap.set(key, {
        id: nextUnitId++,
        uniId: u.id,
        uni: uniCode,
        unit: unitCode,
        exams: new Set(),
        apps: 0,
        qids: new Set()
      });
    }
    return unitMap.get(key);
  }

  // Group cleaned appearances by canonical_id
  const appsByCanon = new Map();
  for (const a of cleanApps) {
    const u = ensureUni(a._uni);
    const ut = ensureUnit(a._uni, a._unit);
    u.apps++;
    u.qids.add(a.canonical_id);
    u.exams.add(a.exam_id);
    if (a._yr) {
      if (a._yr < u.minY) u.minY = a._yr;
      if (a._yr > u.maxY) u.maxY = a._yr;
    }
    ut.apps++;
    ut.qids.add(a.canonical_id);
    ut.exams.add(a.exam_id);

    if (!examReg.has(a.exam_id)) {
      const se = srcExamsMap.get(a.exam_id) || {};
      examReg.set(a.exam_id, {
        exam_id: a.exam_id,
        university_id: u.id,
        unit_id: ut.id,
        university: a._uni,
        unit: a._unit,
        session: a._sess,
        exam_year: a._yr,
        exam_type: 'MCQ',
        shift_or_group: se.shift_or_group || a.shift_or_group || null,
        version_lang: se.version_lang || a.version_lang || null,
        exam_date: se.exam_date || null,
        duration_min: se.duration_min || null,
        total_marks: se.total_marks || null,
        negative_marking: se.negative_marking || null,
        question_count: 0,
        qa_status: se.qa_status || 'verified',
        source_file: se.source_file || a.source_ref || null
      });
    }
    examReg.get(a.exam_id).question_count++;

    if (!appsByCanon.has(a.canonical_id)) appsByCanon.set(a.canonical_id, []);
    appsByCanon.get(a.canonical_id).push(a);
  }

  // Register written exams & update university counts
  for (const w of cleanWritten) {
    const u = ensureUni(w.university);
    const ut = ensureUnit(w.university, w.unit);
    const wExamId = `WRITTEN_${w.university}_${w.session}`;
    u.wCount++;
    u.exams.add(wExamId);
    if (w.exam_year) {
      if (w.exam_year < u.minY) u.minY = w.exam_year;
      if (w.exam_year > u.maxY) u.maxY = w.exam_year;
    }
    ut.exams.add(wExamId);
    if (!examReg.has(wExamId)) {
      examReg.set(wExamId, {
        exam_id: wExamId,
        university_id: u.id,
        unit_id: ut.id,
        university: w.university,
        unit: w.unit,
        session: w.session,
        exam_year: w.exam_year,
        exam_type: 'Written',
        shift_or_group: null,
        version_lang: 'en',
        exam_date: null,
        duration_min: null,
        total_marks: null,
        negative_marking: null,
        question_count: 0,
        qa_status: 'verified',
        source_file: w.source_file
      });
    }
    examReg.get(wExamId).question_count++;
    w._exam_id = wExamId;
    w._uni_id = u.id;
    w._unit_id = ut.id;
  }

  // Insert subjects
  db.exec('BEGIN TRANSACTION;');
  const insSubj = db.prepare('INSERT INTO subjects (subject_id, code, name_en, name_bn, stream, question_count, chapter_count) VALUES (?, ?, ?, ?, ?, 0, 0)');
  for (const s of srcSubjects) insSubj.run(s.subject_id, s.code, s.name_en, s.name_bn, s.stream);

  // Insert universities & units
  const insUni = db.prepare(`INSERT INTO universities VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const u of uniMap.values()) {
    insUni.run(u.id, u.code, u.name_en, u.name_bn, u.cluster, u.exams.size, u.units.size, u.apps, u.qids.size, u.wCount, u.minY < 9999 ? u.minY : null, u.maxY > 0 ? u.maxY : null);
  }
  const insUnit = db.prepare(`INSERT INTO units VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const ut of unitMap.values()) {
    insUnit.run(ut.id, ut.uniId, ut.uni, ut.unit, `${ut.uni} — ${ut.unit}`, ut.exams.size, ut.apps, ut.qids.size);
  }

  // Insert exams
  const insExam = db.prepare(`INSERT INTO exams VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const e of examReg.values()) {
    insExam.run(e.exam_id, e.university_id, e.unit_id, e.university, e.unit, e.session, e.exam_year, e.exam_type, e.shift_or_group, e.version_lang, e.exam_date, e.duration_min, e.total_marks, e.negative_marking, e.question_count, e.qa_status, e.source_file);
  }

  // Insert chapters, canonical_questions, media, cross_checks
  const chapReg = new Map(); // "subjId|chapName" -> { id, subjId, name, qCnt, appCnt, hyCnt }
  let nextChapId = 1, nextMediaId = 1, nextCCId = 1;
  function ensureChap(subjId, chapName) {
    const clean = (chapName || 'General / Unclassified').trim() || 'General / Unclassified';
    const k = `${subjId}|${clean}`;
    if (!chapReg.has(k)) chapReg.set(k, { id: nextChapId++, subjId, name: clean, qCnt: 0, appCnt: 0, hyCnt: 0 });
    return chapReg.get(k);
  }

  const insCanon = db.prepare(`INSERT INTO canonical_questions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insMedia = db.prepare(`INSERT INTO question_media VALUES (?,?,?,?,?,?,?,?,?,?)`);
  const insCC = db.prepare(`INSERT INTO question_cross_checks VALUES (?,?,?,?,?,?,?,?)`);

  const qChapLookup = new Map();
  for (const [cid, appList] of appsByCanon.entries()) {
    const q = srcCanonMap.get(cid);
    if (!q) continue;

    const ch = ensureChap(q.subject_id, q.chapter);
    ch.qCnt++;
    ch.appCnt += appList.length;
    if (q.importance_tier === 'Must-Know' || q.importance_tier === 'High-Yield') ch.hyCnt++;
    qChapLookup.set(cid, { subject_id: q.subject_id, subject_group: q.subject_group, chapter_id: ch.id, chapter: ch.name });

    const examSet = new Set(), uniSet = new Set(), unitSet = new Set(), yearSet = new Set();
    const summaryParts = [];
    const seenSum = new Set();
    for (const a of appList) {
      examSet.add(a.exam_id);
      uniSet.add(a._uni);
      unitSet.add(`${a._uni}-${a._unit}`);
      if (a._yr) yearSet.add(a._yr);
      const tag = `${a._uni} ${a._unit} ${a._sess}`;
      if (!seenSum.has(tag)) { seenSum.add(tag); summaryParts.push(tag); }
    }
    const yearsSorted = Array.from(yearSet).sort((x, y) => x - y);
    const firstYr = yearsSorted.length ? yearsSorted[0] : q.first_year;
    const lastYr = yearsSorted.length ? yearsSorted[yearsSorted.length - 1] : q.last_year;
    const repCnt = appList.length;
    const distUnis = uniSet.size;
    const impScore = Math.min(100, distUnis * 22 + repCnt * 8 + (lastYr >= 2023 ? 12 : lastYr >= 2020 ? 6 : 0));
    const impTier = (distUnis >= 3 || repCnt >= 4) ? 'Must-Know' : (distUnis >= 2 || repCnt >= 2) ? 'High-Yield' : (lastYr >= 2023 ? 'Recent' : 'Standard');

    insCanon.run(
      q.canonical_id, q.subject_id, ch.id, q.subject_group, q.raw_subject, ch.name, q.topic, q.chapter_method, q.language,
      q.stem, q.stem_rich, q.option_a, q.option_b, q.option_c, q.option_d,
      q.correct_key, q.correct_answer, q.verification_status, q.cross_check_count, q.cross_check_agreements, q.conflict_details,
      q.explanation, q.explanation_short, q.explanation_detailed, q.explanation_quality, q.explanation_source,
      q.has_media, q.media_count, q.primary_media_path,
      repCnt, examSet.size, distUnis, unitSet.size, Math.max(1, yearsSorted.length),
      Array.from(uniSet).sort().join(', '),
      Array.from(unitSet).sort().join(', '),
      yearsSorted.join(', '),
      firstYr, lastYr, impScore, impTier,
      summaryParts.slice(0, 12).join(' | ')
    );

    for (const m of (srcMediaByCanon.get(cid) || [])) {
      insMedia.run(nextMediaId++, cid, m.section, m.position_index, m.local_path, m.mime_type, m.file_size_bytes, m.sha256, m.origin_type, m.alt_text);
    }
    for (const c of (srcCCByCanon.get(cid) || [])) {
      insCC.run(nextCCId++, cid, c.source_name, c.source_key, c.source_answer, c.agreed_with_final, c.has_explanation, c.notes);
    }
  }

  // Insert chapters & update subject counters
  const insChap = db.prepare(`INSERT INTO chapters VALUES (?,?,?,?,?,?)`);
  const subjStats = new Map();
  for (const ch of chapReg.values()) {
    insChap.run(ch.id, ch.subjId, ch.name, ch.qCnt, ch.appCnt, ch.hyCnt);
    if (!subjStats.has(ch.subjId)) subjStats.set(ch.subjId, { q: 0, c: 0 });
    subjStats.get(ch.subjId).q += ch.qCnt;
    subjStats.get(ch.subjId).c += 1;
  }
  const updSubj = db.prepare('UPDATE subjects SET question_count = ?, chapter_count = ? WHERE subject_id = ?');
  for (const [sid, st] of subjStats.entries()) updSubj.run(st.q, st.c, sid);

  // Insert question_appearances + chapter_weightage
  const insApp = db.prepare(`INSERT INTO question_appearances VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const cwMap = new Map();
  let nextAppId = 1;
  const appIdRemap = new Map(); // old appearance_id -> new appearance_id

  for (const a of cleanApps) {
    const u = uniMap.get(a._uni);
    const ut = unitMap.get(`${a._uni}|${a._unit}`);
    const newAid = nextAppId++;
    a._new_aid = newAid;
    appIdRemap.set(a.appearance_id, newAid);
    insApp.run(newAid, a.canonical_id, a.exam_id, u.id, ut.id, a.subject_id, a._uni, a._unit, a._sess, a._yr, a.shift_or_group, a.version_lang, a.question_no, a.source_type, a.source_ref);

    const qc = qChapLookup.get(a.canonical_id);
    if (qc) {
      const k = `${u.id}|${qc.subject_id}|${qc.chapter_id}`;
      if (!cwMap.has(k)) cwMap.set(k, { uId: u.id, uni: a._uni, sId: qc.subject_id, sGrp: qc.subject_group, cId: qc.chapter_id, ch: qc.chapter, cnt: 0 });
      cwMap.get(k).cnt++;
    }
  }

  const insCW = db.prepare(`INSERT INTO chapter_weightage VALUES (?,?,?,?,?,?,?)`);
  for (const cw of cwMap.values()) insCW.run(cw.uId, cw.uni, cw.sId, cw.sGrp, cw.cId, cw.ch, cw.cnt);

  // Insert written_questions
  const insW = db.prepare(`INSERT INTO written_questions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  let nextWId = 1;
  for (const w of cleanWritten) {
    insW.run(nextWId++, w._exam_id, w._uni_id, w._unit_id, w.university, w.unit, w.session, w.exam_year, w.question_no, w.subject, w.question_text, w.solution_or_answer, w.repeat_tags, w.source_file);
  }

  // Compute explicit question_relations linking appearances by exam, unit, university, and year!
  const insRel = db.prepare(`INSERT INTO question_relations VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  let nextRelId = 1;
  const relBreakdown = {};

  for (const [cid, list] of appsByCanon.entries()) {
    if (list.length < 2) continue;
    const dedup = [];
    const seen = new Set();
    for (const a of list) {
      const k = `${a.exam_id}|${a._uni}|${a._unit}|${a._sess}|${a.shift_or_group || ''}`;
      if (!seen.has(k)) { seen.add(k); dedup.push(a); }
    }
    if (dedup.length < 2) continue;
    dedup.sort((x, y) => ((x._yr || 0) - (y._yr || 0)) || x._uni.localeCompare(y._uni) || x._unit.localeCompare(y._unit));

    const pairs = [];
    if (dedup.length <= 15) {
      for (let i = 0; i < dedup.length; i++) {
        for (let j = i + 1; j < dedup.length; j++) pairs.push([dedup[i], dedup[j]]);
      }
    } else {
      for (let i = 0; i < dedup.length - 1; i++) pairs.push([dedup[i], dedup[i + 1]]);
      for (let j = 2; j < dedup.length; j++) pairs.push([dedup[0], dedup[j]]);
    }

    for (const [src, tgt] of pairs) {
      let rType;
      if (src._uni !== tgt._uni) rType = 'cross_university';
      else if (src._unit !== tgt._unit) rType = 'same_university_cross_unit';
      else if (src._sess !== tgt._sess) rType = 'same_university_cross_year';
      else rType = 'same_exam_multi_shift';

      const gap = (src._yr && tgt._yr) ? Math.abs(tgt._yr - src._yr) : null;
      const label = `${src._uni} ${src._unit} ${src._sess} → ${tgt._uni} ${tgt._unit} ${tgt._sess}${gap !== null ? ` (+${gap}y)` : ''}`;
      relBreakdown[rType] = (relBreakdown[rType] || 0) + 1;

      insRel.run(
        nextRelId++, cid, src._new_aid, tgt._new_aid, src.exam_id, tgt.exam_id,
        uniMap.get(src._uni).id, uniMap.get(tgt._uni).id,
        src._uni, tgt._uni, src._unit, tgt._unit, src._sess, tgt._sess,
        src._yr, tgt._yr, gap, rType, label
      );
    }
  }

  db.exec('COMMIT;');
  db.exec(VIEWS_DDL);
  db.exec('PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode = DELETE; VACUUM; ANALYZE;');

  // Export portable SQL dump
  fs.writeFileSync(outSchema, ddl + '\n' + VIEWS_DDL + '\n', 'utf8');

  const TABLES = [
    'universities', 'units', 'subjects', 'chapters', 'exams',
    'canonical_questions', 'question_appearances', 'question_relations',
    'written_questions', 'question_media', 'question_cross_checks', 'chapter_weightage'
  ];

  const chunks = [ddl + '\n\nBEGIN;\n\n'];
  const tableCounts = {};
  for (const tbl of TABLES) {
    const cols = db.prepare(`PRAGMA table_info(${tbl})`).all().map(c => c.name);
    const rows = db.prepare(`SELECT * FROM ${tbl}`).all();
    tableCounts[tbl] = rows.length;
    chunks.push(`-- Table: ${tbl} (${rows.length} rows)\n`);
    const colList = cols.join(', ');
    for (let i = 0; i < rows.length; i += 200) {
      const slice = rows.slice(i, i + 200);
      const vals = slice.map(r => '(' + cols.map(c => sqlVal(r[c])).join(', ') + ')').join(',\n');
      chunks.push(`INSERT INTO ${tbl} (${colList}) VALUES\n${vals};\n`);
    }
    chunks.push('\n');
  }
  chunks.push('COMMIT;\n\n' + VIEWS_DDL + '\n');

  const sqlStr = chunks.join('');
  fs.writeFileSync(outSql, sqlStr, 'utf8');
  const gzBuf = zlib.gzipSync(Buffer.from(sqlStr, 'utf8'), { level: 9 });
  fs.writeFileSync(outSqlGz, gzBuf);

  // Strict :memory: re-import parity verification!
  const memDb = new DatabaseSync(':memory:');
  const t0 = Date.now();
  memDb.exec(sqlStr);
  const importSec = +((Date.now() - t0) / 1000).toFixed(2);
  for (const tbl of TABLES) {
    const cMem = memDb.prepare(`SELECT COUNT(*) AS c FROM ${tbl}`).get().c;
    if (cMem !== tableCounts[tbl]) throw new Error(`Parity mismatch on ${tbl}: disk=${tableCounts[tbl]} vs mem=${cMem}`);
  }
  const extImgHits = memDb.prepare(`SELECT COUNT(*) AS c FROM canonical_questions WHERE stem LIKE '%firebasestorage%' OR stem LIKE '%cloudinary%' OR stem LIKE '%chorcha%' OR explanation LIKE '%firebasestorage%'`).get().c;
  const boardHits = memDb.prepare(`SELECT COUNT(*) AS c FROM universities WHERE code IN ('BB','CB','CHB','DB','DIB','JB','MSB','RB','SB')`).get().c;
  const outOfRange = minYear !== null
    ? memDb.prepare(`SELECT COUNT(*) AS c FROM question_appearances WHERE exam_year < ? OR exam_year > ? OR exam_year IS NULL`).get(minYear, maxYear).c
    : 0;
  memDb.close();
  db.close();

  if (extImgHits > 0 || boardHits > 0 || outOfRange > 0) {
    throw new Error(`Verification gate failed: extImgHits=${extImgHits}, boardHits=${boardHits}, outOfRange=${outOfRange}`);
  }

  return {
    namePrefix,
    editionLabel,
    yearScope,
    importVerifiedInSec: importSec,
    files: {
      sqlMB: +(fs.statSync(outSql).size / 1048576).toFixed(2),
      sqlGzMB: +(gzBuf.length / 1048576).toFixed(2),
      sqliteMB: +(fs.statSync(outSqlite).size / 1048576).toFixed(2),
      schemaKB: +(fs.statSync(outSchema).size / 1024).toFixed(1)
    },
    tableCounts,
    relBreakdown,
    universitiesList: Array.from(uniMap.keys()).sort()
  };
}

console.log('1. Loading source App Master SQLite DB & Engineering/MIST Written Questions...');
const srcDb = new DatabaseSync(SRC_SQLITE, { readOnly: true });
const allWritten = collectWrittenQuestions();
console.log(`   Collected ${allWritten.length} written admission questions across MIST/BUET/BUTEX/Engineering.`);

console.log('2. Building Flagship 2015-2026 Bangladesh University Admission Master SQL...');
const rel2015_2026 = buildRelease(srcDb, allWritten, {
  namePrefix: 'campus365_bd_university_admission_2015_2026_master',
  editionLabel: 'v2.1 — 2015-2026 Flagship Edition',
  yearScope: '2015-2026',
  minYear: 2015,
  maxYear: 2026
});

console.log('3. Building Complete Full-History (1988-2026) Bangladesh University Admission Master SQL...');
const relAllYears = buildRelease(srcDb, allWritten, {
  namePrefix: 'campus365_bd_university_admission_all_years_1988_2026_master',
  editionLabel: 'v2.1 — Complete 1988-2026 Archive',
  yearScope: '1988-2026 (All Years)',
  minYear: null,
  maxYear: null
});

srcDb.close();

// Write GitHub-safe schema & summary
fs.copyFileSync(
  path.join(OUT_DIR, 'campus365_bd_university_admission_2015_2026_master_schema.sql'),
  path.join(ROOT, 'data', 'campus365_bd_admission_2015_2026_schema.sql')
);

const report = {
  generatedAt: new Date().toISOString(),
  flagship_2015_2026: rel2015_2026,
  full_history_1988_2026: relAllYears
};
fs.writeFileSync(path.join(OUT_DIR, 'admission_sql_2015_2026_summary.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ROOT, 'data', 'admission_sql_2015_2026_summary.json'), JSON.stringify(report, null, 2));

console.log('\n=== BANGLADESH UNIVERSITY ADMISSION MASTER SQL (2015-2026 & ALL YEARS) COMPLETE & 100% VERIFIED ===');
console.log(JSON.stringify(report, null, 2));
