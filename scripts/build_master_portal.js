#!/usr/bin/env node
/**
 * Builds a single unified local offline portal (`downloads/CAMPUS365_MASTER_PUBLICATION_INDEX.html`)
 * linking ALL 49 Bangladesh Universities across:
 *   - Original 4 Gold Drive Universities (`DU`, `JU`, `RU`, `GST`)
 *   - 5 Engineering Universities (`BUET`, `KUET`, `RUET`, `CUET`, `CKRUET`)
 *   - 40 Remaining Universities (`CU`, `SUST`, `Medical_MBBS`, `Dental_BDS`, `Agri_Cluster`, `IUT`, `MIST`, `BUTEX`, `JnU`, `NU`, `JUST`, ...)
 *   - Unified Open-Source Release (`51,843` unique MCQs — Excel, CSV, SQLite, SQL, Top-100 Practice Sheets)
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DL = path.join(ROOT, 'downloads');
const GOLD_DIR = path.join(DL, '12_Admission_Database_Pipeline', '01_gold_drive_publications');
const ENG_SUM = JSON.parse(fs.readFileSync(path.join(DL, '13_Engineering_Exact_Outputs', 'engineering_build_summary.json'), 'utf8'));
const ALL_SUM = JSON.parse(fs.readFileSync(path.join(DL, '14_All_Universities_Exact_Outputs', 'all_universities_build_summary.json'), 'utf8'));
const DB_SUM = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'admission_db_summary.json'), 'utf8'));

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Build index pages for DU, JU, RU, GST inside 01_gold_drive_publications/<UNI>/index.html
const origMeta = {
  DU: { name: 'University of Dhaka (DU)', bn: 'ঢাকা বিশ্ববিদ্যালয়', apps: 8398 },
  JU: { name: 'Jahangirnagar University (JU)', bn: 'জাহাঙ্গীরনগর বিশ্ববিদ্যালয়', apps: 18232 },
  RU: { name: 'Rajshahi University (RU)', bn: 'রাজশাহী বিশ্ববিদ্যালয়', apps: 8632 },
  GST: { name: 'General Cluster — Guccho (GST)', bn: 'সমন্বিত গুচ্ছ বিশ্ববিদ্যালয় (GST)', apps: 2226 },
};

const origCards = [];
for (const [uni, m] of Object.entries(origMeta)) {
  const uDir = path.join(GOLD_DIR, uni);
  const files = [];
  function walk(d) {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(html|zip)$/i.test(e.name) && e.name !== 'index.html') files.push(path.relative(uDir, p).replace(/\\/g, '/'));
    }
  }
  walk(uDir);
  files.sort().reverse();
  const rows = files.map(rel => `<tr><td>${esc(path.dirname(rel))}</td><td><a href="./${rel.split('/').map(encodeURIComponent).join('/')}">${esc(path.basename(rel))}</a></td></tr>`).join('');
  fs.writeFileSync(path.join(uDir, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${uni} Gold Archive — Campus365</title><style>body{font-family:'Segoe UI',system-ui,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px}.w{max-width:1000px;margin:0 auto}.h{background:linear-gradient(135deg,#0f172a,#0066ff);color:#fff;padding:22px 26px;border-radius:15px;margin-bottom:18px}table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0}th,td{padding:8px 12px;text-align:left;border-bottom:1px solid #e2e8f0;font-size:13px}th{background:#f1f5f9}a{color:#0066ff;text-decoration:none;font-weight:600}</style></head><body><div class="w"><div class="h"><h1 style="margin:0 0 4px">${esc(m.name)}</h1><p style="margin:0;opacity:.92">${esc(m.bn)} — ${files.length} Original Gold Files · ${m.apps.toLocaleString()} MCQs in DB</p></div><table><thead><tr><th>Unit / Session</th><th>File</th></tr></thead><tbody>${rows}</tbody></table><p><a href="../../../CAMPUS365_MASTER_PUBLICATION_INDEX.html">← Master 49-University Portal</a></p></div></body></html>`, 'utf8');
  origCards.push(`<a class="card gold" href="./12_Admission_Database_Pipeline/01_gold_drive_publications/${uni}/index.html"><h3>${uni} <span class="tag t-gold">Gold Original</span></h3><p>${esc(m.bn)}</p><div class="m">${files.length} Files · ${m.apps.toLocaleString()} MCQs</div></a>`);
}

const engCards = Object.entries(ENG_SUM.byUniversity).map(([uni, d]) =>
  `<a class="card eng" href="./13_Engineering_Exact_Outputs/Publication/${uni}/index.html"><h3>${uni} <span class="tag t-eng">Engineering</span></h3><div class="m">${d.sets} Sets · ${d.mcqs.toLocaleString()} MCQs (${d.verified + d.solved} Keyed)${d.written ? ` · ${d.written} Written` : ''}</div></a>`
);

const allCards = Object.entries(ALL_SUM.byUniversity).map(([uni, d]) =>
  `<a class="card" href="./14_All_Universities_Exact_Outputs/Publication/${uni}/index.html"><h3>${uni}</h3><div class="m">${d.sets} Sets · ${d.mcqs ? `${d.mcqs.toLocaleString()} MCQs (${d.verified + d.solved} Keyed)` : ''}${d.written ? `${d.mcqs ? ' · ' : ''}${d.written} Written` : ''}</div></a>`
);

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Campus365 Master Portal — All 49 Bangladesh Universities</title>
  <style>
    body{font-family:'Segoe UI',system-ui,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px}
    .wrap{max-width:1180px;margin:0 auto}
    .hero{background:linear-gradient(135deg,#0f172a 0%,#0066ff 55%,#7c3aed 100%);color:#fff;padding:28px 32px;border-radius:18px;margin-bottom:22px}
    .hero h1{margin:0 0 8px;font-size:27px}
    .hero p{margin:0;opacity:.92;font-size:14.5px}
    .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:18px 0 26px}
    .kpi{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;text-align:center}
    .kpi b{display:block;font-size:24px;color:#0066ff}.kpi span{font-size:12px;color:#64748b}
    h2{font-size:18px;margin:26px 0 12px;color:#0f172a;border-bottom:2px solid #e2e8f0;padding-bottom:6px}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:13px}
    .card{display:block;text-decoration:none;color:inherit;background:#fff;border:1.5px solid #e2e8f0;border-radius:13px;padding:15px 16px;transition:.15s}
    .card:hover{border-color:#0066ff;transform:translateY(-2px);box-shadow:0 8px 20px rgba(0,102,255,.1)}
    .card.gold{border-color:#059669}.card.eng{border-color:#7c3aed}
    .card h3{margin:0 0 6px;color:#0066ff;font-size:17px;display:flex;align-items:center;justify-content:space-between}
    .card p{margin:0 0 8px;font-size:12.5px;color:#475569}
    .tag{font-size:10.5px;padding:2px 8px;border-radius:99px;font-weight:700}
    .t-gold{background:#dcfce7;color:#166534}.t-eng{background:#ede9fe;color:#5b21b6}
    .m{font-size:12px;font-weight:700;background:#f1f5f9;padding:6px 9px;border-radius:7px;color:#1e293b}
    .quick{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
    .qbtn{background:rgba(255,255,255,.16);color:#fff;border:1px solid rgba(255,255,255,.28);padding:7px 13px;border-radius:9px;text-decoration:none;font-size:13px;font-weight:600}
    .qbtn:hover{background:rgba(255,255,255,.28)}
  </style>
</head>
<body>
<div class="wrap">
  <div class="hero">
    <h1>Campus365 Master Admission Portal — All 49 Bangladesh Universities</h1>
    <p>Unified Offline Interactive Exams, Validated Question-Bank-Engine Sets, SQLite/SQL Database &amp; High-Yield Practice Sheets</p>
    <div class="quick">
      <a class="qbtn" href="./12_Admission_Database_Pipeline/06_open_source_release_v1/practice_sheets_html/index.html">🔥 Top-100 High-Yield Practice Sheets</a>
      <a class="qbtn" href="./13_Engineering_Exact_Outputs/Publication/index.html">⚙️ Engineering Portal (BUET/KUET/RUET/CUET/CKRUET)</a>
      <a class="qbtn" href="./14_All_Universities_Exact_Outputs/Publication/index.html">🎓 All 40 Remaining Universities Portal</a>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><b>49</b><span>Universities &amp; Clusters</span></div>
    <div class="kpi"><b>${DB_SUM.totals.total_canonical_unique_questions.toLocaleString()}</b><span>Unique Admission MCQs</span></div>
    <div class="kpi"><b>${DB_SUM.totals.total_deduped_exam_appearances.toLocaleString()}</b><span>Total Exam Appearances</span></div>
    <div class="kpi"><b>${DB_SUM.totals.total_exams.toLocaleString()}</b><span>Indexed Exams</span></div>
    <div class="kpi"><b style="color:#059669">${(ENG_SUM.totalSets + ALL_SUM.totalSets).toLocaleString()}</b><span>New Validated Gold Sets</span></div>
  </div>

  <h2>1. Original 4 Gold Universities (DU, JU, RU, GST)</h2>
  <div class="grid">${origCards.join('')}</div>

  <h2>2. Top Engineering Universities (BUET, KUET, RUET, CUET, CKRUET)</h2>
  <div class="grid">${engCards.join('')}</div>

  <h2>3. Medical, Agricultural, S&amp;T &amp; Public Universities (40 Universities — incl. CU, SUST, IUT, MIST, BUTEX, Medical, Dental, Agri, JnU, NU)</h2>
  <div class="grid">${allCards.join('')}</div>
</div>
</body>
</html>`;

const outPath = path.join(DL, 'CAMPUS365_MASTER_PUBLICATION_INDEX.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Built unified 49-university Master Portal: ${outPath}`);
