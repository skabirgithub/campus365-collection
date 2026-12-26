#!/usr/bin/env node
/**
 * Campus365 72-Hour Pipeline — Step 2: Unified Open-Source Admission MCQ Database Builder
 *
 * Unifies:
 *   1. Gold Drive Publications (DU, JU, RU, GST Offline-Interactive HTMLs & Source ZIPs)
 *   2. Avijatra University Admission Deep Archive (1,382+ hubs / 5,305+ subject papers, 1995-2026)
 *   3. SattAcademy Open University Admission MCQs (22 universities — 2nd-source cross-check)
 *   4. Avijatra Academic Practice Chapter Dictionary (518 chapters) + Official NCTB HSC Taxonomy
 *
 * Outputs (in downloads/12_Admission_Database_Pipeline/05_release_db/):
 *   - campus365_admission_db.sqlite   (Normalized 4-table SQLite database with full indexes)
 *   - admission_db_summary.json       (Exact QA, coverage, repetition & verification stats)
 *   - canonical_questions.json        (Full deduplicated canonical bank with repetition & chapter tags)
 *   - question_appearances.json       (Every university/unit/session/shift appearance record)
 *   - exams_catalog.json              (All university-unit-session exam metadata)
 *   - conflict_qa_queue.json          (Any multi-source answer disagreements for rapid review)
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const PIPE_DIR = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline');
const GOLD_DIR = path.join(PIPE_DIR, '01_gold_drive_publications');
const AVI_ADM_FILE = path.join(PIPE_DIR, '02_avijatra_admission', 'avijatra_admission_mcqs_all_appearances.json');
const SATT_ADM_FILE = path.join(PIPE_DIR, '03_sattacademy_admission', 'sattacademy_admission_mcqs_all.json');
const SATT_DEEP_FILE = path.join(ROOT, 'downloads', '11_Site_Deep_Downloads', 'sattacademy_com', 'sattacademy_all_mcqs_combined.json');
const ACAD_PRAC_DIR = path.join(ROOT, 'downloads', '11_Site_Deep_Downloads', 'avijatra_com', '02_academic_practice');

const DB_OUT_DIR = path.join(PIPE_DIR, '05_release_db');
const SQLITE_PATH = path.join(DB_OUT_DIR, 'campus365_admission_db.sqlite');
const SUMMARY_PATH = path.join(ROOT, 'data', 'admission_db_summary.json');

fs.mkdirSync(DB_OUT_DIR, { recursive: true });

// =========================================================================
// TEXT & UNICODE NORMALIZATION HELPERS
// =========================================================================
function decodeEntities(s) {
  return String(s || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

function stripHtmlKeepText(html) {
  return decodeEntities(
    String(html || '')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  ).replace(/\s+/g, ' ').trim();
}

function canonicalStemKey(text) {
  return stripHtmlKeepText(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\$/g, '')
    .replace(/\\(?:mathrm|text|operatorname|left|right|tilde|~)\b/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .slice(0, 160);
}

function normAnswerText(text) {
  return stripHtmlKeepText(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\$/g, '')
    .replace(/\\(?:mathrm|text|left|right)\b/g, '')
    .replace(/[^\p{L}\p{N}.+-]+/gu, '')
    .trim();
}

function normalizeSubject(raw) {
  const s = String(raw || '').trim();
  const l = s.toLowerCase();
  if (/পদার্থ|physics/.test(l)) return /২য়|২য়|2nd/.test(l) ? 'Physics 2nd Paper' : (/১ম|1st/.test(l) ? 'Physics 1st Paper' : 'Physics');
  if (/রসায়ন|রসায়ন|chemistry/.test(l)) return /২য়|২য়|2nd/.test(l) ? 'Chemistry 2nd Paper' : (/১ম|1st/.test(l) ? 'Chemistry 1st Paper' : 'Chemistry');
  if (/উচ্চতর\s*গণিত|higher\s*math|গণিত|math/.test(l)) return /২য়|২য়|2nd/.test(l) ? 'Higher Math 2nd Paper' : (/১ম|1st/.test(l) ? 'Higher Math 1st Paper' : 'Mathematics');
  if (/জীববিজ্ঞান|biology|উদ্ভিদ|প্রাণী|botany|zoology/.test(l)) return /২য়|২য়|2nd|প্রাণী|zoology/.test(l) ? 'Biology 2nd Paper' : (/১ম|1st|উদ্ভিদ|botany/.test(l) ? 'Biology 1st Paper' : 'Biology');
  if (/তথ্য|যোগাযোগ|\bict\b|computer/.test(l)) return 'ICT';
  if (/বাংলা|bangla/.test(l)) return /২য়|২য়|2nd|ব্যাকরণ/.test(l) ? 'Bangla 2nd Paper' : (/১ম|1st|সাহিত্য/.test(l) ? 'Bangla 1st Paper' : 'Bangla');
  if (/english|ইংরেজি/.test(l)) return /2nd|grammar/.test(l) ? 'English 2nd Paper' : (/1st/.test(l) ? 'English 1st Paper' : 'English');
  if (/হিসাববিজ্ঞান|accounting/.test(l)) return 'Accounting';
  if (/ব্যবসায়|ব্যবসায়|management|সংগঠন|ব্যবস্থাপনা/.test(l)) return 'Business Organization & Management';
  if (/ফিন্যান্স|finance|ব্যাংকিং|banking/.test(l)) return 'Finance, Banking & Insurance';
  if (/উৎপাদন|বিপণন|marketing/.test(l)) return 'Production Management & Marketing';
  if (/অর্থনীতি|economics/.test(l)) return 'Economics';
  if (/পৌরনীতি|civics/.test(l)) return 'Civics & Good Governance';
  if (/ইতিহাস|history/.test(l)) return 'History';
  if (/ইসলাম|islamic/.test(l)) return 'Islamic History / Studies';
  if (/সমাজবিজ্ঞান|sociology|সমাজকর্ম/.test(l)) return 'Sociology / Social Work';
  if (/ভূগোল|geography/.test(l)) return 'Geography';
  if (/যুক্তিবিদ্যা|logic/.test(l)) return 'Logic';
  if (/মনোবিজ্ঞান|psychology/.test(l)) return 'Psychology';
  if (/পরিসংখ্যান|statistics/.test(l)) return 'Statistics';
  if (/মানসিক\s*দক্ষতা|iq|analytical|mental/.test(l)) return 'Analytical & IQ';
  if (/সাধারণ\s*জ্ঞান|general\s*knowledge|\bgk\b|বাংলাদেশ|আন্তর্জাতিক/.test(l)) return 'General Knowledge';
  return s || 'General';
}

function baseSubjectGroup(subj) {
  return String(subj || 'General').replace(/\s+(?:1st|2nd)\s+Paper$/i, '').trim();
}

function normalizeUniversity(raw) {
  const s = String(raw || '').trim();
  const l = s.toLowerCase();
  if (/university of dhaka|\bdu\b/.test(l) && !/7\s*college/.test(l)) return 'DU';
  if (/7\s*college|du_7_colleges/.test(l)) return 'DU_7_Colleges';
  if (/jahangirnagar|\bju\b/.test(l)) return 'JU';
  if (/rajshahi university|university of rajshahi|\bru\b/.test(l) && !/ruet/.test(l)) return 'RU';
  if (/chittagong|chattogram|\bcu\b/.test(l) && !/cuet/.test(l)) return 'CU';
  if (/gst|guccho/.test(l)) return 'GST';
  if (/jagannath|\bjnu\b/.test(l)) return 'JnU';
  if (/khulna|\bku\b/.test(l) && !/kuet/.test(l)) return 'KU';
  if (/sust|shahjalal/.test(l)) return 'SUST';
  if (/cumilla|comilla|\bcou\b/.test(l)) return 'CoU';
  if (/islamic|\biu\b/.test(l)) return 'IU';
  if (/hstu/.test(l)) return 'HSTU';
  if (/brur|begum rokeya/.test(l)) return 'BRUR';
  if (/pstu/.test(l)) return 'PSTU';
  if (/nstu/.test(l)) return 'NSTU';
  if (/mbstu/.test(l)) return 'MBSTU';
  if (/just/.test(l)) return 'JUST';
  if (/pust/.test(l)) return 'PUST';
  if (/bsmrstu/.test(l)) return 'BSMRSTU';
  if (/bup/.test(l)) return 'BUP';
  if (/buet/.test(l)) return 'BUET';
  if (/ruet/.test(l)) return 'RUET';
  if (/kuet/.test(l)) return 'KUET';
  if (/cuet/.test(l)) return 'CUET';
  if (/ckruet/.test(l)) return 'CKRUET';
  if (/butex/.test(l)) return 'BUTEX';
  if (/medical|mbbs|\bmat\b/.test(l)) return 'Medical_MBBS';
  if (/dental|bds|\bdat\b/.test(l)) return 'Dental_BDS';
  if (/afmc/.test(l)) return 'AFMC';
  if (/agri|bau|sbau/.test(l)) return 'Agri_Cluster';
  if (/bsc_nursing/.test(l)) return 'BSc_Nursing';
  if (/diploma_nursing/.test(l)) return 'Diploma_Nursing';
  if (/barishal|\bbu\b/.test(l)) return 'BU';
  if (/\bnu\b|national university/.test(l)) return 'NU';
  return s || 'Other';
}

function normalizeSession(raw) {
  const s = String(raw || '').replace(/[–—]/g, '-').trim();
  let m = s.match(/(19\d{2}|20\d{2})-(\d{2,4})/);
  if (m) return `${m[1]}-${m[2].slice(-2)}`;
  m = s.match(/\b(\d{2})-(\d{2})\b/);
  if (m) return `${Number(m[1]) >= 80 ? '19' : '20'}${m[1]}-${m[2]}`;
  m = s.match(/\b(19\d{2}|20\d{2})\b/);
  if (m) return m[1];
  return s || 'Unknown';
}

function extractStartYear(session) {
  const m = String(session || '').match(/(19\d{2}|20\d{2})/);
  return m ? Number(m[1]) : 0;
}

// =========================================================================
// CHAPTER & TOPIC CLASSIFIER (TIER 1: EXACT LOOKUP + TIER 2: NCTB TAXONOMY)
// =========================================================================
function buildChapterLookup() {
  const map = new Map();
  if (!fs.existsSync(ACAD_PRAC_DIR)) return map;
  let loaded = 0;
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(fp);
      else if (ent.name.endsWith('.json')) {
        try {
          const j = JSON.parse(fs.readFileSync(fp, 'utf8'));
          const url = j.url || '';
          const segs = url ? new URL(url).pathname.split('/').filter(Boolean).map(x => decodeURIComponent(x)) : [];
          // /academic-practice/<Class>/<Subject>/<Chapter>
          const chapter = segs[3] || '';
          const subj = segs[2] || j.category || '';
          if (!chapter) continue;
          for (const q of (j.questions || [])) {
            const k = canonicalStemKey(q.question);
            if (k.length >= 12 && !map.has(k)) {
              map.set(k, { chapter: chapter.trim(), subjectHint: subj.trim() });
              loaded++;
            }
          }
        } catch {}
      }
    }
  }
  walk(ACAD_PRAC_DIR);
  console.log(`Loaded ${loaded} exact chapter-tagged stems from Avijatra Academic Practice dictionary.`);
  return map;
}

// Official NCTB HSC & Admission Syllabus Chapter Rules (fallback when not in exact lookup)
const CHAPTER_RULES = [
  // Physics
  { subj: 'Physics', chapter: 'ভেক্টর (Vector)', topic: 'Vector Algebra & Cross/Dot Product', re: /ভেক্টর|সামান্তরিক|ডট\s*গুণ|ক্রস\s*গুণ|লব্ধি|একক\s*ভেক্টর|vector|dot product|cross product|curl|divergence|gradient/i },
  { subj: 'Physics', chapter: 'গতিবিদ্যা (Dynamics)', topic: 'Projectile & Kinematics', re: /প্রাস|ত্বরণ|বেগ|সরণ|মুক্তভাবে\s*পড়ন্ত|projectile|velocity|acceleration|kinematics/i },
  { subj: 'Physics', chapter: 'নিউটনিয়ান বলবিদ্যা (Newtonian Mechanics)', topic: 'Force, Torque & Circular Motion', re: /নিউটন|ভরবেগ|জড়তার\s*ভ্রামক|টর্ক|কৌণিক|কেন্দ্রমুখী|ব্যাংকিং|ঘর্ষণ|সংঘর্ষ|torque|momentum|inertia|centripetal|friction/i },
  { subj: 'Physics', chapter: 'কাজ, শক্তি ও ক্ষমতা (Work, Energy & Power)', topic: 'Work-Energy Theorem', re: /গতিশক্তি|বিভবশক্তি|ক্ষমতা|কর্মদক্ষতা|অশ্বক্ষমতা|work|kinetic energy|potential energy|power|efficiency/i },
  { subj: 'Physics', chapter: 'মহাকর্ষ ও অভিকর্ষ (Gravitation)', topic: 'Gravity, Escape Velocity & Satellites', re: /মহাকর্ষ|অভিকর্ষ|মুক্তিবেগ|কৃত্রিম\s*উপগ্রহ|কেপলার|escape velocity|gravity|satellite|kepler/i },
  { subj: 'Physics', chapter: 'পদার্থের গাঠনিক ধর্ম (Structural Properties of Matter)', topic: 'Elasticity, Surface Tension & Viscosity', re: /স্থিতিস্থাপক|ইয়ং|পয়সন|পৃষ্ঠটান|সান্দ্রতা|পীড়ন|বিকৃতি|young|poisson|surface tension|viscosity|modulus/i },
  { subj: 'Physics', chapter: 'পর্যাবৃত্তিক গতি (Periodic Motion)', topic: 'SHM & Simple Pendulum', re: /সরল\s*দোলক|দোলনকাল|কম্পাঙ্ক|পর্যাবৃত্ত|pendulum|harmonic|shm|oscillation/i },
  { subj: 'Physics', chapter: 'তরঙ্গ (Waves)', topic: 'Sound, Beats & Doppler Effect', re: /তরঙ্গ|শব্দ|বিট|ডপলার|স্থির\s*তরঙ্গ|ডেসিবেল|wave|sound|doppler|decibel|frequency/i },
  { subj: 'Physics', chapter: 'আদর্শ গ্যাস ও গ্যাসের গতিতত্ত্ব (Ideal Gas)', topic: 'Kinetic Theory & Humidity', re: /আদর্শ\s*গ্যাস|বর্গমূল\s*গড়|শিশিরাঙ্ক|আপেক্ষিক\s*আর্দ্রতা|স্বাধীনতার\s*মাত্রা|rms|humidity|dew point|ideal gas/i },
  { subj: 'Physics', chapter: 'তাপগতিবিদ্যা (Thermodynamics)', topic: 'Carnot Engine, Entropy & Laws', re: /তাপগতি|কার্নো|এন্ট্রপি|সমোষ্ণ|রুদ্ধতাপীয়|ত্রৈধ\s*বিন্দু|carnot|entropy|isothermal|adiabatic|thermodynamic/i },
  { subj: 'Physics', chapter: 'স্থির তড়িৎ (Electrostatics)', topic: 'Coulomb Law, Electric Field & Capacitors', re: /স্থির\s*তড়িৎ|কুলম্ব|ধারক|ধারকত্ব|তড়িৎ\s*বিভব|গাউস|capacitor|capacitance|coulomb|electrostatic|electric field/i },
  { subj: 'Physics', chapter: 'চল তড়িৎ (Current Electricity)', topic: 'Ohm Law, Circuits & Bridges', re: /চল\s*তড়িৎ|রোধ|বর্তনী|কার্শফ|হুইটস্টোন|পটেনসিওমিটার|অ্যামিটার|ভোল্টমিটার|তড়িচ্চালক|শান্ট|ohm|kirchhoff|wheatstone|resistor|ammeter|emf/i },
  { subj: 'Physics', chapter: 'তড়িৎ প্রবাহের চৌম্বক ক্রিয়া ও চুম্বকত্ব (Magnetism)', topic: 'Magnetic Field & Lorentz Force', re: /চৌম্বক|চুম্বক|লরেন্টজ|বায়োট|সলিনয়েড|হল\s*ক্রিয়া|magnetic|lorentz|solenoid|tesla|gauss/i },
  { subj: 'Physics', chapter: 'তাড়িতচৌম্বক আবেশ ও পরিবর্তী প্রবাহ (EM Induction & AC)', topic: 'Faraday Law & Transformers', re: /আবেশ|ফ্যারাডে|লেঞ্জ|ট্রান্সফরমার|পরিবর্তী\s*প্রবাহ|স্বকীয়\s*আবেশ|faraday|lenz|transformer|inductance/i },
  { subj: 'Physics', chapter: 'ভৌত ও জ্যামিতিক আলোকবিজ্ঞান (Optics)', topic: 'Interference, Diffraction, Lenses & Prisms', re: /আলোক|ব্যতিচার|অপবর্তন|সমবর্তন|লেন্স|দর্পণ|প্রিজম|প্রতিসরণাঙ্ক|ইয়ংয়ের\s*দ্বি-চিড়|optics|interference|diffraction|polarization|lens|prism|refractive/i },
  { subj: 'Physics', chapter: 'আধুনিক পদার্থবিজ্ঞানের সূচনা (Modern Physics)', topic: 'Relativity, Photoelectric & Compton', re: /আপেক্ষিকতা|ফটোতড়িৎ|কার্যাপেক্ষক|সূচন\s*কম্পাঙ্ক|প্লাঙ্ক|কম্পটন|ডি\s*ব্রগলি|কৃষ্ণ\s*বস্তু|photoelectric|planck|relativity|compton|de broglie|photon/i },
  { subj: 'Physics', chapter: 'পরমাণুর মডেল ও নিউক্লিয়ার পদার্থবিজ্ঞান (Nuclear Physics)', topic: 'Bohr Model, Radioactivity & Half-life', re: /অর্ধায়ু|তেজস্ক্রিয়|নিউক্লিয়|বোর\s*পরমাণু|ফিশন|ফিউশন|বন্ধন\s*শক্তি|half-life|radioactive|nuclear|fission|fusion|bohr/i },
  { subj: 'Physics', chapter: 'সেমিকন্ডাক্টর ও ইলেকট্রনিক্স (Electronics)', topic: 'Diode, Transistor & Logic Gates', re: /সেমিকন্ডাক্টর|অর্ধপরিবাহী|ডায়োড|ট্রানজিস্টর|রেক্টিফায়ার|লজিক\s*গেট|diode|transistor|semiconductor|p-n/i },

  // Chemistry
  { subj: 'Chemistry', chapter: 'গুণগত রসায়ন (Qualitative Chemistry)', topic: 'Quantum Numbers, Orbitals & Solubility', re: /কোয়ান্টাম|অরবিটাল|আউফবাউ|হুন্ড|পাউলি|দ্রাব্যতা|বর্ণালি|রাদারফোর্ড|quantum|orbital|aufbau|solubility|ksp|spectrum/i },
  { subj: 'Chemistry', chapter: 'মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন (Periodic Properties & Bonding)', topic: 'Hybridization, VSEPR & Periodic Trends', re: /সংকরায়ন|সংকরণ|আয়নীকরণ|তড়িৎ\s*ঋণাত্মকতা|হাইড্রোজেন\s*বন্ধন|ফাজান|পর্যায়\s*সারণি|ভ্যান\s*ডার\s*ওয়ালস|hybridization|electronegativity|ionization|periodic|fajan|vsepr/i },
  { subj: 'Chemistry', chapter: 'রাসায়নিক পরিবর্তন (Chemical Changes)', topic: 'Equilibrium, Kp/Kc, pH & Buffer', re: /সাম্যাবস্থা|বাফার|\bpH\b|pOH|Kp|Kc|লা\s*শাতেলিয়ার|প্রশমন\s*তাপ|সক্রিয়ণ\s*শক্তি|buffer|equilibrium|le chatelier|enthalpy|activation/i },
  { subj: 'Chemistry', chapter: 'পরিবেশ রসায়ন (Environmental Chemistry)', topic: 'Gas Laws, Acid-Base & Water Quality', re: /বয়েল|চার্লস|গ্রাহাম|ডাল্টন|ব্যাপন|ব্রনস্টেড|লুইস\s*এসিড|BOD|COD|গ্রিনহাউস|boyle|charles|graham|bronsted|lewis acid|greenhouse/i },
  { subj: 'Chemistry', chapter: 'জৈব রসায়ন (Organic Chemistry)', topic: 'IUPAC, Isomerism, Hydrocarbons & Functional Groups', re: /জৈব|অ্যালকেন|অ্যালকিন|অ্যালকাইন|বেনজিন|সমাণুতা|মার্কভনিকভ|অ্যালডল|ক্যানিজারো|গ্রিগনার্ড|অ্যালকোহল|অ্যালডিহাইড|কিটোন|কার্বক্সিলিক|অ্যামিন|টলেন|ফেলিং|benzene|isomer|aldol|cannizzaro|grignard|iupac|alkene|alkyne|ester|amine|phenol/i },
  { subj: 'Chemistry', chapter: 'পরিমাণগত রসায়ন (Quantitative Chemistry)', topic: 'Molarity, Titration & Redox', re: /মোলার|নরমাল|টাইট্রেশন|জারণ|বিজারণ|নির্দেশক|প্রাইমারি\s*স্ট্যান্ডার্ড|molarity|titration|oxidation|reduction|redox|indicator|normality/i },
  { subj: 'Chemistry', chapter: 'তড়িৎ রসায়ন (Electrochemistry)', topic: 'Nernst Equation, Electrolysis & Cells', re: /তড়িৎ\s*বিশ্লেষণ|নার্নস্ট|তড়িৎদ্বার|গ্যালভানিক|লবণ\s*সেতু|ফ্যারাডে|nernst|electrolysis|electrode|galvanic|anode|cathode/i },

  // Higher Math
  { subj: 'Mathematics', chapter: 'ম্যাট্রিক্স ও নির্ণায়ক (Matrices & Determinants)', topic: 'Inverse, Rank & Determinants', re: /ম্যাট্রিক্স|নির্ণায়ক|বিপরীত\s*ম্যাট্রিক্স|matrix|determinant|adjoint|singular/i },
  { subj: 'Mathematics', chapter: 'সরলরেখা ও বৃত্ত (Straight Line & Circle)', topic: 'Coordinate Geometry', re: /সরলরেখা|বৃত্ত|স্পর্শক|ঢাল|লম্ব\s*দূরত্ব|স্থানাঙ্ক|পোলার|straight line|circle|tangent|slope|polar/i },
  { subj: 'Mathematics', chapter: 'বিন্যাস ও সমাবেশ (Permutation & Combination)', topic: 'Combinatorics', re: /বিন্যাস|সমাবেশ|permutation|combination|factorial|\^nC|\^nP/i },
  { subj: 'Mathematics', chapter: 'ত্রিকোণমিতি (Trigonometry)', topic: 'Identities & Inverse Trig', re: /ত্রিকোণমিতি|\\sin|\\cos|\\tan|\\cot|\\sec|\\csc|sin\s*\(|cos\s*\(|tan\s*\(|trigonometr/i },
  { subj: 'Mathematics', chapter: 'অন্তরীকরণ ও যোগজীকরণ (Calculus)', topic: 'Limits, Derivatives & Integrals', re: /অন্তরীকরণ|যোগজীকরণ|লিমিট|গরিষ্ঠ|লঘিষ্ঠ|\\lim|\\int|\\frac\{d|dy\/dx|derivative|integral|limit|calculus/i },
  { subj: 'Mathematics', chapter: 'জটিল সংখ্যা ও বহুপদী (Complex Numbers & Polynomials)', topic: 'Roots & Argand Plane', re: /জটিল\s*সংখ্যা|বহুপদী|দ্বিঘাত|মূলদ্বয়|অনুবন্ধী|মডুলাস|আর্গুমেন্ট|complex|polynomial|quadratic|roots|omega/i },
  { subj: 'Mathematics', chapter: 'কনিকস (Conics)', topic: 'Parabola, Ellipse & Hyperbola', re: /পরাবৃত্ত|উপবৃত্ত|অধিবৃত্ত|উৎকেন্দ্রিকতা|উপকেন্দ্র|নিয়ামক|parabola|ellipse|hyperbola|eccentricity|focus/i },
  { subj: 'Mathematics', chapter: 'স্থিতিবিদ্যা ও সমতলে বস্তুকণার গতি (Statics & Dynamics)', topic: 'Forces & Motion', re: /লামির\s*উপপাদ্য|স্থিতিবিদ্যা|লব্ধি\s*বল|lami|statics/i },
  { subj: 'Mathematics', chapter: 'বিস্তার পরিমাপ ও সম্ভাবনা (Probability & Statistics)', topic: 'Probability', re: /সম্ভাবনা|ছক্কা|মুদ্রা|তাস|পরিমিত\s*ব্যবধান|probability|dice|coin|variance/i },

  // Biology
  { subj: 'Biology', chapter: 'কোষ ও এর গঠন এবং বিভাজন (Cell & Cell Division)', topic: 'Organelles, DNA/RNA, Mitosis & Meiosis', re: /কোষ|মাইটোকন্ড্রিয়া|রাইবোসোম|ক্লোরোপ্লাস্ট|নিউক্লিয়াস|ক্রোমোসোম|মাইটোসিস|মিয়োসিস|DNA|RNA|ট্রান্সক্রিপশন|কোডন|cell|mitochondria|mitosis|meiosis|ribosome|chromosome/i },
  { subj: 'Biology', chapter: 'অণুজীব (Microorganisms)', topic: 'Virus, Bacteria & Malaria', re: /ভাইরাস|ব্যাকটেরিয়া|ম্যালেরিয়া|প্লাজমোডিয়াম|ডেঙ্গু|virus|bacteria|malaria|plasmodium|bacteriophage/i },
  { subj: 'Biology', chapter: 'শৈবাল, ছত্রাক, ব্রায়োফাইটা ও আবৃতবীজী (Botany Diversity)', topic: 'Plant Taxonomy & Morphology', re: /শৈবাল|ছত্রাক|ব্রায়োফাইটা|টেরিডোফাইটা|নগ্নবীজী|আবৃতবীজী|পুষ্পসংকেত|Poaceae|Malvaceae|algae|fungi|bryophyte|gymnosperm|angiosperm/i },
  { subj: 'Biology', chapter: 'উদ্ভিদ শারীরতত্ত্ব (Plant Physiology)', topic: 'Photosynthesis, Respiration & Transpiration', re: /সালোকসংশ্লেষণ|শ্বসন|প্রস্বেদন|ক্রেবস|গ্লাইকোলাইসিস|ক্যালভিন|C3|C4|photosynthesis|respiration|krebs|glycolysis|transpiration/i },
  { subj: 'Biology', chapter: 'জীবপ্রযুক্তি (Biotechnology)', topic: 'Recombinant DNA & Tissue Culture', re: /টিস্যু\s*কালচার|প্লাজমিড|রেস্ট্রিকশন|জিন\s*ক্লোনিং|ইনসুলিন|biotechnology|plasmid|restriction|pcr/i },
  { subj: 'Biology', chapter: 'প্রাণীর বিভিন্নতা ও শ্রেণিবিন্যাস (Animal Diversity)', topic: 'Phyla & Taxonomy', re: /পর্ব|Arthropoda|Chordata|Mollusca|Cnidaria|Annelida|শ্রেণিবিন্যাস|প্রতিসাম্য|সিলোম|phylum|taxonomy/i },
  { subj: 'Biology', chapter: 'হাইড্রা, ঘাসফড়িং ও রুই মাছ (Animal Identity)', topic: 'Hydra, Grasshopper & Rohu', re: /হাইড্রা|ঘাসফড়িং|রুই\s*মাছ|নেমাটোসিস্ট|ওমাটিডিয়াম|ম্যালপিজিয়ান|পটকা|hydra|grasshopper|rohu|ommatidia/i },
  { subj: 'Biology', chapter: 'মানব শারীরতত্ত্ব (Human Physiology)', topic: 'Digestion, Blood, Respiration, Excretion & Nervous', re: /পরিপাক|এনজাইম|রক্ত|হৃৎপিণ্ড|রক্তচাপ|শ্বাস|নেফ্রন|বৃক্ক|মস্তিষ্ক|করোটিক\s*স্নায়ু|হরমোন|অস্থি|পেশি|অ্যান্টিবডি|ভ্যাকসিন|heart|blood|nephron|kidney|hormone|enzyme|cranial|antibody|bone/i },
  { subj: 'Biology', chapter: 'জিনতত্ত্ব ও বিবর্তন (Genetics & Evolution)', topic: 'Mendelism, Blood Groups & Evolution', re: /মেন্ডেল|জিনতত্ত্ব|অ্যালিল|এপিস্ট্যাসিস|সেক্স-লিঙ্কড|বর্ণান্ধ|হিমোফিলিয়া|ডারউইন|ল্যামার্ক|mendel|genetics|epistasis|hemophilia|darwin/i },

  // ICT
  { subj: 'ICT', chapter: 'সংখ্যা পদ্ধতি ও ডিজিটাল ডিভাইস (Number System & Logic Gates)', topic: 'Binary, Hex, Boolean & Gates', re: /বাইনারি|অক্টাল|হেক্সাডেসিমাল|বুলিয়ান|ডিমর্গান|গেট|NAND|NOR|XOR|অ্যাডার|ফ্লিপ-ফ্লপ|ইউনিকোড|ASCII|BCD|binary|octal|hexadecimal|boolean|logic gate|adder/i },
  { subj: 'ICT', chapter: 'কমিউনিকেশন সিস্টেমস ও নেটওয়ার্কিং (Networking)', topic: 'Topology, Fiber, Protocols & Wireless', re: /টপোলজি|অপটিক্যাল\s*ফাইবার|ব্যান্ডউইথ|মোডেম|রাউটার|সুইচ|ব্লুটুথ|ওয়াইফাই|TCP|IP|HTTP|OSI|topology|fiber|router|bluetooth|wifi|protocol/i },
  { subj: 'ICT', chapter: 'ওয়েব ডিজাইন ও HTML (Web Design & HTML)', topic: 'HTML Tags, URL & DNS', re: /HTML|CSS|ট্যাগ|হাইপারলিঙ্ক|ডোমেইন|URL|DNS|ওয়েবসাইট|<a|<img|<table|hyperlink/i },
  { subj: 'ICT', chapter: 'প্রোগ্রামিং ভাষা (C Programming)', topic: 'C Syntax, Loops, Arrays & Compilers', re: /প্রোগ্রামিং|কম্পাইলার|ইন্টারপ্রেটার|অ্যালগরিদম|ফ্লোচার্ট|printf|scanf|for\s*\(|while|array|pointer|সি\s*ভাষা|compiler|algorithm/i },
  { subj: 'ICT', chapter: 'ডেটাবেজ ম্যানেজমেন্ট সিস্টেম (DBMS)', topic: 'SQL, Keys & Normalization', re: /ডেটাবেজ|DBMS|SQL|প্রাইমারি\s*কি|ফরেন\s*কি|রিলেশনাল|SELECT|PRIMARY KEY|FOREIGN KEY|database/i },
  { subj: 'ICT', chapter: 'বিশ্ব ও বাংলাদেশ প্রেক্ষিত (ICT World & Tech)', topic: 'AI, Robotics, Cryosurgery & Biometrics', re: /ভার্চুয়াল\s*রিয়ালিটি|কৃত্রিম\s*বুদ্ধিমত্তা|রোবটিক্স|ক্রায়োসার্জারি|বায়োমেট্রিক্স|বায়োইনফরমেটিক্স|ন্যানোটেকনোলজি|biometrics|cryosurgery|nanotechnology|virtual reality/i },

  // Bangla
  { subj: 'Bangla', chapter: 'বাংলা ব্যাকরণ: সন্ধি ও সমাস (Sandhi & Samas)', topic: 'Word Formation', re: /সন্ধি|সমাস|ব্যাসবাক্য|বহুব্রীহি|কর্মধারয়|তৎপুরুষ|দ্বন্দ্ব|অব্যয়ীভাব|নিপাতনে/i },
  { subj: 'Bangla', chapter: 'বাংলা ব্যাকরণ: প্রকৃতি-প্রত্যয় ও উপসর্গ (Suffix & Prefix)', topic: 'Morphology', re: /উপসর্গ|প্রত্যয়|প্রকৃতি|কৃৎ|তদ্ধিত|ধাতু/i },
  { subj: 'Bangla', chapter: 'বাংলা ব্যাকরণ: কারক, বিভক্তি ও বাক্য (Karok & Syntax)', topic: 'Grammar & Syntax', re: /কারক|বিভক্তি|বাচ্য|বাক্য|জটিল|মিশ্র|যৌগিক|সরল|পদ|অব্যয়|সর্বনাম|বিশেষণ|ক্রিয়া/i },
  { subj: 'Bangla', chapter: 'বাংলা ব্যাকরণ: ধ্বনি, বানান ও শব্দভাণ্ডার (Phonetics, Spelling & Vocabulary)', topic: 'Spelling, Idioms & Synonyms', re: /ধ্বনি|বর্ণ|বানান|সমার্থক|বিপরীত|বাগধারা|এক\s*কথায়|তৎসম|তদ্ভব|দেশি|বিদেশি|পারিভাষিক|অর্থ\s*কী|ণ-ত্ব|ষ-ত্ব/i },
  { subj: 'Bangla', chapter: 'বাংলা সাহিত্য ও পাঠ্যবই (Bangla Literature & HSC Text)', topic: 'Authors, Poems & Prose', re: /রবীন্দ্রনাথ|নজরুল|বঙ্কিম|শরৎচন্দ্র|মাইকেল|জীবনানন্দ|জসীমউদ্|সুফিয়া|অপরিচিতা|বিলাসী|মাসি-পিসি|লালসালু|সিরাজউদ্দৌলা|নেকলেস|সোনার\s*তরী|বিদ্রোহী|তাহারেই\s*পড়ে\s*মনে|ফেব্রুয়ারি\s*১৯৬৯|চর্যাপদ|ছন্দ|উপন্যাস|নাটক|কবিতা|রচয়িতা|লেখক/i },

  // English
  { subj: 'English', chapter: 'English Grammar: Tense, Voice & Narration', topic: 'Verbs, Voice & Speech', re: /passive|active voice|indirect|direct speech|narration|tense|subjunctive|conditional|right form of verb|participle|gerund|infinitive/i },
  { subj: 'English', chapter: 'English Grammar: Parts of Speech, Preposition & Clauses', topic: 'Syntax & Prepositions', re: /preposition|noun|pronoun|adjective|adverb|conjunction|clause|phrase|determiner|article|subject-verb|agreement|correction|correct sentence/i },
  { subj: 'English', chapter: 'Vocabulary: Synonyms, Antonyms, Idioms & Spelling', topic: 'Lexicon & Idioms', re: /synonym|antonym|meaning of|idiom|phrase means|spelling|correctly spelled|one word|analogy|opposite in meaning/i },
  { subj: 'English', chapter: 'English Literature & Comprehension', topic: 'Authors, Literary Terms & Passages', re: /shakespeare|wordsworth|keats|shelley|byron|eliot|dickens|metaphor|simile|irony|sonnet|poem|author of|wrote|passage|according to the/i },

  // Commerce / Business
  { subj: 'Accounting', chapter: 'হিসাববিজ্ঞান: জাবেদা, খতিয়ান, রেওয়ামিল ও আর্থিক বিবরণী', topic: 'Accounting Cycle & Financial Statements', re: /জাবেদা|খতিয়ান|রেওয়ামিল|অবচয়|আর্থিক\s*বিবরণী|শেয়ার|বন্ড|মজুদ\s*পণ্য|নগদান|ডেবিট|ক্রেডিট|depreciation|ledger|journal|trial balance|balance sheet/i },
  { subj: 'General Knowledge', chapter: 'বাংলাদেশ বিষয়াবলি ও মুক্তিযুদ্ধ (Bangladesh Affairs)', topic: 'History, Constitution, Geography & Economy', re: /মুক্তিযুদ্ধ|সংবিধান|বাংলাদেশ|ঢাকা|বঙ্গবন্ধু|১৯৭১|১৯৫২|পদ্মা|মেঘনা|যমুনা|সংসদ|বাজেট|ব্যাংক|liberation war|constitution|bangladesh/i },
  { subj: 'General Knowledge', chapter: 'আন্তর্জাতিক বিষয়াবলি ও সাম্প্রতিক (International Affairs)', topic: 'UN, Organizations, Capitals & Awards', re: /জাতিসংঘ|নোবেল|রাজধানী|মুদ্রা|সদর\s*দপ্তর|বিশ্বকাপ|অলিম্পিক|সদস্য|চুক্তি|মহাদেশ|united nations|nobel|capital|currency|headquarters|unesco|unicef|who|imf|world bank/i },
];

function classifyChapterTopic(stem, normalizedSubj, exactLookup) {
  const k = canonicalStemKey(stem);
  const hit = exactLookup.get(k);
  if (hit) return { chapter: hit.chapter, topic: hit.chapter, method: 'exact_curriculum_match' };

  const base = baseSubjectGroup(normalizedSubj);
  const text = stripHtmlKeepText(stem);
  for (const rule of CHAPTER_RULES) {
    if (rule.subj === base && rule.re.test(text)) {
      return { chapter: rule.chapter, topic: rule.topic, method: 'nctb_rule_match' };
    }
  }
  // Cross-subject fallback for unlabelled subjects
  if (base === 'General' || base === 'General Knowledge') {
    for (const rule of CHAPTER_RULES) {
      if (rule.re.test(text)) {
        return { chapter: rule.chapter, topic: rule.topic, method: 'cross_rule_match' };
      }
    }
  }
  return { chapter: `${normalizedSubj} — General`, topic: 'General / Unclassified', method: 'default_subject' };
}

// =========================================================================
// 1. LOAD GOLD DRIVE PUBLICATIONS (HTMLs + ZIPs)
// =========================================================================
function loadGoldPublications() {
  console.log('\n[1/4] Ingesting Gold Drive Publications (DU, JU, RU, GST)...');
  const rawAppearances = [];
  const examsMap = new Map();
  if (!fs.existsSync(GOLD_DIR)) return { appearances: rawAppearances, exams: examsMap };

  const htmlFiles = [];
  const zipFiles = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(fp);
      else if (ent.name.toLowerCase().endsWith('.html')) htmlFiles.push(fp);
      else if (ent.name.toLowerCase().endsWith('.zip')) zipFiles.push(fp);
    }
  }
  walk(GOLD_DIR);
  console.log(`  Found ${htmlFiles.length} Gold Offline-Interactive HTMLs and ${zipFiles.length} Gold ZIPs.`);

  const seenExamKeys = new Set();

  for (const hf of htmlFiles) {
    try {
      const html = fs.readFileSync(hf, 'utf8');
      const m = html.match(/const\s+EXAM\s*=\s*(\{[\s\S]*?\});\s*\r?\n/);
      if (!m) continue;
      const ex = JSON.parse(m[1]);
      const rel = path.relative(GOLD_DIR, hf).replace(/\\/g, '/');
      const relParts = rel.split('/');
      const uni = normalizeUniversity(ex.university_en || relParts[0]);
      const session = normalizeSession(ex.academic_year_en || relParts[2] || ex.note_code);
      const noteCode = ex.note_code || path.basename(hf, '.html');
      // Parse unit & shift/set from note_code or filename
      const unitM = noteCode.match(/^(?:DU|JU|RU|GST|CU)_([A-Za-z0-9-]+?)_(?:20\d{2})/);
      const unit = unitM ? unitM[1] : (relParts[1] || 'General').replace(/^Unit[_-]/i, '');
      const shiftM = hf.match(/(Shift[-_ ]?\d+|Group[-_ ]?\d+|Set[-_ ]?[A-Z0-9]+|S\d+)/i);
      const shift = shiftM ? shiftM[1] : 'Main';
      const lang = /english-version|_EN\b/i.test(hf + ' ' + noteCode) ? 'EN' : 'BN';
      const examId = `${uni}_${unit}_${session}_${shift}_${lang}`.replace(/[^A-Za-z0-9_-]+/g, '_');

      seenExamKeys.add(`${uni}|${unit}|${session}|${shift}`);
      examsMap.set(examId, {
        exam_id: examId,
        university: uni,
        unit,
        session,
        shift_or_group: shift,
        version_lang: lang,
        exam_date: '',
        duration_min: ex.duration_min || null,
        total_marks: (ex.questions || []).length || null,
        negative_marking: ex.negative_marking != null ? ex.negative_marking : 0.25,
        question_count: (ex.questions || []).length,
        qa_status: 'gold',
        source_file: rel,
      });

      for (const q of (ex.questions || [])) {
        const opts = q.options || {};
        const optA = stripHtmlKeepText(opts.A || '');
        const optB = stripHtmlKeepText(opts.B || '');
        const optC = stripHtmlKeepText(opts.C || '');
        const optD = stripHtmlKeepText(opts.D || '');
        const ansLetter = q.answer ? String(q.answer).trim().toUpperCase() : null;
        const ansText = ansLetter && opts[ansLetter] ? stripHtmlKeepText(opts[ansLetter]) : null;
        const stemPlain = stripHtmlKeepText(q.q_html || q.stem || q.question || '');
        if (!stemPlain) continue;

        rawAppearances.push({
          exam_id: examId,
          university: uni,
          unit,
          session,
          shift_or_group: shift,
          version_lang: lang,
          question_no: q.num || q.no || 0,
          subject: normalizeSubject(q.subject || 'General'),
          stem: stemPlain,
          stem_rich: q.q_html || stemPlain,
          option_a: optA,
          option_b: optB,
          option_c: optC,
          option_d: optD,
          correct_key: ansLetter,
          correct_answer: ansText,
          accepted_keys: ansLetter ? [ansLetter] : [],
          explanation: stripHtmlKeepText(q.explanation || ''),
          has_diagram: Boolean(q.svg && q.svg.trim().length > 10),
          diagram_url: q.svg && q.svg.trim().length > 10 ? '[inline_svg]' : '',
          held: Boolean(q.held),
          bonus_reason: q.bonus_reason || '',
          source_tier: 1,
          source_type: 'drive_publication_gold',
          source_ref: rel,
        });
      }
    } catch {}
  }

  // 1B. Ingest ALL 217 extracted Gold Source ZIP pairs (questions.json + keys.json) — covers ALL RU (55), GST (13), JU (144), DU Group-Change (5)!
  const extRoot = path.join(GOLD_DIR, '_extracted_zips');
  let zipSetsAdded = 0, zipQsAdded = 0;
  if (fs.existsSync(extRoot)) {
    const qJsonFiles = [];
    function walkZ(d) {
      for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
        const fp = path.join(d, ent.name);
        if (ent.isDirectory()) walkZ(fp);
        else if (ent.name === 'questions.json') qJsonFiles.push(fp);
      }
    }
    walkZ(extRoot);
    console.log(`  Found ${qJsonFiles.length} Gold ZIP questions.json sets in _extracted_zips/.`);

    for (const qf of qJsonFiles) {
      try {
        const qData = JSON.parse(fs.readFileSync(qf, 'utf8'));
        const kf = path.join(path.dirname(qf), 'keys.json');
        const keyByNo = new Map();
        if (fs.existsSync(kf)) {
          try {
            const kData = JSON.parse(fs.readFileSync(kf, 'utf8'));
            const kArr = Array.isArray(kData) ? kData : (kData.questions || []);
            for (const k of kArr) {
              const no = k.question_number ?? k.no ?? k.num;
              if (no != null) keyByNo.set(String(no), k);
            }
          } catch {}
        }

        const rel = path.relative(extRoot, qf).replace(/\\/g, '/');
        const relParts = rel.split('/');
        const uni = normalizeUniversity(qData.university || relParts[0]);
        const unit = String(qData.unit || relParts[1] || 'General').replace(/^Unit[_-]/i, '').trim();
        const session = normalizeSession(qData.session || rel);
        const shiftRaw = qData.set_code || path.basename(path.dirname(qf)) || 'Main';
        const shift = String(shiftRaw).replace(/\s*\(no set code printed\)/i, '').trim() || 'Main';
        const lang = /english/i.test(String(qData.language || '')) ? 'EN' : 'BN';
        const examId = `${uni}_${unit}_${session}_${shift}_ZIP_${lang}`.replace(/[^A-Za-z0-9_-]+/g, '_');

        const qs = qData.questions || [];
        if (qs.length === 0) continue;
        zipSetsAdded++;
        examsMap.set(examId, {
          exam_id: examId,
          university: uni,
          unit,
          session,
          shift_or_group: shift,
          version_lang: lang,
          exam_date: (qData.exam && qData.exam.date) ? String(qData.exam.date) : '',
          duration_min: (qData.exam && qData.exam.time_minutes) || null,
          total_marks: (qData.exam && qData.exam.total_marks) || qs.length,
          negative_marking: (qData.exam && qData.exam.negative_marking != null) ? qData.exam.negative_marking : 0.25,
          question_count: qs.length,
          qa_status: 'gold',
          source_file: `zip:${rel}`,
        });

        for (const q of qs) {
          const qNo = q.no ?? q.num ?? 0;
          const kRec = keyByNo.get(String(qNo)) || {};
          const opts = q.options || {};
          const optA = stripHtmlKeepText(opts.A || '');
          const optB = stripHtmlKeepText(opts.B || '');
          const optC = stripHtmlKeepText(opts.C || '');
          const optD = stripHtmlKeepText(opts.D || '');
          const ansLetterRaw = kRec.key || q.source_key || '';
          const ansLetter = ansLetterRaw ? String(ansLetterRaw).trim().toUpperCase().slice(0, 1) : null;
          const ansText = ansLetter && opts[ansLetter] ? stripHtmlKeepText(opts[ansLetter]) : null;
          const stemPlain = stripHtmlKeepText(q.stem || q.question || q.q_html || '');
          if (!stemPlain) continue;

          rawAppearances.push({
            exam_id: examId,
            university: uni,
            unit,
            session,
            shift_or_group: shift,
            version_lang: lang,
            question_no: Number(qNo) || 0,
            subject: normalizeSubject(q.subject || kRec.subject || 'General'),
            stem: stemPlain,
            stem_rich: q.stem || stemPlain,
            option_a: optA,
            option_b: optB,
            option_c: optC,
            option_d: optD,
            correct_key: ansLetter,
            correct_answer: ansText,
            accepted_keys: Array.isArray(kRec.accepted_keys) ? kRec.accepted_keys : (ansLetter ? [ansLetter] : []),
            explanation: stripHtmlKeepText(kRec.proof_or_reason || kRec.display_note || ''),
            has_diagram: Boolean(q.has_figure_or_formula_image || q.figure),
            diagram_url: q.figure ? String(typeof q.figure === 'string' ? q.figure : JSON.stringify(q.figure)).slice(0, 300) : '',
            held: kRec.status === 'held' || kRec.status === 'not_scored',
            bonus_reason: kRec.display_note || '',
            source_tier: 1,
            source_type: 'drive_publication_gold',
            source_ref: `zip:${rel}`,
          });
          zipQsAdded++;
        }
      } catch {}
    }
  }

  console.log(`  Ingested ${rawAppearances.length} total Gold MCQ appearances (${zipQsAdded} from ${zipSetsAdded} Gold ZIPs) across ${examsMap.size} exams.`);
  return { appearances: rawAppearances, exams: examsMap };
}

// =========================================================================
// 2. LOAD AVIJATRA UNIVERSITY ADMISSION ARCHIVE (ALL APPEARANCES)
// =========================================================================
function loadAvijatraAdmission(examsMap) {
  console.log('\n[2/4] Ingesting Avijatra University Admission Archive...');
  const rawAppearances = [];
  if (!fs.existsSync(AVI_ADM_FILE)) {
    console.log('  [WARN] Avijatra admission file not found yet:', AVI_ADM_FILE);
    return rawAppearances;
  }
  const arr = JSON.parse(fs.readFileSync(AVI_ADM_FILE, 'utf8'));
  const letters = ['A', 'B', 'C', 'D'];

  for (const q of arr) {
    const uni = normalizeUniversity(q.university);
    const unit = String(q.unit || 'General').trim();
    const session = normalizeSession(q.session);
    const subj = normalizeSubject(q.subject || 'General');
    const examId = `${uni}_${unit}_${session}_Avijatra`.replace(/[^A-Za-z0-9_-]+/g, '_');

    if (!examsMap.has(examId)) {
      examsMap.set(examId, {
        exam_id: examId,
        university: uni,
        unit,
        session,
        shift_or_group: 'Main',
        version_lang: 'BN',
        exam_date: '',
        duration_min: null,
        total_marks: null,
        negative_marking: 0.25,
        question_count: 0,
        qa_status: 'silver',
        source_file: q.source_url || 'avijatra.com/admission',
      });
    }
    examsMap.get(examId).question_count++;

    const opts = Array.isArray(q.options) ? q.options : [];
    const ansIdx = (q.correct_index != null && q.correct_index >= 0 && q.correct_index < 4) ? q.correct_index : null;
    const ansKey = ansIdx !== null ? letters[ansIdx] : null;
    const stemPlain = stripHtmlKeepText(q.question || '');
    if (!stemPlain || stemPlain.length < 3) continue;

    rawAppearances.push({
      exam_id: examId,
      university: uni,
      unit,
      session,
      shift_or_group: 'Main',
      version_lang: /[\u0980-\u09FF]/.test(stemPlain) ? 'BN' : 'EN',
      question_no: q.number || 0,
      subject: subj,
      stem: stemPlain,
      stem_rich: q.question || stemPlain,
      option_a: stripHtmlKeepText(opts[0] || ''),
      option_b: stripHtmlKeepText(opts[1] || ''),
      option_c: stripHtmlKeepText(opts[2] || ''),
      option_d: stripHtmlKeepText(opts[3] || ''),
      correct_key: ansKey,
      correct_answer: stripHtmlKeepText(q.correct_answer || (ansIdx !== null ? opts[ansIdx] : '')),
      accepted_keys: ansKey ? [ansKey] : [],
      explanation: '',
      has_diagram: Array.isArray(q.images) && q.images.length > 0,
      diagram_url: Array.isArray(q.images) && q.images.length > 0 ? q.images.join(' | ') : '',
      held: false,
      bonus_reason: '',
      source_tier: 2,
      source_type: 'avijatra_admission_ssr',
      source_ref: q.source_url || '',
    });
  }
  console.log(`  Ingested ${rawAppearances.length} Avijatra Admission MCQ appearances.`);
  return rawAppearances;
}

// =========================================================================
// 3. LOAD SATTACADEMY OPEN ADMISSION MCQs (INDEPENDENT SOURCE #2 FOR CROSS-CHECK)
// =========================================================================
function loadSattAcademyAdmission(examsMap) {
  console.log('\n[3/4] Ingesting SattAcademy Open University Admission MCQs...');
  const rawAppearances = [];
  const letters = ['A', 'B', 'C', 'D'];

  const files = [SATT_ADM_FILE, SATT_DEEP_FILE].filter(f => fs.existsSync(f));
  for (const fp of files) {
    const arr = JSON.parse(fs.readFileSync(fp, 'utf8'));
    for (const q of arr) {
      if (fp === SATT_DEEP_FILE && !/admission|ভর্তি|বিশ্ববিদ্যালয়|মেডিকেল|DU|JU|RU|CU|GST/i.test(`${q.category || ''} ${q.exam_title || ''}`)) {
        continue;
      }
      const uni = normalizeUniversity(q.university || q.exam_title || 'Other');
      const tags = Array.isArray(q.tags) ? q.tags.join(' ') : (q.exam_title || '');
      const sessM = tags.match(/(?:19|20)\d{2}[-–]\d{2,4}|\b(?:19|20)\d{2}\b/);
      const session = sessM ? normalizeSession(sessM[0]) : 'Recent';
      const unitM = tags.match(/\b(?:Unit|ইউনিট)[\s:-]*([A-Z0-9ক-ঘ]+)/i);
      const unit = unitM ? unitM[1].toUpperCase() : 'General';
      const examId = `${uni}_${unit}_${session}_SattAcademy`.replace(/[^A-Za-z0-9_-]+/g, '_');

      if (!examsMap.has(examId)) {
        examsMap.set(examId, {
          exam_id: examId,
          university: uni,
          unit,
          session,
          shift_or_group: 'Main',
          version_lang: 'BN',
          exam_date: '',
          duration_min: null,
          total_marks: null,
          negative_marking: 0.25,
          question_count: 0,
          qa_status: 'silver',
          source_file: q.source_url || 'sattacademy.com',
        });
      }
      examsMap.get(examId).question_count++;

      const opts = Array.isArray(q.options) ? q.options : [];
      const ansIdx = (q.correct_index != null && q.correct_index >= 0 && q.correct_index < 4) ? q.correct_index : null;
      const ansKey = ansIdx !== null ? letters[ansIdx] : null;
      const stemPlain = stripHtmlKeepText(q.question || '');
      if (!stemPlain || stemPlain.length < 4) continue;

      rawAppearances.push({
        exam_id: examId,
        university: uni,
        unit,
        session,
        shift_or_group: 'Main',
        version_lang: /[\u0980-\u09FF]/.test(stemPlain) ? 'BN' : 'EN',
        question_no: 0,
        subject: normalizeSubject(q.subject || tags || 'General'),
        stem: stemPlain,
        stem_rich: q.question || stemPlain,
        option_a: stripHtmlKeepText(opts[0] || ''),
        option_b: stripHtmlKeepText(opts[1] || ''),
        option_c: stripHtmlKeepText(opts[2] || ''),
        option_d: stripHtmlKeepText(opts[3] || ''),
        correct_key: ansKey,
        correct_answer: stripHtmlKeepText(q.correct_answer || (ansIdx !== null ? opts[ansIdx] : '')),
        accepted_keys: ansKey ? [ansKey] : [],
        explanation: '',
        has_diagram: false,
        diagram_url: '',
        held: false,
        bonus_reason: '',
        source_tier: 3,
        source_type: 'sattacademy_open',
        source_ref: q.source_url || '',
      });
    }
  }
  console.log(`  Ingested ${rawAppearances.length} SattAcademy Admission MCQ appearances.`);
  return rawAppearances;
}

function loadEngineeringGoldSets(examsMap) {
  console.log('\n[3B/4] Ingesting Exact Gold English-Version & Extra Sets (BUET/KUET/RUET/CUET/CKRUET/IUT/BUTEX/NU/JUST + Blind-Solved Proofs)...');
  const pubDirs = [
    path.join(ROOT, 'downloads', '13_Engineering_Exact_Outputs', 'Publication'),
    path.join(ROOT, 'downloads', '14_All_Universities_Exact_Outputs', 'Publication'),
  ];
  const rawAppearances = [];

  for (const pubDir of pubDirs) {
    if (!fs.existsSync(pubDir)) continue;
    const isExtraAll = pubDir.includes('14_All_Universities');
    function walk(d) {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name === 'questions.json') {
          const isEn = d.includes('English-Version');
          const isNewUni = /\\(IUT|NU|JUST|SBAU)\\/i.test(d);
          if (!isEn && !(isExtraAll && isNewUni)) continue;
          const qd = JSON.parse(fs.readFileSync(p, 'utf8'));
          const kd = JSON.parse(fs.readFileSync(path.join(d, 'keys.json'), 'utf8'));
          const kmap = new Map((kd.questions || []).map(k => [k.question_number, k]));
          const uni = kd.university || normalizeUniversity(qd.university);
          const unit = qd.unit || 'Engineering';
          const session = normalizeSession(qd.session || '');
          const verTag = isEn ? 'EN' : 'BN';
          const examId = `${uni}_${unit}_${session}_${verTag}_Gold`.replace(/[^A-Za-z0-9_-]+/g, '_');

          if (!examsMap.has(examId)) {
            examsMap.set(examId, {
              exam_id: examId,
              university: uni,
              unit,
              session,
              shift_or_group: 'Main',
              version_lang: verTag,
              exam_date: (qd.exam && qd.exam.date) || '',
              duration_min: (qd.exam && qd.exam.time_minutes) || null,
              total_marks: (qd.exam && qd.exam.total_marks) || null,
              negative_marking: (qd.exam && qd.exam.negative_marking) ?? 0.25,
              question_count: (qd.questions || []).length,
              qa_status: isEn ? 'gold_en_blind_checked' : 'gold_bn_verified',
              source_file: `${isExtraAll ? '14_All_Universities' : '13_Engineering'}/Publication/${uni}/Unit_${unit}/${session}`,
            });
          }

          for (const q of (qd.questions || [])) {
            const k = kmap.get(q.no) || {};
            const opts = q.options || {};
            const ansKey = (k.status !== 'held' && k.key && opts[k.key]) ? k.key : null;
            const stemPlain = stripHtmlKeepText(q.stem || '');
            if (!stemPlain || stemPlain.length < 4) continue;
            rawAppearances.push({
              exam_id: examId,
              university: uni,
              unit,
              session,
              shift_or_group: 'Main',
              version_lang: verTag,
              question_no: q.no || 0,
              subject: normalizeSubject(q.subject || 'General'),
              stem: stemPlain,
              stem_rich: q.stem || stemPlain,
              option_a: stripHtmlKeepText(opts.A || ''),
              option_b: stripHtmlKeepText(opts.B || ''),
              option_c: stripHtmlKeepText(opts.C || ''),
              option_d: stripHtmlKeepText(opts.D || ''),
              correct_key: ansKey,
              correct_answer: ansKey ? stripHtmlKeepText(opts[ansKey] || '') : '',
              accepted_keys: ansKey ? [ansKey] : [],
              explanation: (k.status !== 'held' && k.proof_or_reason) ? k.proof_or_reason : '',
              has_diagram: Boolean(q.has_figure_or_formula_image),
              diagram_url: '',
              held: k.status === 'held',
              bonus_reason: '',
              source_tier: (k.status === 'verified' || k.status === 'solved') ? 1 : 2,
              source_type: isEn ? 'engineering_gold_en' : 'extra_uni_gold_bn',
              source_ref: `${uni}_${unit}_${session}_${verTag}`,
            });
          }
        }
      }
    }
    walk(pubDir);
  }
  console.log(`  Ingested ${rawAppearances.length} Extra/Engineering Gold MCQ appearances.`);
  return rawAppearances;
}

// =========================================================================
// 4. DEDUPLICATION, REPETITION ENGINE, VERIFICATION & SQLITE BUILD
// =========================================================================
const TIER1_UNIS = new Set(['DU', 'JU', 'RU', 'CU', 'GST', 'Medical_MBBS', 'BUET', 'CKRUET', 'RUET', 'KUET', 'CUET']);

(async () => {
  const started = new Date().toISOString();
  console.log('=== Campus365 72-Hour Pipeline: Building Unified Open-Source Admission Database ===');

  const chapterLookup = buildChapterLookup();
  const { appearances: goldApps, exams: examsMap } = loadGoldPublications();
  const aviApps = loadAvijatraAdmission(examsMap);
  const sattApps = loadSattAcademyAdmission(examsMap);
  const engGoldApps = loadEngineeringGoldSets(examsMap);

  const allAppearances = [...goldApps, ...engGoldApps, ...aviApps, ...sattApps];
  console.log(`\n[4/4] Deduplicating & scoring ${allAppearances.length.toLocaleString()} total MCQ appearances...`);

  // Cluster by canonical stem key
  const canonicalMap = new Map();
  const conflicts = [];

  for (const app of allAppearances) {
    const stemKey = canonicalStemKey(app.stem);
    if (stemKey.length < 6) continue;

    let rec = canonicalMap.get(stemKey);
    if (!rec) {
      const chap = classifyChapterTopic(app.stem, app.subject, chapterLookup);
      rec = {
        canonical_id: `C365-ADM-${String(canonicalMap.size + 1).padStart(6, '0')}`,
        stem_key: stemKey,
        stem: app.stem,
        stem_rich: app.stem_rich,
        option_a: app.option_a,
        option_b: app.option_b,
        option_c: app.option_c,
        option_d: app.option_d,
        correct_key: app.correct_key,
        correct_answer: app.correct_answer,
        accepted_keys: app.accepted_keys,
        explanation: app.explanation,
        subject: app.subject,
        subject_group: baseSubjectGroup(app.subject),
        chapter: chap.chapter,
        topic: chap.topic,
        chapter_method: chap.method,
        has_diagram: app.has_diagram,
        diagram_url: app.diagram_url,
        language: app.version_lang,
        best_tier: app.source_tier,
        held: app.held,
        bonus_reason: app.bonus_reason,
        source_votes: new Map(), // normAnswer -> Set(source_type + university)
        appearances: [],
        seenExamAppearances: new Set(),
      };
      canonicalMap.set(stemKey, rec);
    } else {
      // Upgrade canonical text/options/explanation if this appearance has higher quality (lower tier number) or richer fields
      if (app.source_tier < rec.best_tier) {
        rec.stem = app.stem;
        rec.stem_rich = app.stem_rich;
        if (app.option_a && app.option_b) {
          rec.option_a = app.option_a;
          rec.option_b = app.option_b;
          rec.option_c = app.option_c;
          rec.option_d = app.option_d;
          rec.correct_key = app.correct_key;
          rec.correct_answer = app.correct_answer;
        }
        if (app.explanation) rec.explanation = app.explanation;
        rec.best_tier = app.source_tier;
      } else {
        if (!rec.explanation && app.explanation) rec.explanation = app.explanation;
        if (!rec.has_diagram && app.has_diagram) { rec.has_diagram = true; rec.diagram_url = app.diagram_url; }
        if ((!rec.option_a || !rec.option_b) && app.option_a && app.option_b) {
          rec.option_a = app.option_a; rec.option_b = app.option_b; rec.option_c = app.option_c; rec.option_d = app.option_d;
        }
        if (!rec.correct_answer && app.correct_answer) {
          rec.correct_key = app.correct_key;
          rec.correct_answer = app.correct_answer;
        }
      }
      if (rec.subject === 'General' && app.subject !== 'General') {
        rec.subject = app.subject;
        rec.subject_group = baseSubjectGroup(app.subject);
        const chap = classifyChapterTopic(rec.stem, rec.subject, chapterLookup);
        rec.chapter = chap.chapter;
        rec.topic = chap.topic;
        rec.chapter_method = chap.method;
      }
    }

    // Record answer vote by source
    const nAns = normAnswerText(app.correct_answer);
    if (nAns) {
      if (!rec.source_votes.has(nAns)) rec.source_votes.set(nAns, new Set());
      rec.source_votes.get(nAns).add(`${app.source_type}:${app.university}:${app.session}`);
    }

    // Avoid duplicate appearance for the same (university, unit, session, shift) across Gold + Avijatra
    const appSig = `${app.university}|${app.unit}|${app.session}|${app.shift_or_group}`;
    if (!rec.seenExamAppearances.has(appSig)) {
      rec.seenExamAppearances.add(appSig);
      rec.appearances.push({
        canonical_id: rec.canonical_id,
        exam_id: app.exam_id,
        university: app.university,
        unit: app.unit,
        session: app.session,
        shift_or_group: app.shift_or_group,
        version_lang: app.version_lang,
        question_no: app.question_no,
        subject: app.subject,
        source_type: app.source_type,
        source_ref: app.source_ref,
      });
    }
  }

  // Finalize repetition, importance score, and multi-source verification status
  const canonicalList = [];
  const flatAppearances = [];
  const statusCounts = {};
  const tierCounts = {};
  const bySubject = {};
  const byUniversityAppearances = {};
  const chapterWeightMap = new Map();

  for (const rec of canonicalMap.values()) {
    const apps = rec.appearances;
    const distinctUnis = [...new Set(apps.map(a => a.university))];
    const years = apps.map(a => extractStartYear(a.session)).filter(y => y > 1980);
    const firstYear = years.length ? Math.min(...years) : 0;
    const lastYear = years.length ? Math.max(...years) : 0;
    const repCount = apps.length;
    const hasRecent = lastYear >= 2022;
    const hasTier1 = distinctUnis.some(u => TIER1_UNIS.has(u));

    // Weighted High-Yield Importance Score (0 - 100)
    const rawScore = (20 * repCount) + (15 * Math.max(0, distinctUnis.length - 1)) + (hasRecent ? 15 : 0) + (hasTier1 ? 10 : 0);
    const importanceScore = Math.min(100, rawScore);
    const importanceTier = importanceScore >= 80 ? 'Must-Know' : (importanceScore >= 55 ? 'High-Yield' : (importanceScore >= 35 ? 'Medium' : 'Standard'));

    // Multi-source verification status
    let verStatus = 'needs_key';
    let conflictDetails = '';
    if (rec.held) {
      verStatus = 'held';
    } else if (rec.best_tier === 1 && rec.correct_answer) {
      verStatus = 'verified_gold';
    } else if (rec.source_votes.size === 1) {
      const onlyVoteCount = [...rec.source_votes.values()][0].size;
      verStatus = onlyVoteCount >= 2 ? 'verified_2src' : 'verified_1src';
    } else if (rec.source_votes.size > 1) {
      // Check if top vote dominates or genuine conflict
      const sortedVotes = [...rec.source_votes.entries()].sort((a, b) => b[1].size - a[1].size);
      verStatus = 'conflict';
      conflictDetails = sortedVotes.map(([ans, s]) => `${ans} (${s.size}x)`).join(' vs ');
      conflicts.push({
        canonical_id: rec.canonical_id,
        stem: rec.stem,
        options: [rec.option_a, rec.option_b, rec.option_c, rec.option_d],
        selected_answer: rec.correct_answer,
        conflict_details: conflictDetails,
        appearances: apps.map(a => `${a.university} ${a.unit} ${a.session}`).slice(0, 6),
      });
    } else if (rec.correct_answer) {
      verStatus = 'verified_1src';
    }

    const repeatedSummary = apps
      .sort((a, b) => extractStartYear(b.session) - extractStartYear(a.session))
      .map(a => `${a.university} ${a.unit} ${a.session}${a.shift_or_group && a.shift_or_group !== 'Main' ? ` (${a.shift_or_group})` : ''}`)
      .slice(0, 12)
      .join('; ');

    const finalObj = {
      canonical_id: rec.canonical_id,
      stem: rec.stem,
      stem_rich: rec.stem_rich,
      option_a: rec.option_a,
      option_b: rec.option_b,
      option_c: rec.option_c,
      option_d: rec.option_d,
      correct_key: rec.correct_key || '',
      correct_answer: rec.correct_answer || '',
      explanation: rec.explanation || '',
      subject: rec.subject,
      subject_group: rec.subject_group,
      chapter: rec.chapter,
      topic: rec.topic,
      chapter_method: rec.chapter_method,
      has_diagram: rec.has_diagram ? 1 : 0,
      diagram_url: rec.diagram_url || '',
      language: rec.language,
      verification_status: verStatus,
      conflict_details: conflictDetails,
      repetition_count: repCount,
      distinct_universities: distinctUnis.length,
      universities_list: distinctUnis.join(', '),
      first_year: firstYear,
      last_year: lastYear,
      importance_score: importanceScore,
      importance_tier: importanceTier,
      repeated_in_summary: repeatedSummary,
    };

    canonicalList.push(finalObj);
    statusCounts[verStatus] = (statusCounts[verStatus] || 0) + 1;
    tierCounts[importanceTier] = (tierCounts[importanceTier] || 0) + 1;
    bySubject[rec.subject_group] = (bySubject[rec.subject_group] || 0) + 1;

    for (const a of apps) {
      flatAppearances.push(a);
      byUniversityAppearances[a.university] = (byUniversityAppearances[a.university] || 0) + 1;
      const cwKey = `${a.university}|${rec.subject_group}|${rec.chapter}`;
      chapterWeightMap.set(cwKey, (chapterWeightMap.get(cwKey) || 0) + 1);
    }
  }

  // Sort canonical list by importance_score DESC, repetition_count DESC
  canonicalList.sort((a, b) => b.importance_score - a.importance_score || b.repetition_count - a.repetition_count || b.last_year - a.last_year);

  // =========================================================================
  // BUILD NORMALIZED SQLITE DATABASE (Node 24 native node:sqlite)
  // =========================================================================
  if (fs.existsSync(SQLITE_PATH)) fs.unlinkSync(SQLITE_PATH);
  const db = new DatabaseSync(SQLITE_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;

    CREATE TABLE exams (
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

    CREATE TABLE canonical_questions (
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

    CREATE TABLE question_appearances (
      appearance_id INTEGER PRIMARY KEY AUTOINCREMENT,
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

    CREATE TABLE chapter_weightage (
      university TEXT NOT NULL,
      subject_group TEXT NOT NULL,
      chapter TEXT NOT NULL,
      question_count INTEGER NOT NULL,
      PRIMARY KEY (university, subject_group, chapter)
    );
  `);

  const insExam = db.prepare(`INSERT OR REPLACE INTO exams VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insQ = db.prepare(`INSERT OR REPLACE INTO canonical_questions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insApp = db.prepare(`INSERT INTO question_appearances (canonical_id,exam_id,university,unit,session,shift_or_group,version_lang,question_no,subject,source_type,source_ref) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  const insCW = db.prepare(`INSERT OR REPLACE INTO chapter_weightage VALUES (?,?,?,?)`);

  db.exec('BEGIN TRANSACTION');
  for (const e of examsMap.values()) {
    insExam.run(e.exam_id, e.university, e.unit, e.session, e.shift_or_group, e.version_lang, e.exam_date, e.duration_min, e.total_marks, e.negative_marking, e.question_count, e.qa_status, e.source_file);
  }
  for (const q of canonicalList) {
    insQ.run(
      q.canonical_id, q.stem, q.stem_rich, q.option_a, q.option_b, q.option_c, q.option_d,
      q.correct_key, q.correct_answer, q.explanation, q.subject, q.subject_group, q.chapter, q.topic, q.chapter_method,
      q.has_diagram, q.diagram_url, q.language, q.verification_status, q.conflict_details,
      q.repetition_count, q.distinct_universities, q.universities_list, q.first_year, q.last_year,
      q.importance_score, q.importance_tier, q.repeated_in_summary
    );
  }
  for (const a of flatAppearances) {
    insApp.run(a.canonical_id, a.exam_id, a.university, a.unit, a.session, a.shift_or_group, a.version_lang, a.question_no, a.subject, a.source_type, a.source_ref);
  }
  for (const [k, cnt] of chapterWeightMap.entries()) {
    const [u, sg, ch] = k.split('|');
    insCW.run(u, sg, ch, cnt);
  }
  db.exec('COMMIT');

  db.exec(`
    CREATE INDEX idx_q_subject_chapter ON canonical_questions(subject_group, chapter);
    CREATE INDEX idx_q_importance ON canonical_questions(importance_score DESC, repetition_count DESC);
    CREATE INDEX idx_q_ver ON canonical_questions(verification_status);
    CREATE INDEX idx_app_uni_unit_sess ON question_appearances(university, unit, session);
    CREATE INDEX idx_app_canon ON question_appearances(canonical_id);
  `);
  db.close();

  // Save JSON artifacts
  fs.writeFileSync(path.join(DB_OUT_DIR, 'canonical_questions.json'), JSON.stringify(canonicalList, null, 2));
  fs.writeFileSync(path.join(DB_OUT_DIR, 'question_appearances.json'), JSON.stringify(flatAppearances, null, 2));
  fs.writeFileSync(path.join(DB_OUT_DIR, 'exams_catalog.json'), JSON.stringify([...examsMap.values()], null, 2));
  fs.writeFileSync(path.join(DB_OUT_DIR, 'conflict_qa_queue.json'), JSON.stringify(conflicts, null, 2));

  const repeated2Plus = canonicalList.filter(q => q.repetition_count >= 2).length;
  const repeatedCrossUni = canonicalList.filter(q => q.distinct_universities >= 2).length;
  const chapterTagged = canonicalList.filter(q => q.chapter_method !== 'default_subject').length;
  const sqliteMB = Number((fs.statSync(SQLITE_PATH).size / 1048576).toFixed(2));

  const summary = {
    generated_at: new Date().toISOString(),
    started_at: started,
    sqlite_path: 'downloads/12_Admission_Database_Pipeline/05_release_db/campus365_admission_db.sqlite',
    sqlite_mb: sqliteMB,
    totals: {
      total_exams: examsMap.size,
      total_raw_appearances: allAppearances.length,
      total_deduped_exam_appearances: flatAppearances.length,
      total_canonical_unique_questions: canonicalList.length,
      questions_repeated_2plus_times: repeated2Plus,
      questions_repeated_across_multiple_universities: repeatedCrossUni,
      questions_with_specific_chapter_tag: chapterTagged,
      chapter_tag_rate_pct: Number(((chapterTagged / Math.max(1, canonicalList.length)) * 100).toFixed(1)),
      questions_with_explanations: canonicalList.filter(q => q.explanation).length,
      questions_with_diagrams: canonicalList.filter(q => q.has_diagram).length,
      conflict_qa_items: conflicts.length,
    },
    sources_ingested: {
      gold_drive_publication_appearances: goldApps.length,
      avijatra_admission_appearances: aviApps.length,
      sattacademy_open_appearances: sattApps.length,
    },
    verification_status_counts: statusCounts,
    importance_tier_counts: tierCounts,
    by_subject_group: Object.fromEntries(Object.entries(bySubject).sort((a, b) => b[1] - a[1])),
    by_university_appearances: Object.fromEntries(Object.entries(byUniversityAppearances).sort((a, b) => b[1] - a[1])),
  };
  fs.writeFileSync(SUMMARY_PATH, JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(DB_OUT_DIR, 'admission_db_summary.json'), JSON.stringify(summary, null, 2));

  console.log('\n=== CAMPUS365 ADMISSION DATABASE BUILD COMPLETE ===');
  console.log(JSON.stringify(summary.totals, null, 2));
  console.log('Verification Status:', statusCounts);
  console.log('Importance Tiers:', tierCounts);
})();
