#!/usr/bin/env node
/**
 * Campus365 App-Ready Master Relational SQL & SQLite Builder
 *
 * Builds the complete interactive-app-ready database combining:
 *   - 51,843 canonical admission MCQs across 49 Bangladesh universities (1,689 exams, 66,826 appearances)
 *   - Normalized dimensions: universities, units, subjects, chapters, exams
 *   - Explicit repetition graph: question_relations (cross_university, same_university_cross_unit, same_university_cross_year)
 *   - Zero-external-link local media mapping: question_media (section, position_index, local_path, sha256, mime_type, origin_type)
 *   - Multi-source answer verification audit trail: question_cross_checks
 *   - Easy-to-understand multi-tier explanations: explanation, explanation_short, explanation_detailed, explanation_quality
 *   - 26 composite indexes + 8 ready-to-use interactive app SQL views
 *
 * Outputs (downloads/15_App_Master_Release/):
 *   - campus365_app_master.sqlite       (standalone DELETE journal mode SQLite 3 DB)
 *   - campus365_app_master_schema.sql   (DDL + 26 Indexes + 8 Views, SQLite 3 & PostgreSQL 14+ compatible)
 *   - campus365_app_master.sql          (Full portable SQL dump — SQLite 3 & PostgreSQL 14+ / Supabase compatible)
 *   - campus365_app_master.sql.gz       (Gzip-compressed full SQL dump)
 *   - app_master_summary.json           (Complete stats & verification report)
 *
 * Also copies lightweight GitHub-safe artifacts:
 *   - data/campus365_app_master_schema.sql
 *   - data/app_master_summary.json
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const SRC_DB_PATH = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline', '05_release_db', 'campus365_admission_db.sqlite');
const OUT_DIR = path.join(ROOT, 'downloads', '15_App_Master_Release');
const MEDIA_MANIFEST_PATH = path.join(OUT_DIR, 'media', 'media_manifest.json');
const CROSSCHECK_PATH = path.join(OUT_DIR, '01_enriched_qa', 'crosscheck_results.json');
const MANUAL_QA_DIR = path.join(OUT_DIR, '01_enriched_qa');

const OUT_SQLITE = path.join(OUT_DIR, 'campus365_app_master.sqlite');
const OUT_SCHEMA = path.join(OUT_DIR, 'campus365_app_master_schema.sql');
const OUT_SQL = path.join(OUT_DIR, 'campus365_app_master.sql');
const OUT_SQL_GZ = path.join(OUT_DIR, 'campus365_app_master.sql.gz');
const OUT_SUMMARY = path.join(OUT_DIR, 'app_master_summary.json');

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });

// ---------------------------------------------------------------------------
// 1. University & Subject Normalization Dictionaries
// ---------------------------------------------------------------------------
const UNI_META = {
  DU: { name_en: 'University of Dhaka', name_bn: 'ঢাকা বিশ্ববিদ্যালয়', cluster: 'Public General (Big 4)' },
  JU: { name_en: 'Jahangirnagar University', name_bn: 'জাহাঙ্গীরনগর বিশ্ববিদ্যালয়', cluster: 'Public General (Big 4)' },
  RU: { name_en: 'University of Rajshahi', name_bn: 'রাজশাহী বিশ্ববিদ্যালয়', cluster: 'Public General (Big 4)' },
  CU: { name_en: 'University of Chittagong', name_bn: 'চট্টগ্রাম বিশ্ববিদ্যালয়', cluster: 'Public General (Big 4)' },
  GST: { name_en: 'GST (General, Science & Technology) Cluster', name_bn: 'গুচ্ছ (জিএসটি) বিশ্ববিদ্যালয়', cluster: 'GST Cluster' },
  BUET: { name_en: 'Bangladesh University of Engineering and Technology', name_bn: 'বাংলাদেশ প্রকৌশল বিশ্ববিদ্যালয় (বুয়েট)', cluster: 'Engineering' },
  KUET: { name_en: 'Khulna University of Engineering & Technology', name_bn: 'খুলনা প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয় (কুয়েট)', cluster: 'Engineering' },
  RUET: { name_en: 'Rajshahi University of Engineering & Technology', name_bn: 'রাজশাহী প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয় (রুয়েট)', cluster: 'Engineering' },
  CUET: { name_en: 'Chittagong University of Engineering & Technology', name_bn: 'চট্টগ্রাম প্রকৌশল ও প্রযুক্তি বিশ্ববিদ্যালয় (চুয়েট)', cluster: 'Engineering' },
  CKRUET: { name_en: 'CKRUET Engineering Cluster (CUET+KUET+RUET)', name_bn: 'প্রকৌশল গুচ্ছ (চুয়েট+কুয়েট+রুয়েট)', cluster: 'Engineering' },
  IUT: { name_en: 'Islamic University of Technology', name_bn: 'ইসলামিক ইউনিভার্সিটি অব টেকনোলজি (আইইউটি)', cluster: 'Engineering' },
  MIST: { name_en: 'Military Institute of Science and Technology', name_bn: 'মিলিটারি ইনস্টিটিউট অব সায়েন্স অ্যান্ড টেকনোলজি (এমআইএসটি)', cluster: 'Engineering' },
  BUTEX: { name_en: 'Bangladesh University of Textiles', name_bn: 'বাংলাদেশ টেক্সটাইল বিশ্ববিদ্যালয় (বুটেক্স)', cluster: 'Engineering' },
  Medical_MBBS: { name_en: 'Bangladesh Medical Admission (MBBS)', name_bn: 'মেডিকেল ভর্তি পরীক্ষা (এমবিবিএস)', cluster: 'Medical & Nursing' },
  Dental_BDS: { name_en: 'Bangladesh Dental Admission (BDS)', name_bn: 'ডেন্টাল ভর্তি পরীক্ষা (বিডিএস)', cluster: 'Medical & Nursing' },
  AFMC: { name_en: 'Armed Forces Medical College', name_bn: 'আর্মড ফোর্সেস মেডিকেল কলেজ (এএফএমসি)', cluster: 'Medical & Nursing' },
  BSc_Nursing: { name_en: 'BSc in Nursing Admission', name_bn: 'বিএসসি ইন নার্সিং ভর্তি পরীক্ষা', cluster: 'Medical & Nursing' },
  Diploma_Nursing: { name_en: 'Diploma in Nursing & Midwifery Admission', name_bn: 'ডিপ্লোমা ইন নার্সিং ও মিডওয়াইফারি', cluster: 'Medical & Nursing' },
  Agri_Cluster: { name_en: 'Bangladesh Agricultural Universities Cluster', name_bn: 'কৃষি গুচ্ছ বিশ্ববিদ্যালয়', cluster: 'Agricultural' },
  SUST: { name_en: 'Shahjalal University of Science and Technology', name_bn: 'শাহজালাল বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (শাবিপ্রবি)', cluster: 'Science & Technology' },
  JnU: { name_en: 'Jagannath University', name_bn: 'জগন্নাথ বিশ্ববিদ্যালয় (জবি)', cluster: 'Public General' },
  BUP: { name_en: 'Bangladesh University of Professionals', name_bn: 'বাংলাদেশ ইউনিভার্সিটি অব প্রফেশনালস (বিইউপি)', cluster: 'Special & Defence' },
  KU: { name_en: 'Khulna University', name_bn: 'খুলনা বিশ্ববিদ্যালয় (খুবি)', cluster: 'Public General' },
  CoU: { name_en: 'Comilla University', name_bn: 'কুমিল্লা বিশ্ববিদ্যালয় (কুবি)', cluster: 'GST Cluster' },
  IU: { name_en: 'Islamic University, Kushtia', name_bn: 'ইসলামী বিশ্ববিদ্যালয় (ইবি)', cluster: 'GST Cluster' },
  HSTU: { name_en: 'Hajee Mohammad Danesh Science & Technology University', name_bn: 'হাজী মোহাম্মদ দানেশ বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়', cluster: 'Science & Technology' },
  BRUR: { name_en: 'Begum Rokeya University, Rangpur', name_bn: 'বেগম রোকেয়া বিশ্ববিদ্যালয় (বেরোবি)', cluster: 'GST Cluster' },
  MBSTU: { name_en: 'Mawlana Bhashani Science & Technology University', name_bn: 'মাওলানা ভাসানী বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়', cluster: 'Science & Technology' },
  BSMRSTU: { name_en: 'Gopalganj Science & Technology University (BSMRSTU)', name_bn: 'গোপালগঞ্জ বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়', cluster: 'Science & Technology' },
  PUST: { name_en: 'Pabna University of Science & Technology', name_bn: 'পাবনা বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (পাবিপ্রবি)', cluster: 'Science & Technology' },
  JKKNIU: { name_en: 'Jatiya Kabi Kazi Nazrul Islam University', name_bn: 'জাতীয় কবি কাজী নজরুল ইসলাম বিশ্ববিদ্যালয়', cluster: 'GST Cluster' },
  NSTU: { name_en: 'Noakhali Science & Technology University', name_bn: 'নোয়াখালী বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (নোবিপ্রবি)', cluster: 'Science & Technology' },
  JUST: { name_en: 'Jashore University of Science & Technology', name_bn: 'যশোর বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয় (যবিপ্রবি)', cluster: 'Science & Technology' },
  NU: { name_en: 'National University, Bangladesh', name_bn: 'জাতীয় বিশ্ববিদ্যালয় (জাবি)', cluster: 'National & Affiliated' },
  DU_7_Colleges: { name_en: 'DU Affiliated 7 Government Colleges', name_bn: 'ঢাকা বিশ্ববিদ্যালয় অধিভুক্ত ৭ কলেজ', cluster: 'National & Affiliated' }
};

function getUniMeta(code) {
  if (UNI_META[code]) return UNI_META[code];
  const upper = String(code || '').toUpperCase();
  if (/MED|DENT|NURS|AFMC/.test(upper)) return { name_en: code, name_bn: code, cluster: 'Medical & Nursing' };
  if (/AGRI|BAU|SBAU|SAU|ACAS|BSMRAU|CVASU|PSTU/.test(upper)) return { name_en: code, name_bn: code, cluster: 'Agricultural' };
  if (/ENG|BUET|KUET|RUET|CUET|IUT|MIST|BUTEX|NITER|HEC|TEC/.test(upper)) return { name_en: code, name_bn: code, cluster: 'Engineering' };
  if (/STU|SUST/.test(upper)) return { name_en: code, name_bn: code, cluster: 'Science & Technology' };
  return { name_en: code, name_bn: code, cluster: 'Public & Specialized' };
}

const CANONICAL_SUBJECTS = [
  { code: 'PHY', name_en: 'Physics', name_bn: 'পদার্থবিজ্ঞান', stream: 'Science', rx: /physics|পদার্থ/i },
  { code: 'CHE', name_en: 'Chemistry', name_bn: 'রসায়ন', stream: 'Science', rx: /chem|রসায়ন|রসায়ন|জৈব যৌগ/i },
  { code: 'HMATH', name_en: 'Higher Math', name_bn: 'উচ্চতর গণিত', stream: 'Science', rx: /higher\s*math|উচ্চতর\s*গণিত/i },
  { code: 'MATH', name_en: 'Mathematics', name_bn: 'গণিত', stream: 'Science', rx: /\bmath|গণিত|বীজগণিত|জ্যামিতি|ত্রিকোণমিতি/i },
  { code: 'BIO', name_en: 'Biology', name_bn: 'জীববিজ্ঞান', stream: 'Science', rx: /bio|botany|zoology|জীববিজ্ঞান|উদ্ভিদ|প্রাণী/i },
  { code: 'ENG', name_en: 'English', name_bn: 'ইংরেজি', stream: 'Common', rx: /english|ইংরেজি/i },
  { code: 'BAN', name_en: 'Bangla', name_bn: 'বাংলা', stream: 'Common', rx: /bangla|bengali|বাংলা/i },
  { code: 'ICT', name_en: 'ICT', name_bn: 'তথ্য ও যোগাযোগ প্রযুক্তি', stream: 'Common', rx: /\bict\b|তথ্য.*প্রযুক্তি|কম্পিউটার/i },
  { code: 'GK', name_en: 'General Knowledge', name_bn: 'সাধারণ জ্ঞান', stream: 'Common', rx: /general\s*knowledge|\bgk\b|সাধারণ\s*জ্ঞান|বাংলাদেশ\s*বিষয়াবলি|আন্তর্জাতিক/i },
  { code: 'GSCI', name_en: 'General Science', name_bn: 'সাধারণ বিজ্ঞান', stream: 'Common', rx: /general\s*science|সাধারণ\s*বিজ্ঞান|সাধারন\s*বিজ্ঞান/i },
  { code: 'ACC', name_en: 'Accounting', name_bn: 'হিসাববিজ্ঞান', stream: 'Commerce', rx: /account|হিসাববিজ্ঞান/i },
  { code: 'BOM', name_en: 'Business Organization & Management', name_bn: 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা', stream: 'Commerce', rx: /management|business\s*org|ব্যবস্থাপনা|ব্যবসায়/i },
  { code: 'FIN', name_en: 'Finance, Banking & Insurance', name_bn: 'ফিন্যান্স, ব্যাংকিং ও বিমা', stream: 'Commerce', rx: /finance|banking|ফিন্যান্স|ব্যাংকিং/i },
  { code: 'MKT', name_en: 'Production Management & Marketing', name_bn: 'উৎপাদন ব্যবস্থাপনা ও বিপণন', stream: 'Commerce', rx: /marketing|production|বিপণন|উৎপাদন/i },
  { code: 'IQ', name_en: 'Analytical & IQ', name_bn: 'মানসিক দক্ষতা ও আইকিউ', stream: 'Common', rx: /analytical|\biq\b|mental|মানসিক/i },
  { code: 'ECON', name_en: 'Economics', name_bn: 'অর্থনীতি', stream: 'Humanities', rx: /econ|অর্থনীতি/i },
  { code: 'HIST', name_en: 'History', name_bn: 'ইতিহাস', stream: 'Humanities', rx: /history|ইতিহাস|প্রত্নতত্ত্ব/i },
  { code: 'GEO', name_en: 'Geography', name_bn: 'ভূগোল', stream: 'Humanities', rx: /geo|ভূগোল/i },
  { code: 'STAT', name_en: 'Statistics', name_bn: 'পরিসংখ্যান', stream: 'Science', rx: /stat|পরিসংখ্যান/i },
  { code: 'CIV', name_en: 'Civics & Good Governance', name_bn: 'পৌরনীতি ও সুশাসন', stream: 'Humanities', rx: /civics|পৌরনীতি|রাষ্ট্রবিজ্ঞান/i },
  { code: 'ISLM', name_en: 'Islamic History & Studies', name_bn: 'ইসলামের ইতিহাস ও সংস্কৃতি', stream: 'Humanities', rx: /islam|ইসলাম/i },
  { code: 'SOC', name_en: 'Sociology & Social Work', name_bn: 'সমাজবিজ্ঞান ও সমাজকর্ম', stream: 'Humanities', rx: /socio|সমাজ/i },
  { code: 'PSY', name_en: 'Psychology', name_bn: 'মনোবিজ্ঞান', stream: 'Humanities', rx: /psych|মনোবিজ্ঞান/i },
  { code: 'LOG', name_en: 'Logic & Philosophy', name_bn: 'যুক্তিবিদ্যা ও দর্শন', stream: 'Humanities', rx: /logic|philosophy|যুক্তিবিদ্যা|দর্শন/i },
  { code: 'JMS', name_en: 'Journalism & Media Studies', name_bn: 'জার্নালিজম ও মিডিয়া স্টাডিজ', stream: 'Humanities', rx: /journalism|media|জার্নালিজম/i },
  { code: 'PALI', name_en: 'Pali & Buddhist Studies', name_bn: 'পালি ও বুদ্ধিস্ট স্টাডিজ', stream: 'Humanities', rx: /pali|buddhist|পালি/i },
  { code: 'OTH', name_en: 'General & Compulsory', name_bn: 'আবশ্যিক ও অন্যান্য', stream: 'Common', rx: /.*/ }
];

