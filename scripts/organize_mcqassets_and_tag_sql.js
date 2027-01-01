#!/usr/bin/env node
/**
 * Campus365 MCQ Assets Organizer & SQL Route Tagger (v2.2)
 *
 * 1. Creates a clean, URL-safe, hierarchically organized `mcqassets/` folder inside
 *    `downloads/17_BD_University_Admission_SQL_2015_2026/mcqassets/`:
 *      - mcqassets/universities/<UNI>/<UNIT>/<SESSION>/<stem|options|explanation>/<CANONICAL_ID>_<section>_<pos>.<ext>
 *      - mcqassets/shared_diagrams/<subject>/<filename>.svg
 *      - mcqassets/manifest.json & mcqassets/manifest.csv & mcqassets/README.md
 * 2. Extracts all inline <svg> figures from canonical_questions.stem_rich into real `.svg` files
 *    under `mcqassets/universities/...` and maps them in `question_media` (0 unmapped SVGs).
 * 3. Upgrades BOTH SQLite & SQL Master Releases (2015-2026 Flagship + 1988-2026 Full):
 *      - `question_media`: updates `local_path` -> `mcqassets/...` + adds `asset_route`, `asset_folder`,
 *        `asset_filename`, `university_code`, `unit_code`, `session_code`, `subject_code`.
 *      - `canonical_questions`: updates `has_media`, `media_count`, `primary_media_path` + adds
 *        `primary_asset_route`, `stem_asset_route`, `option_a_asset_route`, `option_b_asset_route`,
 *        `option_c_asset_route`, `option_d_asset_route`, `explanation_asset_route`, `mcqassets_routes_json`.
 *      - `question_appearances`: adds `has_media`, `mcqassets_route`, `mcqassets_routes_json`.
 *      - Indexes + Views (`v_app_question_feed`, `v_media_mapped_questions`, `v_mcqassets_manifest`).
 * 4. Re-exports portable `.sql`, `.sql.gz`, `_schema.sql`, and verifies 100% `:memory:` SQL import parity
 *    and 100% physical file existence on disk inside `mcqassets/`.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'downloads', '17_BD_University_Admission_SQL_2015_2026');
const MEDIA_SRC_ROOT = path.join(ROOT, 'downloads', '15_App_Master_Release');
const ASSETS_ROOT = path.join(OUT_DIR, 'mcqassets');

const DB_FULL_PATH = path.join(OUT_DIR, 'campus365_bd_university_admission_all_years_1988_2026_master.sqlite');
const DB_2015_PATH = path.join(OUT_DIR, 'campus365_bd_university_admission_2015_2026_master.sqlite');

function slug(str, fallback = 'General') {
  const s = String(str || '').trim()
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return s || fallback;
}

function sectionFolder(section) {
  const s = String(section || 'stem').toLowerCase();
  if (s.startsWith('option')) return 'options';
  if (s.startsWith('explanation')) return 'explanation';
  return 'stem';
}

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return {
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    size: buf.length
  };
}

function sqlVal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'boolean') return v ? '1' : '0';
  return "'" + String(v).replace(/'/g, "''") + "'";
}

function ensureColumn(db, table, colName, colDef) {
  const existing = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
  if (!existing.includes(colName)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${colName} ${colDef};`);
  }
}

// =========================================================================
// STEP 1: Build master asset mapping & physical `mcqassets/` folder tree
//         from the complete 1988-2026 superset DB (covers 100% of 2015-2026 too!)
// =========================================================================
console.log('1. Organizing all MCQ images & extracting inline SVGs into mcqassets/ ...');
fs.rmSync(ASSETS_ROOT, { recursive: true, force: true });
fs.mkdirSync(path.join(ASSETS_ROOT, 'universities'), { recursive: true });
fs.mkdirSync(path.join(ASSETS_ROOT, 'shared_diagrams'), { recursive: true });

const fullDbRead = new DatabaseSync(DB_FULL_PATH, { readOnly: true });

// Primary appearance lookup per canonical_id (latest year first, deterministic tie-break)
const primaryAppRows = fullDbRead.prepare(`
  SELECT canonical_id, university, unit, session, exam_year
  FROM (
    SELECT canonical_id, university, unit, session, exam_year,
           ROW_NUMBER() OVER (PARTITION BY canonical_id ORDER BY COALESCE(exam_year, 0) DESC, appearance_id ASC) AS rn
    FROM question_appearances
  )
  WHERE rn = 1
`).all();
const primaryAppByCanon = new Map();
for (const r of primaryAppRows) primaryAppByCanon.set(r.canonical_id, r);

// Subject lookup per canonical_id
const canonSubjRows = fullDbRead.prepare(`SELECT canonical_id, subject_group, chapter FROM canonical_questions`).all();
const canonMeta = new Map();
for (const r of canonSubjRows) canonMeta.set(r.canonical_id, r);

// Load existing question_media rows from 1988-2026 superset
const existingMedia = fullDbRead.prepare(`SELECT * FROM question_media ORDER BY media_id`).all();

// Also find inline <svg> questions in canonical_questions that don't have a question_media row yet
const inlineSvgRows = fullDbRead.prepare(`
  SELECT q.canonical_id, q.subject_group, q.chapter, q.stem, q.stem_rich
  FROM canonical_questions q
  WHERE (q.stem_rich LIKE '%<svg%' OR q.stem LIKE '%<svg%')
    AND NOT EXISTS (SELECT 1 FROM question_media m WHERE m.canonical_id = q.canonical_id)
  ORDER BY q.canonical_id
`).all();
fullDbRead.close();

// Map from `(canonical_id, section, position_index)` -> resolved asset info
const assetMap = new Map();
const manifestEntries = [];
const physicalFilesSeen = new Set();

function resolveMetaForCanon(cid) {
  const app = primaryAppByCanon.get(cid) || { university: 'General', unit: 'General', session: 'General', exam_year: null };
  const cm = canonMeta.get(cid) || { subject_group: 'General', chapter: '' };
  return {
    uni: slug(app.university, 'General'),
    unit: slug(app.unit, 'General'),
    session: slug(app.session, 'General'),
    subj: slug(cm.subject_group, 'general').toLowerCase(),
    subject_group: cm.subject_group || 'General',
    chapter: cm.chapter || ''
  };
}

// 1A. Organize all existing question_media rows
for (const m of existingMedia) {
  const meta = resolveMetaForCanon(m.canonical_id);
  const srcPath = path.join(MEDIA_SRC_ROOT, m.local_path);
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Source media missing on disk: ${srcPath}`);
  }
  const ext = (path.extname(srcPath) || '.png').toLowerCase();
  const sec = String(m.section || 'stem').toLowerCase();
  const secDir = sectionFolder(sec);
  const pos = Number(m.position_index || 1);
  const posPad = String(pos).padStart(2, '0');

  let relFolder, fileName;
  if (m.origin_type === 'generated_svg_diagram') {
    // Shared reusable vector diagram -> store once under mcqassets/shared_diagrams/<subject>/
    relFolder = `mcqassets/shared_diagrams/${meta.subj}`;
    fileName = path.basename(srcPath);
  } else {
    // Question-specific original figure / option image / fallback -> store under mcqassets/universities/<UNI>/<UNIT>/<SESSION>/<stem|options|explanation>/
    relFolder = `mcqassets/universities/${meta.uni}/${meta.unit}/${meta.session}/${secDir}`;
    fileName = `${slug(m.canonical_id)}_${slug(sec)}_${posPad}${ext}`;
  }

  const relPath = `${relFolder}/${fileName}`;
  const assetRoute = `/${relPath}`;
  const destAbs = path.join(OUT_DIR, ...relPath.split('/'));
  fs.mkdirSync(path.dirname(destAbs), { recursive: true });
  if (!fs.existsSync(destAbs)) {
    fs.copyFileSync(srcPath, destAbs);
  }
  const { sha256, size } = sha256File(destAbs);

  const info = {
    canonical_id: m.canonical_id,
    section: sec,
    position_index: pos,
    local_path: relPath,
    asset_route: assetRoute,
    asset_folder: relFolder,
    asset_filename: fileName,
    university_code: meta.uni,
    unit_code: meta.unit,
    session_code: meta.session,
    subject_code: meta.subj,
    mime_type: m.mime_type || (ext === '.svg' ? 'image/svg+xml' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png'),
    file_size_bytes: size,
    sha256,
    origin_type: m.origin_type,
    alt_text: m.alt_text || `${meta.subject_group} diagram (${m.canonical_id})`
  };

  assetMap.set(`${m.canonical_id}|${sec}|${pos}`, info);
  if (!physicalFilesSeen.has(relPath)) {
    physicalFilesSeen.add(relPath);
    manifestEntries.push({
      asset_route: assetRoute,
      local_path: relPath,
      asset_folder: relFolder,
      asset_filename: fileName,
      university_code: meta.uni,
      unit_code: meta.unit,
      session_code: meta.session,
      subject_code: meta.subj,
      section: sec,
      origin_type: m.origin_type,
      mime_type: info.mime_type,
      file_size_bytes: size,
      sha256,
      sample_canonical_id: m.canonical_id
    });
  }
}

// 1B. Extract all 12 inline <svg> diagrams into standalone `.svg` files under mcqassets/universities/...
const extractedInlineAssets = [];
for (const q of inlineSvgRows) {
  const html = q.stem_rich || q.stem || '';
  const svgMatches = [...html.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)];
  if (!svgMatches.length) continue;
  const meta = resolveMetaForCanon(q.canonical_id);
  svgMatches.forEach((match, idx) => {
    let svgCode = match[0];
    if (!/xmlns=/.test(svgCode)) {
      svgCode = svgCode.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const pos = idx + 1;
    const posPad = String(pos).padStart(2, '0');
    const relFolder = `mcqassets/universities/${meta.uni}/${meta.unit}/${meta.session}/stem`;
    const fileName = `${slug(q.canonical_id)}_stem_${posPad}.svg`;
    const relPath = `${relFolder}/${fileName}`;
    const assetRoute = `/${relPath}`;
    const destAbs = path.join(OUT_DIR, ...relPath.split('/'));
    fs.mkdirSync(path.dirname(destAbs), { recursive: true });
    fs.writeFileSync(destAbs, svgCode, 'utf8');
    const { sha256, size } = sha256File(destAbs);

    const info = {
      canonical_id: q.canonical_id,
      section: 'stem',
      position_index: pos,
      local_path: relPath,
      asset_route: assetRoute,
      asset_folder: relFolder,
      asset_filename: fileName,
      university_code: meta.uni,
      unit_code: meta.unit,
      session_code: meta.session,
      subject_code: meta.subj,
      mime_type: 'image/svg+xml',
      file_size_bytes: size,
      sha256,
      origin_type: 'inline_svg_extracted',
      alt_text: `${meta.subject_group} inline figure (${q.canonical_id})`
    };
    extractedInlineAssets.push(info);
    assetMap.set(`${q.canonical_id}|stem|${pos}`, info);
    if (!physicalFilesSeen.has(relPath)) {
      physicalFilesSeen.add(relPath);
      manifestEntries.push({
        asset_route: assetRoute,
        local_path: relPath,
        asset_folder: relFolder,
        asset_filename: fileName,
        university_code: meta.uni,
        unit_code: meta.unit,
        session_code: meta.session,
        subject_code: meta.subj,
        section: 'stem',
        origin_type: 'inline_svg_extracted',
        mime_type: 'image/svg+xml',
        file_size_bytes: size,
        sha256,
        sample_canonical_id: q.canonical_id
      });
    }
  });
}

console.log(`   Organized ${physicalFilesSeen.size} unique physical files inside mcqassets/ (${extractedInlineAssets.length} newly extracted inline SVGs).`);

// Write manifest.json, manifest.csv & mcqassets/README.md
manifestEntries.sort((a, b) => a.asset_route.localeCompare(b.asset_route));
fs.writeFileSync(path.join(ASSETS_ROOT, 'manifest.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  total_physical_files: manifestEntries.length,
  total_mapped_asset_entries: assetMap.size,
  route_prefix: '/mcqassets/',
  folder_structure: {
    university_specific: 'mcqassets/universities/<UNIVERSITY>/<UNIT>/<SESSION>/<stem|options|explanation>/<CANONICAL_ID>_<section>_<pos>.<ext>',
    shared_diagrams: 'mcqassets/shared_diagrams/<subject>/<filename>.svg'
  },
  files: manifestEntries
}, null, 2), 'utf8');

const csvHeader = 'asset_route,local_path,asset_folder,asset_filename,university_code,unit_code,session_code,subject_code,section,origin_type,mime_type,file_size_bytes,sha256,sample_canonical_id';
const csvEsc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
const csvLines = [csvHeader, ...manifestEntries.map(e => [
  e.asset_route, e.local_path, e.asset_folder, e.asset_filename,
  e.university_code, e.unit_code, e.session_code, e.subject_code,
  e.section, e.origin_type, e.mime_type, e.file_size_bytes, e.sha256, e.sample_canonical_id
].map(csvEsc).join(','))];
fs.writeFileSync(path.join(ASSETS_ROOT, 'manifest.csv'), '\uFEFF' + csvLines.join('\n'), 'utf8');

// Folder summary by university for README
const uniFolderStats = {};
for (const e of manifestEntries) {
  const bucket = e.asset_folder.startsWith('mcqassets/shared_diagrams') ? '_shared_diagrams' : e.university_code;
  uniFolderStats[bucket] = (uniFolderStats[bucket] || 0) + 1;
}
fs.writeFileSync(path.join(ASSETS_ROOT, 'README.md'), [
  '# Campus365 MCQ Assets (`mcqassets/`)',
  '',
  'Organized local image & diagram asset bundle mapped 1-to-1 with the Campus365 Bangladesh University Admission Master SQL databases (`2015-2026` flagship & `1988-2026` full archive).',
  '',
  '## Folder Convention & URL Routes',
  '- **University-specific figures & option images:** `/mcqassets/universities/<UNIVERSITY>/<UNIT>/<SESSION>/<stem|options|explanation>/<CANONICAL_ID>_<section>_<pos>.<ext>`',
  '- **Reusable vector diagrams:** `/mcqassets/shared_diagrams/<subject>/<filename>.svg`',
  '- **Serving:** Mount `mcqassets/` at `/mcqassets` in Nginx, Express (`app.use("/mcqassets", express.static("mcqassets"))`), Next.js (`public/mcqassets/`), Flutter (`assets/mcqassets/`), or upload directly to S3/Cloudflare R2/Firebase Storage.',
  '',
  '## Files by Top-Level Group',
  '| Group / University | Physical Asset Files |',
  '| :--- | :---: |',
  ...Object.entries(uniFolderStats).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| \`${k}\` | ${v} |`),
  `| **TOTAL** | **${manifestEntries.length}** |`,
  ''
].join('\n'), 'utf8');

// =========================================================================
// STEP 2: Upgrade BOTH SQLite Databases + Re-export SQL, .sql.gz, _schema.sql
// =========================================================================
const UPGRADED_VIEWS_DDL = `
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
`;

function upgradeDatabaseAndExport(dbPath, namePrefix, editionLabel) {
  console.log(`\n2. Upgrading ${namePrefix} ...`);
  const db = new DatabaseSync(dbPath, { open: true });
  db.exec('PRAGMA foreign_keys = OFF; BEGIN;');

  // 2A. Add new columns if missing
  ensureColumn(db, 'question_media', 'asset_route', 'TEXT');
  ensureColumn(db, 'question_media', 'asset_folder', 'TEXT');
  ensureColumn(db, 'question_media', 'asset_filename', 'TEXT');
  ensureColumn(db, 'question_media', 'university_code', 'TEXT');
  ensureColumn(db, 'question_media', 'unit_code', 'TEXT');
  ensureColumn(db, 'question_media', 'session_code', 'TEXT');
  ensureColumn(db, 'question_media', 'subject_code', 'TEXT');

  ensureColumn(db, 'canonical_questions', 'primary_asset_route', 'TEXT');
  ensureColumn(db, 'canonical_questions', 'stem_asset_route', 'TEXT');
  ensureColumn(db, 'canonical_questions', 'option_a_asset_route', 'TEXT');
  ensureColumn(db, 'canonical_questions', 'option_b_asset_route', 'TEXT');
  ensureColumn(db, 'canonical_questions', 'option_c_asset_route', 'TEXT');
  ensureColumn(db, 'canonical_questions', 'option_d_asset_route', 'TEXT');
  ensureColumn(db, 'canonical_questions', 'explanation_asset_route', 'TEXT');
  ensureColumn(db, 'canonical_questions', 'mcqassets_routes_json', 'TEXT');

  ensureColumn(db, 'question_appearances', 'has_media', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'question_appearances', 'mcqassets_route', 'TEXT');
  ensureColumn(db, 'question_appearances', 'mcqassets_routes_json', 'TEXT');

  // 2B. Update existing question_media rows to point to mcqassets/...
  const curMedia = db.prepare(`SELECT media_id, canonical_id, section, position_index FROM question_media`).all();
  const updMedia = db.prepare(`
    UPDATE question_media
    SET local_path = ?, asset_route = ?, asset_folder = ?, asset_filename = ?,
        university_code = ?, unit_code = ?, session_code = ?, subject_code = ?,
        mime_type = ?, file_size_bytes = ?, sha256 = ?, alt_text = ?
    WHERE media_id = ?
  `);

  const existingKeysInDb = new Set();
  for (const m of curMedia) {
    const key = `${m.canonical_id}|${String(m.section || 'stem').toLowerCase()}|${Number(m.position_index || 1)}`;
    existingKeysInDb.add(key);
    const info = assetMap.get(key);
    if (!info) throw new Error(`Asset lookup failed for ${key} in ${namePrefix}`);
    updMedia.run(
      info.local_path, info.asset_route, info.asset_folder, info.asset_filename,
      info.university_code, info.unit_code, info.session_code, info.subject_code,
      info.mime_type, info.file_size_bytes, info.sha256, info.alt_text,
      m.media_id
    );
  }

  // 2C. Insert newly extracted inline SVG assets for canonical_ids present in this DB
  const canonInDb = new Set(db.prepare(`SELECT canonical_id FROM canonical_questions`).all().map(r => r.canonical_id));
  let maxMid = db.prepare(`SELECT COALESCE(MAX(media_id), 0) AS mx FROM question_media`).get().mx;
  const insMedia = db.prepare(`
    INSERT INTO question_media (
      media_id, canonical_id, section, position_index, local_path, mime_type,
      file_size_bytes, sha256, origin_type, alt_text,
      asset_route, asset_folder, asset_filename, university_code, unit_code, session_code, subject_code
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  let insertedInline = 0;
  for (const info of extractedInlineAssets) {
    if (!canonInDb.has(info.canonical_id)) continue;
    const key = `${info.canonical_id}|${info.section}|${info.position_index}`;
    if (existingKeysInDb.has(key)) continue;
    existingKeysInDb.add(key);
    insMedia.run(
      ++maxMid, info.canonical_id, info.section, info.position_index, info.local_path, info.mime_type,
      info.file_size_bytes, info.sha256, info.origin_type, info.alt_text,
      info.asset_route, info.asset_folder, info.asset_filename,
      info.university_code, info.unit_code, info.session_code, info.subject_code
    );
    insertedInline++;
  }

  // 2D. Recompute & populate all canonical_questions & question_appearances route columns!
  db.exec(`
    UPDATE canonical_questions
    SET has_media = 0, media_count = 0, primary_media_path = NULL,
        primary_asset_route = NULL, stem_asset_route = NULL,
        option_a_asset_route = NULL, option_b_asset_route = NULL,
        option_c_asset_route = NULL, option_d_asset_route = NULL,
        explanation_asset_route = NULL, mcqassets_routes_json = NULL;
    UPDATE question_appearances
    SET has_media = 0, mcqassets_route = NULL, mcqassets_routes_json = NULL;
  `);

  const allDbMedia = db.prepare(`
    SELECT canonical_id, section, position_index, local_path, asset_route, asset_folder, mime_type, alt_text
    FROM question_media
    ORDER BY canonical_id,
      CASE section
        WHEN 'stem' THEN 1
        WHEN 'option_a' THEN 2
        WHEN 'option_b' THEN 3
        WHEN 'option_c' THEN 4
        WHEN 'option_d' THEN 5
        WHEN 'explanation' THEN 6
        ELSE 7
      END,
      position_index
  `).all();

  const mediaByCanon = new Map();
  for (const m of allDbMedia) {
    if (!mediaByCanon.has(m.canonical_id)) mediaByCanon.set(m.canonical_id, []);
    mediaByCanon.get(m.canonical_id).push(m);
  }

  const updCQ = db.prepare(`
    UPDATE canonical_questions
    SET has_media = 1,
        media_count = ?,
        primary_media_path = ?,
        primary_asset_route = ?,
        stem_asset_route = ?,
        option_a_asset_route = ?,
        option_b_asset_route = ?,
        option_c_asset_route = ?,
        option_d_asset_route = ?,
        explanation_asset_route = ?,
        mcqassets_routes_json = ?
    WHERE canonical_id = ?
  `);
  const updQA = db.prepare(`
    UPDATE question_appearances
    SET has_media = 1, mcqassets_route = ?, mcqassets_routes_json = ?
    WHERE canonical_id = ?
  `);

  for (const [cid, items] of mediaByCanon.entries()) {
    const primary = items[0];
    const findSec = (s) => (items.find(x => x.section === s) || {}).asset_route || null;
    const routesJson = JSON.stringify(items.map(x => ({
      section: x.section,
      pos: x.position_index,
      route: x.asset_route,
      path: x.local_path,
      folder: x.asset_folder,
      mime: x.mime_type,
      alt: x.alt_text
    })));
    updCQ.run(
      items.length,
      primary.local_path,
      primary.asset_route,
      findSec('stem'),
      findSec('option_a'),
      findSec('option_b'),
      findSec('option_c'),
      findSec('option_d'),
      findSec('explanation'),
      routesJson,
      cid
    );
    updQA.run(primary.asset_route, routesJson, cid);
  }

  // 2E. Add new indexes & upgraded views
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_qm_asset_route ON question_media(asset_route);
    CREATE INDEX IF NOT EXISTS idx_qm_asset_folder ON question_media(asset_folder);
    CREATE INDEX IF NOT EXISTS idx_qm_uni_unit_sess ON question_media(university_code, unit_code, session_code);
    CREATE INDEX IF NOT EXISTS idx_cq_has_media ON canonical_questions(has_media);
    CREATE INDEX IF NOT EXISTS idx_cq_primary_asset_route ON canonical_questions(primary_asset_route);
    CREATE INDEX IF NOT EXISTS idx_qa_has_media ON question_appearances(has_media);
  `);
  db.exec(UPGRADED_VIEWS_DDL);
  db.exec('COMMIT; PRAGMA foreign_keys = ON; VACUUM; ANALYZE;');

  // 2F. Export portable SQL dump, .sql.gz, and _schema.sql directly from upgraded sqlite_master!
  const TABLES = [
    'universities', 'units', 'subjects', 'chapters', 'exams',
    'canonical_questions', 'question_appearances', 'question_relations',
    'written_questions', 'question_media', 'question_cross_checks', 'chapter_weightage'
  ];

  const headerComment = [
    '-- ============================================================================',
    `-- Campus365 Bangladesh University Admission Master SQL (${editionLabel})`,
    '-- Organized `mcqassets/` folder routes tagged in `question_media`, `canonical_questions`,',
    '-- `question_appearances`, and SQL views (`v_app_question_feed`, `v_media_mapped_questions`, `v_mcqassets_manifest`).',
    `-- Generated: ${new Date().toISOString()}`,
    '-- Compatible with SQLite 3.35+ and PostgreSQL 14+ / Supabase',
    '-- ============================================================================'
  ].join('\n');

  const tableDdls = TABLES.map(t => {
    const r = db.prepare(`SELECT sql FROM sqlite_master WHERE type='table' AND name=?`).get(t);
    return r.sql + ';';
  }).join('\n\n');

  const indexDdls = db.prepare(`
    SELECT sql FROM sqlite_master
    WHERE type='index' AND sql IS NOT NULL AND tbl_name NOT LIKE 'sqlite_%'
    ORDER BY tbl_name, name
  `).all().map(r => r.sql + ';').join('\n');

  const viewDdls = db.prepare(`
    SELECT name, sql FROM sqlite_master
    WHERE type='view'
    ORDER BY name
  `).all().map(r => `DROP VIEW IF EXISTS ${r.name};\n${r.sql};`).join('\n\n');

  const schemaSql = `${headerComment}\n\n${tableDdls}\n\n-- Indexes\n${indexDdls}\n\n-- Views\n${viewDdls}\n`;

  const outSchema = path.join(OUT_DIR, `${namePrefix}_schema.sql`);
  const outSql = path.join(OUT_DIR, `${namePrefix}.sql`);
  const outSqlGz = path.join(OUT_DIR, `${namePrefix}.sql.gz`);

  fs.writeFileSync(outSchema, schemaSql, 'utf8');

  const chunks = [`${headerComment}\n\n${tableDdls}\n\nBEGIN;\n\n`];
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
  chunks.push(`COMMIT;\n\n-- Indexes\n${indexDdls}\n\n-- Views\n${viewDdls}\n`);

  const fullSqlStr = chunks.join('');
  fs.writeFileSync(outSql, fullSqlStr, 'utf8');
  const gzBuf = zlib.gzipSync(Buffer.from(fullSqlStr, 'utf8'), { level: 9 });
  fs.writeFileSync(outSqlGz, gzBuf);

  // 2G. STRICT :memory: RE-IMPORT + ASSET EXISTENCE VERIFICATION GATE!
  const memDb = new DatabaseSync(':memory:');
  const t0 = Date.now();
  memDb.exec(fullSqlStr);
  const importSec = +((Date.now() - t0) / 1000).toFixed(2);

  for (const tbl of TABLES) {
    const c = memDb.prepare(`SELECT COUNT(*) AS c FROM ${tbl}`).get().c;
    if (c !== tableCounts[tbl]) throw new Error(`Row count mismatch on ${tbl}: ${c} vs ${tableCounts[tbl]}`);
  }
  // Test every view executes cleanly
  const viewNames = memDb.prepare(`SELECT name FROM sqlite_master WHERE type='view'`).all().map(v => v.name);
  for (const vn of viewNames) {
    memDb.prepare(`SELECT COUNT(*) AS c FROM ${vn}`).get();
  }
  // Check ZERO old media/images/ paths and 100% file existence inside mcqassets/
  const oldPaths = memDb.prepare(`SELECT COUNT(*) AS c FROM question_media WHERE local_path NOT LIKE 'mcqassets/%' OR asset_route NOT LIKE '/mcqassets/%'`).get().c;
  const oldCQ = memDb.prepare(`SELECT COUNT(*) AS c FROM canonical_questions WHERE has_media = 1 AND (primary_media_path NOT LIKE 'mcqassets/%' OR primary_asset_route NOT LIKE '/mcqassets/%')`).get().c;
  const oldQA = memDb.prepare(`SELECT COUNT(*) AS c FROM question_appearances WHERE has_media = 1 AND mcqassets_route NOT LIKE '/mcqassets/%'`).get().c;
  const unmappedSvgLeft = memDb.prepare(`
    SELECT COUNT(*) AS c FROM canonical_questions q
    WHERE (q.stem_rich LIKE '%<svg%' OR q.stem LIKE '%<svg%')
      AND q.has_media = 0
  `).get().c;

  const routesInDb = memDb.prepare(`SELECT DISTINCT local_path, asset_route FROM question_media`).all();
  let missingOnDisk = 0;
  for (const r of routesInDb) {
    const abs = path.join(OUT_DIR, ...r.local_path.split('/'));
    if (!fs.existsSync(abs) || fs.statSync(abs).size === 0) missingOnDisk++;
  }

  const cqWithMedia = memDb.prepare(`SELECT COUNT(*) AS c FROM canonical_questions WHERE has_media = 1`).get().c;
  const qaWithMedia = memDb.prepare(`SELECT COUNT(*) AS c FROM question_appearances WHERE has_media = 1`).get().c;
  const secCounts = memDb.prepare(`
    SELECT
      SUM(CASE WHEN stem_asset_route IS NOT NULL THEN 1 ELSE 0 END) AS stem,
      SUM(CASE WHEN option_a_asset_route IS NOT NULL THEN 1 ELSE 0 END) AS opt_a,
      SUM(CASE WHEN option_b_asset_route IS NOT NULL THEN 1 ELSE 0 END) AS opt_b,
      SUM(CASE WHEN option_c_asset_route IS NOT NULL THEN 1 ELSE 0 END) AS opt_c,
      SUM(CASE WHEN option_d_asset_route IS NOT NULL THEN 1 ELSE 0 END) AS opt_d,
      SUM(CASE WHEN explanation_asset_route IS NOT NULL THEN 1 ELSE 0 END) AS exp
    FROM canonical_questions
  `).get();

  memDb.close();
  db.close();

  if (oldPaths > 0 || oldCQ > 0 || oldQA > 0 || missingOnDisk > 0 || unmappedSvgLeft > 0) {
    throw new Error(`VERIFICATION FAILED for ${namePrefix}: oldPaths=${oldPaths}, oldCQ=${oldCQ}, oldQA=${oldQA}, missingOnDisk=${missingOnDisk}, unmappedSvgLeft=${unmappedSvgLeft}`);
  }

  return {
    namePrefix,
    editionLabel,
    importSec,
    insertedInline,
    mediaRows: tableCounts.question_media,
    uniquePhysicalFilesUsed: routesInDb.length,
    canonicalQuestionsWithMedia: cqWithMedia,
    appearancesWithMedia: qaWithMedia,
    sectionRoutesTagged: secCounts,
    viewsVerified: viewNames.length,
    files: {
      sqlMB: +(fs.statSync(outSql).size / 1048576).toFixed(2),
      sqlGzMB: +(gzBuf.length / 1048576).toFixed(2),
      sqliteMB: +(fs.statSync(dbPath).size / 1048576).toFixed(2),
      schemaKB: +(fs.statSync(outSchema).size / 1024).toFixed(1)
    }
  };
}

const res2015 = upgradeDatabaseAndExport(
  DB_2015_PATH,
  'campus365_bd_university_admission_2015_2026_master',
  'v2.2 — 2015-2026 Flagship Edition + mcqassets Routes'
);

const resFull = upgradeDatabaseAndExport(
  DB_FULL_PATH,
  'campus365_bd_university_admission_all_years_1988_2026_master',
  'v2.2 — Complete 1988-2026 Archive + mcqassets Routes'
);

// Sync updated schema & summary to GitHub-tracked data/ folder
fs.copyFileSync(
  path.join(OUT_DIR, 'campus365_bd_university_admission_2015_2026_master_schema.sql'),
  path.join(ROOT, 'data', 'campus365_bd_admission_2015_2026_schema.sql')
);

const summaryPath = path.join(OUT_DIR, 'admission_sql_2015_2026_summary.json');
const prevSummary = fs.existsSync(summaryPath) ? JSON.parse(fs.readFileSync(summaryPath, 'utf8')) : {};
prevSummary.mcqassets_v2_2 = {
  upgradedAt: new Date().toISOString(),
  total_physical_files_in_mcqassets: manifestEntries.length,
  newly_extracted_inline_svgs: extractedInlineAssets.length,
  folder_groups: uniFolderStats,
  flagship_2015_2026: res2015,
  full_1988_2026: resFull
};
fs.writeFileSync(summaryPath, JSON.stringify(prevSummary, null, 2), 'utf8');
fs.writeFileSync(path.join(ROOT, 'data', 'admission_sql_2015_2026_summary.json'), JSON.stringify(prevSummary, null, 2), 'utf8');

console.log('\n=== MCQASSETS ORGANIZATION & SQL ROUTE TAGGING COMPLETE & 100% VERIFIED ===');
console.log(JSON.stringify({
  total_physical_files_in_mcqassets: manifestEntries.length,
  newly_extracted_inline_svgs: extractedInlineAssets.length,
  res2015,
  resFull
}, null, 2));
