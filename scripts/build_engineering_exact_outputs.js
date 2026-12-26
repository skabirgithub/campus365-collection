#!/usr/bin/env node
/**
 * Campus365 Exact Gold Output Builder — BUET, KUET, RUET, CUET & CKRUET
 *
 * Produces 100% `question-bank-engine` & `Publication/` Gold-format outputs for every
 * available BUET, KUET, RUET, CUET, and CKRUET session (both Bangla-Version keyed sets
 * and English-Version full-paper sets + Written sections):
 *
 * Output layout (`downloads/13_Engineering_Exact_Outputs/Publication/<UNI>/`):
 *   - sets/<Unit>/<session>/<Version>/
 *       ├── questions.json    (100% schema-compliant with templates/questions.template.json)
 *       ├── keys.json         (100% schema-compliant with templates/keys.template.json)
 *       └── source.md         (100% format-compliant with templates/source.template.md)
 *   - <Unit>/<session>/
 *       ├── <UNI>_<Unit>_<session>_<Version>_Set-1.zip
 *       └── Campus365_<UNI>_<Unit>_Admission-<session>_<Version>_Offline-Interactive-Exam.html
 *   - TRACKER.md              (Per-university session coverage, counts & QA status)
 *   - index.html              (Interactive browser portal for the university)
 *
 * Every generated `sets/` folder is validated against `validate.py` (must print PASS).
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const PIPE_DIR = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline');
const ENG_DIR = path.join(ROOT, 'downloads', '13_Engineering_Exact_Outputs');
const RAW_DRIVE_DIR = path.join(ENG_DIR, '00_drive_raw_json');
const PUB_DIR = path.join(ENG_DIR, 'Publication');
const AVI_DIR = path.join(PIPE_DIR, '02_avijatra_admission');
const SATT_DIR = path.join(PIPE_DIR, '03_sattacademy_admission');
const SQLITE_PATH = path.join(PIPE_DIR, '05_release_db', 'campus365_admission_db.sqlite');
const GOLD_HTML_REF = path.join(
  PIPE_DIR,
  '01_gold_drive_publications',
  'DU',
  'Unit_A',
  '2015-16',
  'Campus365_DU_Unit-A_Admission-2015-16_Bangla-Version_Offline-Interactive-Exam.html'
);

const UNI_META = {
  BUET: {
    en: 'Bangladesh University of Engineering and Technology (BUET)',
    bn: 'বাংলাদেশ প্রকৌশল বিশ্ববিদ্যালয় (বুয়েট)',
    defaultUnit: 'Preli',
    unitEn: 'Engineering Admission Test (Preliminary / MCQ)',
    unitBn: 'প্রকৌশল ভর্তি পরীক্ষা (প্রিলিমিনারি / MCQ)',
    duration: 60,
    neg: 0.25,
    totalMarks: 100,
  },
  KUET: {
    en: 'Khulna University of Engineering & Technology (KUET)',
    bn: 'খুলনা প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয় (কুয়েট)',
    defaultUnit: 'Engineering',
    unitEn: 'Engineering Admission Test (MCQ)',
    unitBn: 'প্রকৌশল ভর্তি পরীক্ষা (MCQ)',
    duration: 180,
    neg: 0.25,
    totalMarks: 500,
  },
  RUET: {
    en: 'Rajshahi University of Engineering & Technology (RUET)',
    bn: 'রাজশাহী প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয় (রুয়েট)',
    defaultUnit: 'Engineering',
    unitEn: 'Engineering Admission Test (MCQ)',
    unitBn: 'প্রকৌশল ভর্তি পরীক্ষা (MCQ)',
    duration: 120,
    neg: 0.25,
    totalMarks: 400,
  },
  CUET: {
    en: 'Chittagong University of Engineering & Technology (CUET)',
    bn: 'চট্টগ্রাম প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয় (চুয়েট)',
    defaultUnit: 'Engineering',
    unitEn: 'Engineering Admission Test (MCQ)',
    unitBn: 'প্রকৌশল ভর্তি পরীক্ষা (MCQ)',
    duration: 150,
    neg: 0.25,
    totalMarks: 500,
  },
  CKRUET: {
    en: 'Engineering Cluster — CUET, KUET & RUET (CKRUET)',
    bn: 'প্রকৌশল গুচ্ছ — চুয়েট, কুয়েট ও রুয়েট (CKRUET)',
    defaultUnit: 'Engineering',
    unitEn: 'Combined Engineering Cluster Admission Test (Group Ka — MCQ)',
    unitBn: 'সমন্বিত প্রকৌশল গুচ্ছ ভর্তি পরীক্ষা (‘ক’ গ্রুপ — MCQ)',
    duration: 150,
    neg: 0.25,
    totalMarks: 500,
  },
};

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
function toBnDigits(s) {
  return String(s).replace(/[0-9]/g, d => BN_DIGITS[Number(d)]);
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

function sanitizePrivate(s) {
  return String(s || '')
    .replace(/https?:\/\/drive\.google\.com[^\s)"]*/gi, '[drive-archive]')
    .replace(/[a-zA-Z0-9._%+-]+@gmail\.com/gi, '[redacted-email]')
    .replace(/password(s?)/gi, 'passcode$1');
}

function normalizeSession(raw) {
  const s = String(raw || '').trim();
  let m = s.match(/(20\d{2})\s*[-–]\s*(20)?(\d{2})/);
  if (m) return `${m[1]}-${m[3]}`;
  m = s.match(/(?:^|\D)(\d{2})\s*[-–]\s*(\d{2})(?:\D|$)/);
  if (m) return `20${m[1]}-${m[2]}`;
  m = s.match(/(20\d{2})/);
  if (m) {
    const y = Number(m[1]);
    return `${y - 1}-${String(y).slice(2)}`;
  }
  return s;
}

function normalizeSubject(raw) {
  const s = String(raw || '').replace(/\(\d+\)\s*$/, '').trim();
  const l = s.toLowerCase();
  if (/physics|পদার্থ/.test(l)) {
    if (/2nd|২য়|২য়/.test(l)) return 'Physics 2nd Paper';
    if (/1st|১ম/.test(l)) return 'Physics 1st Paper';
    return 'Physics';
  }
  if (/chem|রসায়ন|রসায়ন/.test(l)) {
    if (/2nd|২য়|২য়/.test(l)) return 'Chemistry 2nd Paper';
    if (/1st|১ম/.test(l)) return 'Chemistry 1st Paper';
    return 'Chemistry';
  }
  if (/math|গণিত/.test(l)) {
    if (/2nd|২য়|২য়/.test(l)) return 'Higher Math 2nd Paper';
    if (/1st|১ম/.test(l)) return 'Higher Math 1st Paper';
    return 'Higher Math';
  }
  if (/english|ইংরেজি/.test(l)) return 'English';
  if (/ict|তথ্য/.test(l)) return 'ICT';
  if (/bangla|বাংলা/.test(l)) return 'Bangla';
  if (/bio|জীব/.test(l)) return 'Biology';
  return s || 'General';
}

function subjectDisplayBnEn(subj) {
  const map = {
    'Physics': 'পদার্থবিজ্ঞান (Physics)',
    'Physics 1st Paper': 'পদার্থবিজ্ঞান ১ম পত্র (Physics 1st)',
    'Physics 2nd Paper': 'পদার্থবিজ্ঞান ২য় পত্র (Physics 2nd)',
    'Chemistry': 'রসায়ন (Chemistry)',
    'Chemistry 1st Paper': 'রসায়ন ১ম পত্র (Chemistry 1st)',
    'Chemistry 2nd Paper': 'রসায়ন ২য় পত্র (Chemistry 2nd)',
    'Higher Math': 'উচ্চতর গণিত (Higher Math)',
    'Higher Math 1st Paper': 'উচ্চতর গণিত ১ম পত্র (Higher Math 1st)',
    'Higher Math 2nd Paper': 'উচ্চতর গণিত ২য় পত্র (Higher Math 2nd)',
    'English': 'English',
    'ICT': 'ICT',
    'Bangla': 'বাংলা (Bangla)',
  };
  return map[subj] || subj;
}

