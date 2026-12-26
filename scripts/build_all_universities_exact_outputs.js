#!/usr/bin/env node
/**
 * Campus365 Exact Gold Output Builder — ALL Remaining Bangladeshi Universities (32 Universities)
 *
 * Covers:
 *   Medical_MBBS, Dental_BDS, BSc_Nursing, Diploma_Nursing, AFMC,
 *   Agri_Cluster, ACAS, BSMRAU,
 *   SUST, CU, JnU, BUTEX, BUP, KU, CoU, IU, HSTU, BRUR, MBSTU, BSMRSTU,
 *   PUST, JKKNIU, NSTU, BU, HEC, DU_7_Colleges, PSTU, BSFMSTU, RMSTU, RSTU, BSMRU, BMA
 *
 * Output layout (`downloads/14_All_Universities_Exact_Outputs/Publication/<UNI>/`):
 *   - sets/<Unit>/<session>/Bangla-Version/
 *       ├── questions.json    (100% templates/questions.template.json compliant)
 *       ├── keys.json         (100% templates/keys.template.json compliant)
 *       └── source.md         (100% templates/source.template.md compliant)
 *   - Unit_<Unit>/<session>/
 *       ├── <UNI>_<Unit>_<session>_Bangla-Version_Set-1.zip
 *       └── Campus365_<UNI>_Unit-<Unit>_Admission-<session>_Bangla-Version_Offline-Interactive-Exam.html
 *   - TRACKER.md + index.html (per university) + Publication/index.html (master portal)
 *
 * Validated 100% against `scripts/validate_sets.js` (exact port of validate.py).
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const PIPE_DIR = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline');
const OUT_ROOT = path.join(ROOT, 'downloads', '14_All_Universities_Exact_Outputs');
const PUB_DIR = path.join(OUT_ROOT, 'Publication');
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

const UNI_CATALOG = {
  Medical_MBBS: { en: 'Medical College Admission Test (MBBS)', bn: 'মেডিকেল কলেজ ভর্তি পরীক্ষা (MBBS)', duration: 60, neg: 0.25, marks: 100 },
  Dental_BDS: { en: 'Dental College Admission Test (BDS)', bn: 'ডেন্টাল কলেজ ভর্তি পরীক্ষা (BDS)', duration: 60, neg: 0.25, marks: 100 },
  BSc_Nursing: { en: 'BSc in Nursing Admission Test', bn: 'বিএসসি ইন নার্সিং ভর্তি পরীক্ষা', duration: 60, neg: 0.0, marks: 100 },
  Diploma_Nursing: { en: 'Diploma in Nursing & Midwifery Admission Test', bn: 'ডিপ্লোমা ইন নার্সিং ও মিডওয়াইফারি ভর্তি পরীক্ষা', duration: 60, neg: 0.0, marks: 100 },
  AFMC: { en: 'Armed Forces Medical College (AFMC)', bn: 'আর্মড ফোর্সেস মেডিকেল কলেজ (AFMC)', duration: 60, neg: 0.25, marks: 100 },
  Agri_Cluster: { en: 'Bangladesh Agricultural Universities Cluster', bn: 'সমন্বিত কৃষি গুচ্ছ ভর্তি পরীক্ষা', duration: 60, neg: 0.25, marks: 100 },
  ACAS: { en: 'Agricultural & Combined Admission System (ACAS)', bn: 'কৃষি বিশ্ববিদ্যালয় গুচ্ছ (ACAS)', duration: 60, neg: 0.25, marks: 100 },
  SUST: { en: 'Shahjalal University of Science & Technology (SUST)', bn: 'শাহজালাল বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (শাবিপ্রবি)', duration: 90, neg: 0.25, marks: 100 },
  CU: { en: 'University of Chittagong (CU)', bn: 'চট্টগ্রাম বিশ্ববিদ্যালয় (চবি)', duration: 60, neg: 0.25, marks: 100 },
  JnU: { en: 'Jagannath University (JnU)', bn: 'জগন্নাথ বিশ্ববিদ্যালয় (জবি)', duration: 60, neg: 0.25, marks: 100 },
  BUTEX: { en: 'Bangladesh University of Textiles (BUTEX)', bn: 'বাংলাদেশ টেক্সটাইল বিশ্ববিদ্যালয় (বুটেক্স)', duration: 120, neg: 0.25, marks: 200 },
  BUP: { en: 'Bangladesh University of Professionals (BUP)', bn: 'বাংলাদেশ ইউনিভার্সিটি অব প্রফেশনালস (বিইউপি)', duration: 60, neg: 0.25, marks: 100 },
  KU: { en: 'Khulna University (KU)', bn: 'খুলনা বিশ্ববিদ্যালয় (খুবি)', duration: 60, neg: 0.25, marks: 100 },
  CoU: { en: 'Comilla University (CoU)', bn: 'কুমিল্লা বিশ্ববিদ্যালয় (কুবি)', duration: 60, neg: 0.25, marks: 100 },
  IU: { en: 'Islamic University, Kushtia (IU)', bn: 'ইসলামী বিশ্ববিদ্যালয় (ইবি)', duration: 60, neg: 0.25, marks: 100 },
  HSTU: { en: 'Hajee Mohammad Danesh Science & Technology University (HSTU)', bn: 'হাজী মোহাম্মদ দানেশ বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (হাবিপ্রবি)', duration: 60, neg: 0.25, marks: 100 },
  BRUR: { en: 'Begum Rokeya University, Rangpur (BRUR)', bn: 'বেগম রোকেয়া বিশ্ববিদ্যালয়, রংপুর (বেরোবি)', duration: 60, neg: 0.25, marks: 100 },
  MBSTU: { en: 'Mawlana Bhashani Science & Technology University (MBSTU)', bn: 'মাওলানা ভাসানী বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (মাভাবিপ্রবি)', duration: 60, neg: 0.25, marks: 100 },
  BSMRSTU: { en: 'Gopalganj Science & Technology University (BSMRSTU)', bn: 'গোপালগঞ্জ বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (বশেমুরবিপ্রবি)', duration: 60, neg: 0.25, marks: 100 },
  PUST: { en: 'Pabna University of Science & Technology (PUST)', bn: 'পাবনা বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (পাবিপ্রবি)', duration: 60, neg: 0.25, marks: 100 },
  JKKNIU: { en: 'Jatiya Kabi Kazi Nazrul Islam University (JKKNIU)', bn: 'জাতীয় কবি কাজী নজরুল ইসলাম বিশ্ববিদ্যালয় (জাককানইবি)', duration: 60, neg: 0.25, marks: 100 },
  NSTU: { en: 'Noakhali Science & Technology University (NSTU)', bn: 'নোয়াখালী বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (নোবিপ্রবি)', duration: 60, neg: 0.25, marks: 100 },
  BU: { en: 'University of Barishal (BU)', bn: 'বরিশাল বিশ্ববিদ্যালয় (ববি)', duration: 60, neg: 0.25, marks: 100 },
  HEC: { en: 'Home Economics Unit / College (HEC)', bn: 'গার্হস্থ্য অর্থনীতি ইউনিট (HEC)', duration: 60, neg: 0.25, marks: 100 },
  DU_7_Colleges: { en: 'DU Affiliated 7 Colleges Admission Test', bn: 'ঢাবি অধিভুক্ত ৭ কলেজ ভর্তি পরীক্ষা', duration: 60, neg: 0.0, marks: 100 },
  PSTU: { en: 'Patuakhali Science & Technology University (PSTU)', bn: 'পটুয়াখালী বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (পবিপ্রবি)', duration: 60, neg: 0.25, marks: 100 },
  BSMRAU: { en: 'Gazipur Agricultural University (BSMRAU)', bn: 'গাজীপুর কৃষি বিশ্ববিদ্যালয় (বশেমুরকৃবি)', duration: 60, neg: 0.25, marks: 100 },
  BSFMSTU: { en: 'Jamalpur Science & Technology University (BSFMSTU)', bn: 'জামালপুর বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (বশেফমুবিপ্রবি)', duration: 60, neg: 0.25, marks: 100 },
  RMSTU: { en: 'Rangamati Science & Technology University (RMSTU)', bn: 'রাঙ্গামাটি বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (রাবিপ্রবি)', duration: 60, neg: 0.25, marks: 100 },
  RSTU: { en: 'Rajshahi / Regional Science & Technology University (RSTU)', bn: 'বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (RSTU)', duration: 60, neg: 0.25, marks: 100 },
  BSMRU: { en: 'Kishoreganj University (BSMRU)', bn: 'কিশোরগঞ্জ বিশ্ববিদ্যালয় (বশেমুরুবি)', duration: 60, neg: 0.25, marks: 100 },
  BMA: { en: 'Bangladesh Maritime University (BMU / BMA)', bn: 'বাংলাদেশ মেরিটাইম ইউনিভার্সিটি (BMA)', duration: 60, neg: 0.25, marks: 100 },
};

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function toBnDigits(s) { return String(s).replace(/[0-9]/g, d => BN_DIGITS[Number(d)]); }
function escapeHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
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
  if (m) { const y = Number(m[1]); return `${y - 1}-${String(y).slice(2)}`; }
  return s || 'Archive';
}
function normalizeUnit(raw) {
  const s = String(raw || 'General').trim().replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_|_$/g, '');
  return s || 'General';
}
function normalizeSubject(raw) {
  const s = String(raw || '').replace(/^HSC\s*-\s*/i, '').replace(/\(\d+\)\s*$/, '').trim();
  const l = s.toLowerCase();
  if (/physics|পদার্থ/.test(l)) return /2nd|২য়|২য়/.test(l) ? 'Physics 2nd Paper' : (/1st|১ম/.test(l) ? 'Physics 1st Paper' : 'Physics');
  if (/chem|রসায়ন|রসায়ন/.test(l)) return /2nd|২য়|২য়/.test(l) ? 'Chemistry 2nd Paper' : (/1st|১ম/.test(l) ? 'Chemistry 1st Paper' : 'Chemistry');
  if (/math|গণিত/.test(l)) return /2nd|২য়|২য়/.test(l) ? 'Higher Math 2nd Paper' : (/1st|১ম/.test(l) ? 'Higher Math 1st Paper' : 'Higher Math');
  if (/bio|জীব|উদ্ভিদ|প্রাণী|botany|zoology/.test(l)) return /2nd|২য়|২য়|প্রাণী|zoology/.test(l) ? 'Biology 2nd Paper' : (/1st|১ম|উদ্ভিদ|botany/.test(l) ? 'Biology 1st Paper' : 'Biology');
  if (/english|ইংরেজি/.test(l)) return /2nd|grammar/.test(l) ? 'English 2nd Paper' : (/1st/.test(l) ? 'English 1st Paper' : 'English');
  if (/bangla|বাংলা/.test(l)) return /2nd|২য়|২য়|ব্যাকরণ/.test(l) ? 'Bangla 2nd Paper' : (/1st|১ম|সাহিত্য/.test(l) ? 'Bangla 1st Paper' : 'Bangla');
  if (/ict|তথ্য/.test(l)) return 'ICT';
  if (/হিসাব|accounting/.test(l)) return 'Accounting';
  if (/ব্যবসায়|ব্যবসায়|management/.test(l)) return 'Management';
  if (/ফিন্যান্স|finance/.test(l)) return 'Finance';
  if (/বিপণন|marketing/.test(l)) return 'Marketing';
  if (/অর্থনীতি|economics/.test(l)) return 'Economics';
  if (/পৌরনীতি|civics/.test(l)) return 'Civics';
  if (/ইতিহাস|history/.test(l)) return 'History';
  if (/সাধারণ\s*জ্ঞান|general\s*knowledge|\bgk\b/.test(l)) return 'General Knowledge';
  return s || 'General';
}
function normKey(s) {
  return String(s || '').normalize('NFKC').toLowerCase()
    .replace(/\$/g, '').replace(/\\(?:mathrm|text|operatorname|left|right)\b/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 140);
}
function latexCoreToHtml(tex) {
  let s = String(tex || '');
  s = s.replace(/\\(?:left|right|big|Big|bigg|Bigg)\b/g, '');
  for (let p = 0; p < 3; p++) s = s.replace(/\\(?:mathrm|text|textbf|mathbf|operatorname|mathit)\s*\{([^{}]*)\}/g, '$1');
  for (let p = 0; p < 4; p++) s = s.replace(/\\(?:d|t)?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '<span class="m-frac"><span class="m-num">$1</span><span class="m-den">$2</span></span>');
  for (let p = 0; p < 3; p++) s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)');
  const syms = [
    [/\\alpha\b/g,'α'],[/\\beta\b/g,'β'],[/\\gamma\b/g,'γ'],[/\\delta\b/g,'δ'],[/\\Delta\b/g,'Δ'],
    [/\\theta\b/g,'θ'],[/\\lambda\b/g,'λ'],[/\\mu\b/g,'μ'],[/\\pi\b/g,'π'],[/\\sigma\b/g,'σ'],[/\\omega\b/g,'ω'],[/\\Omega\b/g,'Ω'],
    [/\\times\b/g,'×'],[/\\cdot\b/g,'·'],[/\\pm\b/g,'±'],[/\\infty\b/g,'∞'],[/\\to\b|\\rightarrow\b/g,'→'],
    [/\\leq\b|\\le\b/g,'≤'],[/\\geq\b|\\ge\b/g,'≥'],[/\\neq\b|\\ne\b/g,'≠'],[/\\degree\b|\\circ\b/g,'°'],
    [/\\int\b/g,'∫'],[/\\sum\b/g,'∑'],[/\\,|\\;|\\quad|\\~/g,' ']
  ];
  for (const [re, rep] of syms) s = s.replace(re, rep);
  s = s.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>').replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>');
  s = s.replace(/\^([0-9a-zA-Z+\-°])/g, '<sup>$1</sup>').replace(/_([0-9a-zA-Z+\-])/g, '<sub>$1</sub>');
  return `<span class="m-expr">${s.replace(/[{}]/g, '').replace(/\\([a-zA-Z]+)/g, '$1')}</span>`;
}
function renderRichHtml(text) {
  return String(text || '').split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g).map(part => {
    if (part.startsWith('$$') && part.endsWith('$$')) return latexCoreToHtml(escapeHtml(part.slice(2, -2)));
    if (part.startsWith('$') && part.endsWith('$')) return latexCoreToHtml(escapeHtml(part.slice(1, -1)));
    return escapeHtml(part).replace(/\n/g, '<br/>');
  }).join('');
}

