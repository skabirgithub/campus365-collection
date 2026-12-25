const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'downloads/00_UNIFIED_CAMPUS365_DATASET');
const STATS_PATH = path.join(ROOT, 'data/unified_mcq_stats.json');

function cleanStr(s) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
}

function csvEscape(v) {
  const s = String(v == null ? '' : v);
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function normKey(q) {
  return cleanStr(q).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 140);
}

// Parse inline MCQs from Bangla/English crawled portal articles (e.g. ক) ... খ) ... গ) ... ঘ) ... উত্তর: ...)
function extractInlineMcqs(text, meta) {
  const results = [];
  if (!text || text.length < 100) return results;
  // Pattern 1: Bangla options ক) / খ) / গ) / ঘ)
  const reBn = /([^\n?।]{12,240}[?।:])\s*\n?\s*(?:ক\)|\(ক\)|ক\.)\s*([^\n]{1,120})\s*\n?\s*(?:খ\)|\(খ\)|খ\.)\s*([^\n]{1,120})\s*\n?\s*(?:গ\)|\(গ\)|গ\.)\s*([^\n]{1,120})\s*\n?\s*(?:ঘ\)|\(ঘ\)|ঘ\.)\s*([^\n]{1,120})(?:\s*\n?\s*(?:উত্তর|সঠিক উত্তর|Ans(?:wer)?)\s*[:ঃ\-–]?\s*([^\n]{1,140}))?/gi;
  let m;
  while ((m = reBn.exec(text)) !== null) {
    results.push({
      exam_category: meta.exam_category,
      exam_name: meta.exam_name,
      year: meta.year || '',
      subject: meta.subject || 'General',
      passage: '',
      question: cleanStr(m[1]),
      option_a: cleanStr(m[2]),
      option_b: cleanStr(m[3]),
      option_c: cleanStr(m[4]),
      option_d: cleanStr(m[5]),
      correct_answer: cleanStr(m[6] || ''),
      explanation: '',
      language: 'bn',
      source: meta.source,
      source_url: meta.source_url || '',
    });
  }
  // Pattern 2: English options A) / B) / C) / D)
  const reEn = /([^\n?]{12,240}\?)\s*\n?\s*(?:A\)|\(A\)|a\))\s*([^\n]{1,120})\s*\n?\s*(?:B\)|\(B\)|b\))\s*([^\n]{1,120})\s*\n?\s*(?:C\)|\(C\)|c\))\s*([^\n]{1,120})\s*\n?\s*(?:D\)|\(D\)|d\))\s*([^\n]{1,120})(?:\s*\n?\s*(?:Answer|Ans|Correct(?:\s+Answer)?)\s*[:\-–]?\s*([^\n]{1,120}))?/gi;
  while ((m = reEn.exec(text)) !== null) {
    results.push({
      exam_category: meta.exam_category,
      exam_name: meta.exam_name,
      year: meta.year || '',
      subject: meta.subject || 'General',
      passage: '',
      question: cleanStr(m[1]),
      option_a: cleanStr(m[2]),
      option_b: cleanStr(m[3]),
      option_c: cleanStr(m[4]),
      option_d: cleanStr(m[5]),
      correct_answer: cleanStr(m[6] || ''),
      explanation: '',
      language: 'en',
      source: meta.source,
      source_url: meta.source_url || '',
    });
  }
  return results;
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const allRaw = [];

  // 1. Structured 10th-50th BCS Preliminary Question Bank (5,350 MCQs)
  console.log('=== 1. LOADING 10th-50th BCS PRELIMINARY JSON ===');
  const bcsPath = path.join(ROOT, 'downloads/01_BCS/01_Preliminary_MCQ/10th_to_50th_BCS_JSON/bcs_preliminary_question_bank_ALL.json');
  if (fs.existsSync(bcsPath)) {
    const bcs = JSON.parse(fs.readFileSync(bcsPath, 'utf8'));
    const examMap = new Map((bcs.exams || []).map(e => [e.slug, e]));
    for (const q of (bcs.questions || [])) {
      const ex = examMap.get(q.exam_slug) || {};
      const yr = (ex.date || '').slice(0, 4);
      allRaw.push({
        exam_category: 'BCS',
        exam_name: ex.title || q.exam_slug || 'BCS Preliminary',
        year: yr,
        subject: cleanStr(q.subject_en || q.subject_bn || 'General'),
        passage: '',
        question: cleanStr(q.question),
        option_a: cleanStr(q.option_a),
        option_b: cleanStr(q.option_b),
        option_c: cleanStr(q.option_c),
        option_d: cleanStr(q.option_d),
        correct_answer: cleanStr(q.correct_answer),
        explanation: cleanStr(q.solve_note),
        language: /[\u0980-\u09FF]/.test(q.question || '') ? 'bn' : 'en',
        source: 'bcs-console (10th-50th BCS)',
        source_url: 'https://github.com/SangbitDas/bcs-console',
      });
    }
    console.log(`  Loaded ${(bcs.questions || []).length} BCS MCQs`);
  }

  // 2. NOIRBITTIK Bangla & English MCQ Datasets (ExcelJS)
  console.log('=== 2. LOADING NOIRBITTIK BANGLA & ENGLISH MCQ DATASETS ===');
  const noirFiles = [
    { file: 'Noirbittik_Dataset_Bangla_version_3.xlsx', lang: 'bn', cat: 'Bangla GK & Reading MCQ' },
    { file: 'Noirbittik_Dataset_English_version_3.xlsx', lang: 'en', cat: 'English GK & Reading MCQ' },
  ];
  for (const nf of noirFiles) {
    const fp = path.join(ROOT, 'downloads/01_BCS/03_OpenSource_Datasets/Bangla-MCQ', nf.file);
    if (!fs.existsSync(fp)) continue;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(fp);
    let added = 0;
    wb.eachSheet(ws => {
      for (let r = 2; r <= ws.rowCount; r++) {
        const vals = ws.getRow(r).values;
        // Row format: [null, Timestamp, Catagory, Passage, Question, A, B, C, D, Correct]
        const subject = cleanStr(vals[2]);
        const passage = cleanStr(vals[3]);
        const question = cleanStr(vals[4]);
        const a = cleanStr(vals[5]), b = cleanStr(vals[6]), c = cleanStr(vals[7]), d = cleanStr(vals[8]);
        const ans = cleanStr(vals[9]);
        if (!question || (!a && !b)) continue;
        allRaw.push({
          exam_category: nf.cat,
          exam_name: 'NOIRBITTIK v3',
          year: '2021',
          subject: subject || 'General Knowledge',
          passage,
          question,
          option_a: a,
          option_b: b,
          option_c: c,
          option_d: d,
          correct_answer: ans,
          explanation: '',
          language: nf.lang,
          source: `NOIRBITTIK (${nf.file})`,
          source_url: 'https://github.com/Software-Machine-Intelligence-Lab/Bangla-MCQ',
        });
        added++;
      }
    });
    console.log(`  Loaded ${added} MCQs from ${nf.file}`);
  }

  // 3. Extract Inline MCQs from ALL 30 Crawled Wave 3 BD Portals
  console.log('=== 3. EXTRACTING INLINE MCQs FROM CRAWLED BD PORTALS ===');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/download_manifest.json'), 'utf8'));
  let portalMcqs = 0;
  const catGuess = dir => {
    if (dir.includes('01_BCS')) return 'BCS & Govt Jobs';
    if (dir.includes('02_Govt_Banks')) return 'Govt Banks';
    if (dir.includes('03_Private_Banks')) return 'Private Banks';
    if (dir.includes('04_NTRCA')) return 'NTRCA';
    if (dir.includes('06_Tax_VAT')) return 'Tax, VAT & C&F';
    if (dir.includes('07_Other_Govt_Jobs')) return 'Other Govt Jobs & BJS';
    if (dir.includes('08_National_University')) return 'National University';
    return 'General';
  };

  for (const [key, p] of Object.entries(manifest.wave3Portals || {})) {
    const f1 = path.join(ROOT, p.dir, 'posts_full.json');
    const f2 = path.join(ROOT, p.dir, 'pages_collected.json');
    const src = fs.existsSync(f1) ? f1 : (fs.existsSync(f2) ? f2 : null);
    if (!src) continue;
    const data = JSON.parse(fs.readFileSync(src, 'utf8'));
    const items = data.posts || data.pages || [];
    let found = 0;
    for (const it of items) {
      const qs = extractInlineMcqs(it.text || '', {
        exam_category: catGuess(p.dir),
        exam_name: cleanStr(it.title || key).slice(0, 100),
        year: (it.date || '').slice(0, 4),
        subject: catGuess(p.dir),
        source: key,
        source_url: it.url || p.base,
      });
      allRaw.push(...qs);
      found += qs.length;
    }
    if (found > 0) console.log(`  Extracted ${found} inline MCQs from ${key}`);
    portalMcqs += found;
  }
  console.log(`  Total inline portal MCQs extracted: ${portalMcqs}`);

  // 3B. Deep-Downloaded Structured MCQs from SattAcademy.com & Avijatra.com
  console.log('=== 3B. LOADING DEEP-CRAWLED SATTACADEMY & AVIJATRA MCQs ===');
  function mapDeepCategory(cat, title) {
    const h = `${cat || ''} ${title || ''}`.toLowerCase();
    if (/bcs|বিসিএস/.test(h)) return 'BCS';
    if (/bank|ব্যাংক/.test(h)) return 'Bank Jobs';
    if (/ntrca|নিবন্ধন|primary|প্রাথমিক/.test(h)) return 'NTRCA & Primary';
    if (/bjs|judicial|bar council|আইন/.test(h)) return 'Other Govt Jobs & BJS';
    if (/tax|vat|customs|nbr|কর|ভ্যাট|কাস্টমস/.test(h)) return 'Tax, VAT & C&F';
    if (/national university|জাতীয় বিশ্ববিদ্যালয়|honours|degree/.test(h)) return 'National University';
    if (/admission|ভর্তি|বিশ্ববিদ্যালয়/.test(h)) return 'University Admission';
    if (/board|hsc|ssc|jsc|class\s*[6-9]|class\s*1[0-2]/.test(h)) return 'Academic & Board';
    if (/job|railway|defense|police|grade|health|nsi|power|চাকরি|নিয়োগ|মন্ত্রণালয়/.test(h)) return 'Other Govt Jobs & BJS';
    return 'BCS & Govt Jobs';
  }
  const deepSources = [
    { file: 'downloads/11_Site_Deep_Downloads/sattacademy_com/sattacademy_all_mcqs_combined.json', label: 'sattacademy.com (Deep)' },
    { file: 'downloads/11_Site_Deep_Downloads/avijatra_com/avijatra_all_mcqs_combined.json', label: 'avijatra.com (Deep)' },
    { file: 'downloads/11_Site_Deep_Downloads/avijatra_com/03_board_questions/avijatra_board_mcqs_all.json', label: 'avijatra.com (HSC/SSC/JSC Boards)' },
  ];
  for (const ds of deepSources) {
    const fp = path.join(ROOT, ds.file);
    if (!fs.existsSync(fp)) continue;
    try {
      const arr = JSON.parse(fs.readFileSync(fp, 'utf8'));
      let added = 0;
      for (const m of arr) {
        const q = cleanStr(m.question);
        if (!q || q.length < 4) continue;
        const opts = Array.isArray(m.options) ? m.options : [];
        allRaw.push({
          exam_category: mapDeepCategory(m.category, m.exam_title),
          exam_name: cleanStr(m.exam_title || m.category || ds.label).slice(0, 120),
          year: (String(m.exam_title || '').match(/\b(19\d\d|20[0-2]\d)\b/) || [''])[0],
          subject: cleanStr(m.category || 'General'),
          passage: '',
          question: q,
          option_a: cleanStr(opts[0] || ''),
          option_b: cleanStr(opts[1] || ''),
          option_c: cleanStr(opts[2] || ''),
          option_d: cleanStr(opts[3] || ''),
          correct_answer: cleanStr(m.correct_answer || ''),
          explanation: cleanStr(m.explanation || ''),
          language: /[\u0980-\u09FF]/.test(q) ? 'bn' : 'en',
          source: ds.label,
          source_url: m.source_url || '',
        });
        added++;
      }
      console.log(`  Loaded ${added} structured MCQs from ${ds.label}`);
    } catch (e) {
      console.log(`  Warn reading ${ds.file}: ${e.message}`);
    }
  }

  // 4. Deduplicate & Assign Clean IDs
  console.log('\n=== 4. DEDUPLICATING & EXPORTING UNIFIED DATASET ===');
  const seen = new Set();
  const unified = [];
  for (const item of allRaw) {
    const k = normKey(item.question) + '|' + normKey(item.option_a);
    if (!item.question || k.length < 8 || seen.has(k)) continue;
    seen.add(k);
    unified.push({
      id: `C365-MCQ-${String(unified.length + 1).padStart(6, '0')}`,
      ...item,
    });
  }

  // Stats breakdown
  const byCategory = {}, bySource = {}, byLang = {};
  for (const q of unified) {
    byCategory[q.exam_category] = (byCategory[q.exam_category] || 0) + 1;
    bySource[q.source] = (bySource[q.source] || 0) + 1;
    byLang[q.language] = (byLang[q.language] || 0) + 1;
  }

  // Write Master JSON
  const jsonOut = path.join(OUT_DIR, 'campus365_unified_mcqs.json');
  fs.writeFileSync(jsonOut, JSON.stringify({
    generatedAt: new Date().toISOString(),
    totalRaw: allRaw.length,
    totalDeduplicated: unified.length,
    duplicatesRemoved: allRaw.length - unified.length,
    byCategory,
    byLanguage: byLang,
    questions: unified,
  }, null, 2));

  // Write UTF-8 BOM CSV (opens Bangla cleanly in Microsoft Excel!)
  const csvOut = path.join(OUT_DIR, 'campus365_unified_mcqs.csv');
  const cols = ['id', 'exam_category', 'exam_name', 'year', 'subject', 'language', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'correct_answer', 'explanation', 'source', 'source_url'];
  const csvLines = [cols.join(',')];
  for (const q of unified) {
    csvLines.push(cols.map(c => csvEscape(q[c])).join(','));
  }
  fs.writeFileSync(csvOut, '\uFEFF' + csvLines.join('\r\n'), 'utf8');

  // Split JSON by Category
  const catDir = path.join(OUT_DIR, 'by_category');
  fs.mkdirSync(catDir, { recursive: true });
  for (const cat of Object.keys(byCategory)) {
    const subset = unified.filter(q => q.exam_category === cat);
    const fname = cat.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') + '.json';
    fs.writeFileSync(path.join(catDir, fname), JSON.stringify(subset, null, 2));
  }

  const stats = {
    generatedAt: new Date().toISOString(),
    totalRaw: allRaw.length,
    totalDeduplicated: unified.length,
    duplicatesRemoved: allRaw.length - unified.length,
    jsonSizeMB: Number((fs.statSync(jsonOut).size / 1048576).toFixed(2)),
    csvSizeMB: Number((fs.statSync(csvOut).size / 1048576).toFixed(2)),
    byCategory,
    byLanguage: byLang,
    bySource,
  };
  fs.writeFileSync(STATS_PATH, JSON.stringify(stats, null, 2));

  const md = [
    '# Campus365 Unified Free MCQ Dataset Summary',
    '',
    `- **Total Raw MCQs Parsed:** ${stats.totalRaw.toLocaleString()}`,
    `- **Total Deduplicated Unique MCQs:** **${stats.totalDeduplicated.toLocaleString()}** (${stats.duplicatesRemoved.toLocaleString()} duplicates removed)`,
    `- **Master JSON:** \`campus365_unified_mcqs.json\` (${stats.jsonSizeMB} MB)`,
    `- **Master Excel-Ready CSV (UTF-8 BOM):** \`campus365_unified_mcqs.csv\` (${stats.csvSizeMB} MB)`,
    '',
    '## Breakdown by Category',
    '| Category | Unique MCQs |',
    '| :--- | :---: |',
    ...Object.entries(byCategory).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v.toLocaleString()} |`),
    '',
    '## Breakdown by Language',
    ...Object.entries(byLang).map(([k, v]) => `- **${k}:** ${v.toLocaleString()}`),
  ].join('\n');
  fs.writeFileSync(path.join(OUT_DIR, 'DATASET_SUMMARY.md'), md, 'utf8');

  console.log(`\nDONE UNIFIED DATASET -> ${unified.length} unique MCQs (${stats.jsonSizeMB} MB JSON, ${stats.csvSizeMB} MB CSV)`);
  console.log('By Category:', byCategory);
})();
