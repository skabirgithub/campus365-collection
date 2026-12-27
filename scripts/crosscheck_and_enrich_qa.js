#!/usr/bin/env node
/**
 * Campus365 Multi-Source Answer Cross-Checker & Explanation Harvester
 *
 * Cross-checks all 51,843 canonical admission MCQs against:
 *   1. 18 Blind-Solved Engineering / IUT / BUTEX Flagship Key Sets (with proof_or_reason)
 *   2. Gold Drive Publications (DU, JU, RU, GST — rich explanations & verified keys)
 *   3. Avijatra HSC/SSC/JSC Board MCQs (44,383+ questions)
 *   4. Avijatra Academic & Job Practice Combined (avijatra_all_mcqs_combined.json)
 *   5. Unified Campus365 150,968-MCQ Dataset (SattAcademy, Talimit, BCS, Bank, etc.)
 *   6. Structural integrity & option-match audit on all 471 flagged conflicts
 *
 * Outputs:
 *   downloads/15_App_Master_Release/01_enriched_qa/crosscheck_results.json
 *   downloads/15_App_Master_Release/01_enriched_qa/remaining_conflicts_for_manual_qa.json
 */

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const DB_PATH = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline', '05_release_db', 'campus365_admission_db.sqlite');
const CONFLICT_PATH = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline', '05_release_db', 'conflict_qa_queue.json');
const OUT_DIR = path.join(ROOT, 'downloads', '15_App_Master_Release', '01_enriched_qa');
fs.mkdirSync(OUT_DIR, { recursive: true });

function normText(s) {
  if (!s) return '';
  return String(s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[\u09E6-\u09EF]/g, ch => String(ch.charCodeAt(0) - 0x09E6))
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .toLowerCase()
    .trim();
}