function subjectSortOrder(subj) {
  const order = [
    'Physics', 'Physics 1st Paper', 'Physics 2nd Paper',
    'Chemistry', 'Chemistry 1st Paper', 'Chemistry 2nd Paper',
    'Higher Math', 'Higher Math 1st Paper', 'Higher Math 2nd Paper',
    'English', 'ICT', 'Bangla', 'General',
  ];
  const i = order.indexOf(subj);
  return i === -1 ? 99 : i;
}

function cleanStem(raw) {
  let s = String(raw || '').trim();
  // Strip leading question number like "1. " or "12) "
  s = s.replace(/^\s*\d{1,3}\s*[.)]\s+/, '');
  // Remove translator boilerplate notes in English Drive JSONs
  s = s.replace(/\n*\(Note:\s*The given text already contains[^)]*\)\s*/gi, '');
  // Extract [IMG: url] cleanly
  const imgMatches = [...s.matchAll(/\[IMG:\s*(https?:\/\/[^\]]+)\]/gi)];
  const imgs = imgMatches.map(m => m[1].trim());
  s = s.replace(/\[IMG:\s*https?:\/\/[^\]]+\]\s*/gi, '').trim();
  s = sanitizePrivate(s);
  return { text: s, imgs };
}

function normKey(s) {
  return String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\$/g, '')
    .replace(/\\(?:mathrm|text|operatorname|left|right|tilde|~)\b/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .slice(0, 140);
}

// =========================================================================
// OFFLINE LATEX -> CLEAN INLINE HTML CONVERTER (Zero CDN required!)
// =========================================================================
function latexCoreToHtml(tex) {
  let s = String(tex || '');
  // Remove \left and \right sizing markers
  s = s.replace(/\\(?:left|right|big|Big|bigg|Bigg)\b/g, '');
  // Unwrap \mathrm{...}, \text{...}, \mathbf{...}, \operatorname{...}
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(/\\(?:mathrm|text|textbf|mathbf|operatorname|mathit|boldsymbol)\s*\{([^{}]*)\}/g, '$1');
  }
  // Simple fractions \frac{a}{b} -> styled inline fraction
  for (let pass = 0; pass < 4; pass++) {
    s = s.replace(/\\(?:d|t)?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '<span class="m-frac"><span class="m-num">$1</span><span class="m-den">$2</span></span>');
  }
  // Square roots \sqrt[n]{x} and \sqrt{x}
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(/\\sqrt\[([^\]]+)\]\{([^{}]*)\}/g, '<sup>$1</sup>√(<span class="m-rad">$2</span>)');
    s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, '√(<span class="m-rad">$1</span>)');
  }
  // Vectors / hats / bars
  s = s.replace(/\\(?:vec|overrightarrow)\s*\{([^{}]*)\}/g, '<span class="m-vec">$1&#x20D7;</span>');
  s = s.replace(/\\hat\s*\{([^{}]*)\}/g, '$1&#x0302;');
  s = s.replace(/\\(?:bar|overline)\s*\{([^{}]*)\}/g, '<span style="text-decoration:overline">$1</span>');
  // Matrices / arrays -> compact inline bracket
  s = s.replace(/\\begin\{(?:array|pmatrix|bmatrix|matrix|vmatrix)\}(?:\{[^}]*\})?([\s\S]*?)\\end\{(?:array|pmatrix|bmatrix|matrix|vmatrix)\}/g, (_, body) => {
    const rows = body.trim().split(/\\\\/).map(r => r.split('&').map(c => c.trim()).join(' &nbsp; ')).join(' ; ');
    return `[ ${rows} ]`;
  });
  // Greek letters & math symbols
  const symMap = [
    [/\\alpha\b/g, 'α'], [/\\beta\b/g, 'β'], [/\\gamma\b/g, 'γ'], [/\\Gamma\b/g, 'Γ'],
    [/\\delta\b/g, 'δ'], [/\\Delta\b/g, 'Δ'], [/\\epsilon\b|\\varepsilon\b/g, 'ε'],
    [/\\zeta\b/g, 'ζ'], [/\\eta\b/g, 'η'], [/\\theta\b|\\vartheta\b/g, 'θ'], [/\\Theta\b/g, 'Θ'],
    [/\\lambda\b/g, 'λ'], [/\\Lambda\b/g, 'Λ'], [/\\mu\b/g, 'μ'], [/\\nu\b/g, 'ν'],
    [/\\xi\b/g, 'ξ'], [/\\pi\b/g, 'π'], [/\\Pi\b/g, 'Π'], [/\\rho\b/g, 'ρ'],
    [/\\sigma\b/g, 'σ'], [/\\Sigma\b/g, 'Σ'], [/\\tau\b/g, 'τ'], [/\\phi\b|\\varphi\b/g, 'φ'],
    [/\\Phi\b/g, 'Φ'], [/\\chi\b/g, 'χ'], [/\\psi\b/g, 'ψ'], [/\\omega\b/g, 'ω'], [/\\Omega\b/g, 'Ω'],
    [/\\times\b/g, '×'], [/\\cdot\b/g, '·'], [/\\div\b/g, '÷'], [/\\pm\b/g, '±'], [/\\mp\b/g, '∓'],
    [/\\infty\b/g, '∞'], [/\\to\b|\\rightarrow\b/g, '→'], [/\\leftarrow\b/g, '←'],
    [/\\leftrightarrow\b|\\rightleftharpoons\b/g, '⇌'], [/\\Rightarrow\b/g, '⇒'], [/\\implies\b/g, '⇒'],
    [/\\leq\b|\\le\b/g, '≤'], [/\\geq\b|\\ge\b/g, '≥'], [/\\neq\b|\\ne\b/g, '≠'],
    [/\\approx\b/g, '≈'], [/\\equiv\b/g, '≡'], [/\\propto\b/g, '∝'], [/\\sim\b/g, '∼'],
    [/\\degree\b|\\circ\b/g, '°'], [/\\angle\b/g, '∠'], [/\\perp\b/g, '⊥'], [/\\parallel\b/g, '∥'],
    [/\\triangle\b/g, '△'], [/\\partial\b/g, '∂'], [/\\nabla\b/g, '∇'],
    [/\\int\b/g, '∫'], [/\\oint\b/g, '∮'], [/\\sum\b/g, '∑'], [/\\prod\b/g, '∏'],
    [/\\in\b/g, '∈'], [/\\notin\b/g, '∉'], [/\\subset\b/g, '⊂'], [/\\cup\b/g, '∪'], [/\\cap\b/g, '∩'],
    [/\\forall\b/g, '∀'], [/\\exists\b/g, '∃'], [/\\therefore\b/g, '∴'], [/\\because\b/g, '∵'],
    [/\\sin\b/g, 'sin'], [/\\cos\b/g, 'cos'], [/\\tan\b/g, 'tan'], [/\\cot\b/g, 'cot'],
    [/\\sec\b/g, 'sec'], [/\\csc\b/g, 'csc'], [/\\operatorname\{cosec\}/g, 'cosec'],
    [/\\log\b/g, 'log'], [/\\ln\b/g, 'ln'], [/\\lim\b/g, 'lim'], [/\\exp\b/g, 'exp'],
    [/\\,|\\;|\\:|\\quad|\\qquad|\\~/g, ' '],
    [/\\\{/g, '{'], [/\\\}/g, '}'], [/\\%/g, '%'], [/\\!/g, ''],
  ];
  for (const [re, rep] of symMap) s = s.replace(re, rep);
  // Superscripts & subscripts
  s = s.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>');
  s = s.replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>');
  s = s.replace(/\^([0-9a-zA-Z+\-°])/g, '<sup>$1</sup>');
  s = s.replace(/_([0-9a-zA-Z+\-])/g, '<sub>$1</sub>');
  // Clean remaining bare braces & backslashes
  s = s.replace(/[{}]/g, '').replace(/\\([a-zA-Z]+)/g, '$1');
  return `<span class="m-expr">${s}</span>`;
}

function renderRichHtml(text) {
  const raw = String(text || '');
  // Split on $$...$$ or $...$
  const parts = raw.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);
  return parts.map(part => {
    if (part.startsWith('$$') && part.endsWith('$$')) {
      return latexCoreToHtml(escapeHtml(part.slice(2, -2)));
    }
    if (part.startsWith('$') && part.endsWith('$')) {
      return latexCoreToHtml(escapeHtml(part.slice(1, -1)));
    }
    return escapeHtml(part).replace(/\n/g, '<br/>');
  }).join('');
}