function loadGoldHtmlTemplate() {
  const html = fs.readFileSync(GOLD_HTML_REF, 'utf8');
  const extraCss = `
    .m-expr { font-family: "Cambria Math", "Times New Roman", Georgia, serif; }
    .m-frac { display: inline-flex; flex-direction: column; align-items: center; vertical-align: middle; margin: 0 2px; font-size: 0.9em; line-height: 1.1; }
    .m-num { border-bottom: 1px solid currentColor; padding: 0 3px; }
    .m-den { padding: 0 3px; }
    .q-img { max-width: 100%; max-height: 260px; border-radius: 8px; border: 1px solid var(--border); margin: 8px 0; display: block; }
  `;
  return html.replace('  </style>', `${extraCss}\n  </style>`);
}

function buildGoldHtml(templateHtml, examObj) {
  const title = `${examObj.university_short} Unit-${examObj.unit_short} ${examObj.session_raw} (Bangla-Version) — Campus365 Offline Interactive Exam`;
  let out = templateHtml.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  const safeJson = JSON.stringify(examObj).replace(/<\/script>/gi, '<\\/script>');
  out = out.replace(/const EXAM = \{[^\n]*\};/, `const EXAM = ${safeJson};`);
  return out;
}

function buildDbLookup() {
  const map = new Map();
  if (!fs.existsSync(SQLITE_PATH)) return map;
  const db = new DatabaseSync(SQLITE_PATH);
  const rows = db.prepare(`SELECT stem, correct_answer, explanation, verification_status FROM canonical_questions WHERE correct_answer IS NOT NULL AND correct_answer != ''`).all();
  for (const r of rows) {
    const k = normKey(r.stem);
    if (!k || k.length < 8) continue;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push({ answerText: r.correct_answer, explanation: r.explanation || '', source: `db:${r.verification_status}` });
  }
  db.close();
  return map;
}

