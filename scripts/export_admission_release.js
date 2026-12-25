#!/usr/bin/env node
/**
 * Campus365 72-Hour Pipeline — Step 3: Multi-Format Open-Source Release Exporter
 *
 * Reads campus365_admission_db.sqlite (or JSON artifacts in 05_release_db/) and exports:
 *   1. Master Analytics Excel Workbook: Campus365_Admission_Master_Overview_and_HighYield.xlsx
 *      - Executive Summary & Totals
 *      - University x Year Coverage Matrix (2015-16 to 2026-27)
 *      - Top 3,000 Must-Know & Most-Repeated MCQs
 *      - Chapter & Topic Weightage Heatmap
 *      - Exams Catalog
 *      - QA Conflict Audit Queue
 *   2. Per-University Excel Workbooks: by_university/<UNI>_Admission_QuestionBank.xlsx
 *   3. UTF-8 BOM CSV Master Tables: csv/canonical_questions.csv, question_appearances.csv, exams_catalog.csv, chapter_weightage.csv
 *   4. Offline Interactive HTML Practice Sheets (matching Campus365 DU Unit-A template):
 *      - practice_sheets_html/index.html (Interactive Offline Portal)
 *      - practice_sheets_html/university/<UNI>_Top100_HighYield_Practice.html
 *      - practice_sheets_html/subject/<SUBJECT>_Top100_HighYield_Practice.html
 */

const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const DB_DIR = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline', '05_release_db');
const SQLITE_PATH = path.join(DB_DIR, 'campus365_admission_db.sqlite');
const OUT_DIR = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline', '06_open_source_release_v1');
const UNI_XLSX_DIR = path.join(OUT_DIR, 'excel_by_university');
const CSV_DIR = path.join(OUT_DIR, 'csv');
const HTML_DIR = path.join(OUT_DIR, 'practice_sheets_html');
const HTML_UNI_DIR = path.join(HTML_DIR, 'university');
const HTML_SUBJ_DIR = path.join(HTML_DIR, 'subject');

for (const d of [OUT_DIR, UNI_XLSX_DIR, CSV_DIR, HTML_DIR, HTML_UNI_DIR, HTML_SUBJ_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

const COLORS = {
  navy: 'FF1B365D',
  teal: 'FF0D6E6E',
  indigo: 'FF312E81',
  slate: 'FF2C3E50',
  zebra: 'FFF7FAFC',
  white: 'FFFFFFFF',
  border: 'FFD0D7DE',
  goldBg: 'FFDCFCE7', goldFg: 'FF166534',
  highBg: 'FFFEF3C7', highFg: 'FF92400E',
  mustBg: 'FFFEE2E2', mustFg: 'FF991B1B',
};

function styleHeader(row, fill = COLORS.navy) {
  row.height = 26;
  row.eachCell(c => {
    c.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.white } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fill } };
    c.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  });
}

