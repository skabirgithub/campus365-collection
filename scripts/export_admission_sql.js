#!/usr/bin/env node
/**
 * Campus365 Bangladesh University Admission Database — Full SQL Exporter & Verifier
 *
 * Reads:
 *   downloads/12_Admission_Database_Pipeline/05_release_db/campus365_admission_db.sqlite
 *
 * Produces:
 *   1. campus365_admission_db_schema.sql  (Portable DDL + Indexes + 4 Analytical Views)
 *   2. campus365_admission_db.sql         (Full-data SQL dump — SQLite 3 & PostgreSQL 14+ compatible)
 *   3. campus365_admission_db.sql.gz      (Gzip-compressed full SQL dump for fast sharing/upload)
 *
 * Copies outputs to BOTH:
 *   - downloads/12_Admission_Database_Pipeline/05_release_db/
 *   - downloads/12_Admission_Database_Pipeline/06_open_source_release_v1/sql/
 *
 * Also checkpoints campus365_admission_db.sqlite into standalone DELETE journal mode
 * and verifies campus365_admission_db.sql by importing it into a fresh :memory: SQLite DB.
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const PIPE_DIR = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline');
const DB_DIR = path.join(PIPE_DIR, '05_release_db');
const REL_SQL_DIR = path.join(PIPE_DIR, '06_open_source_release_v1', 'sql');
const SQLITE_PATH = path.join(DB_DIR, 'campus365_admission_db.sqlite');

fs.mkdirSync(REL_SQL_DIR, { recursive: true });

function sqlVal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return 'NULL';
    return String(v);
  }
  // Standard SQL single-quote escaping; strip any NUL bytes for PostgreSQL safety
  const cleaned = String(v).replace(/\u0000/g, '');
  return "'" + cleaned.replace(/'/g, "''") + "'";
}

const SCHEMA_SQL = `-- ============================================================================
-- Campus365 Bangladesh University Admission Previous-Year MCQ Database (v1.0)
-- Portable SQL Schema (Compatible with SQLite 3 & PostgreSQL 14+ / Supabase)
-- Generated: ${new Date().toISOString()}
-- ============================================================================
-- Import Instructions:
--   SQLite 3   : sqlite3 campus365_admission.db < campus365_admission_db.sql
--   PostgreSQL : psql -d campus365_admission -f campus365_admission_db.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS exams (
  exam_id TEXT PRIMARY KEY,
  university TEXT NOT NULL,
  unit TEXT NOT NULL,
  session TEXT NOT NULL,
  shift_or_group TEXT,
  version_lang TEXT,
  exam_date TEXT,
  duration_min INTEGER,
  total_marks REAL,
  negative_marking REAL,
  question_count INTEGER,
  qa_status TEXT,
  source_file TEXT
);

CREATE TABLE IF NOT EXISTS canonical_questions (
  canonical_id TEXT PRIMARY KEY,
  stem TEXT NOT NULL,
  stem_rich TEXT,
  option_a TEXT,
  option_b TEXT,
  option_c TEXT,
  option_d TEXT,
  correct_key TEXT,
  correct_answer TEXT,
  explanation TEXT,
  subject TEXT,
  subject_group TEXT,
  chapter TEXT,
  topic TEXT,
  chapter_method TEXT,
  has_diagram INTEGER DEFAULT 0,
  diagram_url TEXT,
  language TEXT,
  verification_status TEXT,
  conflict_details TEXT,
  repetition_count INTEGER DEFAULT 1,
  distinct_universities INTEGER DEFAULT 1,
  universities_list TEXT,
  first_year INTEGER,
  last_year INTEGER,
  importance_score INTEGER,
  importance_tier TEXT,
  repeated_in_summary TEXT
);

CREATE TABLE IF NOT EXISTS question_appearances (
  appearance_id INTEGER PRIMARY KEY,
  canonical_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  university TEXT NOT NULL,
  unit TEXT NOT NULL,
  session TEXT NOT NULL,
  shift_or_group TEXT,
  version_lang TEXT,
  question_no INTEGER,
  subject TEXT,
  source_type TEXT,
  source_ref TEXT,
  FOREIGN KEY (canonical_id) REFERENCES canonical_questions(canonical_id),
  FOREIGN KEY (exam_id) REFERENCES exams(exam_id)
);

CREATE TABLE IF NOT EXISTS chapter_weightage (
  university TEXT NOT NULL,
  subject_group TEXT NOT NULL,
  chapter TEXT NOT NULL,
  question_count INTEGER NOT NULL,
  PRIMARY KEY (university, subject_group, chapter)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_q_subject_chapter ON canonical_questions(subject_group, chapter);
CREATE INDEX IF NOT EXISTS idx_q_importance ON canonical_questions(importance_score DESC, repetition_count DESC);
CREATE INDEX IF NOT EXISTS idx_q_ver ON canonical_questions(verification_status);
CREATE INDEX IF NOT EXISTS idx_q_tier ON canonical_questions(importance_tier);
CREATE INDEX IF NOT EXISTS idx_app_uni_unit_sess ON question_appearances(university, unit, session);
CREATE INDEX IF NOT EXISTS idx_app_canon ON question_appearances(canonical_id);
CREATE INDEX IF NOT EXISTS idx_app_exam ON question_appearances(exam_id);
`;

const VIEWS_SQL = `
-- ============================================================================
-- Ready-to-Use Analytical Views
-- ============================================================================

DROP VIEW IF EXISTS v_high_yield_questions;
CREATE VIEW v_high_yield_questions AS
SELECT
  canonical_id,
  subject_group,
  chapter,
  topic,
  importance_tier,
  importance_score,
  repetition_count,
  distinct_universities,
  universities_list,
  first_year,
  last_year,
  verification_status,
  stem,
  option_a,
  option_b,
  option_c,
  option_d,
  correct_key,
  correct_answer,
  explanation,
  repeated_in_summary
FROM canonical_questions
WHERE importance_tier IN ('Must-Know', 'High-Yield')
ORDER BY importance_score DESC, repetition_count DESC, last_year DESC;

DROP VIEW IF EXISTS v_cross_university_repeats;
CREATE VIEW v_cross_university_repeats AS
SELECT
  canonical_id,
  subject_group,
  chapter,
  repetition_count,
  distinct_universities,
  universities_list,
  first_year,
  last_year,
  importance_score,
  verification_status,
  stem,
  correct_answer,
  repeated_in_summary
FROM canonical_questions
WHERE distinct_universities >= 2
ORDER BY distinct_universities DESC, repetition_count DESC, importance_score DESC;

DROP VIEW IF EXISTS v_university_coverage;
CREATE VIEW v_university_coverage AS
SELECT
  university,
  COUNT(DISTINCT exam_id) AS exam_count,
  COUNT(*) AS total_appearances,
  COUNT(DISTINCT canonical_id) AS unique_questions,
  MIN(session) AS earliest_session,
  MAX(session) AS latest_session
FROM question_appearances
GROUP BY university
ORDER BY total_appearances DESC;

DROP VIEW IF EXISTS v_subject_chapter_weightage;
CREATE VIEW v_subject_chapter_weightage AS
SELECT
  subject_group,
  chapter,
  SUM(question_count) AS total_appearances,
  COUNT(DISTINCT university) AS university_count
FROM chapter_weightage
GROUP BY subject_group, chapter
ORDER BY total_appearances DESC;
`;

function exportBatchInserts(ws, tableName, columns, rows, batchSize = 200) {
  const colList = columns.join(', ');
  ws.write(`\n-- Table: ${tableName} (${rows.length} rows)\n`);
  for (let i = 0; i < rows.length; i += batchSize) {
    const slice = rows.slice(i, i + batchSize);
    ws.write(`INSERT INTO ${tableName} (${colList}) VALUES\n`);
    for (let j = 0; j < slice.length; j++) {
      const r = slice[j];
      const vals = columns.map(c => sqlVal(r[c])).join(', ');
      ws.write(`  (${vals})${j === slice.length - 1 ? ';\n' : ',\n'}`);
    }
  }
}

async function main() {
  if (!fs.existsSync(SQLITE_PATH)) {
    throw new Error(`SQLite database not found at ${SQLITE_PATH}`);
  }

  console.log('Opening SQLite database and checkpointing to standalone DELETE journal mode...');
  const db = new DatabaseSync(SQLITE_PATH);
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  db.exec('PRAGMA journal_mode = DELETE;');

  const tables = [
    {
      name: 'exams',
      cols: ['exam_id', 'university', 'unit', 'session', 'shift_or_group', 'version_lang', 'exam_date', 'duration_min', 'total_marks', 'negative_marking', 'question_count', 'qa_status', 'source_file'],
    },
    {
      name: 'canonical_questions',
      cols: ['canonical_id', 'stem', 'stem_rich', 'option_a', 'option_b', 'option_c', 'option_d', 'correct_key', 'correct_answer', 'explanation', 'subject', 'subject_group', 'chapter', 'topic', 'chapter_method', 'has_diagram', 'diagram_url', 'language', 'verification_status', 'conflict_details', 'repetition_count', 'distinct_universities', 'universities_list', 'first_year', 'last_year', 'importance_score', 'importance_tier', 'repeated_in_summary'],
    },
    {
      name: 'question_appearances',
      cols: ['appearance_id', 'canonical_id', 'exam_id', 'university', 'unit', 'session', 'shift_or_group', 'version_lang', 'question_no', 'subject', 'source_type', 'source_ref'],
    },
    {
      name: 'chapter_weightage',
      cols: ['university', 'subject_group', 'chapter', 'question_count'],
    },
  ];

  const sourceCounts = {};
  const dataByTable = {};
  for (const t of tables) {
    const rows = db.prepare(`SELECT ${t.cols.join(', ')} FROM ${t.name}`).all();
    dataByTable[t.name] = rows;
    sourceCounts[t.name] = rows.length;
    console.log(`  Loaded ${t.name}: ${rows.length.toLocaleString()} rows`);
  }
  db.close();

  // 1. Write standalone schema + views file
  const schemaPath = path.join(DB_DIR, 'campus365_admission_db_schema.sql');
  fs.writeFileSync(schemaPath, SCHEMA_SQL + VIEWS_SQL, 'utf8');
  fs.copyFileSync(schemaPath, path.join(REL_SQL_DIR, 'campus365_admission_db_schema.sql'));
  console.log(`Wrote schema SQL: ${schemaPath} (${(fs.statSync(schemaPath).size / 1024).toFixed(1)} KB)`);

  // 2. Write full-data SQL dump (streaming for memory efficiency)
  const fullSqlPath = path.join(DB_DIR, 'campus365_admission_db.sql');
  await new Promise((resolve, reject) => {
    const ws = fs.createWriteStream(fullSqlPath, { encoding: 'utf8' });
    ws.on('error', reject);
    ws.on('finish', resolve);

    ws.write(SCHEMA_SQL);
    ws.write('\nBEGIN;\n');
    for (const t of tables) {
      exportBatchInserts(ws, t.name, t.cols, dataByTable[t.name], 200);
    }
    ws.write('\nCOMMIT;\n');
    ws.write(VIEWS_SQL);
    ws.end();
  });

  const fullSizeMB = (fs.statSync(fullSqlPath).size / 1024 / 1024).toFixed(2);
  console.log(`Wrote full SQL dump: ${fullSqlPath} (${fullSizeMB} MB)`);

  // Copy full SQL into release folder
  fs.copyFileSync(fullSqlPath, path.join(REL_SQL_DIR, 'campus365_admission_db.sql'));

  // 3. Compress full SQL dump (.sql.gz)
  const gzPath = path.join(DB_DIR, 'campus365_admission_db.sql.gz');
  const rawBuf = fs.readFileSync(fullSqlPath);
  const gzBuf = zlib.gzipSync(rawBuf, { level: 9 });
  fs.writeFileSync(gzPath, gzBuf);
  fs.copyFileSync(gzPath, path.join(REL_SQL_DIR, 'campus365_admission_db.sql.gz'));
  const gzSizeMB = (gzBuf.length / 1024 / 1024).toFixed(2);
  console.log(`Wrote gzipped SQL dump: ${gzPath} (${gzSizeMB} MB)`);

  // 4. Verify full SQL dump by executing against a fresh in-memory SQLite DB!
  console.log('Verifying campus365_admission_db.sql by importing into a fresh :memory: SQLite DB...');
  const testDb = new DatabaseSync(':memory:');
  const fullSqlText = rawBuf.toString('utf8');
  testDb.exec(fullSqlText);

  for (const t of tables) {
    const cnt = testDb.prepare(`SELECT COUNT(*) AS c FROM ${t.name}`).get().c;
    if (cnt !== sourceCounts[t.name]) {
      throw new Error(`Verification mismatch on ${t.name}: expected ${sourceCounts[t.name]}, got ${cnt}`);
    }
    console.log(`  Verified ${t.name}: ${cnt.toLocaleString()} rows (100% match)`);
  }

  for (const v of ['v_high_yield_questions', 'v_cross_university_repeats', 'v_university_coverage', 'v_subject_chapter_weightage']) {
    const cnt = testDb.prepare(`SELECT COUNT(*) AS c FROM ${v}`).get().c;
    console.log(`  Verified view ${v}: ${cnt.toLocaleString()} rows`);
  }
  testDb.close();

  console.log('ALL SQL EXPORTS GENERATED AND VERIFIED SUCCESSFULLY!');
}

main().catch(err => {
  console.error('FAILED:', err);
  process.exit(1);
});