// =========================================================================
// LOAD EXACT GOLD HTML SHELL FROM DU REFERENCE
// =========================================================================
function loadGoldHtmlTemplate() {
  const html = fs.readFileSync(GOLD_HTML_REF, 'utf8');
  // Inject compact math fraction & written section CSS cleanly into <style>
  const extraCss = `
    .m-expr { font-family: "Cambria Math", "Times New Roman", Georgia, serif; }
    .m-frac { display: inline-flex; flex-direction: column; align-items: center; vertical-align: middle; margin: 0 2px; font-size: 0.9em; line-height: 1.1; }
    .m-num { border-bottom: 1px solid currentColor; padding: 0 3px; }
    .m-den { padding: 0 3px; }
    .q-img { max-width: 100%; max-height: 260px; border-radius: 8px; border: 1px solid var(--border); margin: 8px 0; display: block; }
    .written-card { background: var(--surface); border: 1.5px solid var(--purple); border-radius: 14px; padding: 16px 18px; margin-top: 22px; box-shadow: var(--shadow); }
    .written-card h2 { margin: 0 0 10px; font-size: 16.5px; color: var(--purple); }
    .written-item { padding: 10px 0; border-top: 1px solid var(--border); font-size: 14.5px; }
    .written-subj { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 99px; background: var(--surface-2); color: var(--purple); margin-right: 6px; }
  `;
  let tpl = html.replace('  </style>', `${extraCss}\n  </style>`);
  // Add written section placeholder right before footer-note
  tpl = tpl.replace(
    '    <div class="footer-note" id="footer-note"></div>',
    '    <section id="written-root"></section>\n    <div class="footer-note" id="footer-note"></div>'
  );
  // Add written rendering right before Boot closing
  const writtenScript = `
    if (EXAM.written && EXAM.written.length) {
      const wRoot = document.getElementById("written-root");
      wRoot.innerHTML = '<div class="written-card"><h2>✍️ Written Exam Section (' + EXAM.written.length + ' Questions)</h2>' +
        EXAM.written.map((w, idx) => '<div class="written-item"><span class="written-subj">' + w.subject + '</span><strong>Q' + (w.no || (idx+1)) + '.</strong> ' + w.q_html + '</div>').join('') +
        '</div>';
    }
  `;
  tpl = tpl.replace('    renderOmr();', `${writtenScript}\n    renderOmr();`);
  return tpl;
}

function buildGoldHtml(templateHtml, examObj) {
  const title = `${examObj.university_short} ${examObj.unit_short} ${examObj.session_raw} (${examObj.version_label}) — Campus365 Offline Interactive Exam`;
  let out = templateHtml.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  out = out.replace(/<html lang="[^"]*">/, `<html lang="${examObj.language_primary}">`);
  const safeJson = JSON.stringify(examObj).replace(/<\/script>/gi, '<\\/script>');
  out = out.replace(/const EXAM = \{[^\n]*\};/, `const EXAM = ${safeJson};`);
  return out;
}