function csvEsc(v) {
  const s = String(v == null ? '' : v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function writeCsv(filePath, headers, rows) {
  const lines = [headers.join(',')];
  for (const r of rows) lines.push(headers.map(h => csvEsc(r[h])).join(','));
  fs.writeFileSync(filePath, '\uFEFF' + lines.join('\r\n'), 'utf8');
}

function safeName(s) {
  return String(s || 'item').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'item';
}

function escHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Standalone Offline Interactive Exam HTML Generator (Campus365 Theme)
function renderInteractivePracticeHtml({ title, subtitle, badge, questions, negMarking = 0.25, durationMin = 60 }) {
  const payload = {
    title,
    subtitle,
    duration_min: durationMin,
    negative_marking: negMarking,
    subjects: [...new Set(questions.map(q => q.subject_group || q.subject || 'General'))],
    questions: questions.map((q, idx) => ({
      num: idx + 1,
      id: q.canonical_id,
      subject: q.subject_group || q.subject || 'General',
      chapter: q.chapter || '',
      stem: q.stem,
      options: { A: q.option_a, B: q.option_b, C: q.option_c, D: q.option_d },
      answer: q.correct_key || '',
      answer_text: q.correct_answer || '',
      explanation: q.explanation || '',
      rep_count: q.repetition_count || 1,
      repeated_in: q.repeated_in_summary || '',
      tier: q.importance_tier || 'Standard',
      ver: q.verification_status || 'verified_1src',
      diagram: q.diagram_url && q.diagram_url.startsWith('http') ? q.diagram_url.split(' | ')[0] : '',
    })),
  };

  return `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${escHtml(title)} — Campus365 Open Practice Sheet</title>
<style>
:root{--bg:#f8fafc;--surface:#fff;--surface2:#f1f5f9;--border:#e2e8f0;--text:#0f172a;--muted:#475569;--blue:#0066ff;--emerald:#059669;--emerald-bg:#ecfdf5;--rose:#e11d48;--rose-bg:#fff1f2;--amber:#d97706;--grad:linear-gradient(135deg,#00d2ff 0%,#0066ff 38%,#7c3aed 72%,#ec4899 100%)}
[data-theme="dark"]{--bg:#0b1120;--surface:#111827;--surface2:#1e293b;--border:#263248;--text:#f1f5f9;--muted:#94a3b8;--emerald-bg:rgba(5,150,105,.18);--rose-bg:rgba(225,29,72,.18)}
*{box-sizing:border-box}body{margin:0;font-family:"Noto Sans Bengali","Hind Siliguri","Segoe UI",system-ui,sans-serif;background:var(--bg);color:var(--text);line-height:1.55}
.topbar{position:sticky;top:0;z-index:50;background:rgba(15,23,42,.96);color:#fff;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.1)}
.topbar-in{max-width:980px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px}.b365{width:34px;height:34px;border-radius:9px;background:var(--grad);display:grid;place-items:center;font-weight:800;font-size:13px}
.controls{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.timer{background:rgba(255,255,255,.12);padding:6px 11px;border-radius:8px;font-weight:700;font-size:14px}
.btn{padding:6px 12px;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--text);font-weight:600;font-size:12.5px;cursor:pointer}
.btn-p{background:var(--blue);border-color:var(--blue);color:#fff}.btn-d{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.2);color:#fff}
.wrap{max-width:980px;margin:0 auto;padding:14px 12px 80px}
.banner{background:var(--grad);color:#fff;border-radius:16px;padding:16px 18px;margin-bottom:14px}
.banner h1{margin:0 0 4px;font-size:19px}.banner p{margin:0;font-size:12.5px;opacity:.95}
.subj-bar{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:12px}
.pill{border:1px solid var(--border);background:var(--surface);color:var(--muted);padding:6px 12px;border-radius:99px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap}
.pill.active{background:var(--blue);border-color:var(--blue);color:#fff}
.res{display:none;background:var(--surface);border:2px solid var(--blue);border-radius:14px;padding:16px;margin-bottom:14px}.res.show{display:block}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-top:10px}
.kpi{background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:10px;text-align:center}.kpi b{font-size:20px;display:block}
.card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px 15px;margin-bottom:12px}
.card.ok{border-color:var(--emerald)}.card.bad{border-color:var(--rose)}
.qhead{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:11.5px;color:var(--muted);margin-bottom:8px}
.tag{background:var(--surface2);padding:2px 8px;border-radius:6px;font-weight:600}.tag-hot{background:#fee2e2;color:#991b1b}.tag-gold{background:#dcfce7;color:#166534}
.qtxt{font-size:15px;font-weight:600;margin-bottom:10px}
.qimg{max-width:320px;border-radius:8px;border:1px solid var(--border);margin:6px 0 10px;display:block}
.opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px}
.opt{display:flex;align-items:flex-start;gap:8px;text-align:left;width:100%;padding:9px 11px;border-radius:10px;border:1.5px solid var(--border);background:var(--surface2);color:var(--text);font-size:13.5px;cursor:pointer}
.opt.sel{border-color:var(--blue);background:rgba(0,102,255,.1)}.opt.right{border-color:var(--emerald);background:var(--emerald-bg);font-weight:700}.opt.wrong{border-color:var(--rose);background:var(--rose-bg)}
.bub{width:23px;height:23px;border-radius:50%;background:var(--surface);border:1px solid var(--border);display:grid;place-items:center;font-weight:700;font-size:12px;flex-shrink:0}
.exp{margin-top:9px;padding:9px 11px;border-radius:9px;background:var(--surface2);font-size:12.5px;border-left:3px solid var(--emerald)}
</style>
</head>
<body>
<div class="topbar"><div class="topbar-in">
  <div class="brand"><div class="b365">365</div><div><div style="font-weight:700;font-size:14px">${escHtml(title)}</div><div style="font-size:11px;color:#94a3b8">${escHtml(badge)} · Open-Source Practice Sheet</div></div></div>
  <div class="controls">
    <span class="timer" id="tmr">60:00</span>
    <label style="font-size:12px"><input type="checkbox" id="chkInst" checked/> Instant Check</label>
    <button class="btn btn-d" onclick="toggleTheme()">Theme</button>
    <button class="btn btn-p" onclick="submitExam()">Submit</button>
    <button class="btn btn-d" onclick="resetExam()">Reset</button>
  </div>
</div></div>
<div class="wrap">
  <div class="banner"><h1>${escHtml(title)}</h1><p>${escHtml(subtitle)} · Negative Marking: -${negMarking}</p></div>
  <div class="res" id="resBox"><h3 style="margin:0">Result Summary</h3><div class="kpis" id="kpiGrid"></div></div>
  <div class="subj-bar" id="subjBar"></div>
  <div id="qRoot"></div>
</div>
<script>
const EXAM = ${JSON.stringify(payload)};
let state = { ans: {}, sub: false, subj: 'ALL', sec: EXAM.duration_min * 60 };
function toggleTheme(){ document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? '' : 'dark'; }
function fmt(s){ const m=Math.floor(s/60), r=s%60; return String(m).padStart(2,'0')+':'+String(r).padStart(2,'0'); }
setInterval(()=>{ if(!state.sub && state.sec>0){ state.sec--; document.getElementById('tmr').textContent=fmt(state.sec); } }, 1000);
function pick(num, opt){ if(state.sub) return; state.ans[num]=opt; render(); }
function submitExam(){ state.sub=true; let c=0,w=0,s=0; EXAM.questions.forEach(q=>{ const p=state.ans[q.num]; if(!p) s++; else if(p===q.answer) c++; else w++; }); const net=(c - w*EXAM.negative_marking).toFixed(2); document.getElementById('resBox').classList.add('show'); document.getElementById('kpiGrid').innerHTML=\`<div class="kpi"><span>Net Score</span><b>\${net} / \${EXAM.questions.length}</b></div><div class="kpi"><span>Correct</span><b style="color:var(--emerald)">\${c}</b></div><div class="kpi"><span>Wrong</span><b style="color:var(--rose)">\${w}</b></div><div class="kpi"><span>Skipped</span><b style="color:var(--amber)">\${s}</b></div>\`; render(); window.scrollTo({top:0,behavior:'smooth'}); }
function resetExam(){ state={ ans:{}, sub:false, subj:'ALL', sec:EXAM.duration_min*60 }; document.getElementById('resBox').classList.remove('show'); render(); }
function setSubj(s){ state.subj=s; render(); }
function render(){
  const items=['ALL',...EXAM.subjects];
  document.getElementById('subjBar').innerHTML=items.map(s=>\`<button class="pill \${state.subj===s?'active':''}" onclick='setSubj(\${JSON.stringify(s)})'>\${s==='ALL'?'All ('+EXAM.questions.length+')':s}</button>\`).join('');
  const inst=document.getElementById('chkInst').checked;
  const out=[];
  EXAM.questions.forEach(q=>{
    if(state.subj!=='ALL' && q.subject!==state.subj) return;
    const p=state.ans[q.num], rev=state.sub || (inst && Boolean(p));
    let cls='card'; if(rev && p){ cls += (p===q.answer?' ok':' bad'); }
    const opts=['A','B','C','D'].filter(k=>q.options[k]).map(k=>{
      let oc='opt'; if(!rev){ if(p===k) oc+=' sel'; } else { if(k===q.answer) oc+=' right'; else if(p===k) oc+=' wrong'; }
      return \`<button class="\${oc}" onclick="pick(\${q.num},'\${k}')"><span class="bub">\${k}</span><span>\${q.options[k]}</span></button>\`;
    }).join('');
    const repBadge = q.rep_count>=2 ? \`<span class="tag tag-hot">Repeated \${q.rep_count}x</span>\` : '';
    const verBadge = q.ver==='verified_gold' ? \`<span class="tag tag-gold">Gold Verified</span>\` : (q.ver==='verified_2src'?\`<span class="tag tag-gold">2-Source Verified</span>\`:'');
    const expHtml = rev ? \`<div class="exp"><b>Answer: \${q.answer || 'N/A'}</b> \${q.answer_text ? '('+q.answer_text+')' : ''}\${q.explanation ? '<br/>'+q.explanation : ''}\${q.repeated_in ? '<br/><small style="color:var(--muted)">Appeared in: '+q.repeated_in+'</small>' : ''}</div>\` : '';
    out.push(\`<div class="\${cls}"><div class="qhead"><div><span class="tag">#\${q.num}</span> <span class="tag">\${q.subject}</span> \${q.chapter?\`<span class="tag">\${q.chapter}</span>\`:''}</div><div>\${repBadge} \${verBadge}</div></div><div class="qtxt">\${q.stem}</div>\${q.diagram?\`<img class="qimg" src="\${q.diagram}" loading="lazy"/>\`:''}<div class="opts">\${opts}</div>\${expHtml}</div>\`);
  });
  document.getElementById('qRoot').innerHTML=out.join('');
}
render();
</script>
</body>
</html>`;
}

(async () => {
  console.log('=== Campus365 72-Hour Pipeline: Exporting Open-Source Release v1 (Excel + CSV + Interactive HTML) ===');
  const db = new DatabaseSync(SQLITE_PATH, { readOnly: true });

  const canonical = db.prepare('SELECT * FROM canonical_questions ORDER BY importance_score DESC, repetition_count DESC, last_year DESC').all();
  const appearances = db.prepare('SELECT * FROM question_appearances').all();
  const exams = db.prepare('SELECT * FROM exams ORDER BY university, unit, session DESC').all();
  const chapterWeight = db.prepare('SELECT * FROM chapter_weightage ORDER BY university, question_count DESC').all();
  const conflicts = db.prepare("SELECT * FROM canonical_questions WHERE verification_status = 'conflict' ORDER BY repetition_count DESC").all();

  console.log(`Loaded from SQLite: ${canonical.length} canonical Qs, ${appearances.length} appearances, ${exams.length} exams, ${chapterWeight.length} chapter weights.`);

  // 1. Export UTF-8 BOM CSV Master Tables
  console.log('\n[1/4] Exporting UTF-8 BOM CSV tables...');
  writeCsv(path.join(CSV_DIR, 'canonical_questions.csv'), [
    'canonical_id', 'subject_group', 'subject', 'chapter', 'topic', 'importance_tier', 'importance_score',
    'repetition_count', 'distinct_universities', 'universities_list', 'first_year', 'last_year', 'repeated_in_summary',
    'verification_status', 'language', 'stem', 'option_a', 'option_b', 'option_c', 'option_d',
    'correct_key', 'correct_answer', 'explanation', 'has_diagram', 'diagram_url',
  ], canonical);
  writeCsv(path.join(CSV_DIR, 'question_appearances.csv'), [
    'appearance_id', 'canonical_id', 'exam_id', 'university', 'unit', 'session', 'shift_or_group',
    'version_lang', 'question_no', 'subject', 'source_type', 'source_ref',
  ], appearances);
  writeCsv(path.join(CSV_DIR, 'exams_catalog.csv'), [
    'exam_id', 'university', 'unit', 'session', 'shift_or_group', 'version_lang',
    'duration_min', 'total_marks', 'negative_marking', 'question_count', 'qa_status', 'source_file',
  ], exams);
  writeCsv(path.join(CSV_DIR, 'chapter_weightage.csv'), ['university', 'subject_group', 'chapter', 'question_count'], chapterWeight);
  console.log('  Exported 4 master CSVs to csv/');

  // 2. Build Master Analytics & High-Yield Excel Workbook
  console.log('\n[2/4] Building Campus365_Admission_Master_Overview_and_HighYield.xlsx...');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Campus365 Open-Source Admission Database';
  wb.created = new Date();

  // Sheet 1: Executive Summary
  const wsSum = wb.addWorksheet('Executive Summary');
  wsSum.columns = [{ width: 34 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 42 }];
  wsSum.addRow(['CAMPUS365 BANGLADESH UNIVERSITY ADMISSION OPEN MCQ DATABASE (v1.0)', '', '', '', '']);
  wsSum.mergeCells('A1:E1');
  styleHeader(wsSum.getRow(1), COLORS.navy);
  wsSum.addRow([]);
  const hdrKpi = wsSum.addRow(['Metric', 'Value', 'Share / Detail', '', 'Notes']);
  styleHeader(hdrKpi, COLORS.teal);
  const kpis = [
    ['Total Canonical Unique Admission MCQs', canonical.length, '100%', '', 'Deduplicated across all BD universities, units, shifts & years'],
    ['Total Exam Appearances Linked', appearances.length, `${(appearances.length / Math.max(1, canonical.length)).toFixed(2)}x avg`, '', 'Many-to-many provenance (university + unit + session + shift)'],
    ['Total University-Unit-Session Exams', exams.length, `${new Set(exams.map(e => e.university)).size} universities`, '', 'Includes DU, JU, RU, CU, GST, JnU, KU, SUST, Medical, Engg, Agri, NU, BUP'],
    ['Questions Repeated 2+ Times', canonical.filter(q => q.repetition_count >= 2).length, `${((canonical.filter(q => q.repetition_count >= 2).length / Math.max(1, canonical.length)) * 100).toFixed(1)}%`, '', 'Exact/normalized repetitions across years or universities'],
    ['Cross-University Repeated MCQs', canonical.filter(q => q.distinct_universities >= 2).length, `${((canonical.filter(q => q.distinct_universities >= 2).length / Math.max(1, canonical.length)) * 100).toFixed(1)}%`, '', 'High-yield questions appearing in 2+ different universities'],
    ['Gold Verified (Drive Publication)', canonical.filter(q => q.verification_status === 'verified_gold').length, 'Gold Tier', '', 'Key-checked & explanation-verified from Campus365 Publication/'],
    ['2-Source Consensus Verified', canonical.filter(q => q.verification_status === 'verified_2src').length, '2+ Sources Agree', '', 'Cross-verified across independent sources/appearances'],
    ['Single-Source Verified', canonical.filter(q => q.verification_status === 'verified_1src').length, '1 Source', '', 'Open verified key from Avijatra / SattAcademy'],
    ['Multi-Source Conflicts (QA Queue)', conflicts.length, 'Flagged', '', 'Listed on QA Conflict Audit sheet for rapid editor review'],
    ['Questions with Specific Chapter Tag', canonical.filter(q => q.chapter_method !== 'default_subject').length, `${((canonical.filter(q => q.chapter_method !== 'default_subject').length / Math.max(1, canonical.length)) * 100).toFixed(1)}%`, '', 'Mapped to official NCTB HSC / Admission syllabus chapters'],
    ['Questions with Explanations', canonical.filter(q => q.explanation).length, 'Gold Explanations', '', 'Step-by-step short proofs'],
    ['Questions with Diagram Links/SVGs', canonical.filter(q => q.has_diagram).length, 'Visual Assets', '', 'Cloudinary diagrams & inline SVGs preserved'],
  ];
  kpis.forEach(r => wsSum.addRow(r));
  wsSum.addRow([]);
  const hdrUni = wsSum.addRow(['University', 'Exam Papers', 'Total Appearances', 'Gold Papers', 'Sessions Covered']);
  styleHeader(hdrUni, COLORS.indigo);
  const uniStats = db.prepare(`
    SELECT university, COUNT(*) as papers, SUM(question_count) as qs,
           SUM(CASE WHEN qa_status='gold' THEN 1 ELSE 0 END) as gold_papers,
           MIN(session) || ' to ' || MAX(session) as span
    FROM exams GROUP BY university ORDER BY qs DESC
  `).all();
  uniStats.forEach(u => wsSum.addRow([u.university, u.papers, u.qs, u.gold_papers, u.span]));

  // Sheet 2: University x Session Coverage Matrix (2015-16 .. 2026-27)
  const sessions = ['2015-16', '2016-17', '2017-18', '2018-19', '2019-20', '2020-21', '2021-22', '2022-23', '2023-24', '2024-25', '2025-26', '2026-27'];
  const wsMat = wb.addWorksheet('Coverage Matrix 2015-27', { views: [{ state: 'frozen', ySplit: 1, xSplit: 2 }] });
  wsMat.columns = [{ header: 'University', width: 16 }, { header: 'Unit', width: 14 }, ...sessions.map(s => ({ header: s, width: 11 })), { header: 'Older (<2015)', width: 13 }, { header: 'Total MCQs', width: 12 }];
  styleHeader(wsMat.getRow(1), COLORS.navy);

  const covMap = new Map();
  for (const a of appearances) {
    const key = `${a.university}|${a.unit}`;
    if (!covMap.has(key)) covMap.set(key, { university: a.university, unit: a.unit, bySess: {}, older: 0, total: 0, goldSess: new Set() });
    const c = covMap.get(key);
    c.total++;
    if (sessions.includes(a.session)) {
      c.bySess[a.session] = (c.bySess[a.session] || 0) + 1;
      if (a.source_type === 'drive_publication_gold') c.goldSess.add(a.session);
    } else if (a.session && a.session < '2015-16' && /^\d{4}/.test(a.session)) {
      c.older++;
    }
  }
  const covRows = [...covMap.values()].sort((a, b) => a.university.localeCompare(b.university) || a.unit.localeCompare(b.unit));
  for (const c of covRows) {
    const row = wsMat.addRow([
      c.university, c.unit,
      ...sessions.map(s => c.bySess[s] ? (c.goldSess.has(s) ? `★ ${c.bySess[s]}` : c.bySess[s]) : ''),
      c.older || '',
      c.total,
    ]);
    sessions.forEach((s, idx) => {
      const cell = row.getCell(3 + idx);
      cell.alignment = { horizontal: 'center' };
      if (c.goldSess.has(s)) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.goldBg } };
        cell.font = { bold: true, color: { argb: COLORS.goldFg } };
      } else if (c.bySess[s]) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.highBg } };
      }
    });
  }
  wsMat.autoFilter = `A1:P${covRows.length + 1}`;

  // Sheet 3: Top 3,000 Must-Know & Most-Repeated MCQs
  const wsTop = wb.addWorksheet('Top 3000 High-Yield MCQs', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsTop.columns = [
    { header: 'ID', width: 16 }, { header: 'Tier', width: 12 }, { header: 'Score', width: 8 },
    { header: 'Rep #', width: 8 }, { header: 'Unis #', width: 8 }, { header: 'Subject', width: 16 },
    { header: 'Chapter', width: 30 }, { header: 'Repeated In (University / Unit / Year)', width: 38 },
    { header: 'Question', width: 52 }, { header: 'Option A', width: 22 }, { header: 'Option B', width: 22 },
    { header: 'Option C', width: 22 }, { header: 'Option D', width: 22 }, { header: 'Key', width: 6 },
    { header: 'Correct Answer', width: 24 }, { header: 'Explanation', width: 34 }, { header: 'Verification', width: 15 },
  ];
  styleHeader(wsTop.getRow(1), COLORS.teal);
  const top3000 = canonical.slice(0, 3000);
  for (const q of top3000) {
    wsTop.addRow([
      q.canonical_id, q.importance_tier, q.importance_score, q.repetition_count, q.distinct_universities,
      q.subject_group, q.chapter, q.repeated_in_summary, q.stem, q.option_a, q.option_b, q.option_c, q.option_d,
      q.correct_key, q.correct_answer, q.explanation, q.verification_status,
    ]);
  }
  wsTop.autoFilter = `A1:Q${top3000.length + 1}`;

  // Sheet 4: Chapter & Topic Weightage Heatmap
  const wsCW = wb.addWorksheet('Chapter Weightage Heatmap', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsCW.columns = [{ header: 'University', width: 18 }, { header: 'Subject', width: 20 }, { header: 'Chapter', width: 44 }, { header: 'Question Count', width: 16 }];
  styleHeader(wsCW.getRow(1), COLORS.indigo);
  chapterWeight.slice(0, 4000).forEach(r => wsCW.addRow([r.university, r.subject_group, r.chapter, r.question_count]));
  wsCW.autoFilter = `A1:D${Math.min(4000, chapterWeight.length) + 1}`;

  // Sheet 5: Exams Catalog
  const wsEx = wb.addWorksheet('Exams Catalog', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsEx.columns = [
    { header: 'Exam ID', width: 28 }, { header: 'University', width: 16 }, { header: 'Unit', width: 14 },
    { header: 'Session', width: 12 }, { header: 'Shift/Set', width: 12 }, { header: 'Lang', width: 8 },
    { header: 'Duration', width: 10 }, { header: 'Neg Mark', width: 10 }, { header: 'MCQs', width: 10 },
    { header: 'QA Status', width: 12 }, { header: 'Source Ref', width: 42 },
  ];
  styleHeader(wsEx.getRow(1), COLORS.slate);
  exams.forEach(e => wsEx.addRow([e.exam_id, e.university, e.unit, e.session, e.shift_or_group, e.version_lang, e.duration_min, e.negative_marking, e.question_count, e.qa_status, e.source_file]));
  wsEx.autoFilter = `A1:K${exams.length + 1}`;

  // Sheet 6: QA Conflict Queue
  const wsQA = wb.addWorksheet('QA Conflict Audit', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsQA.columns = [
    { header: 'Canonical ID', width: 16 }, { header: 'Subject', width: 16 }, { header: 'Rep #', width: 8 },
    { header: 'Question', width: 52 }, { header: 'Selected Answer', width: 24 }, { header: 'Conflict Votes', width: 34 },
    { header: 'Appearances', width: 36 },
  ];
  styleHeader(wsQA.getRow(1), COLORS.navy);
  conflicts.slice(0, 2000).forEach(c => wsQA.addRow([c.canonical_id, c.subject_group, c.repetition_count, c.stem, c.correct_answer, c.conflict_details, c.repeated_in_summary]));
  wsQA.autoFilter = `A1:G${Math.min(2000, conflicts.length) + 1}`;

  const masterXlsxPath = path.join(OUT_DIR, 'Campus365_Admission_Master_Overview_and_HighYield.xlsx');
  await wb.xlsx.writeFile(masterXlsxPath);
  console.log(`  Wrote ${masterXlsxPath} (${(fs.statSync(masterXlsxPath).size / 1048576).toFixed(2)} MB)`);

  // 3. Export Per-University Snappy Excel Workbooks (Top 25 universities by question count)
  console.log('\n[3/4] Exporting Per-University Excel Workbooks...');
  const uniList = uniStats.filter(u => u.qs >= 50).slice(0, 28);
  const qById = new Map(canonical.map(q => [q.canonical_id, q]));
  let uniXlsxCount = 0;

  for (const u of uniList) {
    const uApps = db.prepare(`
      SELECT a.*, q.stem, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_key, q.correct_answer,
             q.explanation, q.subject_group, q.chapter, q.topic, q.repetition_count, q.importance_score,
             q.importance_tier, q.verification_status, q.repeated_in_summary
      FROM question_appearances a
      JOIN canonical_questions q ON a.canonical_id = q.canonical_id
      WHERE a.university = ?
      ORDER BY a.session DESC, a.unit, a.question_no
    `).all(u.university);

    const uwb = new ExcelJS.Workbook();
    const ws1 = uwb.addWorksheet(`${u.university} All MCQs`.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });
    ws1.columns = [
      { header: 'Session', width: 11 }, { header: 'Unit', width: 10 }, { header: 'Shift/Set', width: 11 },
      { header: 'Q#', width: 6 }, { header: 'Subject', width: 16 }, { header: 'Chapter', width: 28 },
      { header: 'Rep #', width: 7 }, { header: 'Tier', width: 11 }, { header: 'Question', width: 50 },
      { header: 'A', width: 20 }, { header: 'B', width: 20 }, { header: 'C', width: 20 }, { header: 'D', width: 20 },
      { header: 'Key', width: 6 }, { header: 'Answer', width: 22 }, { header: 'Explanation', width: 32 }, { header: 'Status', width: 14 },
    ];
    styleHeader(ws1.getRow(1), COLORS.navy);
    for (const r of uApps) {
      ws1.addRow([
        r.session, r.unit, r.shift_or_group, r.question_no, r.subject_group, r.chapter,
        r.repetition_count, r.importance_tier, r.stem, r.option_a, r.option_b, r.option_c, r.option_d,
        r.correct_key, r.correct_answer, r.explanation, r.verification_status,
      ]);
    }
    ws1.autoFilter = `A1:Q${uApps.length + 1}`;
    const uOut = path.join(UNI_XLSX_DIR, `${safeName(u.university)}_Admission_QuestionBank.xlsx`);
    await uwb.xlsx.writeFile(uOut);
    uniXlsxCount++;
  }
  console.log(`  Exported ${uniXlsxCount} per-university .xlsx workbooks to excel_by_university/`);

  // 4. Generate Offline Interactive HTML Practice Sheets (Per-University & Per-Subject High-Yield Top 100)
  console.log('\n[4/4] Generating Offline Interactive HTML Practice Sheets + index.html...');
  const uniLinks = [];
  for (const u of uniList.slice(0, 18)) {
    const rows = db.prepare(`
      SELECT DISTINCT q.*
      FROM question_appearances a
      JOIN canonical_questions q ON a.canonical_id = q.canonical_id
      WHERE a.university = ? AND q.option_a != '' AND q.option_b != '' AND q.correct_key != ''
      ORDER BY q.importance_score DESC, q.repetition_count DESC, q.last_year DESC
      LIMIT 100
    `).all(u.university);
    if (rows.length < 15) continue;
    const fname = `${safeName(u.university)}_Top100_HighYield_Practice.html`;
    fs.writeFileSync(path.join(HTML_UNI_DIR, fname), renderInteractivePracticeHtml({
      title: `${u.university} — Top ${rows.length} High-Yield Previous Year MCQs`,
      subtitle: `Curated from ${u.papers} exams (${u.span}) · Ranked by repetition & importance`,
      badge: `${u.university} Admission`,
      questions: rows,
      durationMin: Math.max(20, Math.round(rows.length * 0.6)),
    }));
    uniLinks.push({ name: u.university, count: rows.length, total: u.qs, href: `university/${fname}` });
  }

  const subjLinks = [];
  const topSubjs = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'ICT', 'Bangla', 'English', 'General Knowledge', 'Accounting'];
  for (const sg of topSubjs) {
    const rows = db.prepare(`
      SELECT * FROM canonical_questions
      WHERE subject_group = ? AND option_a != '' AND option_b != '' AND correct_key != ''
      ORDER BY importance_score DESC, repetition_count DESC, last_year DESC
      LIMIT 100
    `).all(sg);
    if (rows.length < 15) continue;
    const fname = `${safeName(sg)}_Top100_HighYield_Practice.html`;
    fs.writeFileSync(path.join(HTML_SUBJ_DIR, fname), renderInteractivePracticeHtml({
      title: `${sg} — Top ${rows.length} Most Repeated BD Admission MCQs`,
      subtitle: `Cross-university Must-Know & High-Yield Practice Sheet`,
      badge: `${sg} Chapter-wise`,
      questions: rows,
      durationMin: 60,
    }));
    subjLinks.push({ name: sg, count: rows.length, href: `subject/${fname}` });
  }

  // Landing index.html
  const indexHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Campus365 Open-Source Bangladesh Admission Practice Portal</title>
<style>body{margin:0;font-family:"Segoe UI",system-ui,sans-serif;background:#0b1120;color:#f1f5f9;padding:24px}
.wrap{max-width:1040px;margin:0 auto}.hero{background:linear-gradient(135deg,#00d2ff,#0066ff,#7c3aed,#ec4899);padding:28px;border-radius:18px;margin-bottom:24px}
.hero h1{margin:0 0 8px;font-size:26px}.hero p{margin:0;opacity:.95}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin-bottom:28px}
a.card{display:block;text-decoration:none;color:#f1f5f9;background:#111827;border:1px solid #263248;border-radius:12px;padding:14px;transition:.15s}
a.card:hover{border-color:#00d2ff;transform:translateY(-2px)}.card b{font-size:15px;display:block;margin-bottom:4px}.card small{color:#94a3b8}
</style></head><body><div class="wrap">
<div class="hero"><h1>Campus365 Open-Source BD University Admission Practice Sheets</h1>
<p>${canonical.length.toLocaleString()} unique deduplicated MCQs · ${appearances.length.toLocaleString()} exam appearances across ${uniStats.length} universities · 100% Free & Offline-Ready</p></div>
<h2>University-Wise High-Yield Practice Sheets</h2>
<div class="grid">${uniLinks.map(u => `<a class="card" href="${u.href}"><b>${u.name} (Top ${u.count})</b><small>${u.total.toLocaleString()} total MCQs in DB</small></a>`).join('')}</div>
<h2>Subject-Wise Must-Know Practice Sheets</h2>
<div class="grid">${subjLinks.map(s => `<a class="card" href="${s.href}"><b>${s.name} (Top ${s.count})</b><small>Most repeated across all BD universities</small></a>`).join('')}</div>
</div></body></html>`;
  fs.writeFileSync(path.join(HTML_DIR, 'index.html'), indexHtml);

  db.close();
  console.log(`  Generated ${uniLinks.length} University + ${subjLinks.length} Subject Offline Interactive HTML Practice Sheets + index.html!`);
  console.log('\n=== RELEASE v1 EXPORT COMPLETE ===');
})();