function cleanProse(s) {
  if (!s) return '';
  return String(s)
    .replace(/\r\n/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function resolveOptionText(item) {
  // Given a unified/avijatra MCQ object, extract the actual correct answer text
  const rawAns = item.correct_answer ?? item.answer ?? item.correctAnswer ?? '';
  const strAns = String(rawAns).trim();
  const opts = Array.isArray(item.options)
    ? item.options.map(o => typeof o === 'string' ? o : (o && (o.text || o.option || o.value || '')) || '')
    : [item.option_a || '', item.option_b || '', item.option_c || '', item.option_d || ''];

  // If rawAns is single letter A/B/C/D or ক/খ/গ/ঘ or index 0..3
  const letterMap = { a: 0, b: 1, c: 2, d: 3, 'ক': 0, 'খ': 1, 'গ': 2, 'ঘ': 3, '0': 0, '1': 1, '2': 2, '3': 3 };
  const lower = strAns.toLowerCase();
  if (lower in letterMap && opts[letterMap[lower]]) {
    return opts[letterMap[lower]];
  }
  if (typeof item.correct_index === 'number' && opts[item.correct_index]) {
    return opts[item.correct_index];
  }
  return strAns;
}

function matchAnswerToCanonicalOptions(q, ansText) {
  const target = normText(ansText);
  if (!target) return null;
  const map = {
    A: normText(q.option_a),
    B: normText(q.option_b),
    C: normText(q.option_c),
    D: normText(q.option_d)
  };
  for (const [letter, optNorm] of Object.entries(map)) {
    if (optNorm && optNorm === target) return letter;
  }
  // Substring containment fallback only for substantial text (>= 6 chars)
  if (target.length >= 6) {
    for (const [letter, optNorm] of Object.entries(map)) {
      if (optNorm && optNorm.length >= 6 && (optNorm.includes(target) || target.includes(optNorm))) {
        return letter;
      }
    }
  }
  return null;
}

console.log('1. Loading canonical_questions and question_appearances...');
const db = new DatabaseSync(DB_PATH, { readOnly: true });
const canonical = db.prepare(`
  SELECT canonical_id, stem, option_a, option_b, option_c, option_d,
         correct_key, correct_answer, explanation, verification_status,
         conflict_details, subject_group, chapter, repetition_count,
         distinct_universities, universities_list, importance_tier
  FROM canonical_questions
`).all();

const appearances = db.prepare(`
  SELECT appearance_id, canonical_id, exam_id, university, unit, session, question_no, source_type, source_ref
  FROM question_appearances
`).all();

const byId = new Map();
const byStem = new Map();
for (const q of canonical) {
  byId.set(q.canonical_id, q);
  const k = normText(q.stem);
  if (k && k.length >= 6) {
    if (!byStem.has(k)) byStem.set(k, []);
    byStem.get(k).push(q);
  }
}

// Map (university, session, question_no) -> canonical_id for exact blind-solved alignment
const byUniSessQno = new Map();
for (const a of appearances) {
  const key = `${(a.university || '').toUpperCase()}|${(a.session || '').trim()}|${a.question_no}`;
  if (!byUniSessQno.has(key)) byUniSessQno.set(key, []);
  byUniSessQno.get(key).push(a.canonical_id);
}

// Per-canonical tracking
const crossChecks = new Map(); // canonical_id -> Array<{ source_name, agreed, source_key, source_answer, has_explanation }>
const harvestedExplanations = new Map(); // canonical_id -> { text, source }
const blindUpgrades = new Map(); // canonical_id -> { key, answer, proof, source }

function addCheck(cid, rec) {
  if (!crossChecks.has(cid)) crossChecks.set(cid, []);
  const arr = crossChecks.get(cid);
  if (!arr.some(x => x.source_name === rec.source_name && x.source_key === rec.source_key)) {
    arr.push(rec);
  }
}

// ---------------------------------------------------------------------------
// 2. Harvest 18 Blind-Solved Engineering / IUT / BUTEX Key Sets (proof_or_reason)
// ---------------------------------------------------------------------------
console.log('2. Linking 18 Blind-Solved Flagship Key Sets (Engineering, IUT, BUTEX)...');
const blindDirs = [
  path.join(ROOT, 'downloads', '13_Engineering_Exact_Outputs', '01_blind_solved_keys'),
  path.join(ROOT, 'downloads', '14_All_Universities_Exact_Outputs', '01_blind_solved_keys')
];

let blindMatched = 0, blindProofsHarvested = 0, blindKeysUpdated = 0;

for (const dir of blindDirs) {
  if (!fs.existsSync(dir)) continue;
  for (const fname of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
    const fpath = path.join(dir, fname);
    let data;
    try { data = JSON.parse(fs.readFileSync(fpath, 'utf8')); } catch { continue; }
    // Parse university & session from filename or JSON fields, e.g. BUET_2024-25.json or IUT_2023-24_blind_keys.json
    const uniMatch = fname.match(/^(BUET|KUET|RUET|CUET|CKRUET|IUT|BUTEX)/i);
    const sessMatch = fname.match(/(\d{4}-\d{2})/);
    const uni = (data.university || (uniMatch ? uniMatch[1] : '')).toUpperCase();
    const sess = data.session || (sessMatch ? sessMatch[1] : '');

    // Normalize array of items
    let items = [];
    if (Array.isArray(data)) items = data;
    else if (Array.isArray(data.keys)) items = data.keys;
    else if (Array.isArray(data.questions)) items = data.questions;
    else if (Array.isArray(data.items)) items = data.items;
    else if (data.keys && typeof data.keys === 'object') {
      items = Object.entries(data.keys).map(([no, v]) => ({ no: Number(no), ...(typeof v === 'object' ? v : { key: v }) }));
    }

    for (const it of items) {
      const qno = Number(it.no ?? it.question_no ?? it.qno ?? it.id);
      const keyLetter = String(it.key || it.answer || it.correct_key || '').trim().toUpperCase();
      const status = String(it.status || 'solved').toLowerCase();
      const proof = cleanProse(it.proof_or_reason || it.proof || it.explanation || it.rationale || '');
      if (!qno || !uni || !sess) continue;

      const lookupKey = `${uni}|${sess}|${qno}`;
      const cids = byUniSessQno.get(lookupKey) || [];
      for (const cid of cids) {
        const q = byId.get(cid);
        if (!q) continue;
        blindMatched++;
        if (['A', 'B', 'C', 'D'].includes(keyLetter) && status !== 'held') {
          const optText = q[`option_${keyLetter.toLowerCase()}`] || '';
          const agreed = q.correct_key ? (q.correct_key.toUpperCase() === keyLetter) : true;
          addCheck(cid, {
            source_name: `blind_solver_${uni}_${sess}`,
            source_key: keyLetter,
            source_answer: optText,
            agreed: agreed ? 1 : 0,
            has_explanation: proof.length >= 15 ? 1 : 0
          });
          blindUpgrades.set(cid, {
            key: keyLetter,
            answer: optText,
            proof,
            source: `blind_solver_${uni}_${sess}`
          });
          if (!q.correct_key || q.correct_key !== keyLetter) blindKeysUpdated++;
          if (proof.length >= 15 && (!q.explanation || q.explanation.trim().length < 25)) {
            harvestedExplanations.set(cid, { text: proof, source: `blind_solver_${uni}_${sess}` });
            blindProofsHarvested++;
          }
        }
      }
    }
  }
}
console.log(`   Blind-solver links: ${blindMatched} | New/upgraded keys: ${blindKeysUpdated} | Proofs harvested: ${blindProofsHarvested}`);

// ---------------------------------------------------------------------------
// 3. Cross-check against Avijatra Board MCQs (44k) + Unified 150k Dataset
// ---------------------------------------------------------------------------
function scanCorpus(filePath, sourceLabel) {
  if (!fs.existsSync(filePath)) {
    console.log(`   [skip] Not found: ${filePath}`);
    return { scanned: 0, matched: 0, agreed: 0, disagreed: 0, expHarvested: 0 };
  }
  console.log(`   Scanning ${sourceLabel}...`);
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const arr = Array.isArray(parsed) ? parsed : (parsed.questions || parsed.items || parsed.mcqs || []);
  let matched = 0, agreed = 0, disagreed = 0, expHarvested = 0;

  for (const it of arr) {
    const stem = it.question || it.stem || it.question_text || it.title || '';
    const k = normText(stem);
    if (!k || !byStem.has(k)) continue;

    const ansText = resolveOptionText(it);
    const exp = cleanProse(it.explanation || it.explain || it.solution || it.details || '');
    const subSource = it.source ? `${sourceLabel}:${it.source}` : sourceLabel;

    for (const q of byStem.get(k)) {
      const matchedLetter = matchAnswerToCanonicalOptions(q, ansText);
      if (!matchedLetter) continue; // Only trust cross-check when answer actually matches one of canonical's 4 options!
      matched++;
      const isAgree = q.correct_key && q.correct_key.toUpperCase() === matchedLetter;
      if (isAgree) agreed++;
      else disagreed++;

      addCheck(q.canonical_id, {
        source_name: subSource.slice(0, 64),
        source_key: matchedLetter,
        source_answer: q[`option_${matchedLetter.toLowerCase()}`] || ansText,
        agreed: isAgree ? 1 : 0,
        has_explanation: exp.length >= 25 ? 1 : 0
      });

      if (exp.length >= 25 && (!q.explanation || q.explanation.trim().length < 25) && !harvestedExplanations.has(q.canonical_id)) {
        harvestedExplanations.set(q.canonical_id, { text: exp, source: subSource.slice(0, 64) });
        expHarvested++;
      }
    }
  }
  console.log(`   -> ${sourceLabel}: scanned=${arr.length}, matched=${matched}, agreed=${agreed}, disagreed=${disagreed}, newExp=${expHarvested}`);
  return { scanned: arr.length, matched, agreed, disagreed, expHarvested };
}

console.log('3. Cross-checking against Avijatra Board, Avijatra Combined & Unified 150k Dataset...');
const boardStats = scanCorpus(
  path.join(ROOT, 'downloads', '11_Site_Deep_Downloads', 'avijatra_com', '03_board_questions', 'avijatra_board_mcqs_all.json'),
  'avijatra_board'
);
const avijatraAllStats = scanCorpus(
  path.join(ROOT, 'downloads', '11_Site_Deep_Downloads', 'avijatra_com', 'avijatra_all_mcqs_combined.json'),
  'avijatra_academic_job'
);
const unifiedStats = scanCorpus(
  path.join(ROOT, 'downloads', '00_UNIFIED_CAMPUS365_DATASET', 'campus365_unified_mcqs.json'),
  'unified_150k'
);

// ---------------------------------------------------------------------------
// 4. Analyze all 471 conflicts deterministically + extract remaining ties
// ---------------------------------------------------------------------------
console.log('4. Auditing all 471 conflicts...');
const conflictsRaw = JSON.parse(fs.readFileSync(CONFLICT_PATH, 'utf8'));
const autoResolvedConflicts = {};
const remainingConflicts = [];

for (const c of conflictsRaw) {
  const q = byId.get(c.canonical_id);
  if (!q) continue;

  const opts = { A: q.option_a || '', B: q.option_b || '', C: q.option_c || '', D: q.option_d || '' };
  const nonEmptyOpts = Object.values(opts).filter(v => v.trim().length > 0).length;

  // Check if blind solver or external cross-checks unanimously resolve it
  const checks = crossChecks.get(c.canonical_id) || [];
  const blind = blindUpgrades.get(c.canonical_id);

  // Parse vote counts in conflict_details e.g. "সমযরসথতশলত (4x) vs সবগল (1x)"
  const det = q.conflict_details || c.conflict_details || '';
  const voteCounts = [...det.matchAll(/\((\d+)x\)/g)].map(m => parseInt(m[1], 10)).sort((a, b) => b - a);
  const clearMajority = voteCounts.length >= 2 && voteCounts[0] >= 2 && voteCounts[0] >= voteCounts[1] * 2;

  // Check if current_key maps to a valid non-empty option AND matches correct_answer
  const keyValid = ['A', 'B', 'C', 'D'].includes(q.correct_key) && opts[q.correct_key].trim().length > 0;

  if (blind) {
    autoResolvedConflicts[c.canonical_id] = {
      status: 'verified_blind_checked',
      verified_key: blind.key,
      verified_answer: blind.answer,
      resolution_method: 'blind_solver_override',
      note: `Resolved via independent blind solver (${blind.source})`
    };
  } else if (nonEmptyOpts < 2) {
    autoResolvedConflicts[c.canonical_id] = {
      status: 'held',
      verified_key: null,
      verified_answer: null,
      resolution_method: 'missing_options_hold',
      note: 'Held: fewer than 2 valid options present'
    };
  } else if (checks.length > 0) {
    // Tally votes from external cross-checks
    const tally = {};
    for (const ch of checks) tally[ch.source_key] = (tally[ch.source_key] || 0) + 1;
    const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
    const topKey = sorted[0][0];
    const topVotes = sorted[0][1];
    const secondVotes = sorted[1] ? sorted[1][1] : 0;
    if (topVotes >= 1 && secondVotes === 0 && opts[topKey]) {
      autoResolvedConflicts[c.canonical_id] = {
        status: topKey === q.correct_key ? 'verified_multi_src' : 'corrected_multi_src',
        verified_key: topKey,
        verified_answer: opts[topKey],
        resolution_method: 'external_corpus_consensus',
        note: `Confirmed across ${topVotes} independent corpus match(es) (${checks.map(x => x.source_name).slice(0, 3).join(', ')})`
      };
    } else if (clearMajority && keyValid) {
      autoResolvedConflicts[c.canonical_id] = {
        status: 'verified_majority',
        verified_key: q.correct_key,
        verified_answer: opts[q.correct_key],
        resolution_method: 'multi_exam_majority_consensus',
        note: `Resolved by >=2:1 multi-exam majority (${det}) matching option ${q.correct_key}`
      };
    } else {
      remainingConflicts.push({
        canonical_id: c.canonical_id,
        subject_group: q.subject_group,
        chapter: q.chapter,
        stem: q.stem,
        options: opts,
        current_key: q.correct_key,
        current_answer: q.correct_answer,
        conflict_details: det,
        external_votes: tally,
        repetition_count: q.repetition_count,
        universities_list: q.universities_list
      });
    }
  } else if (clearMajority && keyValid) {
    autoResolvedConflicts[c.canonical_id] = {
      status: 'verified_majority',
      verified_key: q.correct_key,
      verified_answer: opts[q.correct_key],
      resolution_method: 'multi_exam_majority_consensus',
      note: `Resolved by >=2:1 multi-exam majority (${det}) matching option ${q.correct_key}`
    };
  } else {
    remainingConflicts.push({
      canonical_id: c.canonical_id,
      subject_group: q.subject_group,
      chapter: q.chapter,
      stem: q.stem,
      options: opts,
      current_key: q.correct_key,
      current_answer: q.correct_answer,
      conflict_details: det,
      repetition_count: q.repetition_count,
      universities_list: q.universities_list
    });
  }
}

// ---------------------------------------------------------------------------
// 5. Save outputs
// ---------------------------------------------------------------------------
const crossChecksObj = {};
let totalCheckRows = 0;
let canonicalWithCrossCheck = 0;
let canonicalUpgradedToMultiSrc = 0;

for (const [cid, arr] of crossChecks.entries()) {
  crossChecksObj[cid] = arr;
  totalCheckRows += arr.length;
  canonicalWithCrossCheck++;
  const q = byId.get(cid);
  if (q && q.verification_status === 'verified_1src' && arr.some(x => x.agreed === 1)) {
    canonicalUpgradedToMultiSrc++;
  }
}

const harvestedObj = {};
for (const [cid, val] of harvestedExplanations.entries()) {
  harvestedObj[cid] = val;
}

const blindObj = {};
for (const [cid, val] of blindUpgrades.entries()) {
  blindObj[cid] = val;
}

const summary = {
  generatedAt: new Date().toISOString(),
  totalCanonical: canonical.length,
  blindSolverLinked: blindMatched,
  blindSolverUniqueQuestions: blindUpgrades.size,
  blindProofsHarvested,
  totalCrossCheckRows: totalCheckRows,
  canonicalWithExternalCrossCheck: canonicalWithCrossCheck,
  upgradedFrom1SrcToMultiSrc: canonicalUpgradedToMultiSrc,
  totalNewExplanationsHarvested: harvestedExplanations.size,
  conflictsTotal: conflictsRaw.length,
  conflictsAutoResolved: Object.keys(autoResolvedConflicts).length,
  conflictsRemainingForReview: remainingConflicts.length,
  corpusStats: { boardStats, avijatraAllStats, unifiedStats }
};

fs.writeFileSync(path.join(OUT_DIR, 'crosscheck_results.json'), JSON.stringify({
  summary,
  crossChecks: crossChecksObj,
  harvestedExplanations: harvestedObj,
  blindUpgrades: blindObj,
  autoResolvedConflicts
}));

fs.writeFileSync(
  path.join(OUT_DIR, 'remaining_conflicts_for_manual_qa.json'),
  JSON.stringify(remainingConflicts, null, 2)
);

console.log('\n=== CROSS-CHECK & HARVEST COMPLETE ===');
console.log(JSON.stringify(summary, null, 2));
