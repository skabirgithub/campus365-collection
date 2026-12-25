#!/usr/bin/env node
/**
 * 1-to-1 faithful Node.js port of Campus365 `question-bank-engine/scripts/validate.py`.
 * Usage: node scripts/validate_sets.js <folder>
 * Prints PASS or a list of problems; exits with code 1 on any problem.
 */

const fs = require('fs');
const path = require('path');

const STATUS = new Set(['verified', 'changed', 'solved', 'held', 'missing']);

function check(d) {
  const errs = [];
  const qp = path.join(d, 'questions.json');
  const kp = path.join(d, 'keys.json');
  if (!fs.existsSync(qp)) return ['no questions.json'];

  let q;
  try {
    q = JSON.parse(fs.readFileSync(qp, 'utf8'));
  } catch (e) {
    return [`questions.json not valid JSON: ${e.message}`];
  }

  for (const f of ['university', 'unit', 'session', 'questions']) {
    if (!(f in q)) errs.push(`questions.json missing '${f}'`);
  }

  const qs = q.questions || [];
  if (!qs.length) errs.push('no questions');

  const seen = new Set();
  const pids = new Set((q.passages || []).map(p => p.id));

  for (let i = 0; i < qs.length; i++) {
    const x = qs[i];
    const tag = `${x.subject} ${x.no}`;
    for (const f of ['subject', 'no', 'stem', 'options']) {
      if (!(f in x)) errs.push(`#${i + 1} missing '${f}'`);
    }
    const keyPair = `${x.subject}\0${x.no}`;
    if (seen.has(keyPair)) errs.push(`${tag}: duplicate number`);
    seen.add(keyPair);

    const opts = x.options || {};
    const L = Object.keys(opts);
    if (L.length < 2) errs.push(`${tag}: fewer than 2 options`);
    const sortedL = [...L].sort();
    if (L.length && L.join(',') !== sortedL.join(',')) errs.push(`${tag}: option letters out of order`);
    if (Object.values(opts).some(v => !String(v || '').trim())) errs.push(`${tag}: empty option`);
    if (JSON.stringify(x).includes('[?]') && (!x.uncertain || !x.uncertain.length)) {
      errs.push(`${tag}: [?] without an uncertain note`);
    }
    if (x.passage && !pids.has(x.passage) && String(x.passage).length < 40) {
      errs.push(`${tag}: passage id not found`);
    }
    if (x.figure && !fs.existsSync(path.join(d, x.figure))) {
      errs.push(`${tag}: figure file missing`);
    }
  }

  const nums = qs.map(x => x.no).filter(n => typeof n === 'number' && Number.isInteger(n));
  const groups = {};
  if (nums.length === new Set(nums).size) {
    groups.paper = nums;
  } else {
    for (const x of qs) {
      if (typeof x.no === 'number' && Number.isInteger(x.no)) {
        if (!groups[x.subject]) groups[x.subject] = [];
        groups[x.subject].push(x.no);
      }
    }
  }
  for (const [g, ns] of Object.entries(groups)) {
    if (!ns.length) continue;
    const min = Math.min(...ns), max = Math.max(...ns);
    const nsSet = new Set(ns);
    const gap = [];
    for (let n = min; n <= max; n++) if (!nsSet.has(n)) gap.push(n);
    if (gap.length) errs.push(`${g}: missing numbers [${gap.slice(0, 10).join(', ')}]`);
  }

  if (!fs.existsSync(kp)) {
    errs.push('no keys.json (keys not checked)');
  } else {
    const k = JSON.parse(fs.readFileSync(kp, 'utf8'));
    const ks = k.questions || [];
    const kq = new Set(ks.map(r => `${r.subject}\0${r.question_number}`));
    if (ks.length === qs.length && ks.every((r, idx) => r.question_number === qs[idx].no)) {
      for (const x of qs) kq.add(`${x.subject}\0${x.no}`);
    }
    for (let idx = 0; idx < ks.length; idx++) {
      const r = ks[idx];
      const t = `key ${r.subject} ${r.question_number}`;
      if (!STATUS.has(r.status)) errs.push(`${t}: bad status`);
      if (['changed', 'solved', 'held'].includes(r.status) && !String(r.proof_or_reason || '').trim()) {
        errs.push(`${t}: no reason`);
      }
      if (r.status === 'changed' && !r.changed_from) {
        errs.push(`${t}: changed without changed_from`);
      }
      if (['verified', 'changed', 'solved'].includes(r.status) && r.key !== null && r.key !== '') {
        let ok = qs.filter(x => x.subject === r.subject && x.no === r.question_number);
        if (!ok.length && qs[idx] && qs[idx].no === r.question_number) ok = [qs[idx]];
        if (ok.length) {
          const optKeys = new Set(Object.keys(ok[0].options || {}));
          const keyParts = String(r.key).split(/[ ,/]+/).filter(Boolean);
          if (!keyParts.every(p => optKeys.has(p))) errs.push(`${t}: key not an option`);
        }
      }
    }
    const miss = [...seen].filter(s => !kq.has(s));
    if (miss.length) errs.push(`${miss.length} questions have no key row`);
  }

  const text = fs.readFileSync(qp, 'utf8');
  if (/password|drive\.google\.com|@gmail\.com/i.test(text)) {
    errs.push('possible private data in questions.json');
  }
  return errs;
}

const root = process.argv[2] || '.';
const dirs = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === 'questions.json') dirs.push(dir);
  }
}
walk(root);
dirs.sort();

let bad = 0;
for (const d of dirs) {
  const e = check(d);
  if (e.length) {
    bad++;
    console.log(`FAIL ${d}`);
    for (const m of e.slice(0, 15)) console.log(`  - ${m}`);
    if (e.length > 15) console.log(`  ... ${e.length - 15} more`);
  }
}

if (!bad && dirs.length) {
  console.log(`PASS (${dirs.length} of ${dirs.length} sets validated cleanly — 0 errors)`);
  process.exit(0);
} else {
  console.log(`${bad} of ${dirs.length} sets have problems`);
  process.exit(1);
}