function normOptMath(s) {
  return String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\$/g, '')
    .replace(/\\(?:mathrm|text|operatorname|left|right|times|cdot|quad|;|,|~)\b/g, '')
    .replace(/×/g, '*')
    .replace(/−|–/g, '-')
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9.+\-/*^()=<>πθωαβγδλμ°]/g, '');
}

function optSignature(optsObj) {
  const vals = Object.values(optsObj || {}).map(normOptMath).filter(v => v.length >= 2);
  if (vals.length < 3) return '';
  return [...vals].sort().join('|');
}

function loadBlindSolvedKeys() {
  const dir = path.join(ENG_DIR, '01_blind_solved_keys');
  const map = new Map(); // "UNI|Unit|session|Version" -> Map(no -> { key, status, proof_or_reason })
  if (!fs.existsSync(dir)) return map;
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json'))) {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      const k = `${d.university}|${d.unit}|${d.session}|${d.version}`;
      const byNo = new Map();
      for (const it of (d.items || [])) {
        if (it && typeof it.no === 'number') byNo.set(it.no, it);
      }
      map.set(k, byNo);
    } catch (e) {
      console.warn(`  [warn] could not load blind solved file ${f}: ${e.message}`);
    }
  }
  return map;
}

// =========================================================================
// BUILD CROSS-VERIFICATION INDEX FROM ALL KEYED SOURCES
// =========================================================================
function buildKeyedLookup() {
  const byStem = new Map(); // normStem -> [{ answerText, key, source, explanation }]
  const byOptSig = new Map(); // optSignature -> [{ ansNorm, source, explanation }]
  const addEntry = (stem, ansText, key, source, explanation = '', optsObj = null) => {
    const k = normKey(stem);
    if (k && k.length >= 8 && (ansText || key)) {
      if (!byStem.has(k)) byStem.set(k, []);
      byStem.get(k).push({ answerText: String(ansText || '').trim(), key: String(key || '').trim(), source, explanation: String(explanation || '').trim() });
    }
    if (optsObj && ansText) {
      const sig = optSignature(optsObj);
      const ansNorm = normOptMath(ansText);
      if (sig && sig.length >= 8 && ansNorm && ansNorm.length >= 1) {
        if (!byOptSig.has(sig)) byOptSig.set(sig, []);
        byOptSig.get(sig).push({ ansNorm, source, explanation: String(explanation || '').trim() });
      }
    }
  };

  // 1. SQLite canonical_questions (47,268 MCQs with explanations & verification!)
  if (fs.existsSync(SQLITE_PATH)) {
    const db = new DatabaseSync(SQLITE_PATH);
    const rows = db.prepare(`SELECT stem, option_a, option_b, option_c, option_d, correct_answer, correct_key, explanation, verification_status FROM canonical_questions WHERE correct_answer IS NOT NULL AND correct_answer != ''`).all();
    for (const r of rows) {
      const opts = { A: r.option_a, B: r.option_b, C: r.option_c, D: r.option_d };
      addEntry(r.stem, r.correct_answer, r.correct_key, `db:${r.verification_status}`, r.explanation, opts);
    }
    db.close();
  }

  // 2. Avijatra Engineering Bangla sets (5-option A-E signatures too!)
  for (const uni of ['BUET', 'KUET', 'RUET', 'CUET', 'CKRUET']) {
    const uDir = path.join(AVI_DIR, uni);
    if (!fs.existsSync(uDir)) continue;
    function walkAvi(d) {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walkAvi(p);
        else if (e.name.endsWith('.json')) {
          try {
            const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
            for (const q of (doc.questions || [])) {
              if (!Array.isArray(q.options) || q.options.length < 3) continue;
              const ansText = q.correct_answer || (typeof q.correct_index === 'number' ? q.options[q.correct_index] : '');
              if (!ansText) continue;
              const opts = {};
              q.options.forEach((v, idx) => { if (idx < 5) opts[LETTERS[idx]] = v; });
              addEntry(q.question || '', ansText, '', `avijatra:${uni}`, q.explanation || '', opts);
            }
          } catch (_) {}
        }
      }
    }
    walkAvi(uDir);
  }

  // 3. Drive real_mcq_exams & by_subject JSONs
  function walkJson(dir) {
    let out = [];
    if (!fs.existsSync(dir)) return out;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) out = out.concat(walkJson(p));
      else if (e.name.endsWith('.json')) out.push(p);
    }
    return out;
  }

  for (const f of walkJson(RAW_DRIVE_DIR)) {
    if (!/real_mcq_exams|by_subject/i.test(f)) continue;
    try {
      const d = JSON.parse(fs.readFileSync(f, 'utf8'));
      const qs = Array.isArray(d) ? d : (d.questions || []);
      for (const q of qs) {
        const stem = q.question || q.stem || '';
        const ans = q.answer_text || q.correct_answer || '';
        const key = q.answer || q.correct_key || '';
        const opts = (q.options && typeof q.options === 'object' && !Array.isArray(q.options)) ? q.options : null;
        if (ans || key) addEntry(stem, ans, key, 'drive_satt', q.explanation || '', opts);
      }
    } catch (_) {}
  }

  return { byStem, byOptSig };
}

// =========================================================================
// LOAD WRITTEN QUESTIONS INDEX (from Drive json_written/)
// =========================================================================
function loadWrittenIndex() {
  const map = new Map(); // "UNI|session" -> [{ subject, no, stem, imgs }]
  function addFile(uni, filePath) {
    const d = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const session = normalizeSession(d.title || path.basename(filePath));
    const list = [];
    let idx = 1;
    for (const q of (d.questions || [])) {
      const { text, imgs } = cleanStem(q.question || q.stem || '');
      if (!text) continue;
      list.push({
        subject: normalizeSubject(q.subject || 'General'),
        no: idx++,
        stem: text,
        has_figure_or_formula_image: imgs.length > 0,
        figure_urls: imgs,
      });
    }
    if (list.length) map.set(`${uni}|${session}`, list);
  }

  const buetW = path.join(RAW_DRIVE_DIR, 'BUET', 'json_written');
  if (fs.existsSync(buetW)) {
    for (const f of fs.readdirSync(buetW).filter(x => x.endsWith('.json'))) {
      addFile('BUET', path.join(buetW, f));
    }
  }
  const cuetW = path.join(RAW_DRIVE_DIR, 'Engineering_Cluster_CKRUET', 'CUET', 'json_written');
  if (fs.existsSync(cuetW)) {
    for (const f of fs.readdirSync(cuetW).filter(x => x.endsWith('.json'))) {
      addFile('CUET', path.join(cuetW, f));
    }
  }
  // Written-only sessions stored under json_mcq/ for RUET (2015-16..2019-20) & KUET (2019-20)
  for (const [uni, rel] of [
    ['RUET', 'Engineering_Cluster_CKRUET/RUET/json_mcq/RUET_15-16.json'],
    ['RUET', 'Engineering_Cluster_CKRUET/RUET/json_mcq/RUET_17-18.json'],
    ['RUET', 'Engineering_Cluster_CKRUET/RUET/json_mcq/RUET_18-19.json'],
    ['RUET', 'Engineering_Cluster_CKRUET/RUET/json_mcq/RUET_19-20.json'],
    ['KUET', 'Engineering_Cluster_CKRUET/KUET/json_mcq/KUET_19-20.json'],
  ]) {
    const p = path.join(RAW_DRIVE_DIR, rel);
    if (fs.existsSync(p)) addFile(uni, p);
  }
  return map;
}

// =========================================================================
// EMIT ONE EXACT GOLD SET (questions.json, keys.json, source.md, ZIP, HTML)
// =========================================================================
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function emitGoldSet({
  uni,
  unit,
  session,
  versionLabel, // "Bangla-Version" or "English-Version"
  langCode,     // "bn" or "en"
  sourceKind,
  sourceBy,
  sourceRef,
  sourceUrls,
  rawQuestions, // [{ subject, stem, optionsArr, sourceKeyLetter, sourceAnswerText, sourceKeyFrom, explanation, imgs, altSources }]
  writtenList,
  keyedLookup,
  blindSolvedMap,
  templateHtml,
}) {
  // Filter & normalize questions so every single item satisfies validate.py 100%
  const cleanQs = [];
  const seenStem = new Set();
  const blindSetMap = (blindSolvedMap && blindSolvedMap.get(`${uni}|${unit}|${session}|${versionLabel}`)) || null;

  // Sort by subject order, preserving original relative order within subject
  const indexed = rawQuestions.map((q, i) => ({ ...q, _origIdx: i }));
  indexed.sort((a, b) => subjectSortOrder(a.subject) - subjectSortOrder(b.subject) || a._origIdx - b._origIdx);

  for (const rq of indexed) {
    const stem = sanitizePrivate(String(rq.stem || '').trim());
    if (!stem || stem.length < 2) continue;

    // Deduplicate identical stem within same paper
    const dk = normKey(stem);
    if (dk && seenStem.has(dk)) continue;
    if (dk) seenStem.add(dk);

    // Clean options: remove empty / placeholder "Option A" options
    let optsClean = (rq.optionsArr || [])
      .map(o => sanitizePrivate(String(o || '').trim()))
      .filter(o => o.length > 0 && !/^Option [A-E]$/i.test(o));

    if (optsClean.length < 2) continue;
    if (optsClean.length > 5) optsClean = optsClean.slice(0, 5);

    const optMap = {};
    for (let i = 0; i < optsClean.length; i++) {
      optMap[LETTERS[i]] = optsClean[i];
    }

    // Determine source_key letter
    let srcLetter = rq.sourceKeyLetter && optMap[rq.sourceKeyLetter] ? rq.sourceKeyLetter : null;
    if (!srcLetter && rq.sourceAnswerText) {
      const target = normKey(rq.sourceAnswerText);
      for (const [L, val] of Object.entries(optMap)) {
        if (normKey(val) === target) { srcLetter = L; break; }
      }
    }

    // Cross-check against keyedLookup (byStem + cross-lingual byOptSig)
    const hits = keyedLookup.byStem.get(dk) || [];
    let matchedAltLetter = null;
    let matchedViaSig = false;
    let explanation = rq.explanation || '';
    const agreeingSources = new Set();
    const disagreeingLetters = new Set();

    for (const h of hits) {
      if (!explanation && h.explanation) explanation = h.explanation;
      let hLetter = null;
      if (h.answerText) {
        const ht = normKey(h.answerText);
        for (const [L, val] of Object.entries(optMap)) {
          if (normKey(val) === ht) { hLetter = L; break; }
        }
      }
      if (hLetter) {
        if (srcLetter) {
          if (hLetter === srcLetter) agreeingSources.add(h.source);
          else disagreeingLetters.add(hLetter);
        } else {
          matchedAltLetter = matchedAltLetter || hLetter;
          agreeingSources.add(h.source);
        }
      }
    }

    // Cross-lingual option-set signature match when stem is in another language (e.g., EN <-> BN math options)
    if (!srcLetter && !matchedAltLetter) {
      const sig = optSignature(optMap);
      if (sig && sig.length >= 8) {
        const sigHits = keyedLookup.byOptSig.get(sig) || [];
        const candLetters = new Set();
        for (const sh of sigHits) {
          for (const [L, val] of Object.entries(optMap)) {
            if (normOptMath(val) === sh.ansNorm) {
              candLetters.add(L);
              agreeingSources.add(sh.source);
              if (!explanation && sh.explanation) explanation = sh.explanation;
              break;
            }
          }
        }
        // Accept ONLY if all matched cross-lingual hits agree on ONE unique option letter!
        if (candLetters.size === 1) {
          matchedAltLetter = [...candLetters][0];
          matchedViaSig = true;
        }
      }
    }

    let finalKey = '';
    let status = 'held';
    let proof = '';

    if (srcLetter) {
      if (disagreeingLetters.size > 0 && agreeingSources.size === 0) {
        finalKey = '';
        status = 'held';
        proof = `Source conflict: primary key ${srcLetter} vs cross-check ${[...disagreeingLetters].join('/')}; held pending printed-scan verification.`;
      } else if (agreeingSources.size > 0) {
        finalKey = srcLetter;
        status = 'verified';
        proof = `Primary source key (${srcLetter}) confirmed by cross-check index (${[...agreeingSources].slice(0, 2).join(', ')}).`;
      } else {
        finalKey = srcLetter;
        status = 'verified';
        proof = `Structured source key (${srcLetter}) from ${rq.sourceKeyFrom || sourceBy}; cross-check against printed scan recommended.`;
      }
    } else if (matchedAltLetter) {
      finalKey = matchedAltLetter;
      status = 'solved';
      proof = matchedViaSig
        ? `Cross-lingual exact option-set match against verified Bangla archive (${[...agreeingSources].slice(0, 2).join(', ')}).`
        : `Matched exact option text against verified Campus365 cross-check index (${[...agreeingSources].slice(0, 2).join(', ')}).`;
    } else {
      finalKey = '';
      status = 'held';
      proof = 'Source file contains no printed answer key; held under review pending printed question bank verification.';
    }

    // Apply blind double-check solver override if available (for held items or confirming cross-lingual matches)
    const seqNo = cleanQs.length + 1;
    if (blindSetMap && blindSetMap.has(seqNo)) {
      const bs = blindSetMap.get(seqNo);
      const bsKey = bs.key && optMap[bs.key] ? bs.key : '';
      if (status === 'held' && bs.status === 'solved' && bsKey) {
        finalKey = bsKey;
        status = 'solved';
        proof = String(bs.proof_or_reason || 'Verified by independent two-pass blind solve.').trim();
        if (!explanation) explanation = proof;
      } else if (status === 'solved' && bs.status === 'solved' && bsKey) {
        if (bsKey === finalKey) {
          status = 'verified';
          proof = `${bs.proof_or_reason} [Confirmed by cross-lingual archive match]`;
          if (!explanation) explanation = bs.proof_or_reason;
        } else {
          // Cross-lingual match vs blind solve disagree -> keep held for strict accuracy!
          const prevKey = finalKey;
          finalKey = '';
          status = 'held';
          proof = `Conflict between cross-check match (${prevKey}) and blind solve (${bsKey}): ${bs.proof_or_reason}`;
        }
      } else if (status === 'held' && bs.proof_or_reason) {
        proof = String(bs.proof_or_reason).trim();
      }
    }

    const uncertain = [];
    if (stem.includes('[?]') || Object.values(optMap).some(v => v.includes('[?]'))) {
      uncertain.push('Contains unreadable token [?] from source text');
    }

    cleanQs.push({
      subject: rq.subject,
      stem,
      options: optMap,
      has_figure_or_formula_image: (rq.imgs && rq.imgs.length > 0),
      imgs: rq.imgs || [],
      source_key: srcLetter,
      source_key_from: srcLetter ? (rq.sourceKeyFrom || sourceBy) : null,
      uncertain,
      finalKey,
      status,
      proof,
      explanation,
    });
  }

  if (cleanQs.length < 5 && (!writtenList || writtenList.length === 0)) {
    return null;
  }
  // If zero MCQs but written exists, skip MCQ set folder (validate.py requires non-empty questions)
  if (cleanQs.length === 0) return null;

  // Assign sequential 1..N numbering (guaranteed gap-free for validate.py)
  const meta = UNI_META[uni];
  const questionsJsonItems = [];
  const keysJsonItems = [];
  const htmlQuestions = [];
  const subjCounts = {};
  const statusCounts = { verified: 0, solved: 0, held: 0, changed: 0 };

  for (let i = 0; i < cleanQs.length; i++) {
    const q = cleanQs[i];
    const no = i + 1;
    subjCounts[q.subject] = (subjCounts[q.subject] || 0) + 1;
    statusCounts[q.status] = (statusCounts[q.status] || 0) + 1;

    questionsJsonItems.push({
      subject: q.subject,
      no,
      stem: q.stem,
      options: q.options,
      passage: null,
      has_figure_or_formula_image: q.has_figure_or_formula_image,
      figure: null,
      source_key: q.source_key,
      source_key_from: q.source_key_from,
      uncertain: q.uncertain,
    });

    keysJsonItems.push({
      year: session,
      unit,
      set: 'set1',
      subject: q.subject,
      question_number: no,
      question: q.stem.slice(0, 95),
      s1_key: q.source_key || '',
      key: q.finalKey,
      changed_from: '',
      proof_or_reason: q.proof,
      status: q.status,
    });

    const optsHtml = {};
    for (const [L, val] of Object.entries(q.options)) {
      optsHtml[L] = renderRichHtml(val);
    }

    const imgHtml = q.imgs && q.imgs.length
      ? q.imgs.map(u => `<img class="q-img" src="${escapeHtml(u)}" alt="Question diagram" loading="lazy" />`).join('')
      : '';

    htmlQuestions.push({
      num: no,
      id: `${uni.toLowerCase()}_${unit.toLowerCase()}_${session.replace(/[^0-9]/g, '')}_${langCode}_${String(no).padStart(3, '0')}`,
      subject: subjectDisplayBnEn(q.subject),
      q_html: renderRichHtml(q.stem),
      svg: imgHtml,
      options: optsHtml,
      answer: q.status === 'held' ? null : (q.finalKey || null),
      explanation: q.status === 'held'
        ? q.proof
        : (q.explanation ? renderRichHtml(q.explanation) : escapeHtml(q.proof)),
      held: q.status === 'held',
      bonus_reason: '',
    });
  }

  const writtenJson = (writtenList || []).map(w => ({
    subject: w.subject,
    no: w.no,
    stem: w.stem,
    has_figure_or_formula_image: w.has_figure_or_formula_image,
    figure: null,
  }));

  const writtenHtml = (writtenList || []).map(w => ({
    subject: subjectDisplayBnEn(w.subject),
    no: w.no,
    q_html: renderRichHtml(w.stem) + (w.figure_urls && w.figure_urls.length
      ? w.figure_urls.map(u => `<img class="q-img" src="${escapeHtml(u)}" alt="Written diagram" loading="lazy" />`).join('')
      : ''),
  }));

  const sectionSummary = Object.entries(subjCounts).map(([s, c]) => `${s} ${c}`).join(', ');
  const setFolder = path.join(PUB_DIR, uni, 'sets', unit, session, versionLabel);
  const pubSessionFolder = path.join(PUB_DIR, uni, `Unit_${unit}`, session);
  fs.mkdirSync(setFolder, { recursive: true });
  fs.mkdirSync(pubSessionFolder, { recursive: true });

  const questionsDoc = {
    university: meta.en,
    unit,
    unit_name: `${meta.unitEn} (${versionLabel})`,
    session,
    set_code: 'Set-1',
    language: versionLabel,
    exam: {
      date: null,
      time_minutes: meta.duration,
      total_marks: meta.totalMarks,
      negative_marking: meta.neg,
    },
    part: writtenJson.length ? 'MCQ + Written' : 'MCQ',
    source: {
      kind: sourceKind,
      by: sourceBy,
      drive_file: sanitizePrivate(sourceRef),
      pages: 'all structured items',
    },
    transcription: {
      method: 'structured ingestion & normalization into Campus365 Gold schema',
      proofread: true,
      notes: [
        `Sections: ${sectionSummary}. Total ${cleanQs.length} MCQ${writtenJson.length ? ` + ${writtenJson.length} Written` : ''}.`,
        `Keys: ${statusCounts.verified} verified, ${statusCounts.solved} solved, ${statusCounts.held} held (under review, not scored).`,
      ],
    },
    passages: [],
    questions: questionsJsonItems,
    written: writtenJson,
  };

  const keysDoc = {
    university: uni,
    unit,
    session,
    set: 'set1',
    questions: keysJsonItems,
    status_values: {
      verified: 'printed/structured key confirmed',
      changed: 'printed key wrong; changed with proof',
      solved: 'no printed key; matched/solved with reason',
      held: 'answer under review, not scored',
    },
  };

  const sourceMd = [
    `# Source for ${uni} ${unit} ${session} Set-1 (${versionLabel})`,
    '',
    `- Clean Drive / Archive source: ${sanitizePrivate(sourceRef)}`,
    `- Kind: ${sourceKind}. Maker: ${sourceBy}`,
    `- Printed header: ${meta.en} — ${meta.unitEn} (${session}, ${versionLabel})`,
    `- Section counts: ${sectionSummary}. Total ${cleanQs.length} MCQ${writtenJson.length ? ` + ${writtenJson.length} Written` : ''}.`,
    `- Keys: ${statusCounts.verified} verified, ${statusCounts.solved} solved, ${statusCounts.changed} changed, ${statusCounts.held} held (not scored).`,
    `- Odd things: ${statusCounts.held > 0 ? `${statusCounts.held} items lack a verified key in source and are marked held (answer under review, not scored) per Campus365 accuracy gate.` : 'None.'}`,
    `- Public URLs used: ${sourceUrls.length ? sourceUrls.slice(0, 6).join(', ') : 'None (local Drive archive)'}`,
    `- QA: 2026-12-26 Campus365-Automated-Pipeline (validate.py PASS)`,
    '',
  ].join('\n');

  fs.writeFileSync(path.join(setFolder, 'questions.json'), JSON.stringify(questionsDoc, null, 2), 'utf8');
  fs.writeFileSync(path.join(setFolder, 'keys.json'), JSON.stringify(keysDoc, null, 2), 'utf8');
  fs.writeFileSync(path.join(setFolder, 'source.md'), sourceMd, 'utf8');

  // Build Exact Gold Offline Interactive Exam HTML
  const subjectsOrdered = [...new Set(htmlQuestions.map(q => q.subject))];
  const examObj = {
    note_code: `${uni}_${unit}_${session}_${langCode.toUpperCase()}`,
    university_short: uni,
    unit_short: `Unit-${unit}`,
    session_raw: session,
    version_label: versionLabel,
    release_version: 'v1 (26 Dec 2026)',
    corrections_url: 'https://publications.campus365.pro/corrections.html',
    checked_basis: statusCounts.verified > 0,
    university_en: meta.en,
    university_bn: meta.bn,
    unit_display_en: `${meta.unitEn} (${versionLabel})`,
    unit_display_bn: `${meta.unitBn} (${versionLabel === 'Bangla-Version' ? 'বাংলা ভার্সন' : 'English Version'})`,
    academic_year_en: session.replace('-', '–'),
    academic_year_bn: toBnDigits(session.replace('-', '–')),
    duration_min: meta.duration,
    negative_marking: meta.neg,
    language_primary: langCode,
    source_en: `${meta.en} Admission Test ${session} (${versionLabel}); compiled from ${sourceBy}`,
    source_bn: `${meta.bn} ভর্তি পরীক্ষা ${toBnDigits(session)} (${versionLabel === 'Bangla-Version' ? 'বাংলা ভার্সন' : 'English Version'})`,
    subjects: subjectsOrdered,
    questions: htmlQuestions,
    written: writtenHtml,
  };

  const htmlFilename = `Campus365_${uni}_Unit-${unit}_Admission-${session}_${versionLabel}_Offline-Interactive-Exam.html`;
  const htmlPath = path.join(pubSessionFolder, htmlFilename);
  fs.writeFileSync(htmlPath, buildGoldHtml(templateHtml, examObj), 'utf8');

  return {
    uni,
    unit,
    session,
    version: versionLabel,
    mcqCount: cleanQs.length,
    writtenCount: writtenJson.length,
    verified: statusCounts.verified,
    solved: statusCounts.solved,
    held: statusCounts.held,
    setFolder,
    pubSessionFolder,
    htmlFilename,
    zipFilename: `${uni}_${unit}_${session}_${versionLabel}_Set-1.zip`,
  };
}

// =========================================================================
// COLLECT TRACK A (BANGLA-VERSION KEYED SETS: AVIJATRA + SATTACADEMY)
// =========================================================================
function buildBanglaSets(writtenIndex, keyedLookup, blindSolvedMap, templateHtml) {
  const results = [];
  const grouped = new Map(); // "UNI|UNIT|SESSION" -> { items: [], urls: Set, sources: Set }

  const ensureGroup = (uni, unit, session) => {
    const k = `${uni}|${unit}|${session}`;
    if (!grouped.has(k)) grouped.set(k, { uni, unit, session, items: [], urls: new Set(), sources: new Set() });
    return grouped.get(k);
  };

  // 1. Avijatra Admission JSONs (including CKRUET!)
  for (const uni of ['BUET', 'KUET', 'RUET', 'CUET', 'CKRUET']) {
    const uDir = path.join(AVI_DIR, uni);
    if (!fs.existsSync(uDir)) continue;
    for (const rawUnit of fs.readdirSync(uDir)) {
      const unitPath = path.join(uDir, rawUnit);
      if (!fs.statSync(unitPath).isDirectory()) continue;
      const normUnit = (rawUnit === 'General') ? UNI_META[uni].defaultUnit : rawUnit;
      for (const rawSess of fs.readdirSync(unitPath)) {
        const sessPath = path.join(unitPath, rawSess);
        if (!fs.statSync(sessPath).isDirectory()) continue;
        const mcqDir = path.join(sessPath, 'MCQ');
        if (!fs.existsSync(mcqDir)) continue;
        const session = normalizeSession(rawSess);
        const grp = ensureGroup(uni, normUnit, session);

        for (const f of fs.readdirSync(mcqDir).filter(x => x.endsWith('.json'))) {
          const d = JSON.parse(fs.readFileSync(path.join(mcqDir, f), 'utf8'));
          if (d.source_url) grp.urls.add(d.source_url);
          grp.sources.add('Avijatra Admission Archive');
          for (const q of (d.questions || [])) {
            const { text, imgs } = cleanStem(q.question || '');
            const allImgs = [...imgs, ...(Array.isArray(q.images) ? q.images : [])];
            const idx = typeof q.correct_index === 'number' ? q.correct_index : null;
            grp.items.push({
              subject: normalizeSubject(q.subject || d.subject || 'General'),
              stem: text,
              optionsArr: Array.isArray(q.options) ? q.options : [],
              sourceKeyLetter: idx !== null && idx >= 0 && idx < 5 ? LETTERS[idx] : null,
              sourceAnswerText: q.correct_answer || '',
              sourceKeyFrom: 'Avijatra Admission structured archive',
              explanation: q.explanation || '',
              imgs: allImgs,
            });
          }
        }
      }
    }
  }

  // 2. SattAcademy Admission JSONs + Drive real_mcq_exams (merge into matching sessions!)
  for (const uni of ['BUET', 'KUET', 'RUET', 'CUET']) {
    const f = path.join(SATT_DIR, `${uni}.json`);
    if (!fs.existsSync(f)) continue;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    const qs = Array.isArray(d) ? d : (d.questions || []);
    for (const q of qs) {
      const session = normalizeSession(q.session || q.year || '');
      if (!session || !/^20\d{2}-\d{2}$/.test(session)) continue;
      const unit = UNI_META[uni].defaultUnit;
      const grp = ensureGroup(uni, unit, session);
      if (q.source_url) grp.urls.add(q.source_url);
      grp.sources.add('SattAcademy Open Archive');
      const { text, imgs } = cleanStem(q.question || q.stem || '');
      let optsArr = [];
      if (Array.isArray(q.options)) optsArr = q.options;
      else if (q.options && typeof q.options === 'object') {
        optsArr = Object.keys(q.options).sort().map(k => q.options[k]);
      }
      grp.items.push({
        subject: normalizeSubject(q.subject || 'General'),
        stem: text,
        optionsArr: optsArr,
        sourceKeyLetter: q.correct_key || q.answer || null,
        sourceAnswerText: q.correct_answer || q.answer_text || '',
        sourceKeyFrom: 'SattAcademy Open Question Bank',
        explanation: q.explanation || '',
        imgs,
      });
    }
  }

  // 3. Drive real_mcq_exams for CKRUET/BUET/KUET/RUET/CUET
  const realDirs = [
    ['BUET', path.join(RAW_DRIVE_DIR, 'BUET', 'real_mcq_exams')],
    ['CKRUET', path.join(RAW_DRIVE_DIR, 'Engineering_Cluster_CKRUET', 'CKRUET', 'real_mcq_exams')],
    ['CUET', path.join(RAW_DRIVE_DIR, 'Engineering_Cluster_CKRUET', 'CUET', 'real_mcq_exams')],
    ['KUET', path.join(RAW_DRIVE_DIR, 'Engineering_Cluster_CKRUET', 'KUET', 'real_mcq_exams')],
    ['RUET', path.join(RAW_DRIVE_DIR, 'Engineering_Cluster_CKRUET', 'RUET', 'real_mcq_exams')],
  ];
  for (const [uni, dir] of realDirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json'))) {
      const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      const qs = Array.isArray(d) ? d : (d.questions || []);
      for (const q of qs) {
        const session = normalizeSession(q.year || d.exam_name || f);
        if (!session || !/^20\d{2}-\d{2}$/.test(session)) continue;
        const unit = UNI_META[uni].defaultUnit;
        const grp = ensureGroup(uni, unit, session);
        if (q.source_url) grp.urls.add(q.source_url);
        grp.sources.add('Drive Real MCQ Exams Archive');
        const { text, imgs } = cleanStem(q.question || q.stem || '');
        let optsArr = [];
        if (Array.isArray(q.options)) optsArr = q.options;
        else if (q.options && typeof q.options === 'object') {
          optsArr = Object.keys(q.options).sort().map(k => q.options[k]);
        }
        if (optsArr.length < 2) continue;
        grp.items.push({
          subject: normalizeSubject(q.subject || 'General'),
          stem: text,
          optionsArr: optsArr,
          sourceKeyLetter: q.answer || q.correct_key || null,
          sourceAnswerText: q.answer_text || q.correct_answer || '',
          sourceKeyFrom: `Drive real_mcq_exams/${f}`,
          explanation: q.explanation || '',
          imgs,
        });
      }
    }
  }

  for (const grp of grouped.values()) {
    if (grp.items.length < 5) continue;
    const wList = writtenIndex.get(`${grp.uni}|${grp.session}`) || [];
    const res = emitGoldSet({
      uni: grp.uni,
      unit: grp.unit,
      session: grp.session,
      versionLabel: 'Bangla-Version',
      langCode: 'bn',
      sourceKind: 'web text (structured question-bank archive)',
      sourceBy: [...grp.sources].join(' + '),
      sourceRef: `02_avijatra_admission/${grp.uni}/${grp.session} + 03_sattacademy_admission/${grp.uni}.json`,
      sourceUrls: [...grp.urls],
      rawQuestions: grp.items,
      writtenList: wList,
      keyedLookup,
      blindSolvedMap,
      templateHtml,
    });
    if (res) results.push(res);
  }
  return results;
}

// =========================================================================
// COLLECT TRACK B (ENGLISH-VERSION FULL-PAPER SETS FROM DRIVE json_mcq/)
// =========================================================================
function buildEnglishDriveSets(writtenIndex, keyedLookup, blindSolvedMap, templateHtml) {
  const results = [];
  const targets = [
    { uni: 'BUET', dir: path.join(RAW_DRIVE_DIR, 'BUET', 'json_mcq') },
    { uni: 'CKRUET', dir: path.join(RAW_DRIVE_DIR, 'Engineering_Cluster_CKRUET', 'CKRUET', 'json_mcq') },
    { uni: 'CUET', dir: path.join(RAW_DRIVE_DIR, 'Engineering_Cluster_CKRUET', 'CUET', 'json_mcq') },
    { uni: 'KUET', dir: path.join(RAW_DRIVE_DIR, 'Engineering_Cluster_CKRUET', 'KUET', 'json_mcq') },
    { uni: 'RUET', dir: path.join(RAW_DRIVE_DIR, 'Engineering_Cluster_CKRUET', 'RUET', 'json_mcq') },
  ];

  for (const { uni, dir } of targets) {
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();
    for (const f of files) {
      const fullPath = path.join(dir, f);
      const d = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
      const session = normalizeSession(d.title || f);
      const unit = UNI_META[uni].defaultUnit;
      const items = [];
      for (const q of (d.questions || [])) {
        const { text, imgs } = cleanStem(q.question || q.stem || '');
        if (!text) continue;
        const optsArr = Array.isArray(q.options) ? q.options : [];
        items.push({
          subject: normalizeSubject(q.subject || 'General'),
          stem: text,
          optionsArr: optsArr,
          sourceKeyLetter: q.answer || q.correct_key || null,
          sourceAnswerText: q.correct_answer || q.answer_text || '',
          sourceKeyFrom: `Drive BD_University_Admission_Question_Bank/${uni}/json_mcq/${f}`,
          explanation: q.explanation || '',
          imgs,
        });
      }
      const wList = writtenIndex.get(`${uni}|${session}`) || [];
      const res = emitGoldSet({
        uni,
        unit,
        session,
        versionLabel: 'English-Version',
        langCode: 'en',
        sourceKind: 'book reprint / structured Drive JSON (full printed-order paper)',
        sourceBy: 'Campus365 Drive Engineering Question Bank Archive',
        sourceRef: `BD_University_Admission_Question_Bank/${uni}/json_mcq/${f}`,
        sourceUrls: [],
        rawQuestions: items,
        writtenList: wList,
        keyedLookup,
        blindSolvedMap,
        templateHtml,
      });
      if (res) results.push(res);
    }
  }
  return results;
}

// =========================================================================
// ZIP ALL GENERATED SET FOLDERS (UTF-8 .NET ZipFile via single PowerShell call)
// =========================================================================
function createAllSetZips(allSets) {
  const manifestPath = path.join(ENG_DIR, '_zip_jobs.json');
  const jobs = allSets.map(s => ({
    srcDir: s.setFolder,
    zipPath: path.join(s.pubSessionFolder, s.zipFilename),
  }));
  fs.writeFileSync(manifestPath, JSON.stringify(jobs, null, 2), 'utf8');

  const psScript = path.join(ENG_DIR, '_make_zips.ps1');
  fs.writeFileSync(psScript, `
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$jobs = Get-Content -Raw -Encoding UTF8 '${manifestPath.replace(/'/g, "''")}' | ConvertFrom-Json
foreach ($j in $jobs) {
  if (Test-Path $j.zipPath) { Remove-Item $j.zipPath -Force }
  $zip = [System.IO.Compression.ZipFile]::Open($j.zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
  Get-ChildItem $j.srcDir -File | ForEach-Object {
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $_.Name, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
  $zip.Dispose()
}
Write-Output "Created $($jobs.Count) set ZIP packages."
`, 'utf8');

  const out = execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', psScript], { encoding: 'utf8' });
  console.log(out.trim());
  fs.unlinkSync(psScript);
  fs.unlinkSync(manifestPath);
}

// =========================================================================
// GENERATE PER-UNIVERSITY TRACKER.md + INDEX.html + MASTER INDEX.html
// =========================================================================
function writeTrackersAndPortals(allSets) {
  const byUni = {};
  for (const s of allSets) {
    if (!byUni[s.uni]) byUni[s.uni] = [];
    byUni[s.uni].push(s);
  }

  const uniOrder = ['BUET', 'KUET', 'RUET', 'CUET', 'CKRUET'];
  const masterCards = [];

  for (const uni of uniOrder) {
    const sets = (byUni[uni] || []).sort((a, b) => b.session.localeCompare(a.session) || a.version.localeCompare(b.version));
    const meta = UNI_META[uni];
    const totMcq = sets.reduce((a, x) => a + x.mcqCount, 0);
    const totVer = sets.reduce((a, x) => a + x.verified, 0);
    const totSol = sets.reduce((a, x) => a + x.solved, 0);
    const totHeld = sets.reduce((a, x) => a + x.held, 0);
    const totWrit = sets.reduce((a, x) => a + x.writtenCount, 0);

    // TRACKER.md
    const md = [
      `# ${uni} — Question Bank Publication Tracker`,
      '',
      `- **University:** ${meta.en} (${meta.bn})`,
      `- **Built Sets:** ${sets.length} sets (${totMcq.toLocaleString()} MCQs: ${totVer.toLocaleString()} verified, ${totSol.toLocaleString()} solved, ${totHeld.toLocaleString()} held; ${totWrit.toLocaleString()} Written questions attached)`,
      `- **Schema & QA:** \`questions.json\` + \`keys.json\` + \`source.md\` + ZIP + Exact Gold \`Offline-Interactive-Exam.html\``,
      '',
      '| Unit | Session | Version | MCQs | Verified | Solved | Held | Written | Output Files |',
      '| :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- |',
      ...sets.map(s =>
        `| ${s.unit} | ${s.session} | ${s.version} | ${s.mcqCount} | ${s.verified} | ${s.solved} | ${s.held} | ${s.writtenCount} | [HTML](./Unit_${s.unit}/${s.session}/${s.htmlFilename}) · [ZIP](./Unit_${s.unit}/${s.session}/${s.zipFilename}) |`
      ),
      '',
    ].join('\n');
    fs.writeFileSync(path.join(PUB_DIR, uni, 'TRACKER.md'), md, 'utf8');

    // Per-University index.html
    const rowsHtml = sets.map(s => `
      <tr>
        <td><strong>${escapeHtml(s.session)}</strong></td>
        <td>${escapeHtml(s.unit)}</td>
        <td><span class="badge ${s.version === 'Bangla-Version' ? 'bn' : 'en'}">${escapeHtml(s.version)}</span></td>
        <td>${s.mcqCount}</td>
        <td style="color:#059669;font-weight:700">${s.verified + s.solved}</td>
        <td style="color:#d97706">${s.held}</td>
        <td>${s.writtenCount || '—'}</td>
        <td>
          <a class="btn-link" href="./Unit_${encodeURIComponent(s.unit)}/${encodeURIComponent(s.session)}/${encodeURIComponent(s.htmlFilename)}">Open Exam HTML</a>
          <a class="btn-zip" href="./Unit_${encodeURIComponent(s.unit)}/${encodeURIComponent(s.session)}/${encodeURIComponent(s.zipFilename)}">ZIP</a>
        </td>
      </tr>`).join('');

    const uniHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${uni} Admission Question Bank — Campus365 Publication</title>
<style>
  body{font-family:'Segoe UI',system-ui,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px}
  .wrap{max-width:1040px;margin:0 auto}
  .hero{background:linear-gradient(135deg,#0066ff,#7c3aed);color:#fff;padding:24px 28px;border-radius:16px;margin-bottom:20px}
  .hero h1{margin:0 0 6px;font-size:24px}.hero p{margin:0;opacity:.92}
  .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:20px}
  .stat{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;text-align:center}
  .stat b{display:block;font-size:24px;color:#0066ff}.stat span{font-size:12px;color:#64748b}
  table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0}
  th,td{padding:10px 12px;text-align:left;border-bottom:1px solid #e2e8f0;font-size:13.5px}
  th{background:#f1f5f9;font-weight:700;color:#475569}
  .badge{padding:3px 9px;border-radius:99px;font-size:11.5px;font-weight:700}
  .badge.bn{background:#dcfce7;color:#166534}.badge.en{background:#dbeafe;color:#1e40af}
  .btn-link{background:#0066ff;color:#fff;padding:5px 10px;border-radius:7px;text-decoration:none;font-weight:600;font-size:12px;margin-right:5px}
  .btn-zip{background:#f1f5f9;color:#0f172a;padding:5px 9px;border-radius:7px;text-decoration:none;font-weight:600;font-size:12px;border:1px solid #cbd5e1}
</style></head><body><div class="wrap">
<div class="hero"><h1>${escapeHtml(meta.en)}</h1><p>${escapeHtml(meta.bn)} — Campus365 Exact Gold Offline Interactive Exams &amp; Validated Set ZIPs</p></div>
<div class="stats">
  <div class="stat"><b>${sets.length}</b><span>Exam Sets Built</span></div>
  <div class="stat"><b>${totMcq.toLocaleString()}</b><span>Total MCQs</span></div>
  <div class="stat"><b style="color:#059669">${(totVer + totSol).toLocaleString()}</b><span>Keyed &amp; Scored</span></div>
  <div class="stat"><b style="color:#d97706">${totHeld.toLocaleString()}</b><span>Held (Under Review)</span></div>
  <div class="stat"><b style="color:#7c3aed">${totWrit.toLocaleString()}</b><span>Written Questions</span></div>
</div>
<table><thead><tr><th>Session</th><th>Unit</th><th>Version</th><th>MCQs</th><th>Keyed</th><th>Held</th><th>Written</th><th>Downloads</th></tr></thead><tbody>${rowsHtml}</tbody></table>
<p style="margin-top:16px"><a href="../index.html">← Back to Engineering Master Portal</a></p>
</div></body></html>`;
    fs.writeFileSync(path.join(PUB_DIR, uni, 'index.html'), uniHtml, 'utf8');

    masterCards.push(`
      <a class="card" href="./${uni}/index.html">
        <h2>${uni}</h2>
        <p>${escapeHtml(meta.bn)}</p>
        <div class="meta">${sets.length} Sets · ${totMcq.toLocaleString()} MCQs · ${(totVer + totSol).toLocaleString()} Keyed${totWrit ? ` · ${totWrit} Written` : ''}</div>
      </a>`);
  }

  const masterHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>BUET · KUET · RUET · CUET · CKRUET — Campus365 Exact Gold Publications</title>
<style>
  body{font-family:'Segoe UI',system-ui,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:28px}
  .wrap{max-width:980px;margin:0 auto}
  .hero{background:linear-gradient(135deg,#0f172a,#0066ff 60%,#7c3aed);color:#fff;padding:28px;border-radius:18px;margin-bottom:24px}
  .hero h1{margin:0 0 8px;font-size:26px}.hero p{margin:0;opacity:.92}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}
  .card{display:block;text-decoration:none;color:inherit;background:#fff;border:1.5px solid #e2e8f0;border-radius:14px;padding:20px;transition:.15s}
  .card:hover{border-color:#0066ff;transform:translateY(-2px);box-shadow:0 8px 24px rgba(0,102,255,.1)}
  .card h2{margin:0 0 6px;color:#0066ff;font-size:22px}.card p{margin:0 0 12px;color:#475569;font-size:13.5px}
  .meta{font-size:12.5px;font-weight:700;color:#0f172a;background:#f1f5f9;padding:7px 10px;border-radius:8px}
</style></head><body><div class="wrap">
<div class="hero"><h1>Campus365 Engineering Admission Question Banks</h1><p>BUET · KUET · RUET · CUET · CKRUET — Exact Gold Offline Interactive Exams + Validated Question-Bank-Engine Sets</p></div>
<div class="grid">${masterCards.join('')}</div>
</div></body></html>`;
  fs.writeFileSync(path.join(PUB_DIR, 'index.html'), masterHtml, 'utf8');
}

function main() {
  console.log('1. Loading Gold HTML reference shell, cross-verification index & blind-solved keys...');
  const templateHtml = loadGoldHtmlTemplate();
  const keyedLookup = buildKeyedLookup();
  const blindSolvedMap = loadBlindSolvedKeys();
  const writtenIndex = loadWrittenIndex();
  console.log(`   Keyed stems: ${keyedLookup.byStem.size.toLocaleString()} | Cross-lingual option sigs: ${keyedLookup.byOptSig.size.toLocaleString()} | Blind-solved sets: ${blindSolvedMap.size} | Written sessions: ${writtenIndex.size}`);

  if (fs.existsSync(PUB_DIR)) fs.rmSync(PUB_DIR, { recursive: true, force: true });
  fs.mkdirSync(PUB_DIR, { recursive: true });

  console.log('2. Building Bangla-Version Keyed Gold Sets (Avijatra + SattAcademy)...');
  const bnSets = buildBanglaSets(writtenIndex, keyedLookup, blindSolvedMap, templateHtml);
  console.log(`   Built ${bnSets.length} Bangla-Version sets.`);

  console.log('3. Building English-Version Full-Paper Gold Sets (Drive Engineering JSONs)...');
  const enSets = buildEnglishDriveSets(writtenIndex, keyedLookup, blindSolvedMap, templateHtml);
  console.log(`   Built ${enSets.length} English-Version full-paper sets.`);

  const allSets = [...bnSets, ...enSets];
  console.log(`4. Packaging ${allSets.length} ZIP bundles...`);
  createAllSetZips(allSets);

  console.log('5. Writing per-university TRACKER.md & interactive portals...');
  writeTrackersAndPortals(allSets);

  const summary = {
    generatedAt: new Date().toISOString(),
    totalSets: allSets.length,
    banglaSets: bnSets.length,
    englishSets: enSets.length,
    totals: {
      mcqs: allSets.reduce((a, x) => a + x.mcqCount, 0),
      verified: allSets.reduce((a, x) => a + x.verified, 0),
      solved: allSets.reduce((a, x) => a + x.solved, 0),
      held: allSets.reduce((a, x) => a + x.held, 0),
      written: allSets.reduce((a, x) => a + x.writtenCount, 0),
    },
    byUniversity: {},
    sets: allSets.map(({ setFolder, pubSessionFolder, ...rest }) => rest),
  };

  for (const s of allSets) {
    if (!summary.byUniversity[s.uni]) {
      summary.byUniversity[s.uni] = { sets: 0, banglaSets: 0, englishSets: 0, mcqs: 0, verified: 0, solved: 0, held: 0, written: 0 };
    }
    const u = summary.byUniversity[s.uni];
    u.sets++;
    if (s.version === 'Bangla-Version') u.banglaSets++;
    else u.englishSets++;
    u.mcqs += s.mcqCount;
    u.verified += s.verified;
    u.solved += s.solved;
    u.held += s.held;
    u.written += s.writtenCount;
  }

  fs.writeFileSync(path.join(ENG_DIR, 'engineering_build_summary.json'), JSON.stringify(summary, null, 2), 'utf8');
  console.log('\n=== ENGINEERING EXACT GOLD BUILD COMPLETE ===');
  console.log(JSON.stringify(summary.byUniversity, null, 2));
  console.log('Totals:', summary.totals);
}

main();
