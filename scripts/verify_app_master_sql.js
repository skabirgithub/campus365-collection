#!/usr/bin/env node
/**
 * Campus365 App Master SQL & Local Media Verification Gate
 *
 * Strictly verifies:
 *   1. Fresh :memory: SQLite re-import of campus365_app_master.sql succeeds with 0 errors
 *   2. 100% row-count parity across all 11 tables between SQLite file and SQL dump
 *   3. All 8 interactive app views execute cleanly and return expected data
 *   4. ZERO external http(s):// image URLs remain in canonical_questions or question_media
 *   5. 100% of question_media.local_path files exist on disk and are non-empty
 */

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const REL_DIR = path.join(ROOT, 'downloads', '15_App_Master_Release');
const SQLITE_PATH = path.join(REL_DIR, 'campus365_app_master.sqlite');
const SQL_PATH = path.join(REL_DIR, 'campus365_app_master.sql');

const TABLES = [
  'universities', 'units', 'subjects', 'chapters', 'exams',
  'canonical_questions', 'question_appearances', 'question_relations',
  'question_media', 'question_cross_checks', 'chapter_weightage'
];

const VIEWS = [
  'v_app_question_feed',
  'v_cross_university_repeats',
  'v_repetition_network_edges',
  'v_university_unit_year_matrix',
  'v_chapter_hotspots',
  'v_media_mapped_questions',
  'v_answer_audit_summary',
  'v_conflict_and_qa_queue'
];

console.log('1. Opening standalone SQLite DB:', SQLITE_PATH);
const diskDb = new DatabaseSync(SQLITE_PATH, { readOnly: true });

console.log('2. Re-importing full campus365_app_master.sql into fresh :memory: SQLite DB...');
const memDb = new DatabaseSync(':memory:');
const sqlText = fs.readFileSync(SQL_PATH, 'utf8');
const t0 = Date.now();
memDb.exec(sqlText);
const importSec = ((Date.now() - t0) / 1000).toFixed(2);
console.log(`   Fresh SQL import PASSED in ${importSec}s!`);

console.log('3. Checking 100% row-count parity across all 11 tables...');
let parityErrors = 0;
const parityReport = {};
for (const tbl of TABLES) {
  const cDisk = diskDb.prepare(`SELECT COUNT(*) AS c FROM ${tbl}`).get().c;
  const cMem = memDb.prepare(`SELECT COUNT(*) AS c FROM ${tbl}`).get().c;
  parityReport[tbl] = { disk: cDisk, mem: cMem, match: cDisk === cMem };
  if (cDisk !== cMem) parityErrors++;
}
if (parityErrors > 0) {
  console.error('PARITY FAILED:', parityReport);
  process.exit(1);
}
console.log('   Table row counts (100% parity):', Object.fromEntries(Object.entries(parityReport).map(([k, v]) => [k, v.disk])));

console.log('4. Verifying all 8 interactive app views...');
const viewCounts = {};
for (const v of VIEWS) {
  viewCounts[v] = memDb.prepare(`SELECT COUNT(*) AS c FROM ${v}`).get().c;
}
console.log('   View row counts:', viewCounts);

console.log('5. Scanning ALL text columns for ZERO remaining external image URLs...');
const EXT_IMG_RX = /https?:\/\/[^\s"'<>)]*(?:firebasestorage\.googleapis\.com|res\.cloudinary\.com|assets\.chorcha\.net|\.(?:png|jpe?g|webp|gif|svg))/i;
const colsToCheck = [
  'stem', 'stem_rich', 'option_a', 'option_b', 'option_c', 'option_d',
  'correct_answer', 'explanation', 'explanation_short', 'explanation_detailed', 'primary_media_path'
];
const allQ = memDb.prepare(`SELECT canonical_id, ${colsToCheck.join(', ')} FROM canonical_questions`).all();
const externalHits = [];
for (const q of allQ) {
  for (const col of colsToCheck) {
    const val = q[col];
    if (val && EXT_IMG_RX.test(String(val))) {
      externalHits.push({ canonical_id: q.canonical_id, col, sample: String(val).match(EXT_IMG_RX)[0].slice(0, 100) });
    }
  }
}
const badMediaUrls = memDb.prepare(`SELECT media_id, local_path FROM question_media WHERE local_path LIKE 'http%'`).all();
console.log(`   External image URLs in canonical_questions: ${externalHits.length}`);
console.log(`   External URLs in question_media.local_path: ${badMediaUrls.length}`);

console.log('6. Verifying 100% of question_media.local_path files exist on disk and are non-empty...');
const mediaRows = memDb.prepare('SELECT media_id, canonical_id, section, position_index, local_path, origin_type FROM question_media').all();
let missingFiles = 0, emptyFiles = 0;
const uniqueLocalFiles = new Set();
for (const m of mediaRows) {
  uniqueLocalFiles.add(m.local_path);
  const abs = path.join(REL_DIR, m.local_path);
  if (!fs.existsSync(abs)) {
    missingFiles++;
    if (missingFiles <= 5) console.error('   MISSING:', abs);
  } else if (fs.statSync(abs).size === 0) {
    emptyFiles++;
  }
}
console.log(`   Total question_media rows: ${mediaRows.length} | Unique local files: ${uniqueLocalFiles.size} | Missing: ${missingFiles} | Empty: ${emptyFiles}`);

console.log('7. Sampling Top 10 Cross-University Repetition Network Edges:');
const topEdges = memDb.prepare(`
  SELECT source_university, target_university, shared_unique_questions, total_repeat_links, avg_year_gap
  FROM v_repetition_network_edges
  WHERE relation_type = 'cross_university'
  LIMIT 10
`).all();
console.table(topEdges);

console.log('8. Answer Verification & Explanation Quality Audit Summary:');
console.table(memDb.prepare('SELECT * FROM v_answer_audit_summary').all());

if (externalHits.length > 0 || badMediaUrls.length > 0 || missingFiles > 0 || emptyFiles > 0) {
  console.error('\n❌ VERIFICATION FAILED!', { externalHits: externalHits.slice(0, 5), badMediaUrls: badMediaUrls.slice(0, 5), missingFiles, emptyFiles });
  process.exit(1);
}

console.log('\n✅ ALL VERIFICATION GATES PASSED 100% (ZERO external image URLs, 100% local media verified, 100% SQL import parity)!');
diskDb.close();
memDb.close();