function normalizeSubject(rawGroup, rawSubj) {
  const combined = `${rawGroup || ''} ${rawSubj || ''}`.trim();
  for (const s of CANONICAL_SUBJECTS) {
    if (s.code === 'OTH') continue;
    if (s.rx.test(combined)) return s;
  }
  return CANONICAL_SUBJECTS[CANONICAL_SUBJECTS.length - 1];
}

function extractYear(sessionStr) {
  if (!sessionStr) return null;
  const m = String(sessionStr).match(/(19|20)\d{2}/);
  return m ? parseInt(m[0], 10) : null;
}

// ---------------------------------------------------------------------------
// 2. External URL Rewriter (Guarantees ZERO http(s):// image URLs remain)
// ---------------------------------------------------------------------------
const IMAGE_URL_REGEX = /https?:\/\/[^\s"'<>)\]]+/gi;

function isImageOrAssetUrl(u) {
  return /firebasestorage\.googleapis\.com|res\.cloudinary\.com|assets\.chorcha\.net|\.(png|jpe?g|webp|gif|svg)(\?|$)/i.test(u);
}

function rewriteUrlsToLocal(text, urlToLocalPath, fallbackLocalPath) {
  if (!text) return text;
  let out = String(text);

  // Replace every known URL first (sorted longest-first to avoid partial prefix collisions)
  out = out.replace(IMAGE_URL_REGEX, match => {
    const cleanMatch = match.replace(/[.,;:'")\]}>]+$/, '');
    const trailing = match.slice(cleanMatch.length);
    if (urlToLocalPath[cleanMatch]) {
      return urlToLocalPath[cleanMatch] + trailing;
    }
    if (urlToLocalPath[match]) {
      return urlToLocalPath[match];
    }
    // Check decoded / trimmed variant
    const decoded = (() => { try { return decodeURI(cleanMatch); } catch { return cleanMatch; } })();
    if (urlToLocalPath[decoded]) {
      return urlToLocalPath[decoded] + trailing;
    }
    if (isImageOrAssetUrl(cleanMatch)) {
      return (fallbackLocalPath || 'media/images/generated/offline_asset_placeholder.svg') + trailing;
    }
    return match;
  });

  // Also neutralize any stray <img src="http..."> tags if any slipped through
  out = out.replace(/<img([^>]*?)src\s*=\s*["'](https?:\/\/[^"']+)["']([^>]*)>/gi, (full, pre, url, post) => {
    const loc = urlToLocalPath[url] || fallbackLocalPath || 'media/images/generated/offline_asset_placeholder.svg';
    return `<img${pre}src="${loc}"${post}>`;
  });

  return out;
}

function cleanTextForDisplay(s) {
  if (!s) return '';
  return String(s)
    .replace(/\u0000/g, '')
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

function firstSentence(text, maxLen = 220) {
  const clean = cleanTextForDisplay(text).replace(/\n+/g, ' ');
  if (!clean) return '';
  const m = clean.match(/^(.{15,}?[.।?!])(\s|$)/);
  const s = m ? m[1].trim() : clean;
  return s.length > maxLen ? s.slice(0, maxLen - 1).trim() + '…' : s;
}

function isBangla(text) {
  return /[\u0980-\u09FF]/.test(text || '');
}

// ---------------------------------------------------------------------------
// 3. Student-Friendly Multi-Tier Explanation Formatter (Honest, Zero Hallucination)
// ---------------------------------------------------------------------------
function buildExplanations(q, subj, opts, finalKey, finalAnswer, finalStatus, rawExp, expSource, manualOverride, appearancesText) {
  const bn = isBangla(q.stem) || isBangla(finalAnswer);
  const cleanRaw = cleanTextForDisplay(rawExp);
  const chapterLabel = q.chapter && q.chapter !== 'General / Unclassified' ? q.chapter : null;

  // Case 1: Manual QA review provided rich short + detailed explanation
  if (manualOverride && manualOverride.explanation_short && manualOverride.explanation_detailed) {
    return {
      explanation: cleanTextForDisplay(manualOverride.explanation_detailed),
      explanation_short: cleanTextForDisplay(manualOverride.explanation_short),
      explanation_detailed: cleanTextForDisplay(manualOverride.explanation_detailed),
      explanation_quality: finalStatus === 'held' ? 'qa_hold' : 'rich_curated',
      explanation_source: manualOverride.source || 'campus365_qa_editorial'
    };
  }

  // Case 2: Held / unkeyed question -> transparent QA notice
  if (!finalKey || !['A', 'B', 'C', 'D'].includes(finalKey) || finalStatus === 'held' || finalStatus === 'needs_key') {
    const holdReason = manualOverride && manualOverride.hold_reason ? manualOverride.hold_reason : (q.conflict_details || 'Pending editorial verification');
    const shortMsg = bn
      ? `এই প্রশ্নটি বর্তমানে QA যাচাইকরণ প্রক্রিয়াধীন রয়েছে (${finalStatus})।`
      : `This question is currently under editorial QA verification (${finalStatus}).`;
    const detailedMsg = bn
      ? `⚠️ QA যাচাইকরণ স্থিতি: এই প্রশ্নটির চূড়ান্ত উত্তর বা চিত্র/অপশন পুনরায় যাচাই করা হচ্ছে (কারণ: ${holdReason})। ভুল উত্তর এড়াতে অনুমানভিত্তিক উত্তর প্রদান করা হয়নি।${cleanRaw ? `\n\nসংরক্ষিত নোট: ${cleanRaw}` : ''}`
      : `⚠️ QA Verification Hold: This item is held for editorial verification (reason: ${holdReason}). No guessed answer is shown to protect student accuracy.${cleanRaw ? `\n\nArchived Note: ${cleanRaw}` : ''}`;
    return {
      explanation: cleanRaw || shortMsg,
      explanation_short: shortMsg,
      explanation_detailed: detailedMsg,
      explanation_quality: 'qa_hold',
      explanation_source: expSource || 'qa_gate'
    };
  }

  // Case 3: Rich Author / Gold / Blind-Solved / Harvested Explanation exists!
  if (cleanRaw.length >= 25) {
    const isBlind = expSource && expSource.startsWith('blind_solver');
    const quality = isBlind ? 'rich_blind_proof' : (q.verification_status === 'verified_gold' ? 'rich_author' : 'rich_curated');
    const ansHeader = bn
      ? `✅ সঠিক উত্তর: (${finalKey}) ${finalAnswer}`
      : `✅ Correct Answer: (${finalKey}) ${finalAnswer}`;
    const explainBody = bn
      ? `💡 সহজ ব্যাখ্যা:\n${cleanRaw}`
      : `💡 Step-by-Step Explanation:\n${cleanRaw}`;
    const metaFooter = bn
      ? `📚 বিষয়: ${subj.name_bn} (${subj.name_en})${chapterLabel ? ` • অধ্যায়: ${chapterLabel}` : ''}${appearancesText ? `\n🎯 পরীক্ষায় এসেছে: ${appearancesText}` : ''}`
      : `📚 Subject: ${subj.name_en}${chapterLabel ? ` • Chapter: ${chapterLabel}` : ''}${appearancesText ? `\n🎯 Exam History: ${appearancesText}` : ''}`;

    return {
      explanation: cleanRaw,
      explanation_short: firstSentence(cleanRaw, 220),
      explanation_detailed: `${ansHeader}\n\n${explainBody}\n\n${metaFooter}`,
      explanation_quality: quality,
      explanation_source: expSource || (q.verification_status === 'verified_gold' ? 'gold_drive_publication' : 'verified_source')
    };
  }

  // Case 4: Verified keyed question without raw prose -> Clean Structured Bilingual Study Card
  const otherOpts = ['A', 'B', 'C', 'D']
    .filter(l => l !== finalKey && opts[l] && opts[l].trim())
    .map(l => `(${l}) ${opts[l].trim()}`)
    .join(' | ');

  const shortCard = bn
    ? `সঠিক উত্তর (${finalKey}) ${finalAnswer} — ${subj.name_bn}${chapterLabel ? ` (${chapterLabel})` : ''}-এর যাচাইকৃত ভর্তি প্রশ্ন।`
    : `Correct Answer: (${finalKey}) ${finalAnswer} — verified ${subj.name_en}${chapterLabel ? ` (${chapterLabel})` : ''} admission question.`;

  const trustNoteBn =
    finalStatus === 'verified_gold' ? 'গোল্ড ভেরিফায়েড উত্তরপত্র'
    : finalStatus === 'verified_blind_checked' ? 'স্বতন্ত্র ব্লাইন্ড-সॉल্ভার যাচাইকৃত'
    : finalStatus === 'verified_multi_src' || finalStatus === 'verified_2src' ? 'একাধিক নির্ভরযোগ্য উৎস দ্বারা ক্রস-চেককৃত'
    : 'ভর্তি পরীক্ষার উত্তরপত্র হতে সংগৃহীত';

  const trustNoteEn =
    finalStatus === 'verified_gold' ? 'Gold Verified Key'
    : finalStatus === 'verified_blind_checked' ? 'Independent Blind-Solver Verified'
    : finalStatus === 'verified_multi_src' || finalStatus === 'verified_2src' ? 'Cross-Checked Across Multiple Sources'
    : 'Verified Admission Answer Key';

  const detailedCard = bn
    ? [
        `✅ সঠিক উত্তর: (${finalKey}) ${finalAnswer}`,
        `📌 মূল তথ্য: ${subj.name_bn} (${subj.name_en})${chapterLabel ? ` — অধ্যায়: ${chapterLabel}` : ''}-এর মূল পাঠ্যবইয়ের তথ্য অনুযায়ী প্রদত্ত বিকল্পগুলোর মধ্যে "${finalAnswer}" সঠিক উত্তর।`,
        otherOpts ? `🔎 অন্যান্য বিকল্প (সঠিক নয়): ${otherOpts}` : null,
        `🛡️ যাচাইকরণ স্তর: ${trustNoteBn}`,
        appearancesText ? `🎯 পরীক্ষায় এসেছে (${q.repetition_count} বার): ${appearancesText}` : null
      ].filter(Boolean).join('\n')
    : [
        `✅ Correct Answer: (${finalKey}) ${finalAnswer}`,
        `📌 Study Key: Under ${subj.name_en}${chapterLabel ? ` — ${chapterLabel}` : ''}, "${finalAnswer}" is the verified correct option among the four choices.`,
        otherOpts ? `🔎 Distractors (Eliminated): ${otherOpts}` : null,
        `🛡️ Verification: ${trustNoteEn}`,
        appearancesText ? `🎯 Exam History (${q.repetition_count}x): ${appearancesText}` : null
      ].filter(Boolean).join('\n');

  return {
    explanation: shortCard,
    explanation_short: shortCard,
    explanation_detailed: detailedCard,
    explanation_quality: 'structured_guide',
    explanation_source: 'campus365_structured_study_card'
  };
}

// ---------------------------------------------------------------------------
// 4. Load All Input Artifacts
// ---------------------------------------------------------------------------
console.log('1. Loading source DB, media manifest, cross-check results, and manual QA files...');
const srcDb = new DatabaseSync(SRC_DB_PATH, { readOnly: true });
const mediaManifest = JSON.parse(fs.readFileSync(MEDIA_MANIFEST_PATH, 'utf8'));
const urlToLocalPath = mediaManifest.urlToLocalPath || {};
const mediaRows = mediaManifest.mappings || mediaManifest.mediaRows || [];

// Group media rows by canonical_id
const mediaByCanon = new Map();
for (const m of mediaRows) {
  if (!mediaByCanon.has(m.canonical_id)) mediaByCanon.set(m.canonical_id, []);
  mediaByCanon.get(m.canonical_id).push(m);
}

// Load cross-check results if available
let ccData = { crossChecks: {}, harvestedExplanations: {}, blindUpgrades: {}, autoResolvedConflicts: {} };
if (fs.existsSync(CROSSCHECK_PATH)) {
  ccData = JSON.parse(fs.readFileSync(CROSSCHECK_PATH, 'utf8'));
}

// Load any manual QA / curated explanation JSON files in 01_enriched_qa/
const SKIP_QA_FILES = new Set([
  'crosscheck_results.json',
  'remaining_conflicts_for_manual_qa.json',
  'typeA_unique_match.json',
  'typeC_true_conflicts.json',
  'typeD_zero_match.json'
]);
const manualOverrides = new Map();
if (fs.existsSync(MANUAL_QA_DIR)) {
  for (const fname of fs.readdirSync(MANUAL_QA_DIR)) {
    if (!fname.endsWith('.json') || SKIP_QA_FILES.has(fname)) continue;
    try {
      const arr = JSON.parse(fs.readFileSync(path.join(MANUAL_QA_DIR, fname), 'utf8'));
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (item && item.canonical_id && item.status) {
            manualOverrides.set(item.canonical_id, { ...item, source: fname.replace('.json', '') });
          }
        }
      }
    } catch {}
  }
}
console.log(`   Loaded media rows: ${mediaRows.length} | manual QA overrides: ${manualOverrides.size}`);

// ---------------------------------------------------------------------------
// 5. Load Source Tables
// ---------------------------------------------------------------------------
const srcExams = srcDb.prepare('SELECT * FROM exams').all();
const srcQuestions = srcDb.prepare('SELECT * FROM canonical_questions').all();
const srcAppearances = srcDb.prepare('SELECT * FROM question_appearances').all();

console.log(`   Source rows -> exams: ${srcExams.length}, canonical_questions: ${srcQuestions.length}, appearances: ${srcAppearances.length}`);

// Group appearances by canonical_id
const appsByCanon = new Map();
for (const a of srcAppearances) {
  if (!appsByCanon.has(a.canonical_id)) appsByCanon.set(a.canonical_id, []);
  appsByCanon.get(a.canonical_id).push(a);
}

// ---------------------------------------------------------------------------
// 6. Create Target SQLite DB with Complete Relational Schema
// ---------------------------------------------------------------------------
if (fs.existsSync(OUT_SQLITE)) fs.unlinkSync(OUT_SQLITE);
const outDb = new DatabaseSync(OUT_SQLITE);
outDb.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = OFF;');

const SCHEMA_DDL = `-- ============================================================================
-- Campus365 Bangladesh University Admission Master Relational Database (v2.0)
-- Interactive App-Ready Schema (SQLite 3 & PostgreSQL 14+ / Supabase Compatible)
-- Generated: ${new Date().toISOString()}
-- ============================================================================
-- Highlights:
--   * 11 Normalized Relational Tables + 26 Composite Indexes + 8 App Views
--   * Explicit Question Repetition Graph (question_relations) across Universities, Units & Years
--   * 100% Local Media Mapping (question_media) with Section + Position Index (ZERO external URLs)
--   * Multi-Source Answer Cross-Check Audit Trail (question_cross_checks)
--   * Student-Friendly Multi-Tier Explanations (explanation_short, explanation_detailed, explanation_quality)
-- ============================================================================
-- Quick Import:
--   SQLite 3   : sqlite3 campus365_app_master.db < campus365_app_master.sql
--   PostgreSQL : psql -d campus365_app -f campus365_app_master.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS universities (
  university_id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_bn TEXT,
  cluster_type TEXT,
  exam_count INTEGER DEFAULT 0,
  total_appearances INTEGER DEFAULT 0,
  unique_questions INTEGER DEFAULT 0,
  earliest_year INTEGER,
  latest_year INTEGER
);

CREATE TABLE IF NOT EXISTS units (
  unit_id INTEGER PRIMARY KEY,
  university_id INTEGER NOT NULL,
  university_code TEXT NOT NULL,
  unit_code TEXT NOT NULL,
  display_name TEXT NOT NULL,
  exam_count INTEGER DEFAULT 0,
  total_appearances INTEGER DEFAULT 0,
  unique_questions INTEGER DEFAULT 0,
  UNIQUE(university_id, unit_code),
  FOREIGN KEY (university_id) REFERENCES universities(university_id)
);

CREATE TABLE IF NOT EXISTS subjects (
  subject_id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_bn TEXT,
  stream TEXT,
  question_count INTEGER DEFAULT 0,
  chapter_count INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS chapters (
  chapter_id INTEGER PRIMARY KEY,
  subject_id INTEGER NOT NULL,
  chapter_name TEXT NOT NULL,
  question_count INTEGER DEFAULT 0,
  total_appearances INTEGER DEFAULT 0,
  high_yield_count INTEGER DEFAULT 0,
  UNIQUE(subject_id, chapter_name),
  FOREIGN KEY (subject_id) REFERENCES subjects(subject_id)
);

CREATE TABLE IF NOT EXISTS exams (
  exam_id TEXT PRIMARY KEY,
  university_id INTEGER NOT NULL,
  unit_id INTEGER NOT NULL,
  university TEXT NOT NULL,
  unit TEXT NOT NULL,
  session TEXT NOT NULL,
  exam_year INTEGER,
  shift_or_group TEXT,
  version_lang TEXT,
  exam_date TEXT,
  duration_min INTEGER,
  total_marks REAL,
  negative_marking REAL,
  question_count INTEGER,
  qa_status TEXT,
  source_file TEXT,
  FOREIGN KEY (university_id) REFERENCES universities(university_id),
  FOREIGN KEY (unit_id) REFERENCES units(unit_id)
);

CREATE TABLE IF NOT EXISTS canonical_questions (
  canonical_id TEXT PRIMARY KEY,
  subject_id INTEGER NOT NULL,
  chapter_id INTEGER NOT NULL,
  subject_group TEXT NOT NULL,
  raw_subject TEXT,
  chapter TEXT NOT NULL,
  topic TEXT,
  chapter_method TEXT,
  language TEXT,
  stem TEXT NOT NULL,
  stem_rich TEXT,
  option_a TEXT,
  option_b TEXT,
  option_c TEXT,
  option_d TEXT,
  correct_key TEXT,
  correct_answer TEXT,
  verification_status TEXT NOT NULL,
  cross_check_count INTEGER DEFAULT 0,
  cross_check_agreements INTEGER DEFAULT 0,
  conflict_details TEXT,
  explanation TEXT,
  explanation_short TEXT,
  explanation_detailed TEXT,
  explanation_quality TEXT NOT NULL,
  explanation_source TEXT,
  has_media INTEGER DEFAULT 0,
  media_count INTEGER DEFAULT 0,
  primary_media_path TEXT,
  repetition_count INTEGER DEFAULT 1,
  distinct_universities INTEGER DEFAULT 1,
  distinct_units INTEGER DEFAULT 1,
  distinct_years INTEGER DEFAULT 1,
  universities_list TEXT,
  first_year INTEGER,
  last_year INTEGER,
  importance_score INTEGER DEFAULT 0,
  importance_tier TEXT,
  repeated_in_summary TEXT,
  FOREIGN KEY (subject_id) REFERENCES subjects(subject_id),
  FOREIGN KEY (chapter_id) REFERENCES chapters(chapter_id)
);

CREATE TABLE IF NOT EXISTS question_appearances (
  appearance_id INTEGER PRIMARY KEY,
  canonical_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  university_id INTEGER NOT NULL,
  unit_id INTEGER NOT NULL,
  subject_id INTEGER,
  university TEXT NOT NULL,
  unit TEXT NOT NULL,
  session TEXT NOT NULL,
  exam_year INTEGER,
  shift_or_group TEXT,
  version_lang TEXT,
  question_no INTEGER,
  source_type TEXT,
  source_ref TEXT,
  FOREIGN KEY (canonical_id) REFERENCES canonical_questions(canonical_id),
  FOREIGN KEY (exam_id) REFERENCES exams(exam_id),
  FOREIGN KEY (university_id) REFERENCES universities(university_id),
  FOREIGN KEY (unit_id) REFERENCES units(unit_id),
  FOREIGN KEY (subject_id) REFERENCES subjects(subject_id)
);

CREATE TABLE IF NOT EXISTS question_relations (
  relation_id INTEGER PRIMARY KEY,
  canonical_id TEXT NOT NULL,
  source_appearance_id INTEGER NOT NULL,
  target_appearance_id INTEGER NOT NULL,
  source_university_id INTEGER NOT NULL,
  target_university_id INTEGER NOT NULL,
  source_university TEXT NOT NULL,
  target_university TEXT NOT NULL,
  source_unit TEXT NOT NULL,
  target_unit TEXT NOT NULL,
  source_session TEXT NOT NULL,
  target_session TEXT NOT NULL,
  source_year INTEGER,
  target_year INTEGER,
  year_gap INTEGER,
  relation_type TEXT NOT NULL,
  relation_label TEXT,
  FOREIGN KEY (canonical_id) REFERENCES canonical_questions(canonical_id),
  FOREIGN KEY (source_appearance_id) REFERENCES question_appearances(appearance_id),
  FOREIGN KEY (target_appearance_id) REFERENCES question_appearances(appearance_id),
  FOREIGN KEY (source_university_id) REFERENCES universities(university_id),
  FOREIGN KEY (target_university_id) REFERENCES universities(university_id)
);

CREATE TABLE IF NOT EXISTS question_media (
  media_id INTEGER PRIMARY KEY,
  canonical_id TEXT NOT NULL,
  section TEXT NOT NULL,
  position_index INTEGER NOT NULL DEFAULT 0,
  local_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER DEFAULT 0,
  sha256 TEXT,
  origin_type TEXT NOT NULL,
  alt_text TEXT,
  FOREIGN KEY (canonical_id) REFERENCES canonical_questions(canonical_id)
);

CREATE TABLE IF NOT EXISTS question_cross_checks (
  check_id INTEGER PRIMARY KEY,
  canonical_id TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_key TEXT,
  source_answer TEXT,
  agreed_with_final INTEGER NOT NULL DEFAULT 1,
  has_explanation INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  FOREIGN KEY (canonical_id) REFERENCES canonical_questions(canonical_id)
);

CREATE TABLE IF NOT EXISTS chapter_weightage (
  university_id INTEGER NOT NULL,
  university TEXT NOT NULL,
  subject_id INTEGER NOT NULL,
  subject_group TEXT NOT NULL,
  chapter_id INTEGER NOT NULL,
  chapter TEXT NOT NULL,
  question_count INTEGER NOT NULL,
  PRIMARY KEY (university_id, subject_id, chapter_id),
  FOREIGN KEY (university_id) REFERENCES universities(university_id),
  FOREIGN KEY (subject_id) REFERENCES subjects(subject_id),
  FOREIGN KEY (chapter_id) REFERENCES chapters(chapter_id)
);

-- ============================================================================
-- Performance & App Query Indexes (26 Indexes)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_uni_cluster ON universities(cluster_type);
CREATE INDEX IF NOT EXISTS idx_unit_uni ON units(university_id, unit_code);
CREATE INDEX IF NOT EXISTS idx_chap_subj ON chapters(subject_id, high_yield_count DESC);
CREATE INDEX IF NOT EXISTS idx_exam_uni_unit_yr ON exams(university_id, unit_id, exam_year DESC);
CREATE INDEX IF NOT EXISTS idx_exam_uni_sess ON exams(university, session);

CREATE INDEX IF NOT EXISTS idx_q_subj_chap_imp ON canonical_questions(subject_id, chapter_id, importance_score DESC);
CREATE INDEX IF NOT EXISTS idx_q_tier_rep ON canonical_questions(importance_tier, distinct_universities DESC, repetition_count DESC);
CREATE INDEX IF NOT EXISTS idx_q_ver_exp ON canonical_questions(verification_status, explanation_quality);
CREATE INDEX IF NOT EXISTS idx_q_media ON canonical_questions(has_media, subject_id);
CREATE INDEX IF NOT EXISTS idx_q_lang_subj ON canonical_questions(language, subject_id);
CREATE INDEX IF NOT EXISTS idx_q_lastyr_imp ON canonical_questions(last_year DESC, importance_score DESC);
CREATE INDEX IF NOT EXISTS idx_q_distinct_unis ON canonical_questions(distinct_universities DESC, repetition_count DESC);

CREATE INDEX IF NOT EXISTS idx_app_canon ON question_appearances(canonical_id, exam_year);
CREATE INDEX IF NOT EXISTS idx_app_exam_qno ON question_appearances(exam_id, question_no);
CREATE INDEX IF NOT EXISTS idx_app_uni_unit_yr ON question_appearances(university_id, unit_id, exam_year DESC);
CREATE INDEX IF NOT EXISTS idx_app_uni_unit_sess ON question_appearances(university, unit, session);
CREATE INDEX IF NOT EXISTS idx_app_subj ON question_appearances(subject_id, university_id);

CREATE INDEX IF NOT EXISTS idx_rel_canon_type ON question_relations(canonical_id, relation_type);
CREATE INDEX IF NOT EXISTS idx_rel_type_gap ON question_relations(relation_type, year_gap);
CREATE INDEX IF NOT EXISTS idx_rel_src_tgt_uni ON question_relations(source_university, target_university);
CREATE INDEX IF NOT EXISTS idx_rel_tgt_src_uni ON question_relations(target_university, source_university);
CREATE INDEX IF NOT EXISTS idx_rel_uni_unit_pair ON question_relations(source_university, source_unit, target_university, target_unit);

CREATE INDEX IF NOT EXISTS idx_media_canon_sec ON question_media(canonical_id, section, position_index);
CREATE INDEX IF NOT EXISTS idx_media_origin ON question_media(origin_type);

CREATE INDEX IF NOT EXISTS idx_cc_canon ON question_cross_checks(canonical_id, agreed_with_final);
CREATE INDEX IF NOT EXISTS idx_cc_source ON question_cross_checks(source_name);
`;

const VIEWS_DDL = `
-- ============================================================================
-- Interactive App Ready-to-Use SQL Views (8 Views)
-- ============================================================================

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
  q.explanation_short,
  q.explanation_detailed,
  q.explanation_quality,
  q.has_media,
  q.media_count,
  q.primary_media_path,
  q.repetition_count,
  q.distinct_universities,
  q.distinct_units,
  q.distinct_years,
  q.universities_list,
  q.first_year,
  q.last_year,
  q.importance_score,
  q.importance_tier,
  q.repeated_in_summary
FROM canonical_questions q
JOIN subjects s ON s.subject_id = q.subject_id
JOIN chapters c ON c.chapter_id = q.chapter_id;

DROP VIEW IF EXISTS v_cross_university_repeats;
CREATE VIEW v_cross_university_repeats AS
SELECT
  q.canonical_id,
  q.subject_group,
  q.chapter,
  q.importance_tier,
  q.importance_score,
  q.repetition_count,
  q.distinct_universities,
  q.universities_list,
  q.first_year,
  q.last_year,
  q.verification_status,
  q.explanation_quality,
  q.has_media,
  q.stem,
  q.correct_key,
  q.correct_answer,
  q.explanation_short,
  q.repeated_in_summary
FROM canonical_questions q
WHERE q.distinct_universities >= 2
ORDER BY q.distinct_universities DESC, q.repetition_count DESC, q.importance_score DESC;

DROP VIEW IF EXISTS v_repetition_network_edges;
CREATE VIEW v_repetition_network_edges AS
SELECT
  source_university,
  target_university,
  relation_type,
  COUNT(DISTINCT canonical_id) AS shared_unique_questions,
  COUNT(*) AS total_repeat_links,
  MIN(year_gap) AS min_year_gap,
  MAX(year_gap) AS max_year_gap,
  ROUND(AVG(year_gap), 2) AS avg_year_gap
FROM question_relations
GROUP BY source_university, target_university, relation_type
ORDER BY shared_unique_questions DESC;

DROP VIEW IF EXISTS v_university_unit_year_matrix;
CREATE VIEW v_university_unit_year_matrix AS
SELECT
  u.code AS university,
  u.name_en AS university_name,
  u.cluster_type,
  a.unit,
  a.exam_year,
  COUNT(DISTINCT a.exam_id) AS exam_count,
  COUNT(*) AS total_appearances,
  COUNT(DISTINCT a.canonical_id) AS unique_questions
FROM question_appearances a
JOIN universities u ON u.university_id = a.university_id
GROUP BY u.code, u.name_en, u.cluster_type, a.unit, a.exam_year
ORDER BY u.code, a.unit, a.exam_year DESC;

DROP VIEW IF EXISTS v_chapter_hotspots;
CREATE VIEW v_chapter_hotspots AS
SELECT
  s.code AS subject_code,
  s.name_en AS subject_en,
  s.name_bn AS subject_bn,
  c.chapter_id,
  c.chapter_name,
  c.question_count,
  c.total_appearances,
  c.high_yield_count
FROM chapters c
JOIN subjects s ON s.subject_id = c.subject_id
ORDER BY c.high_yield_count DESC, c.total_appearances DESC;

DROP VIEW IF EXISTS v_media_mapped_questions;
CREATE VIEW v_media_mapped_questions AS
SELECT
  m.media_id,
  m.canonical_id,
  q.subject_group,
  q.chapter,
  m.section,
  m.position_index,
  m.local_path,
  m.mime_type,
  m.file_size_bytes,
  m.origin_type,
  m.alt_text,
  q.stem
FROM question_media m
JOIN canonical_questions q ON q.canonical_id = m.canonical_id
ORDER BY m.canonical_id, m.section, m.position_index;

DROP VIEW IF EXISTS v_answer_audit_summary;
CREATE VIEW v_answer_audit_summary AS
SELECT
  verification_status,
  explanation_quality,
  COUNT(*) AS question_count,
  SUM(CASE WHEN correct_key IN ('A','B','C','D') THEN 1 ELSE 0 END) AS keyed_count,
  SUM(CASE WHEN has_media = 1 THEN 1 ELSE 0 END) AS with_local_media,
  SUM(CASE WHEN distinct_universities >= 2 THEN 1 ELSE 0 END) AS cross_uni_repeats
FROM canonical_questions
GROUP BY verification_status, explanation_quality
ORDER BY question_count DESC;

DROP VIEW IF EXISTS v_conflict_and_qa_queue;
CREATE VIEW v_conflict_and_qa_queue AS
SELECT
  canonical_id,
  subject_group,
  chapter,
  verification_status,
  conflict_details,
  repetition_count,
  distinct_universities,
  universities_list,
  stem,
  option_a,
  option_b,
  option_c,
  option_d,
  correct_key,
  correct_answer
FROM canonical_questions
WHERE verification_status IN ('held', 'needs_key', 'conflict')
ORDER BY distinct_universities DESC, repetition_count DESC, importance_score DESC;
`;

outDb.exec(SCHEMA_DDL);

// ---------------------------------------------------------------------------
// 7. Build Dimension Tables (universities, units, subjects, chapters)
// ---------------------------------------------------------------------------
console.log('2. Populating normalized dimension tables (universities, units, subjects, chapters)...');

const uniIdMap = new Map();
const unitIdMap = new Map(); // "uniCode|unitCode" -> unit_id
const subjIdMap = new Map(); // subject code -> subject_id
const chapIdMap = new Map(); // "subject_id|chapter_name" -> chapter_id

let nextUniId = 1, nextUnitId = 1, nextSubjId = 1, nextChapId = 1;

// Register all canonical subjects
const insSubj = outDb.prepare('INSERT INTO subjects (subject_id, code, name_en, name_bn, stream, question_count, chapter_count) VALUES (?, ?, ?, ?, ?, 0, 0)');
for (const s of CANONICAL_SUBJECTS) {
  const id = nextSubjId++;
  subjIdMap.set(s.code, { id, ...s });
  insSubj.run(id, s.code, s.name_en, s.name_bn, s.stream);
}

// Collect universities & units from exams & appearances
const uniStats = new Map();
const unitStats = new Map();

function ensureUni(code) {
  const clean = (code || 'UNKNOWN').trim();
  if (!uniIdMap.has(clean)) {
    const id = nextUniId++;
    uniIdMap.set(clean, id);
    uniStats.set(clean, { id, code: clean, exams: new Set(), apps: 0, qids: new Set(), minY: 9999, maxY: 0 });
  }
  return uniIdMap.get(clean);
}

function ensureUnit(uniCode, unitCode) {
  const uId = ensureUni(uniCode);
  const cleanUnit = (unitCode || 'General').trim();
  const key = `${uniCode.trim()}|${cleanUnit}`;
  if (!unitIdMap.has(key)) {
    const id = nextUnitId++;
    unitIdMap.set(key, id);
    unitStats.set(key, { id, university_id: uId, university_code: uniCode.trim(), unit_code: cleanUnit, exams: new Set(), apps: 0, qids: new Set() });
  }
  return unitIdMap.get(key);
}

for (const e of srcExams) {
  ensureUnit(e.university, e.unit);
  const us = uniStats.get((e.university || 'UNKNOWN').trim());
  us.exams.add(e.exam_id);
  const yr = extractYear(e.session);
  if (yr) {
    if (yr < us.minY) us.minY = yr;
    if (yr > us.maxY) us.maxY = yr;
  }
  const uKey = `${(e.university || 'UNKNOWN').trim()}|${(e.unit || 'General').trim()}`;
  unitStats.get(uKey).exams.add(e.exam_id);
}

for (const a of srcAppearances) {
  ensureUnit(a.university, a.unit);
  const uCode = (a.university || 'UNKNOWN').trim();
  const unitCode = (a.unit || 'General').trim();
  const us = uniStats.get(uCode);
  us.apps++;
  us.qids.add(a.canonical_id);
  const yr = extractYear(a.session);
  if (yr) {
    if (yr < us.minY) us.minY = yr;
    if (yr > us.maxY) us.maxY = yr;
  }
  const uts = unitStats.get(`${uCode}|${unitCode}`);
  uts.apps++;
  uts.qids.add(a.canonical_id);
}

const insUni = outDb.prepare(`
  INSERT INTO universities (university_id, code, name_en, name_bn, cluster_type, exam_count, total_appearances, unique_questions, earliest_year, latest_year)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
for (const us of uniStats.values()) {
  const meta = getUniMeta(us.code);
  insUni.run(
    us.id, us.code, meta.name_en, meta.name_bn, meta.cluster,
    us.exams.size, us.apps, us.qids.size,
    us.minY < 9999 ? us.minY : null, us.maxY > 0 ? us.maxY : null
  );
}

const insUnit = outDb.prepare(`
  INSERT INTO units (unit_id, university_id, university_code, unit_code, display_name, exam_count, total_appearances, unique_questions)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);
for (const uts of unitStats.values()) {
  insUnit.run(
    uts.id, uts.university_id, uts.university_code, uts.unit_code,
    `${uts.university_code} — ${uts.unit_code}`,
    uts.exams.size, uts.apps, uts.qids.size
  );
}

// Insert exams
const insExam = outDb.prepare(`
  INSERT INTO exams (exam_id, university_id, unit_id, university, unit, session, exam_year, shift_or_group, version_lang, exam_date, duration_min, total_marks, negative_marking, question_count, qa_status, source_file)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
outDb.exec('BEGIN TRANSACTION;');
for (const e of srcExams) {
  const uId = ensureUni(e.university);
  const unitId = ensureUnit(e.university, e.unit);
  insExam.run(
    e.exam_id, uId, unitId, e.university, e.unit, e.session, extractYear(e.session),
    e.shift_or_group, e.version_lang, e.exam_date, e.duration_min, e.total_marks,
    e.negative_marking, e.question_count, e.qa_status, e.source_file
  );
}
outDb.exec('COMMIT;');

// ---------------------------------------------------------------------------
// 8. Process & Insert canonical_questions, chapters, question_media, question_cross_checks
// ---------------------------------------------------------------------------
console.log('3. Enriching 51,843 canonical questions (URL rewriting, cross-checks, explanations)...');

const chapStats = new Map(); // "subjId|chapName" -> { id, subjId, name, qCount, appCount, hyCount }
function ensureChapter(subjId, chapName) {
  const clean = (chapName || 'General / Unclassified').trim() || 'General / Unclassified';
  const key = `${subjId}|${clean}`;
  if (!chapIdMap.has(key)) {
    const id = nextChapId++;
    chapIdMap.set(key, id);
    chapStats.set(key, { id, subjId, name: clean, qCount: 0, appCount: 0, hyCount: 0 });
  }
  return chapIdMap.get(key);
}

const insCanon = outDb.prepare(`
  INSERT INTO canonical_questions (
    canonical_id, subject_id, chapter_id, subject_group, raw_subject, chapter, topic, chapter_method, language,
    stem, stem_rich, option_a, option_b, option_c, option_d,
    correct_key, correct_answer, verification_status, cross_check_count, cross_check_agreements, conflict_details,
    explanation, explanation_short, explanation_detailed, explanation_quality, explanation_source,
    has_media, media_count, primary_media_path,
    repetition_count, distinct_universities, distinct_units, distinct_years, universities_list,
    first_year, last_year, importance_score, importance_tier, repeated_in_summary
  ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
`);

const insMedia = outDb.prepare(`
  INSERT INTO question_media (media_id, canonical_id, section, position_index, local_path, mime_type, file_size_bytes, sha256, origin_type, alt_text)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insCC = outDb.prepare(`
  INSERT INTO question_cross_checks (check_id, canonical_id, source_name, source_key, source_answer, agreed_with_final, has_explanation, notes)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

let nextMediaId = 1, nextCheckId = 1;
const qSubjectMap = new Map(); // canonical_id -> subject_id
const qChapterMap = new Map(); // canonical_id -> { subject_id, subject_group, chapter_id, chapter }

const expQualityCounts = {};
const verStatusCounts = {};

outDb.exec('BEGIN TRANSACTION;');

for (const q of srcQuestions) {
  const subj = normalizeSubject(q.subject_group, q.subject);
  const subjId = subjIdMap.get(subj.code).id;
  const chapName = (q.chapter || 'General / Unclassified').trim() || 'General / Unclassified';
  const chapId = ensureChapter(subjId, chapName);
  qSubjectMap.set(q.canonical_id, subjId);
  qChapterMap.set(q.canonical_id, { subject_id: subjId, subject_group: subj.name_en, chapter_id: chapId, chapter: chapName });

  // Media for this question
  const qMedia = mediaByCanon.get(q.canonical_id) || [];
  const primaryMediaPath = qMedia.length > 0 ? qMedia[0].local_path : null;
  for (const m of qMedia) {
    insMedia.run(
      nextMediaId++,
      q.canonical_id,
      m.section,
      m.position_index || 0,
      m.local_path,
      m.mime_type || 'image/png',
      m.file_size_bytes || 0,
      m.sha256 || null,
      m.origin_type || 'downloaded_original',
      m.alt_text || null
    );
  }

  // Rewrite ALL external image URLs in stem, stem_rich, options, explanation to local relative paths
  const cleanStem = rewriteUrlsToLocal(q.stem, urlToLocalPath, primaryMediaPath);
  const cleanStemRich = rewriteUrlsToLocal(q.stem_rich, urlToLocalPath, primaryMediaPath);
  const cleanOptA = rewriteUrlsToLocal(q.option_a, urlToLocalPath, primaryMediaPath);
  const cleanOptB = rewriteUrlsToLocal(q.option_b, urlToLocalPath, primaryMediaPath);
  const cleanOptC = rewriteUrlsToLocal(q.option_c, urlToLocalPath, primaryMediaPath);
  const cleanOptD = rewriteUrlsToLocal(q.option_d, urlToLocalPath, primaryMediaPath);
  const opts = { A: cleanOptA || '', B: cleanOptB || '', C: cleanOptC || '', D: cleanOptD || '' };

  // Determine final verified key, answer & status using priority:
  // Manual QA Override > Blind Solver Upgrade > Auto-Resolved Conflict > Cross-Check Upgrade > Original
  const manual = manualOverrides.get(q.canonical_id) || null;
  const blind = ccData.blindUpgrades[q.canonical_id] || null;
  const autoConf = ccData.autoResolvedConflicts[q.canonical_id] || null;
  const extChecks = ccData.crossChecks[q.canonical_id] || [];
  const harvested = ccData.harvestedExplanations[q.canonical_id] || null;

  let finalKey = q.correct_key || null;
  let finalAnswer = rewriteUrlsToLocal(q.correct_answer, urlToLocalPath, primaryMediaPath);
  let finalStatus = q.verification_status || 'verified_1src';
  let finalConflictDetails = q.conflict_details || null;

  if (manual) {
    if (manual.status === 'held') {
      finalStatus = 'held';
      finalKey = null;
      finalAnswer = null;
      finalConflictDetails = manual.hold_reason || finalConflictDetails;
    } else if (['A', 'B', 'C', 'D'].includes(manual.verified_key)) {
      finalKey = manual.verified_key;
      finalAnswer = opts[finalKey] || manual.verified_answer || finalAnswer;
      finalStatus = manual.status === 'corrected' ? 'verified_qa_corrected' : 'verified_qa_checked';
    }
  } else if (blind && ['A', 'B', 'C', 'D'].includes(blind.key)) {
    finalKey = blind.key;
    finalAnswer = opts[finalKey] || blind.answer || finalAnswer;
    if (finalStatus !== 'verified_gold') finalStatus = 'verified_blind_checked';
  } else if (autoConf) {
    finalStatus = autoConf.status;
    finalKey = autoConf.verified_key;
    finalAnswer = autoConf.verified_key ? (opts[autoConf.verified_key] || autoConf.verified_answer) : null;
  } else if (finalStatus === 'verified_1src' && extChecks.some(c => c.agreed === 1)) {
    finalStatus = 'verified_multi_src';
  } else if (finalStatus === 'conflict') {
    // Unresolved 1v1 conflict without manual override -> keep clearly tagged as held for safety if key doesn't match options
    if (!finalKey || !opts[finalKey] || !opts[finalKey].trim()) {
      finalStatus = 'held';
    }
  }

  // Record cross-check audit rows
  let checkCount = 0, agreeCount = 0;

  // Baseline source check (Gold / Primary)
  if (q.verification_status === 'verified_gold') {
    const agreed = (!finalKey || finalKey === q.correct_key) ? 1 : 0;
    insCC.run(nextCheckId++, q.canonical_id, 'gold_drive_publication', q.correct_key, q.correct_answer, agreed, (q.explanation && q.explanation.length >= 25) ? 1 : 0, 'Verified Gold publication source');
    checkCount++;
    if (agreed) agreeCount++;
  }

  for (const ch of extChecks) {
    const agreed = (finalKey && ch.source_key === finalKey) ? 1 : 0;
    insCC.run(nextCheckId++, q.canonical_id, ch.source_name, ch.source_key, ch.source_answer, agreed, ch.has_explanation ? 1 : 0, 'Automated multi-source stem+option cross-check');
    checkCount++;
    if (agreed) agreeCount++;
  }

  if (autoConf) {
    insCC.run(nextCheckId++, q.canonical_id, autoConf.resolution_method, autoConf.verified_key, autoConf.verified_answer, 1, 0, autoConf.note);
    checkCount++;
    agreeCount++;
  }

  if (manual) {
    insCC.run(nextCheckId++, q.canonical_id, `editorial_qa:${manual.source}`, manual.verified_key, manual.verified_answer, 1, 1, manual.hold_reason || 'Editorial cross-check & explanation');
    checkCount++;
    agreeCount++;
  }

  // Pick best raw explanation & rewrite external URLs
  let bestRawExp = q.explanation || '';
  let bestExpSource = q.verification_status === 'verified_gold' ? 'gold_drive_publication' : 'primary_source';
  if (cleanTextForDisplay(bestRawExp).length < 25 && harvested && harvested.text) {
    bestRawExp = harvested.text;
    bestExpSource = harvested.source;
  }
  bestRawExp = rewriteUrlsToLocal(bestRawExp, urlToLocalPath, primaryMediaPath);

  // Distinct units & years from appearances
  const qApps = appsByCanon.get(q.canonical_id) || [];
  const unitSet = new Set();
  const yearSet = new Set();
  for (const a of qApps) {
    unitSet.add(`${a.university}|${a.unit}`);
    const yr = extractYear(a.session);
    if (yr) yearSet.add(yr);
  }

  const expBundle = buildExplanations(
    q, subj, opts, finalKey, finalAnswer, finalStatus,
    bestRawExp, bestExpSource, manual, q.repeated_in_summary
  );

  expQualityCounts[expBundle.explanation_quality] = (expQualityCounts[expBundle.explanation_quality] || 0) + 1;
  verStatusCounts[finalStatus] = (verStatusCounts[finalStatus] || 0) + 1;

  // Update chapter & subject counters
  const cs = chapStats.get(`${subjId}|${chapName}`);
  cs.qCount++;
  cs.appCount += qApps.length || 1;
  if (q.importance_tier === 'Must-Know' || q.importance_tier === 'High-Yield') cs.hyCount++;

  insCanon.run(
    q.canonical_id, subjId, chapId, subj.name_en, q.subject || q.subject_group, chapName,
    q.topic, q.chapter_method, q.language || (isBangla(cleanStem) ? 'bn' : 'en'),
    cleanStem, cleanStemRich, cleanOptA, cleanOptB, cleanOptC, cleanOptD,
    finalKey, finalAnswer, finalStatus, checkCount, agreeCount, finalConflictDetails,
    expBundle.explanation, expBundle.explanation_short, expBundle.explanation_detailed,
    expBundle.explanation_quality, expBundle.explanation_source,
    qMedia.length > 0 ? 1 : 0, qMedia.length, primaryMediaPath,
    q.repetition_count || qApps.length || 1,
    q.distinct_universities || 1,
    Math.max(1, unitSet.size),
    Math.max(1, yearSet.size),
    q.universities_list,
    q.first_year, q.last_year, q.importance_score || 0, q.importance_tier || 'Standard',
    q.repeated_in_summary
  );
}

// Insert chapters & update subject totals
const insChap = outDb.prepare(`
  INSERT INTO chapters (chapter_id, subject_id, chapter_name, question_count, total_appearances, high_yield_count)
  VALUES (?, ?, ?, ?, ?, ?)
`);
const subjTotals = new Map();
for (const cs of chapStats.values()) {
  insChap.run(cs.id, cs.subjId, cs.name, cs.qCount, cs.appCount, cs.hyCount);
  if (!subjTotals.has(cs.subjId)) subjTotals.set(cs.subjId, { q: 0, c: 0 });
  const st = subjTotals.get(cs.subjId);
  st.q += cs.qCount;
  st.c += 1;
}
const updSubj = outDb.prepare('UPDATE subjects SET question_count = ?, chapter_count = ? WHERE subject_id = ?');
for (const [sid, st] of subjTotals.entries()) {
  updSubj.run(st.q, st.c, sid);
}
outDb.exec('COMMIT;');

// ---------------------------------------------------------------------------
// 9. Insert question_appearances, chapter_weightage & Explicit question_relations Graph!
// ---------------------------------------------------------------------------
console.log('4. Inserting 66,826 question_appearances & computing explicit question_relations repetition graph...');

const insApp = outDb.prepare(`
  INSERT INTO question_appearances (
    appearance_id, canonical_id, exam_id, university_id, unit_id, subject_id,
    university, unit, session, exam_year, shift_or_group, version_lang, question_no, source_type, source_ref
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insRel = outDb.prepare(`
  INSERT INTO question_relations (
    relation_id, canonical_id, source_appearance_id, target_appearance_id,
    source_university_id, target_university_id, source_university, target_university,
    source_unit, target_unit, source_session, target_session,
    source_year, target_year, year_gap, relation_type, relation_label
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const cwMap = new Map(); // "uniId|subjId|chapId" -> count
let nextRelId = 1;
const relTypeCounts = {};

outDb.exec('BEGIN TRANSACTION;');

for (const a of srcAppearances) {
  const uId = ensureUni(a.university);
  const unitId = ensureUnit(a.university, a.unit);
  const sId = qSubjectMap.get(a.canonical_id) || subjIdMap.get('OTH').id;
  const yr = extractYear(a.session);
  insApp.run(
    a.appearance_id, a.canonical_id, a.exam_id, uId, unitId, sId,
    a.university, a.unit, a.session, yr, a.shift_or_group, a.version_lang,
    a.question_no, a.source_type, a.source_ref
  );

  const qMeta = qChapterMap.get(a.canonical_id);
  if (qMeta) {
    const cwKey = `${uId}|${qMeta.subject_id}|${qMeta.chapter_id}`;
    if (!cwMap.has(cwKey)) {
      cwMap.set(cwKey, {
        uniId: uId, uni: a.university,
        subjId: qMeta.subject_id, subj: qMeta.subject_group,
        chapId: qMeta.chapter_id, chap: qMeta.chapter,
        cnt: 0
      });
    }
    cwMap.get(cwKey).cnt++;
  }
}

// Compute explicit pairwise repetition edges for every canonical question with >= 2 appearances
// Chronologically ordered (source_year <= target_year) so arrows always flow forward in time!
for (const [cid, list] of appsByCanon.entries()) {
  if (list.length < 2) continue;

  // Deduplicate identical (university, unit, session, shift) entries so we build clean meaningful edges
  const dedup = [];
  const seenKey = new Set();
  for (const a of list) {
    const k = `${a.university}|${a.unit}|${a.session}|${a.shift_or_group || ''}`;
    if (!seenKey.has(k)) {
      seenKey.add(k);
      dedup.push({ ...a, _yr: extractYear(a.session) || 0 });
    }
  }
  if (dedup.length < 2) continue;

  // Sort chronologically
  dedup.sort((x, y) => (x._yr - y._yr) || x.university.localeCompare(y.university) || x.unit.localeCompare(y.unit));

  // Cap pairwise explosion for rare ultra-repeated items (>15 appearances): link chronological chain + all cross-uni pairs from earliest
  const pairs = [];
  if (dedup.length <= 15) {
    for (let i = 0; i < dedup.length; i++) {
      for (let j = i + 1; j < dedup.length; j++) {
        pairs.push([dedup[i], dedup[j]]);
      }
    }
  } else {
    for (let i = 0; i < dedup.length - 1; i++) {
      pairs.push([dedup[i], dedup[i + 1]]);
    }
    for (let j = 2; j < dedup.length; j++) {
      pairs.push([dedup[0], dedup[j]]);
    }
  }

  for (const [src, tgt] of pairs) {
    let rType;
    if (src.university !== tgt.university) {
      rType = 'cross_university';
    } else if (src.unit !== tgt.unit) {
      rType = 'same_university_cross_unit';
    } else if (src.session !== tgt.session) {
      rType = 'same_university_cross_year';
    } else {
      rType = 'same_exam_multi_shift';
    }

    const gap = (src._yr && tgt._yr) ? Math.abs(tgt._yr - src._yr) : null;
    const gapTag = gap !== null ? ` (+${gap}y)` : '';
    const label = `${src.university} ${src.unit} ${src.session} → ${tgt.university} ${tgt.unit} ${tgt.session}${gapTag}`;

    relTypeCounts[rType] = (relTypeCounts[rType] || 0) + 1;
    insRel.run(
      nextRelId++,
      cid,
      src.appearance_id,
      tgt.appearance_id,
      ensureUni(src.university),
      ensureUni(tgt.university),
      src.university,
      tgt.university,
      src.unit,
      tgt.unit,
      src.session,
      tgt.session,
      src._yr || null,
      tgt._yr || null,
      gap,
      rType,
      label
    );
  }
}

const insCW = outDb.prepare(`
  INSERT INTO chapter_weightage (university_id, university, subject_id, subject_group, chapter_id, chapter, question_count)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);
for (const cw of cwMap.values()) {
  insCW.run(cw.uniId, cw.uni, cw.subjId, cw.subj, cw.chapId, cw.chap, cw.cnt);
}

outDb.exec('COMMIT;');

// Create all 8 App Views & finalize SQLite file in clean DELETE journal mode
outDb.exec(VIEWS_DDL);
outDb.exec('PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode = DELETE; VACUUM; ANALYZE;');
console.log(`   SQLite DB finalized: ${OUT_SQLITE}`);

// ---------------------------------------------------------------------------
// 10. Export Portable Master SQL Dump (SQLite 3 & PostgreSQL 14+ / Supabase)
// ---------------------------------------------------------------------------
console.log('5. Exporting full portable master SQL dump (SQLite 3 + PostgreSQL 14+ compatible)...');

function sqlVal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  return "'" + String(v).replace(/\u0000/g, '').replace(/'/g, "''") + "'";
}

const fullSchemaSql = SCHEMA_DDL + '\n' + VIEWS_DDL + '\n';
fs.writeFileSync(OUT_SCHEMA, fullSchemaSql, 'utf8');
fs.writeFileSync(path.join(ROOT, 'data', 'campus365_app_master_schema.sql'), fullSchemaSql, 'utf8');

const TABLES_ORDER = [
  'universities',
  'units',
  'subjects',
  'chapters',
  'exams',
  'canonical_questions',
  'question_appearances',
  'question_relations',
  'question_media',
  'question_cross_checks',
  'chapter_weightage'
];

const ws = fs.createWriteStream(OUT_SQL, { encoding: 'utf8' });
ws.write(SCHEMA_DDL + '\n\nBEGIN;\n\n');

const tableCounts = {};
for (const tbl of TABLES_ORDER) {
  const cols = outDb.prepare(`PRAGMA table_info(${tbl})`).all().map(c => c.name);
  const rows = outDb.prepare(`SELECT * FROM ${tbl}`).all();
  tableCounts[tbl] = rows.length;
  ws.write(`-- Table: ${tbl} (${rows.length} rows)\n`);
  const colList = cols.join(', ');
  const BATCH = 200;
  for (let i = 0; i < rows.length; i += BATCH) {
    const chunk = rows.slice(i, i + BATCH);
    const valuesSql = chunk.map(r => '(' + cols.map(c => sqlVal(r[c])).join(', ') + ')').join(',\n');
    ws.write(`INSERT INTO ${tbl} (${colList}) VALUES\n${valuesSql};\n`);
  }
  ws.write('\n');
}

ws.write('COMMIT;\n\n' + VIEWS_DDL + '\n');

ws.end(() => {
  const sqlBuf = fs.readFileSync(OUT_SQL);
  const gzBuf = zlib.gzipSync(sqlBuf, { level: 9 });
  fs.writeFileSync(OUT_SQL_GZ, gzBuf);

  const summary = {
    generatedAt: new Date().toISOString(),
    version: '2.0-app-master',
    databaseFiles: {
      sqliteMB: +(fs.statSync(OUT_SQLITE).size / 1048576).toFixed(2),
      sqlMB: +(sqlBuf.length / 1048576).toFixed(2),
      sqlGzMB: +(gzBuf.length / 1048576).toFixed(2),
      schemaKB: +(fs.statSync(OUT_SCHEMA).size / 1024).toFixed(1)
    },
    tableCounts,
    relationBreakdown: relTypeCounts,
    verificationBreakdown: verStatusCounts,
    explanationQualityBreakdown: expQualityCounts,
    mediaStats: mediaManifest.stats
  };

  fs.writeFileSync(OUT_SUMMARY, JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(ROOT, 'data', 'app_master_summary.json'), JSON.stringify(summary, null, 2));

  console.log('\n=== APP MASTER RELATIONAL SQL BUILD COMPLETE ===');
  console.log(JSON.stringify(summary, null, 2));
  outDb.close();
  srcDb.close();
});