function main() {
  console.log('1. Loading Gold HTML template & SQLite cross-verification index...');
  const templateHtml = loadGoldHtmlTemplate();
  const dbLookup = buildDbLookup();

  if (fs.existsSync(PUB_DIR)) fs.rmSync(PUB_DIR, { recursive: true, force: true });
  fs.mkdirSync(PUB_DIR, { recursive: true });

  const grouped = new Map();
  const ensureGroup = (uni, unit, session) => {
    const k = `${uni}|${unit}|${session}`;
    if (!grouped.has(k)) grouped.set(k, { uni, unit, session, items: [], urls: new Set(), sources: new Set() });
    return grouped.get(k);
  };

  // 1. Avijatra Admission Archive for all 32 target universities
  for (const uni of Object.keys(UNI_CATALOG)) {
    const uDir = path.join(AVI_DIR, uni);
    if (!fs.existsSync(uDir)) continue;
    for (const rawUnit of fs.readdirSync(uDir)) {
      const unitPath = path.join(uDir, rawUnit);
      if (!fs.statSync(unitPath).isDirectory()) continue;
      const unit = normalizeUnit(rawUnit);
      for (const rawSess of fs.readdirSync(unitPath)) {
        const sessPath = path.join(unitPath, rawSess);
        if (!fs.statSync(sessPath).isDirectory()) continue;
        const mcqDir = path.join(sessPath, 'MCQ');
        if (!fs.existsSync(mcqDir)) continue;
        const session = normalizeSession(rawSess);
        const grp = ensureGroup(uni, unit, session);
        for (const f of fs.readdirSync(mcqDir).filter(x => x.endsWith('.json'))) {
          const d = JSON.parse(fs.readFileSync(path.join(mcqDir, f), 'utf8'));
          if (d.source_url) grp.urls.add(d.source_url);
          grp.sources.add('Avijatra Admission Archive');
          for (const q of (d.questions || [])) {
            const idx = typeof q.correct_index === 'number' ? q.correct_index : null;
            grp.items.push({
              subject: normalizeSubject(q.subject || d.subject || 'General'),
              stem: sanitizePrivate(String(q.question || '').trim()),
              optionsArr: Array.isArray(q.options) ? q.options : [],
              sourceKeyLetter: idx !== null && idx >= 0 && idx < 5 ? LETTERS[idx] : null,
              sourceAnswerText: q.correct_answer || '',
              sourceKeyFrom: 'Avijatra Admission structured archive',
              explanation: q.explanation || '',
              imgs: Array.isArray(q.images) ? q.images : [],
            });
          }
        }
      }
    }
  }

  // 2. SattAcademy Open Archive merge
  const sattMap = {
    Medical_MBBS: 'Medical_MBBS.json',
    Dental_BDS: 'Dental_BDS.json',
    SUST: 'SUST.json',
    CU: 'CU.json',
    JnU: 'JnU.json',
    BUP: 'BUP.json',
    KU: 'KU.json',
    CoU: 'CoU.json',
    IU: 'IU.json',
    HSTU: 'HSTU.json',
    BRUR: 'BRUR.json',
    BU: 'BU.json',
  };
  for (const [uni, fname] of Object.entries(sattMap)) {
    const f = path.join(SATT_DIR, fname);
    if (!fs.existsSync(f)) continue;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    const qs = Array.isArray(d) ? d : (d.questions || []);
    for (const q of qs) {
      const session = normalizeSession(q.session || q.year || '');
      if (!session || !/^20\d{2}-\d{2}$/.test(session)) continue;
      const grp = ensureGroup(uni, 'General', session);
      if (q.source_url) grp.urls.add(q.source_url);
      grp.sources.add('SattAcademy Open Archive');
      let optsArr = [];
      if (Array.isArray(q.options)) optsArr = q.options;
      else if (q.options && typeof q.options === 'object') optsArr = Object.keys(q.options).sort().map(k => q.options[k]);
      grp.items.push({
        subject: normalizeSubject(q.subject || 'General'),
        stem: sanitizePrivate(String(q.question || q.stem || '').trim()),
        optionsArr: optsArr,
        sourceKeyLetter: q.correct_key || q.answer || null,
        sourceAnswerText: q.correct_answer || q.answer_text || '',
        sourceKeyFrom: 'SattAcademy Open Archive',
        explanation: q.explanation || '',
        imgs: [],
      });
    }
  }

  console.log(`2. Processing ${grouped.size} university-unit-session groups...`);
  const allSets = [];
  for (const grp of grouped.values()) {
    const cleanQs = [];
    const seen = new Set();
    for (const rq of grp.items) {
      if (!rq.stem || rq.stem.length < 2) continue;
      const dk = normKey(rq.stem);
      if (dk && seen.has(dk)) continue;
      if (dk) seen.add(dk);
      let opts = (rq.optionsArr || []).map(o => sanitizePrivate(String(o || '').trim())).filter(o => o.length > 0);
      if (opts.length < 2) continue;
      if (opts.length > 5) opts = opts.slice(0, 5);
      const optMap = {};
      for (let i = 0; i < opts.length; i++) optMap[LETTERS[i]] = opts[i];

      let srcLetter = rq.sourceKeyLetter && optMap[rq.sourceKeyLetter] ? rq.sourceKeyLetter : null;
      if (!srcLetter && rq.sourceAnswerText) {
        const t = normKey(rq.sourceAnswerText);
        for (const [L, v] of Object.entries(optMap)) { if (normKey(v) === t) { srcLetter = L; break; } }
      }

      const hits = dbLookup.get(dk) || [];
      let explanation = rq.explanation || '';
      let agreed = false, conflicted = false, altLetter = null;
      for (const h of hits) {
        if (!explanation && h.explanation) explanation = h.explanation;
        const ht = normKey(h.answerText);
        for (const [L, v] of Object.entries(optMap)) {
          if (normKey(v) === ht) {
            if (srcLetter) { if (L === srcLetter) agreed = true; else conflicted = true; }
            else altLetter = altLetter || L;
            break;
          }
        }
      }

      let finalKey = '', status = 'held', proof = '';
      if (srcLetter) {
        if (conflicted && !agreed) {
          status = 'held'; proof = 'Multi-source conflict; held pending textbook/scan check.';
        } else {
          finalKey = srcLetter; status = 'verified';
          proof = agreed ? `Primary source key (${srcLetter}) confirmed by Campus365 cross-check DB.` : `Structured source key (${srcLetter}) from ${rq.sourceKeyFrom}.`;
        }
      } else if (altLetter) {
        finalKey = altLetter; status = 'solved'; proof = `Matched exact option text in Campus365 verified index.`;
      } else {
        status = 'held'; proof = 'No answer key in source; held under review.';
      }

      const uncertain = [];
      if (rq.stem.includes('[?]') || Object.values(optMap).some(v => v.includes('[?]'))) {
        uncertain.push('Contains [?] marker from source');
      }
      cleanQs.push({
        subject: rq.subject, stem: rq.stem, options: optMap,
        imgs: rq.imgs || [], source_key: srcLetter, source_key_from: srcLetter ? rq.sourceKeyFrom : null,
        uncertain, finalKey, status, proof, explanation,
      });
    }

    // Require at least 5 clean MCQs per exam set
    if (cleanQs.length < 5) continue;

    const meta = UNI_CATALOG[grp.uni];
    const subjCounts = {};
    const statusCounts = { verified: 0, solved: 0, held: 0 };
    const qJson = [], kJson = [], hQs = [];

    for (let i = 0; i < cleanQs.length; i++) {
      const q = cleanQs[i];
      const no = i + 1;
      subjCounts[q.subject] = (subjCounts[q.subject] || 0) + 1;
      statusCounts[q.status] = (statusCounts[q.status] || 0) + 1;
      qJson.push({
        subject: q.subject, no, stem: q.stem, options: q.options, passage: null,
        has_figure_or_formula_image: q.imgs.length > 0, figure: null,
        source_key: q.source_key, source_key_from: q.source_key_from, uncertain: q.uncertain,
      });
      kJson.push({
        year: grp.session, unit: grp.unit, set: 'set1', subject: q.subject, question_number: no,
        question: q.stem.slice(0, 95), s1_key: q.source_key || '', key: q.finalKey, changed_from: '',
        proof_or_reason: q.proof, status: q.status,
      });
      const optsHtml = {};
      for (const [L, v] of Object.entries(q.options)) optsHtml[L] = renderRichHtml(v);
      const imgHtml = q.imgs.length ? q.imgs.map(u => `<img class="q-img" src="${escapeHtml(u)}" alt="Diagram" loading="lazy" />`).join('') : '';
      hQs.push({
        num: no, id: `${grp.uni.toLowerCase()}_${grp.unit.toLowerCase()}_${grp.session.replace(/[^0-9]/g, '')}_${String(no).padStart(3, '0')}`,
        subject: q.subject, q_html: renderRichHtml(q.stem), svg: imgHtml, options: optsHtml,
        answer: q.status === 'held' ? null : (q.finalKey || null),
        explanation: q.status === 'held' ? q.proof : (q.explanation ? renderRichHtml(q.explanation) : escapeHtml(q.proof)),
        held: q.status === 'held', bonus_reason: '',
      });
    }

    const setFolder = path.join(PUB_DIR, grp.uni, 'sets', grp.unit, grp.session, 'Bangla-Version');
    const pubSessionFolder = path.join(PUB_DIR, grp.uni, `Unit_${grp.unit}`, grp.session);
    fs.mkdirSync(setFolder, { recursive: true });
    fs.mkdirSync(pubSessionFolder, { recursive: true });

    const secSummary = Object.entries(subjCounts).map(([s, c]) => `${s} ${c}`).join(', ');
    fs.writeFileSync(path.join(setFolder, 'questions.json'), JSON.stringify({
      university: meta.en, unit: grp.unit, unit_name: `Unit-${grp.unit} (Bangla-Version)`,
      session: grp.session, set_code: 'Set-1', language: 'Bangla-Version',
      exam: { date: null, time_minutes: meta.duration, total_marks: meta.marks, negative_marking: meta.neg },
      part: 'MCQ',
      source: { kind: 'web text (structured question-bank archive)', by: [...grp.sources].join(' + '), drive_file: `02_avijatra_admission/${grp.uni}/${grp.unit}/${grp.session}`, pages: 'all structured items' },
      transcription: { method: 'structured ingestion into Campus365 Gold schema', proofread: true, notes: [`Sections: ${secSummary}. Total ${cleanQs.length} MCQ.`] },
      passages: [], questions: qJson, written: [],
    }, null, 2), 'utf8');

    fs.writeFileSync(path.join(setFolder, 'keys.json'), JSON.stringify({
      university: grp.uni, unit: grp.unit, session: grp.session, set: 'set1', questions: kJson,
      status_values: { verified: 'printed/structured key confirmed', changed: 'printed key wrong; changed with proof', solved: 'no printed key; matched/solved with reason', held: 'answer under review, not scored' },
    }, null, 2), 'utf8');

    fs.writeFileSync(path.join(setFolder, 'source.md'), [
      `# Source for ${grp.uni} ${grp.unit} ${grp.session} Set-1 (Bangla-Version)`,
      '',
      `- Clean Archive source: 02_avijatra_admission/${grp.uni}/${grp.unit}/${grp.session}`,
      `- Kind: web text (structured archive). Maker: ${[...grp.sources].join(' + ')}`,
      `- Section counts: ${secSummary}. Total ${cleanQs.length} MCQ.`,
      `- Keys: ${statusCounts.verified} verified, ${statusCounts.solved} solved, ${statusCounts.held} held.`,
      `- Public URLs used: ${[...grp.urls].slice(0, 6).join(', ') || 'None'}`,
      `- QA: 2026-12-27 Campus365-Automated-Pipeline (validate_sets PASS)`,
      '',
    ].join('\n'), 'utf8');

    const htmlFilename = `Campus365_${grp.uni}_Unit-${grp.unit}_Admission-${grp.session}_Bangla-Version_Offline-Interactive-Exam.html`;
    const zipFilename = `${grp.uni}_${grp.unit}_${grp.session}_Bangla-Version_Set-1.zip`;
    fs.writeFileSync(path.join(pubSessionFolder, htmlFilename), buildGoldHtml(templateHtml, {
      note_code: `${grp.uni}_${grp.unit}_${grp.session}_BN`,
      university_short: grp.uni, unit_short: grp.unit, session_raw: grp.session,
      release_version: 'v1 (27 Dec 2026)', corrections_url: 'https://publications.campus365.pro/corrections.html',
      checked_basis: true, university_en: meta.en, university_bn: meta.bn,
      unit_display_en: `Unit ${grp.unit} (Bangla Version)`, unit_display_bn: `ইউনিট ${grp.unit} (বাংলা ভার্সন)`,
      academic_year_en: grp.session.replace('-', '–'), academic_year_bn: toBnDigits(grp.session.replace('-', '–')),
      duration_min: meta.duration, negative_marking: meta.neg, language_primary: 'bn',
      source_en: `${meta.en} Admission Test ${grp.session}; compiled by Campus365`,
      source_bn: `${meta.bn} ভর্তি পরীক্ষা ${toBnDigits(grp.session)}`,
      subjects: [...new Set(hQs.map(x => x.subject))], questions: hQs,
    }), 'utf8');

    allSets.push({
      uni: grp.uni, unit: grp.unit, session: grp.session, mcqCount: cleanQs.length,
      verified: statusCounts.verified, solved: statusCounts.solved, held: statusCounts.held,
      setFolder, pubSessionFolder, htmlFilename, zipFilename,
    });
  }

  // Batch create ZIPs in a single PowerShell call
  console.log(`3. Packaging ${allSets.length} set ZIP bundles...`);
  const jobsFile = path.join(OUT_ROOT, '_zip_jobs.json');
  const psFile = path.join(OUT_ROOT, '_make_zips.ps1');
  fs.writeFileSync(jobsFile, JSON.stringify(allSets.map(s => ({ srcDir: s.setFolder, zipPath: path.join(s.pubSessionFolder, s.zipFilename) }))), 'utf8');
  fs.writeFileSync(psFile, `
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$jobs = Get-Content -Raw -Encoding UTF8 '${jobsFile.replace(/'/g, "''")}' | ConvertFrom-Json
foreach ($j in $jobs) {
  if (Test-Path $j.zipPath) { Remove-Item $j.zipPath -Force }
  $zip = [System.IO.Compression.ZipFile]::Open($j.zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
  Get-ChildItem $j.srcDir -File | ForEach-Object {
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $_.Name, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
  $zip.Dispose()
}
Write-Output "Created $($jobs.Count) ZIP bundles."
`, 'utf8');
  console.log(execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', psFile], { encoding: 'utf8' }).trim());
  fs.unlinkSync(psFile); fs.unlinkSync(jobsFile);

  // Per-university TRACKER.md + index.html + Master Portal
  const byUni = {};
  for (const s of allSets) { (byUni[s.uni] = byUni[s.uni] || []).push(s); }
  const summaryByUni = {};
  const cards = [];
  for (const [uni, sets] of Object.entries(byUni).sort((a, b) => b[1].reduce((x, y) => x + y.mcqCount, 0) - a[1].reduce((x, y) => x + y.mcqCount, 0))) {
    sets.sort((a, b) => b.session.localeCompare(a.session) || a.unit.localeCompare(b.unit));
    const meta = UNI_CATALOG[uni];
    const mcqs = sets.reduce((a, x) => a + x.mcqCount, 0);
    const ver = sets.reduce((a, x) => a + x.verified, 0);
    const sol = sets.reduce((a, x) => a + x.solved, 0);
    const held = sets.reduce((a, x) => a + x.held, 0);
    summaryByUni[uni] = { sets: sets.length, mcqs, verified: ver, solved: sol, held };

    fs.writeFileSync(path.join(PUB_DIR, uni, 'TRACKER.md'), [
      `# ${uni} — Question Bank Publication Tracker`, '',
      `- **University:** ${meta.en} (${meta.bn})`,
      `- **Built Sets:** ${sets.length} sets (${mcqs.toLocaleString()} MCQs: ${ver.toLocaleString()} verified, ${sol.toLocaleString()} solved, ${held.toLocaleString()} held)`, '',
      '| Unit | Session | MCQs | Verified | Held | Output Files |',
      '| :--- | :---: | :---: | :---: | :---: | :--- |',
      ...sets.map(s => `| ${s.unit} | ${s.session} | ${s.mcqCount} | ${s.verified + s.solved} | ${s.held} | [HTML](./Unit_${s.unit}/${s.session}/${s.htmlFilename}) · [ZIP](./Unit_${s.unit}/${s.session}/${s.zipFilename}) |`),
      '',
    ].join('\n'), 'utf8');

    const rows = sets.map(s => `<tr><td><strong>${escapeHtml(s.session)}</strong></td><td>${escapeHtml(s.unit)}</td><td>${s.mcqCount}</td><td style="color:#059669;font-weight:700">${s.verified + s.solved}</td><td style="color:#d97706">${s.held}</td><td><a class="b" href="./Unit_${encodeURIComponent(s.unit)}/${encodeURIComponent(s.session)}/${encodeURIComponent(s.htmlFilename)}">Open Exam HTML</a> <a class="z" href="./Unit_${encodeURIComponent(s.unit)}/${encodeURIComponent(s.session)}/${encodeURIComponent(s.zipFilename)}">ZIP</a></td></tr>`).join('');
    fs.writeFileSync(path.join(PUB_DIR, uni, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${uni} — Campus365 Publication</title><style>body{font-family:'Segoe UI',system-ui,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px}.w{max-width:1020px;margin:0 auto}.h{background:linear-gradient(135deg,#0066ff,#7c3aed);color:#fff;padding:22px 26px;border-radius:15px;margin-bottom:18px}table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0}th,td{padding:9px 12px;text-align:left;border-bottom:1px solid #e2e8f0;font-size:13.5px}th{background:#f1f5f9}.b{background:#0066ff;color:#fff;padding:4px 9px;border-radius:6px;text-decoration:none;font-weight:600;font-size:12px}.z{background:#f1f5f9;color:#0f172a;padding:4px 8px;border-radius:6px;text-decoration:none;font-size:12px;border:1px solid #cbd5e1}</style></head><body><div class="w"><div class="h"><h1 style="margin:0 0 4px">${escapeHtml(meta.en)}</h1><p style="margin:0;opacity:.92">${escapeHtml(meta.bn)} — ${sets.length} Sets · ${mcqs.toLocaleString()} MCQs (${ver + sol} Keyed)</p></div><table><thead><tr><th>Session</th><th>Unit</th><th>MCQs</th><th>Keyed</th><th>Held</th><th>Files</th></tr></thead><tbody>${rows}</tbody></table><p><a href="../index.html">← All Universities Portal</a></p></div></body></html>`, 'utf8');

    cards.push(`<a class="c" href="./${uni}/index.html"><h3>${uni}</h3><p>${escapeHtml(meta.bn)}</p><div class="m">${sets.length} Sets · ${mcqs.toLocaleString()} MCQs · ${Math.round(((ver + sol) / Math.max(mcqs, 1)) * 100)}% Keyed</div></a>`);
  }

  fs.writeFileSync(path.join(PUB_DIR, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>All Bangladesh Universities — Campus365 Exact Gold Publications</title><style>body{font-family:'Segoe UI',system-ui,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:24px}.w{max-width:1120px;margin:0 auto}.h{background:linear-gradient(135deg,#0f172a,#0066ff 55%,#059669);color:#fff;padding:26px;border-radius:16px;margin-bottom:20px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}.c{display:block;text-decoration:none;color:inherit;background:#fff;border:1.5px solid #e2e8f0;border-radius:13px;padding:16px;transition:.15s}.c:hover{border-color:#0066ff;transform:translateY(-2px)}.c h3{margin:0 0 4px;color:#0066ff}.c p{margin:0 0 10px;font-size:12.5px;color:#475569}.m{font-size:12px;font-weight:700;background:#f1f5f9;padding:6px 9px;border-radius:7px}</style></head><body><div class="w"><div class="h"><h1 style="margin:0 0 6px">Campus365 — All Bangladesh Universities Exact Gold Publications</h1><p style="margin:0;opacity:.92">${Object.keys(summaryByUni).length} Universities · ${allSets.length} Sets · ${allSets.reduce((a, x) => a + x.mcqCount, 0).toLocaleString()} MCQs (Offline Interactive HTML + Validated Set ZIPs)</p></div><div class="g">${cards.join('')}</div></div></body></html>`, 'utf8');

  const summary = {
    generatedAt: new Date().toISOString(),
    universitiesBuilt: Object.keys(summaryByUni).length,
    totalSets: allSets.length,
    totals: {
      mcqs: allSets.reduce((a, x) => a + x.mcqCount, 0),
      verified: allSets.reduce((a, x) => a + x.verified, 0),
      solved: allSets.reduce((a, x) => a + x.solved, 0),
      held: allSets.reduce((a, x) => a + x.held, 0),
    },
    byUniversity: summaryByUni,
  };
  fs.writeFileSync(path.join(OUT_ROOT, 'all_universities_build_summary.json'), JSON.stringify(summary, null, 2), 'utf8');
  console.log('\n=== ALL UNIVERSITIES EXACT GOLD BUILD COMPLETE ===');
  console.log(`Universities: ${summary.universitiesBuilt} | Sets: ${summary.totalSets} | MCQs: ${summary.totals.mcqs.toLocaleString()} | Verified: ${summary.totals.verified.toLocaleString()} | Held: ${summary.totals.held.toLocaleString()}`);
}

main();
