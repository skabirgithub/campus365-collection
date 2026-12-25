const ExcelJS = require('exceljs');
const fs = require('fs');

const path = require('path');
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_XLSX = path.join(ROOT_DIR, 'Collection_Master_Tracker.xlsx');
const NU_RAW = require(path.join(ROOT_DIR, 'data', 'nu_syllabus_raw.json'));
const EXTRA_DIRECT = require(path.join(ROOT_DIR, 'data', 'extra_direct_files.json'));
const MANIFEST_PATH = path.join(ROOT_DIR, 'data', 'download_manifest.json');
const MANIFEST = fs.existsSync(MANIFEST_PATH)
  ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
  : { nuFiles: {}, githubRepos: {}, officialPdfs: {} };
const NU_BOOKLISTS_PATH = path.join(ROOT_DIR, 'data', 'nu_prescribed_booklists.json');
const NU_BOOKLISTS = fs.existsSync(NU_BOOKLISTS_PATH)
  ? JSON.parse(fs.readFileSync(NU_BOOKLISTS_PATH, 'utf8'))
  : { syllabiWithBookLists: 0, totalBookEntries: 0, catalog: [] };
const NU_BOOKS_MEGA_PATH = path.join(ROOT_DIR, 'data', 'nu_books_collection_manifest.json');
const NU_BOOKS_MEGA = fs.existsSync(NU_BOOKS_MEGA_PATH)
  ? JSON.parse(fs.readFileSync(NU_BOOKS_MEGA_PATH, 'utf8'))
  : { totalBooks: 0, books: [] };
const BOU_UNI_PATH = path.join(ROOT_DIR, 'data', 'bou_university_manifest.json');
const BOU_UNI = fs.existsSync(BOU_UNI_PATH)
  ? JSON.parse(fs.readFileSync(BOU_UNI_PATH, 'utf8'))
  : { downloaded: 0, bytes: 0, files: [] };
const BOU_FULL_PATH = path.join(ROOT_DIR, 'data', 'bou_full_download_manifest.json');
const BOU_FULL = fs.existsSync(BOU_FULL_PATH)
  ? JSON.parse(fs.readFileSync(BOU_FULL_PATH, 'utf8'))
  : { downloadedTotal: 0, bytes: 0 };
const UNIFIED_MCQ_PATH = path.join(ROOT_DIR, 'data', 'unified_mcq_stats.json');
const UNIFIED_MCQ = fs.existsSync(UNIFIED_MCQ_PATH)
  ? JSON.parse(fs.readFileSync(UNIFIED_MCQ_PATH, 'utf8'))
  : { totalDeduplicated: 0 };
const GDRIVE_PUB_PATH = path.join(ROOT_DIR, 'data', 'gdrive_public_downloads_manifest.json');
const GDRIVE_PUB = fs.existsSync(GDRIVE_PUB_PATH)
  ? JSON.parse(fs.readFileSync(GDRIVE_PUB_PATH, 'utf8'))
  : { downloaded: 0, bytes: 0 };
const SATT_DEEP_PATH = path.join(ROOT_DIR, 'data', 'sattacademy_deep_manifest.json');
const SATT_DEEP = fs.existsSync(SATT_DEEP_PATH)
  ? JSON.parse(fs.readFileSync(SATT_DEEP_PATH, 'utf8'))
  : null;
const AVI_DEEP_PATH = path.join(ROOT_DIR, 'data', 'avijatra_deep_manifest.json');
const AVI_DEEP = fs.existsSync(AVI_DEEP_PATH)
  ? JSON.parse(fs.readFileSync(AVI_DEEP_PATH, 'utf8'))
  : null;
const AVI_BOARD_PATH = path.join(ROOT_DIR, 'data', 'avijatra_board_manifest.json');
const AVI_BOARD = fs.existsSync(AVI_BOARD_PATH)
  ? JSON.parse(fs.readFileSync(AVI_BOARD_PATH, 'utf8'))
  : null;
const ADM_DB_PATH = path.join(ROOT_DIR, 'data', 'admission_db_summary.json');
const ADM_DB = fs.existsSync(ADM_DB_PATH)
  ? JSON.parse(fs.readFileSync(ADM_DB_PATH, 'utf8'))
  : null;
const AVI_ADM_PATH = path.join(ROOT_DIR, 'data', 'avijatra_admission_manifest.json');
const AVI_ADM = fs.existsSync(AVI_ADM_PATH)
  ? JSON.parse(fs.readFileSync(AVI_ADM_PATH, 'utf8'))
  : null;
const TALI_DEEP_PATH = path.join(ROOT_DIR, 'data', 'talimit_deep_manifest.json');
const TALI_DEEP = fs.existsSync(TALI_DEEP_PATH)
  ? JSON.parse(fs.readFileSync(TALI_DEEP_PATH, 'utf8'))
  : null;

const COLORS = {
  navy: 'FF1B365D',
  teal: 'FF0D6E6E',
  indigo: 'FF312E81',
  slate: 'FF2C3E50',
  subHeader: 'FFE8F1F5',
  zebra: 'FFF7FAFC',
  white: 'FFFFFFFF',
  border: 'FFD0D7DE',
  p1Fill: 'FFFEE2E2', p1Font: 'FF991B1B',
  p2Fill: 'FFFEF3C7', p2Font: 'FF92400E',
  p3Fill: 'FFE0F2FE', p3Font: 'FF075985',
  okFill: 'FFDCFCE7', okFont: 'FF166534',
  linkBlue: 'FF0563C1',
};

function styleHeaderRow(row, fillHex = COLORS.navy) {
  row.height = 28;
  row.eachCell(cell => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillHex } };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.border } },
      bottom: { style: 'medium', color: { argb: COLORS.navy } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
  });
}

function styleDataRow(row, isEven) {
  row.eachCell({ includeEmpty: true }, cell => {
    cell.font = cell.font && cell.font.color ? cell.font : { name: 'Calibri', size: 10, color: { argb: 'FF1F2937' } };
    if (!cell.fill || !cell.fill.fgColor) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isEven ? COLORS.zebra : COLORS.white } };
    }
    cell.alignment = { vertical: 'top', horizontal: cell.alignment?.horizontal || 'left', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.border } },
      bottom: { style: 'thin', color: { argb: COLORS.border } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
  });
}

function applyPriorityStyle(cell, val) {
  if (val === 'P1 - Critical') {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.p1Fill } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.p1Font } };
  } else if (val === 'P2 - High') {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.p2Fill } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.p2Font } };
  } else {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.p3Fill } };
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.p3Font } };
  }
  cell.alignment = { vertical: 'top', horizontal: 'center', wrapText: true };
}

function applyStatusDropdown(ws, colLetter, startRow, endRow) {
  for (let r = startRow; r <= endRow; r++) {
    ws.getCell(`${colLetter}${r}`).dataValidation = {
      type: 'list',
      allowBlank: false,
      formulae: ['"Not Started,In Progress,Completed,Partial,Blocked,Skipped"'],
    };
  }
}

// ============================================================================
// 1. MASTER SOURCES (BY PREPARATION TYPE) â€” 114 LIVE-VERIFIED SOURCES
// ============================================================================
const masterSources = [
  // --- 01. BCS (18 sources) ---
  ['SRC-001', 'BCS', 'Official Syllabus, Circulars & Past Papers', 'BPSC Official Portal', 'https://bpsc.gov.bd/', 'Official Govt Portal', 'Syllabus, Exam Notices, Official Docs', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '01_BCS/00_Official_BPSC', 'Official Bangladesh Public Service Commission portal for BCS & Non-Cadre syllabi.'],
  ['SRC-002', 'BCS', 'Bangladesh Economic Review (Annual Macro Data)', 'Ministry of Finance (MoF)', 'https://mof.gov.bd/', 'Official Govt Portal', 'Economic Review PDF (BN & EN), Budget', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '01_BCS/00_Official_BPSC', 'THE #1 authoritative source for BCS Written Bangladesh Affairs & Bank Focus Writing.'],
  ['SRC-003', 'BCS', 'Statistical Yearbook of Bangladesh (2025+)', 'Bangladesh Bureau of Statistics (BBS)', 'https://www.bbs.gov.bd/', 'Official Govt Portal', 'Statistical Yearbook, Census & GDP PDFs', '100% Free', 'Live (Gov TLS Chain)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '01_BCS/00_Official_BPSC', 'Official demographic, economic, agriculture & labor statistics for BCS & Bank exams.'],
  ['SRC-004', 'BCS', '10th-50th BCS Preliminary & Written MCQ', 'PorikkhaBD', 'https://porikkhabd.com/', 'Dedicated MCQ Portal', 'MCQ Bank, Print-to-PDF Solutions', '100% Free (No Login)', 'Verified (200 OK)', 'Web Scrape / Save PDF', 'P1 - Critical', 'Not Started', 0, '01_BCS/01_Preliminary_MCQ', 'Clean year-wise BCS preliminary question banks with direct PDF print button.'],
  ['SRC-005', 'BCS', '10th-48th BCS Preliminary MCQ & Solutions', 'BCS Job Solution', 'https://bcsjobsolution.com/', 'Dedicated MCQ Portal', 'MCQ Bank, Detailed Explanations', '100% Free', 'Verified (200 OK)', 'Web Scrape / Export', 'P1 - Critical', 'Not Started', 0, '01_BCS/01_Preliminary_MCQ', 'Structured sets of past BCS preliminary questions with explanations.'],
  ['SRC-006', 'BCS', 'BCS Compiled Question Bank PDFs', 'Porikha.com', 'https://porikha.com/', 'Job Prep Portal', 'Compiled PDFs, Non-Cadre & BCS Qs', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '01_BCS/01_Preliminary_MCQ', 'Hosts compiled 10th-48th BCS preliminary PDFs and BPSC Non-Cadre archives.'],
  ['SRC-007', 'BCS', 'BCS Preliminary & Written Archive', 'Live MCQ', 'https://web.livemcq.com/', 'Exam & MCQ Platform', 'MCQ Bank, Written Q, Model Tests, PDFs', 'Freemium (Free Archive)', 'Verified (200 OK)', 'Manual / Public Archive', 'P1 - Critical', 'Not Started', 0, '01_BCS/01_Preliminary_MCQ', 'Largest BD competitive exam platform; high-accuracy BCS, Bank, Primary & NTRCA archive.'],
  ['SRC-008', 'BCS', 'BCS Subject-wise MCQ & Explanations', 'Satt Academy', 'https://sattacademy.com/', 'Dedicated MCQ Portal', 'MCQ Bank, Explanations, Subject-wise', '100% Free', 'Verified (200 OK)', 'Web Scrape / Curated', 'P1 - Critical', 'Not Started', 0, '01_BCS/02_Subject_Wise_MCQ', 'Massive subject-wise & exam-wise MCQ database covering all 10 BCS subjects.'],
  ['SRC-009', 'BCS', 'Unlimited Free BCS/Bank/NTRCA Model Tests', 'Free MCQ', 'https://freemcq.com/', 'Dedicated MCQ Portal', 'Free Model Tests, Past MCQ Bank', '100% Free', 'Verified (200 OK)', 'Web Scrape / Practice', 'P1 - Critical', 'Not Started', 0, '01_BCS/02_Subject_Wise_MCQ', 'Unlimited free model tests and question bank for BCS, Bank, Primary & NTRCA.'],
  ['SRC-010', 'BCS', 'BCS, Bank & BPSC Structured MCQ Platform', 'MCQuest BD', 'https://mcquest.com.bd/', 'Dedicated MCQ Portal', 'Subject-wise MCQ Bank, BPSC Sets', '100% Free / Freemium', 'Verified (200 OK)', 'Web Scrape / Export', 'P1 - Critical', 'Not Started', 0, '01_BCS/02_Subject_Wise_MCQ', 'Large Bangladesh MCQ bank focused on BCS, Bank, and BPSC exams.'],
  ['SRC-011', 'BCS', 'Topic-wise Job Exam MCQ Practice', 'MyExaminer', 'https://myexaminer.net/', 'Dedicated MCQ Portal', 'Topic-wise MCQ Sets, Self-Assessment', '100% Free', 'Verified (200 OK)', 'Web Scrape / Export', 'P2 - High', 'Not Started', 0, '01_BCS/02_Subject_Wise_MCQ', 'Clean topic-by-topic MCQ drills for Bangladesh government jobs.'],
  ['SRC-012', 'BCS', 'BCS Structured Model Tests & Syllabus Guides', 'Uttoron Academy (Udvash-Unmesh)', 'https://uttoron.academy/HomePage', 'Coaching & Study Portal', 'Syllabus Breakdowns, Free Notes & Tests', 'Freemium (Free Resources)', 'Verified (200 OK)', 'Manual / Direct PDF', 'P2 - High', 'Not Started', 0, '01_BCS/02_Written_And_Notes', 'Udvash-Unmesh BCS wing; publishes syllabus analysis, past question reviews & lecture PDFs.'],
  ['SRC-013', 'BCS', 'BCS Analytical Solutions & PDFs', 'Biddabari', 'https://biddabari.com/', 'Coaching & Study Portal', 'Past BCS Solutions, Lecture PDFs', 'Freemium (Free Blog PDFs)', 'Verified (200 OK)', 'Direct PDF / Web', 'P2 - High', 'Not Started', 0, '01_BCS/02_Written_And_Notes', 'Publishes detailed individual BCS question solutions and downloadable revision PDFs.'],
  ['SRC-014', 'BCS', 'Curated BCS & Specialized Solution Booklets', 'Exclusive Education Aid (EEA)', 'https://eea.bd/', 'Education PDF Portal', 'Curated BCS, Medical & Agri Solution PDFs', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P2 - High', 'Not Started', 0, '01_BCS/02_Written_And_Notes', 'Regularly publishes clean curated PDF solution booklets for BCS and specialized govt exams.'],
  ['SRC-015', 'BCS', 'Monthly Current Affairs & Past Job PDFs', 'ExamBD', 'https://exambd.net/', 'PDF & Exam Portal', 'Current Affairs PDFs, Past Job & Admission Qs', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P2 - High', 'Not Started', 0, '01_BCS/04_Reference_PDFs', 'Large archive of downloadable PDFs for current affairs, BCS, bank & admission tests.'],
  ['SRC-016', 'BCS', 'Open-Source 10th-50th BCS Dataset/App', 'GitHub: SangbitDas/bcs-console', 'https://github.com/SangbitDas/bcs-console', 'GitHub Open-Source', 'Structured JSON/Data, MCQ Bank', '100% Free (Open Source)', 'Verified (200 OK)', 'Git Clone / Raw Fetch', 'P1 - Critical', 'Not Started', 0, '01_BCS/03_OpenSource_Datasets', 'Open-source BCS preliminary platform with structured 10th-50th BCS datasets.'],
  ['SRC-017', 'BCS', 'Bangla Reading Comprehension MCQ Dataset', 'GitHub: SMIL/Bangla-MCQ (NOIRBETTIK)', 'https://github.com/Software-Machine-Intelligence-Lab/Bangla-MCQ', 'GitHub Open-Source', 'Bangla MCQ Dataset (CSV/JSON)', '100% Free (Academic)', 'Verified (200 OK)', 'Git Clone / Download', 'P2 - High', 'Not Started', 0, '01_BCS/03_OpenSource_Datasets', 'Academic Bangla MCQ dataset evaluated with BD educational institutions.'],
  ['SRC-018', 'BCS', 'Open-Source BCS Question Bank & Quiz Repos', 'GitHub: BCS-Question-Bank & Quiz', 'https://github.com/shahriarabiddut/BCS-Question-Bank-And-Online-exam', 'GitHub Open-Source', 'SQL/Seed Q Bank, JS Quiz (Musayahea/Quiz)', '100% Free (Open Source)', 'Verified (200 OK)', 'Git Clone / Inspect', 'P3 - Medium', 'Not Started', 0, '01_BCS/03_OpenSource_Datasets', 'Also check https://github.com/Musayahea/Quiz and https://github.com/Munfa/curriculum-based-qa-system.'],
  ['SRC-111', 'BCS', 'BCS, Bank, Primary, NTRCA, Degree & Madrasah PDFs', 'Talimit.Net (Online Talim Center)', 'https://www.talimit.net/', 'BD PDF & Question Bank Portal', 'BCS Q Banks (10th-Latest), Job PDFs, NTRCA, Degree Pass, Guides', '100% Free', 'Verified (200 OK)', 'Direct PDF Download / Web', 'P1 - Critical', 'Not Started', 0, '01_BCS/01_Preliminary_MCQ', 'Massive BD PDF library: BCS Question Banks, Govt/Bank Job Prep, NTRCA, NU Degree Pass, HSC/Alim/Fazil/Kamil books & guides.'],
  ['SRC-112', 'BCS', 'BCS, Bank, Govt Job Solutions & Academic Q Bank', 'Avijatra (à¦…à¦­à¦¿à¦¯à¦¾à¦¤à§à¦°à¦¾)', 'https://avijatra.com/', 'BD Education & Q Bank Platform', 'BCS, Bank & Govt Job Solutions, Academic Q Bank, Exam Maker', '100% Free / Freemium', 'Verified (200 OK)', 'Web Scrape / Curated', 'P1 - Critical', 'Not Started', 0, '01_BCS/01_Preliminary_MCQ', 'All-in-one BD education & question bank platform covering BCS, Bank, Govt Job Solutions, Academic & Admission tests.'],
  ['SRC-113', 'BCS', 'BCS, Bank, NTRCA, Primary & Govt Job Practice', 'StudyPress', 'https://studypress.org/', 'Dedicated MCQ Portal', 'Curated BCS, Bank, NTRCA, Primary & Govt Job MCQs', '100% Free / Freemium', 'Verified (200 OK)', 'Web Scrape / Practice', 'P1 - Critical', 'Not Started', 0, '01_BCS/02_Subject_Wise_MCQ', 'Trusted Bangladesh exam preparation platform for BCS, Bank, NTRCA, Primary & other govt jobs.'],
  ['SRC-114', 'BCS', 'BCS & Govt Job Previous Questions & Notes', 'BCS Study', 'https://www.bcsstudy.com/', 'Dedicated MCQ Portal', 'BCS & Govt Job Past Questions, Subject Study Guides', '100% Free', 'Verified (200 OK)', 'Web Scrape / Export', 'P1 - Critical', 'Not Started', 0, '01_BCS/01_Preliminary_MCQ', 'Well-known BD job preparation site covering BCS, Bank, Primary & non-cadre past questions.'],
  ['SRC-115', 'BCS', 'BCS & Competitive Exam MCQ Practice', 'MCQ Education', 'https://mcqeducation.com/', 'Dedicated MCQ Portal', 'BCS Syllabus, Prelim MCQ Sets & Drills', '100% Free', 'Verified (200 OK)', 'Web Scrape / Export', 'P2 - High', 'Not Started', 0, '01_BCS/02_Subject_Wise_MCQ', 'Bangladeshi MCQ practice portal for BCS and competitive exams.'],
  ['SRC-116', 'BCS', 'BD Job Solutions & Bangla Literature/Grammar PDFs', 'WikiJana', 'https://www.wikijana.com/', 'BD Study & PDF Blog', 'Job Solutions, Bangla Grammar/Literature Guides & PDFs', '100% Free', 'Verified (200 OK)', 'Web Scrape / PDF', 'P2 - High', 'Not Started', 0, '01_BCS/04_Reference_PDFs', 'Educational blog hosting BD job solutions and subject-wise PDF notes.'],
  ['SRC-121', 'BCS', 'BCS, Govt Jobs, Admission, HSC/SSC & Madrasah MCQ Platform', 'QZ Test (Hulkenstein)', 'https://qztestexam.com/', 'Exam & MCQ Platform', 'Subject/Institution/Book-wise Job Q Bank, Live Exams, Free Guideline Playlist', 'Freemium / Paid Subscription', 'Verified (200 OK — Paywalled/robots.txt)', 'Manual Browser/App Reference Only', 'P2 - High', 'Blocked', 0, '01_BCS/02_Subject_Wise_MCQ', 'Paid upgrade paywall on full Q-bank (/question-bank/10) + robots.txt disallows /api/ & AI crawlers; use manually via web/app.'],

  // --- 02. GOVT BANKS (13 sources) ---
  ['SRC-019', 'Govt Banks', 'Official BB & BSC Recruitment Notices', 'Bangladesh Bank e-Recruitment', 'https://erecruitment.bb.org.bd/', 'Official Govt Portal', 'Circulars, Syllabus, Official Instructions', '100% Free', 'Verified (200 OK)', 'Direct Check / PDF', 'P1 - Critical', 'Not Started', 0, '02_Govt_Banks/00_Official_BB_BSC', 'Official portal for Bangladesh Bank & Bankers Selection Committee (Combined Bank exams).'],
  ['SRC-020', 'Govt Banks', 'Monetary Policy, Annual Reports & Banking Laws', 'Bangladesh Bank Official Site', 'https://www.bb.org.bd/', 'Official Govt Portal', 'Monetary Policy, Annual Reports, Banking Laws', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '02_Govt_Banks/00_Official_BB_BSC', 'Primary source for Bank Written Focus Writing, Banking Terminology, and Monetary Policy.'],
  ['SRC-021', 'Govt Banks', 'Banking Research Papers & BIBM Publications', 'Bangladesh Institute of Bank Management (BIBM)', 'https://www.bibm.org.bd/', 'Official Banking Institute', 'Banking Research PDFs, Journals, Exam Insights', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '02_Govt_Banks/00_Official_BB_BSC', 'BIBM conducts many BD Bank recruitment exams; their free research papers align with written topics.'],
  ['SRC-022', 'Govt Banks', 'Capital Market & Financial Literacy Data', 'Dhaka Stock Exchange (DSE)', 'https://www.dse.com.bd/', 'Official Market Portal', 'Market Rules, Capital Market Publications', '100% Free', 'Verified (200 OK)', 'Reference / PDF', 'P3 - Medium', 'Not Started', 0, '02_Govt_Banks/00_Official_BB_BSC', 'Helpful for Bank Finance/Economics written & NU Finance/PGD Capital Markets.'],
  ['SRC-023', 'Govt Banks', 'BB, Sonali, Janata, Agrani, Rupali, Combined', 'Question Archive', 'https://www.questionarchive.com/', 'Dedicated MCQ Portal', 'Bank Past MCQ & Written Papers', '100% Free', 'Verified (200 OK)', 'Web Scrape / Archive', 'P1 - Critical', 'Not Started', 0, '02_Govt_Banks/01_Previous_Year_MCQ', 'Dedicated archive of Bangladesh Bank AD, Officer, Cash, and Combined Govt Bank exams.'],
  ['SRC-024', 'Govt Banks', 'Combined Bank & BB Question Bank', 'Satt Academy (Bank Section)', 'https://sattacademy.com/', 'Dedicated MCQ Portal', 'MCQ Bank, Explanations, Model Tests', '100% Free', 'Verified (200 OK)', 'Web Scrape / Export', 'P1 - Critical', 'Not Started', 0, '02_Govt_Banks/01_Previous_Year_MCQ', 'Extensive Bangladesh Bank & state-owned commercial bank MCQ solutions.'],
  ['SRC-025', 'Govt Banks', 'Combined Bank Solutions & Live Archive', 'Live MCQ (Bank Section)', 'https://web.livemcq.com/', 'Exam & MCQ Platform', 'Bank MCQ & Written PDFs, Solutions', 'Freemium (Free Archive)', 'Verified (200 OK)', 'Manual / Public PDFs', 'P1 - Critical', 'Not Started', 0, '02_Govt_Banks/02_Written_Solutions', 'High-accuracy combined bank job solution PDFs and topic-wise practice.'],
  ['SRC-026', 'Govt Banks', 'Free Bank MCQ & Model Test Drills', 'Free MCQ & MCQuest (Bank)', 'https://freemcq.com/', 'Dedicated MCQ Portal', 'Bank Past MCQ Sets, Timed Drills', '100% Free', 'Verified (200 OK)', 'Web Scrape / Practice', 'P2 - High', 'Not Started', 0, '02_Govt_Banks/01_Previous_Year_MCQ', 'Supplemental free bank MCQ practice alongside mcquest.com.bd.'],
  ['SRC-027', 'Govt Banks', 'Bank Math, English, Analytical & Computer MCQ', 'ExamVeda', 'https://www.examveda.com/', 'Global Aptitude Bank', 'Aptitude, Reasoning, English, CS MCQ', '100% Free', 'Verified (200 OK)', 'Topic Collection / Reference', 'P1 - Critical', 'Not Started', 0, '02_Govt_Banks/03_Math_English_IT_Banks', 'Heavily mirrored verbatim in BD Bank MCQ exams (Quantitative, English, Computer).'],
  ['SRC-028', 'Govt Banks', 'Aptitude, Logical Reasoning, Verbal & IT', 'IndiaBIX', 'https://www.indiabix.com/', 'Global Aptitude Bank', 'Math, Reasoning, Verbal, CS/IT MCQ', '100% Free', 'Verified (200 OK)', 'Topic Collection / Reference', 'P1 - Critical', 'Not Started', 0, '02_Govt_Banks/03_Math_English_IT_Banks', 'Classic source for BD Bank Job & IBA-pattern Math, Verbal, and IT MCQs.'],
  ['SRC-029', 'Govt Banks', 'Quantitative Aptitude & Shortcut Formulas', 'CareerBless', 'https://www.careerbless.com/', 'Global Aptitude Bank', 'Math Formulas, Solved Aptitude Problems', '100% Free', 'Live (Browser/403 Bot)', 'Browser / Topic Reference', 'P2 - High', 'Not Started', 0, '02_Govt_Banks/03_Math_English_IT_Banks', 'Widely used for Bank & IBA Quantitative Math problem sets with step-by-step solutions.'],
  ['SRC-030', 'Govt Banks', 'Computer Science & Bank IT Officer MCQs', 'Sanfoundry & GeeksforGeeks', 'https://www.geeksforgeeks.org/', 'Global CS/IT Portal', 'DBMS, OS, Networking, DSA, SQL, CS Notes', '100% Free', 'Verified (200 OK)', 'Topic Collection / Reference', 'P1 - Critical', 'Not Started', 0, '02_Govt_Banks/03_Math_English_IT_Banks', 'Pair with sanfoundry.com & GitHub anxkhn/LastMinuteNotes for Bank IT Officer & Assistant Programmer.'],
  ['SRC-031', 'Govt Banks', '500+ Bank MCQ Slides & Compilations', 'SlideShare & ExamBD (Bank PDFs)', 'https://www.slideshare.net/', 'Document Repository', 'Slide Decks, Bank Past Q Compilations', '100% Free', 'Verified (200 OK)', 'Search & Download', 'P3 - Medium', 'Not Started', 0, '02_Govt_Banks/04_Reference_PDFs', 'Hosts free downloadable slide decks of BB & Combined Bank past questions.'],
  ['SRC-117', 'Govt Banks', 'Bank Job Solutions, Question Banks & Practice', 'Avijatra, StudyPress & Talimit (Bank)', 'https://avijatra.com/', 'BD Exam & PDF Portals', 'Bank Past MCQ Solutions, Compiled Bank PDFs', '100% Free / Freemium', 'Verified (200 OK)', 'Web Scrape / PDF', 'P1 - Critical', 'Not Started', 0, '02_Govt_Banks/01_Previous_Year_MCQ', 'Cross-collect Bank Job Solutions from avijatra.com, studypress.org, bcsstudy.com & talimit.net.'],

  // --- 03. PRIVATE BANKS (6 sources) ---
  ['SRC-032', 'Private Banks', 'DBBL, City, Bank Asia, BRAC, EBL MTO/TAO', 'MasterClass Bangladesh', 'https://www.masterclass.com.bd/', 'Specialized Bank Portal', 'Private Bank Past Qs, MTO/TO Sets', '100% Free / Freemium', 'Verified (200 OK)', 'Web Scrape / Curated', 'P1 - Critical', 'Not Started', 0, '03_Private_Banks/01_MTO_PO_TAO_Papers', 'Dedicated archive for Private Commercial Bank recruitment tests (DBBL, City, Bank Asia, etc.).'],
  ['SRC-033', 'Private Banks', 'Al-Arafah, AB, Dhaka, Islami, Pubali Bank', 'Shikkhangon', 'https://shikkhangon.com/', 'Educational Portal', 'Private Bank Past Qs & Answer Keys', '100% Free', 'Verified (200 OK)', 'Web Scrape / PDF', 'P1 - Critical', 'Not Started', 0, '03_Private_Banks/01_MTO_PO_TAO_Papers', 'Isolates private commercial bank tests (Al-Arafah, AB Bank, Dhaka Bank, etc.) with answers.'],
  ['SRC-034', 'Private Banks', 'Private Commercial Bank Question Sets', 'Question Archive (Private Banks)', 'https://www.questionarchive.com/', 'Dedicated MCQ Portal', 'Past Private Bank MCQ & Written', '100% Free', 'Verified (200 OK)', 'Web Scrape / Archive', 'P1 - Critical', 'Not Started', 0, '03_Private_Banks/01_MTO_PO_TAO_Papers', 'Covers Pubali, Islami Bank, Prime, Uttara, DBBL, BRAC, EBL, and MTB exams.'],
  ['SRC-035', 'Private Banks', 'IBA-DU / MTO Analytical, Critical Reasoning & Math', 'GMAT Club', 'https://gmatclub.com/', 'Global MBA/Bank Forum', 'GMAT Quant, CR, RC, Data Sufficiency Banks', '100% Free', 'Live (Browser/403 Bot)', 'Browser / Topic Curate', 'P1 - Critical', 'Not Started', 0, '03_Private_Banks/02_IBA_Analytical_Prep', 'THE #1 free source for IBA-pattern Private Bank MTO/YLP (BRAC, City, EBL, DBBL, MTB) analytical & math!'],
  ['SRC-036', 'Private Banks', 'Private Bank Past Questions & Explanations', 'Satt Academy (Private Bank)', 'https://sattacademy.com/', 'Dedicated MCQ Portal', 'MCQ Bank, Explanations', '100% Free', 'Verified (200 OK)', 'Web Scrape / Export', 'P2 - High', 'Not Started', 0, '03_Private_Banks/01_MTO_PO_TAO_Papers', 'Includes IBBL, Pubali, Uttara, Prime, and Islami banking past exam questions.'],
  ['SRC-037', 'Private Banks', 'Private Bank MTO/PO Compiled PDFs', 'Scribd (Private Bank Docs)', 'https://www.scribd.com/', 'Document Repository', 'Compiled Private Bank Digests/PDFs', 'Freemium / Preview', 'Verified (200 OK)', 'Manual Reference / Search', 'P3 - Medium', 'Not Started', 0, '03_Private_Banks/03_Compiled_PDFs', 'Search "Private Bank Management Trainee question solution" & "IBA Job Exam Question Bank".'],

  // --- 04. NTRCA (6 sources) ---
  ['SRC-038', 'NTRCA', 'Official NTRCA Syllabus (School/School-2/College)', 'NTRCA Official Portal', 'https://ntrca.gov.bd/', 'Official Govt Portal', 'Official Syllabus PDFs, Exam Notices', '100% Free', 'Live (Gov TLS Chain)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '04_NTRCA/00_Official_Syllabus', 'Official Non-Government Teachers Registration & Certification Authority portal.'],
  ['SRC-039', 'NTRCA', '1st-18th NTRCA School & College Past Qs', 'MCQ Wizard', 'https://mcqwizard.com/', 'Dedicated MCQ Portal', 'NTRCA Past MCQ & Solutions PDF', '100% Free', 'Verified (200 OK)', 'Web Scrape / PDF', 'P1 - Critical', 'Not Started', 0, '04_NTRCA/01_Preliminary_MCQ', 'Compiled 1st through 18th NTRCA School, School-2, and College question banks.'],
  ['SRC-040', 'NTRCA', 'NTRCA Subject-wise & Preliminary MCQs', 'Satt Academy (NTRCA)', 'https://sattacademy.com/', 'Dedicated MCQ Portal', 'NTRCA Prelim & Written Q Bank', '100% Free', 'Verified (200 OK)', 'Web Scrape / Export', 'P1 - Critical', 'Not Started', 0, '04_NTRCA/01_Preliminary_MCQ', 'Organized NTRCA past exam papers with explanations.'],
  ['SRC-041', 'NTRCA', 'NTRCA Free Model Tests & Drills', 'Free MCQ (NTRCA)', 'https://freemcq.com/', 'Dedicated MCQ Portal', 'Free NTRCA Model Tests & Past MCQs', '100% Free', 'Verified (200 OK)', 'Web Scrape / Practice', 'P2 - High', 'Not Started', 0, '04_NTRCA/01_Preliminary_MCQ', 'Unlimited free model tests specifically for School/College teacher registration.'],
  ['SRC-042', 'NTRCA', 'NTRCA Past Questions & PDF Guides', 'AdmissionWar', 'https://www.admissionwar.com/', 'Education & Exam Blog', 'NTRCA Question Bank PDFs', '100% Free', 'Verified (200 OK)', 'Direct PDF / Web', 'P2 - High', 'Not Started', 0, '04_NTRCA/01_Preliminary_MCQ', 'Provides downloadable compiled NTRCA question solutions and suggestions.'],
  ['SRC-043', 'NTRCA', 'NTRCA Model Tests & Past Archive', 'Live MCQ (NTRCA)', 'https://web.livemcq.com/', 'Exam & MCQ Platform', 'NTRCA Prelim & Written Archive', 'Freemium (Free Archive)', 'Verified (200 OK)', 'Manual / Public Archive', 'P2 - High', 'Not Started', 0, '04_NTRCA/02_Written_And_ModelTests', 'Comprehensive NTRCA prelim/written preparation archive.'],
  ['SRC-118', 'NTRCA', 'NTRCA Exam Question Banks & Study PDFs', 'Talimit.Net & StudyPress (NTRCA)', 'https://www.talimit.net/', 'BD PDF & MCQ Portals', 'Dedicated NTRCA Exam PDFs, Guides & Practice', '100% Free', 'Verified (200 OK)', 'Direct PDF / Web', 'P1 - Critical', 'Not Started', 0, '04_NTRCA/01_Preliminary_MCQ', 'Talimit.Net has a dedicated NTRCA Exam category with downloadable PDFs; StudyPress covers NTRCA practice.'],

  // --- 05. PRIMARY TEACHER (5 sources) ---
  ['SRC-044', 'Primary Teacher', 'Official DPE Notices & Syllabus', 'Directorate of Primary Education (DPE)', 'https://dpe.gov.bd/', 'Official Govt Portal', 'Recruitment Notices, Guidelines', '100% Free', 'Live (Gov TLS Chain)', 'Direct Download', 'P1 - Critical', 'Not Started', 0, '05_Primary_Teacher/00_Official_DPE', 'Official Directorate of Primary Education portal for Assistant Teacher & Headmaster exams.'],
  ['SRC-045', 'Primary Teacher', 'Primary Assistant Teacher Past Q Bank', 'Satt Academy (Primary)', 'https://sattacademy.com/', 'Dedicated MCQ Portal', 'Phase-wise Primary MCQ Solutions', '100% Free', 'Verified (200 OK)', 'Web Scrape / Export', 'P1 - Critical', 'Not Started', 0, '05_Primary_Teacher/01_Previous_Year_MCQ', 'Complete archive of Primary Assistant Teacher & Headmaster previous year questions.'],
  ['SRC-046', 'Primary Teacher', 'Primary Teacher Archive & Model Tests', 'Live MCQ (Primary)', 'https://web.livemcq.com/', 'Exam & MCQ Platform', 'Primary MCQ Bank, PDF Reports', 'Freemium (Free Archive)', 'Verified (200 OK)', 'Manual / Public Archive', 'P1 - Critical', 'Not Started', 0, '05_Primary_Teacher/01_Previous_Year_MCQ', 'Dedicated primary teacher exam archive and analytics.'],
  ['SRC-047', 'Primary Teacher', 'Primary Printable Past MCQ Sets', 'PorikkhaBD & Free MCQ', 'https://porikkhabd.com/', 'Dedicated MCQ Portal', 'Primary Past MCQ & Print-to-PDF', '100% Free', 'Verified (200 OK)', 'Web Scrape / Save PDF', 'P2 - High', 'Not Started', 0, '05_Primary_Teacher/01_Previous_Year_MCQ', 'Free printable Primary Assistant Teacher question banks (pair with freemcq.com).'],
  ['SRC-048', 'Primary Teacher', 'Primary Teacher Teaching Aids & Curriculum', 'Teachers Portal (Shikkhok Batayon)', 'https://teachers.gov.bd/', 'Official Govt Portal', 'Primary/Secondary Lesson Plans & NCTB Links', '100% Free', 'Verified (200 OK)', 'Direct Reference / PDF', 'P3 - Medium', 'Not Started', 0, '05_Primary_Teacher/00_Official_DPE', 'Official Bangladesh teacher digital content portal useful for pedagogy & viva prep.'],

  // --- 06. TAX, VAT, CUSTOMS, ITP & C&F (12 sources) ---
  ['SRC-049', 'Tax, VAT & C&F', 'Income Tax Act 2023, VAT Act 2012, Customs Act 2023, SROs', 'National Board of Revenue (NBR)', 'https://nbr.gov.bd/', 'Official Govt Portal', 'Acts (Bangla & English PDF), Rules, SROs, Mushak', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '06_Tax_VAT_Customs_CNF/00_Official_NBR_Acts', 'Supreme authority for Income Tax Act 2023, VAT & SD Act 2012, VAT Rules 2016, Customs Act 2023, SROs.'],
  ['SRC-050', 'Tax, VAT & C&F', 'Operative Tariff, HS Codes, Customs Rules & ASYCUDA', 'Bangladesh Customs Official Portal', 'https://bangladeshcustoms.gov.bd/', 'Official Govt Portal', 'Operative Tariff PDFs, Procedure Manuals, Rules', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '06_Tax_VAT_Customs_CNF/00_Official_NBR_Acts', 'Essential for C&F Agent licensing exam: HS tariff classification, valuation, bonded warehouse, ASYCUDA World.'],
  ['SRC-051', 'Tax, VAT & C&F', 'Customs, Excise & VAT Training & C&F Licensing Body', 'CEVTA Official Portal', 'https://cevta.gov.bd/', 'Official Training Academy', 'Training Modules, C&F/Customs Notices & Guides', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '06_Tax_VAT_Customs_CNF/04_CNF_Agent_Prep', 'Official Customs, Excise and VAT Training Academy regulating C&F Agent & revenue training.'],
  ['SRC-052', 'Tax, VAT & C&F', 'Import Policy Order 2026-2029 & Export Policy', 'Ministry of Commerce (MinCom)', 'https://mincom.gov.bd/', 'Official Govt Portal', 'Import & Export Policy Order Official PDFs', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws', 'Directly tested in C&F Agent Exam Allied Laws (banned/restricted goods, LC & import conditions).'],
  ['SRC-053', 'Tax, VAT & C&F', 'Official Bangladesh Gazette & Finance Act PDFs', 'BG Press (Dept of Printing & Publications)', 'https://www.dpp.gov.bd/bgpress/', 'Official Govt Portal', 'Official Gazettes, Finance Acts, Statutory SROs', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '06_Tax_VAT_Customs_CNF/00_Official_NBR_Acts', 'Authoritative gazette copies of Finance Acts, Tax/VAT/Customs amendments & C&F licensing SROs.'],
  ['SRC-054', 'Tax, VAT & C&F', 'Consolidated Tax, Customs & Allied Commercial Acts', 'BD Laws (Ministry of Law)', 'http://bdlaws.minlaw.gov.bd/', 'Official Govt Portal', 'Full Statutory Acts (PDF/HTML)', '100% Free', 'Verified (200 OK)', 'Direct HTML/PDF Save', 'P1 - Critical', 'Not Started', 0, '06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws', 'Customs Act, VAT Act, Income Tax Act, FERA 1947, Import-Export Control Act 1950, MLPA 2012, PDR 1913, ACC Act 2004.'],
  ['SRC-055', 'Tax, VAT & C&F', 'CA Professional Study Manuals (Tax, VAT, Customs, Law)', 'ICAB Official Study Manuals', 'https://www.icab.org.bd/page/study-manuals', 'Professional Accounting Body', 'Direct Tax, VAT, Customs, Accounting & Law Manuals', '100% Free', 'Verified (200 OK)', 'Direct Portal / PDF', 'P1 - Critical', 'Not Started', 0, '06_Tax_VAT_Customs_CNF/03_ITP_Tax_Prep', 'GOLDMINE! Structured CA manuals covering Income Tax Act 2023, VAT Act 2012, Customs, Audit & Commercial Law.'],
  ['SRC-056', 'Tax, VAT & C&F', 'CMA E-Library (Tax, VAT, Cost & Financial Accounting)', 'ICMAB E-Library Portal', 'https://www.icmab.gov.bd/', 'Professional Accounting Body', 'Digital Study Texts, Tax/VAT Acts, Circulars', '100% Free', 'Verified (200 OK)', 'Direct Portal / PDF', 'P1 - Critical', 'Not Started', 0, '06_Tax_VAT_Customs_CNF/03_ITP_Tax_Prep', 'Institute of Cost & Management Accountants of Bangladesh E-Library â€” great for ITP, VAT & NU Accounting.'],
  ['SRC-057', 'Tax, VAT & C&F', 'VAT & Tax Chapter-wise Free MCQ Series', 'VATax Advisory', 'https://vatax.bd/', 'Specialized Tax/VAT Portal', 'Free VAT/Tax MCQ Series, Chapter Quizzes', '100% Free', 'Verified (200 OK)', 'Web Scrape / Curated', 'P1 - Critical', 'Not Started', 0, '06_Tax_VAT_Customs_CNF/02_VAT_Consultant_Prep', 'Free online MCQ test series & chapter-wise practice on VAT & SD Act 2012 and NBR rules.'],
  ['SRC-058', 'Tax, VAT & C&F', 'ITP & VAT Consultant Past Questions & Solutions', 'VATCONS BD', 'https://vatconsbd.com/', 'Specialized Tax/VAT Portal', 'ITP & VAT Past Qs, Solutions, Guides', '100% Free', 'Verified (200 OK)', 'Web Scrape / PDF', 'P1 - Critical', 'Not Started', 0, '06_Tax_VAT_Customs_CNF/03_ITP_Tax_Prep', 'Publishes Income Tax Practitioner (ITP) and VAT Consultant previous exam questions & solutions.'],
  ['SRC-059', 'Tax, VAT & C&F', 'Bangladesh VAT & Tax Law Updates & Guides', 'VATTaxBD', 'https://www.vattaxbd.net/', 'Specialized Tax/VAT Portal', 'Income Tax Act 2023 Summaries, Mushak & SRO Guides', '100% Free', 'Verified (200 OK)', 'Web Reference / Save', 'P2 - High', 'Not Started', 0, '06_Tax_VAT_Customs_CNF/02_VAT_Consultant_Prep', 'Practical compliance guides, SRO breakdowns, and updated tax/VAT rate tables.'],
  ['SRC-060', 'Tax, VAT & C&F', 'Scanned Past ITP, VAT Consultant & C&F Exam Papers', 'Scribd (NBR / ITP / VAT / C&F)', 'https://www.scribd.com/', 'Document Repository', 'Scanned Past ITP, VAT & C&F Exam PDFs', 'Freemium / Preview', 'Verified (200 OK)', 'Manual Search & Curate', 'P2 - High', 'Not Started', 0, '06_Tax_VAT_Customs_CNF/04_CNF_Agent_Prep', 'Search "ITP Previous Year Question PDF", "VAT Consultant Exam Question", "Customs C&F Agent Exam".'],

  // --- 07. OTHER GOVT JOBS (BJS, BAR COUNCIL, RAILWAY, MINISTRY, DEFENCE, POLICE, AGRI) (11 sources) ---
  ['SRC-061', 'Other Govt Jobs', 'Official BJS Exam Syllabus & Notices', 'Bangladesh Judicial Service Commission (BJSC)', 'https://bjsc.gov.bd/', 'Official Govt Portal', 'BJS Syllabus, Circulars, Instructions', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '07_Other_Govt_Jobs/01_BJS_Judiciary', 'Official portal for Assistant Judge (BJS) recruitment syllabi and notices.'],
  ['SRC-062', 'Other Govt Jobs', 'Official Bar Council Enrolment Syllabus & Notices', 'Bangladesh Bar Council', 'https://barcouncil.gov.bd/', 'Official Legal Portal', 'Advocate Enrolment MCQ & Written Syllabus', '100% Free', 'Live (Browser/403 Bot)', 'Browser / Direct PDF', 'P1 - Critical', 'Not Started', 0, '07_Other_Govt_Jobs/01_BJS_Judiciary', 'Official portal for Bangladesh Bar Council Advocate Enrolment exam (MCQ + Written + Viva).'],
  ['SRC-063', 'Other Govt Jobs', 'BJS & Bar Council Preliminary MCQ & Written Archive', 'BD Law Post', 'https://www.bdlawpost.com/', 'Specialized Law Portal', 'BJS & Bar Council Prelim/Written Past Papers', '100% Free', 'Verified (200 OK)', 'Web Scrape / Archive', 'P1 - Critical', 'Not Started', 0, '07_Other_Govt_Jobs/01_BJS_Judiciary', 'Comprehensive archive of past BJS Preliminary (MCQ) and Written questions across all law subjects.'],
  ['SRC-064', 'Other Govt Jobs', 'Official All-Govt Job Circulars & Teletalk Portal', 'AllJobs by Teletalk (Govt of BD)', 'https://alljobs.teletalk.com.bd/', 'Official Govt Portal', 'Govt Circulars, Exam Dates, Post Syllabi', '100% Free', 'Verified (200 OK)', 'Reference / Check', 'P2 - High', 'Not Started', 0, '07_Other_Govt_Jobs/00_PSC_Non_Cadre', 'Central government recruitment portal tracking Ministry, Directorate & Autonomous body exams.'],
  ['SRC-065', 'Other Govt Jobs', 'Official ISSB Guidelines, Sample IQ & Selection Info', 'ISSB Bangladesh Official Portal', 'https://issb-bd.org/', 'Official Defence Portal', 'ISSB Selection Process, IQ/PPDT Guidelines', '100% Free', 'Verified (200 OK)', 'Direct Reference / PDF', 'P2 - High', 'Not Started', 0, '07_Other_Govt_Jobs/05_Defence_ISSB_Police', 'Official Inter Services Selection Board portal for Bangladesh Army/Navy/Air Force officer exams.'],
  ['SRC-066', 'Other Govt Jobs', 'BJS, Ministry, Corporate & Railway MCQs', 'MCQ Study BD', 'https://www.mcqstudybd.com/', 'Dedicated MCQ Portal', 'BJS, Ministry & Govt Job Solutions', '100% Free', 'Verified (200 OK)', 'Web Scrape / Export', 'P1 - Critical', 'Not Started', 0, '07_Other_Govt_Jobs/02_Ministry_Railway_Misc', 'Targeted job solution archives for BJS, state-owned corporations, and ministerial posts.'],
  ['SRC-067', 'Other Govt Jobs', 'Railway, Ministry, NSI, ACC, LGED, Food Dept, BADC', 'Satt Academy (All Govt Jobs)', 'https://sattacademy.com/', 'Dedicated MCQ Portal', 'Ministry, Railway, BJS, Non-Cadre MCQs', '100% Free', 'Verified (200 OK)', 'Web Scrape / Export', 'P1 - Critical', 'Not Started', 0, '07_Other_Govt_Jobs/02_Ministry_Railway_Misc', 'Covers Grade 9-20 Ministry, Railway, BJS, LGED, Food Dept, NSI, ACC, and Non-Cadre exams.'],
  ['SRC-068', 'Other Govt Jobs', 'Ministry (Defence, DNCRP, BEPZA, DAE) PDFs', 'Porikha.com (Ministry & Non-Cadre)', 'https://porikha.com/', 'Job Prep Portal', 'Ministry & Directorate Compiled PDFs', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '07_Other_Govt_Jobs/02_Ministry_Railway_Misc', 'Strong archive of Ministry-specific recruitment question solutions (DAE, BEPZA, Defence, DNCRP).'],
  ['SRC-069', 'Other Govt Jobs', 'Railway & Grade 11-20 Govt Job Solutions', 'Chakrir Khobor BD', 'https://chakrirkhobor.com.bd/', 'Job News & Solution Portal', 'Railway, Ministry Past Qs & Solutions', '100% Free', 'Verified (200 OK)', 'Web Scrape / PDF', 'P2 - High', 'Not Started', 0, '07_Other_Govt_Jobs/03_Railway_And_Grade11_20', 'Regularly publishes Bangladesh Railway (ALM, Station Master, Guard, SAE) and Ministry solutions.'],
  ['SRC-070', 'Other Govt Jobs', 'Medical / BCS Health, Agriculture & Specialized PDFs', 'Exclusive Education Aid (EEA)', 'https://eea.bd/', 'Education PDF Portal', 'Medical, Agri, DAE, BADC & PSC Solution PDFs', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P2 - High', 'Not Started', 0, '07_Other_Govt_Jobs/06_Health_Agriculture_Misc', 'Curated PDF solution booklets for specialized cadre/non-cadre medical and agriculture posts.'],
  ['SRC-071', 'Other Govt Jobs', 'General Govt Job PDFs, NSI & Police SI Solutions', 'ExamBD & SlideShare', 'https://exambd.net/', 'PDF & Exam Portal', 'NSI, Police SI, BRTA, Post Office Past PDFs', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P2 - High', 'Not Started', 0, '07_Other_Govt_Jobs/05_Defence_ISSB_Police', 'Pair exambd.net with slideshare.net for NSI, Police SI, BRTA & Directorate past question PDFs.'],

  // --- 08. ENGINEERING & TECHNICAL GOVT JOBS (BUET PATTERN) (5 sources) ---
  ['SRC-072', 'Engineering & Tech Jobs', 'BPDB, PGCB, DESCO, PWD, LGED, HED (EEE/Civil/ME/CSE)', 'Engineering Classroom', 'https://engineeringclassroom.com/', 'Engineering Job Portal', 'BUET-Pattern Dept Past Qs & Written Solutions', '100% Free', 'Verified (200 OK)', 'Web Scrape / PDF', 'P1 - Critical', 'Not Started', 0, '07_Other_Govt_Jobs/04_Power_Energy_Technical', 'Dedicated Bangladeshi engineering govt job portal covering BPDB, PGCB, DESCO, PWD, LGED & HED.'],
  ['SRC-073', 'Engineering & Tech Jobs', 'CSE / IT Officer / Assistant Programmer Core CS', 'GeeksforGeeks', 'https://www.geeksforgeeks.org/', 'Global CS/Engg Portal', 'DSA, OS, DBMS, Networks, Theory of Comp, SQL', '100% Free', 'Verified (200 OK)', 'Topic Collection / Reference', 'P1 - Critical', 'Not Started', 0, '07_Other_Govt_Jobs/04_Power_Energy_Technical', 'Best free reference for BUET/BIBM-pattern CSE Assistant Programmer & Network Engineer exams.'],
  ['SRC-074', 'Engineering & Tech Jobs', 'EEE, Civil, Mechanical & CSE Technical MCQs', 'Sanfoundry & IndiaBIX Engineering', 'https://www.indiabix.com/', 'Global Engg MCQ Bank', 'EEE, Civil, Mechanical, CSE, Electronics MCQs', '100% Free', 'Verified (200 OK)', 'Topic Collection / Reference', 'P1 - Critical', 'Not Started', 0, '07_Other_Govt_Jobs/04_Power_Energy_Technical', 'Both IndiaBIX Engineering and Sanfoundry host thousands of core engineering technical MCQs.'],
  ['SRC-075', 'Engineering & Tech Jobs', 'CS Core Last-Minute Revision Notes (OS/DBMS/CN/OOP)', 'GitHub: anxkhn/LastMinuteNotes', 'https://github.com/anxkhn/LastMinuteNotes', 'GitHub Open-Source', 'Structured Markdown CS Core Notes', '100% Free (Open Source)', 'Verified (200 OK)', 'Git Clone', 'P2 - High', 'Not Started', 0, '07_Other_Govt_Jobs/04_Power_Energy_Technical', 'Concise OS, DBMS, Networking & OOP revision notes for CSE govt jobs, Bank IT & NU CSE.'],
  ['SRC-076', 'Engineering & Tech Jobs', 'Petrobangla, BPDB, PGCB & BUET EEE/Civil Compilations', 'Scribd & SlideShare (Engineering)', 'https://www.scribd.com/', 'Document Repository', 'BUET Pattern EEE/Civil/ME Job Solution PDFs', 'Freemium / Preview', 'Verified (200 OK)', 'Manual Search & Curate', 'P2 - High', 'Not Started', 0, '07_Other_Govt_Jobs/04_Power_Energy_Technical', 'Search "BUET EEE Job Solutions PDF", "BPDB Assistant Engineer", "Petrobangla Previous Question".'],

  // --- 09. NATIONAL UNIVERSITY (NU BANGLADESH) (16 sources) ---
  ['SRC-077', 'National University', 'ALL Official Syllabi, Regulations & Sample Qs (267+ Files)', 'NU Official Syllabus Portal', 'https://www.nu.ac.bd/syllabus.php', 'Official University Portal', 'Official Syllabus PDF/ZIP/RAR/DOCX, Sample Qs', '100% Free', 'Verified (200 OK)', 'Direct Batch Download (267 Files)', 'P1 - Critical', 'Not Started', 0, '08_National_University/00_Official_Syllabi', '267+ direct official files: Honours (2024-25 & 2013-14), Degree Pass (2025-26), Masters, Prelim RAR, Professionals & PGD!'],
  ['SRC-078', 'National University', 'Official NU Published Textbooks (10 Free Direct PDFs)', 'NU Official Book Publications', 'https://www.nu.ac.bd/national-university-book-publications.php', 'Official University Portal', '10 Free Official NU Textbook PDFs', '100% Free', 'Verified (200 OK)', 'Direct Batch Download (10 PDFs)', 'P1 - Critical', 'Not Started', 0, '08_National_University/04_Reference_PDFs', 'Direct official PDFs: Basic Micro Economics, Labour Econ, Social Work, Tourism, Bangla, Environmental Econ!'],
  ['SRC-079', 'National University', 'Official NU Academic Journals (Science, Humanities, Biz)', 'NU Official Journals Portal', 'https://www.nu.ac.bd/journals.php', 'Official University Portal', 'Peer-Reviewed NU Academic Journals', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P3 - Medium', 'Not Started', 0, '08_National_University/04_Reference_PDFs', 'Official NU Journals of Science, Humanities, Social Sciences & Business Studies (Vol 1-5+).'],
  ['SRC-080', 'National University', 'NU Previous Year Board Questions (Honours/Degree/Masters)', 'ZanoBD', 'https://www.zanobd.com/', 'NU Resource Portal', 'Board Questions, Suggestions, Exam Guides', '100% Free', 'Verified (200 OK)', 'Web Scrape / PDF', 'P1 - Critical', 'Not Started', 0, '08_National_University/01_Previous_Year_Questions', 'Structured NU previous year board questions & suggestions for Honours, Degree, and Masters.'],
  ['SRC-081', 'National University', 'NU Honours & Admission Question Bank Archive', 'NU Question Bank (nuquestionbank.com)', 'https://nuquestionbank.com/', 'NU Question Archive', 'Honours/Degree Past Questions & Answers', '100% Free', 'Verified (200 OK)', 'Web Scrape / Archive', 'P1 - Critical', 'Not Started', 0, '08_National_University/01_Previous_Year_Questions', 'Dedicated National University question bank portal for Honours, Degree & Admission exams.'],
  ['SRC-082', 'National University', 'NU Historical Department Scanned Question Bank', 'NU Question Bank (Blogspot)', 'https://nuquestionbank.blogspot.com/', 'NU Question Archive', 'Historical Year-wise Dept Past Papers', '100% Free', 'Verified (200 OK)', 'Web Scrape / Image-PDF', 'P1 - Critical', 'Not Started', 0, '08_National_University/01_Previous_Year_Questions', 'Extensive historical archive of NU department papers (Bangla, English, History, Math, Accounting, etc.).'],
  ['SRC-083', 'National University', 'NU Board Questions & Compulsory English PDFs', 'EducationsInBD', 'https://educationsinbd.com/', 'NU Resource Portal', 'Downloadable Board Q PDFs, Solutions', '100% Free', 'Verified (200 OK)', 'Direct PDF / Web', 'P1 - Critical', 'Not Started', 0, '08_National_University/01_Previous_Year_Questions', 'Updates downloadable PDFs of NU board questions and Compulsory English/History papers.'],
  ['SRC-084', 'National University', 'NU Hand Notes, Suggestions & Study Materials', 'NU StudyHub', 'https://nustudyhub.com/', 'NU Resource Portal', 'Hand Notes, Suggestions, Question Banks', '100% Free', 'Verified (200 OK)', 'Web Scrape / PDF', 'P1 - Critical', 'Not Started', 0, '08_National_University/02_Notes_And_Suggestions', 'Free department-wise hand notes, suggestions, and classes for NU Honours, Degree & Masters.'],
  ['SRC-085', 'National University', 'NU Year-wise Suggestions & Part-A Brief Q&A', 'Courstika', 'https://courstika.com/', 'NU Resource Portal', 'Suggestions, Brief/Short Q&A, Notes', '100% Free', 'Verified (200 OK)', 'Web Scrape / Archive', 'P1 - Critical', 'Not Started', 0, '08_National_University/02_Notes_And_Suggestions', 'Popular NU portal offering department-wise suggestions, Part-A brief Q&A, and study materials.'],
  ['SRC-086', 'National University', 'NU Honours Guides, Accounting & English Materials', 'MMRITBD', 'https://www.mmritbd.com/', 'NU Resource Portal', 'Dept Guidebooks, Reading Materials, PDF Suggestions', '100% Free', 'Verified (200 OK)', 'Web Scrape / PDF', 'P1 - Critical', 'Not Started', 0, '08_National_University/02_Notes_And_Suggestions', 'Compiles NU Honours reading materials, suggestions & guides (especially Accounting & English).'],
  ['SRC-087', 'National University', 'NU Masters/Honours Book Lists, Subject Codes & Guides', 'NUBD24', 'https://nubd24.com/', 'NU News & Resource Portal', 'Book Lists, Course Codes, Syllabi, Guides', '100% Free', 'Verified (200 OK)', 'Web Scrape / Curated', 'P1 - Critical', 'Not Started', 0, '08_National_University/03_Book_Lists_And_Guides', 'Comprehensive lists of NU Honours, Degree, Masters & Professional book lists and subject codes.'],
  ['SRC-088', 'National University', 'NU Legacy Syllabus, Subject Codes & Exam Guidelines', 'NUBD Info', 'https://nubd.info/', 'NU Info Portal', 'Subject Codes, Syllabus Structures, Notices', '100% Free', 'Live (Browser/403 Bot)', 'Browser / Reference', 'P2 - High', 'Not Started', 0, '08_National_University/03_Book_Lists_And_Guides', 'Helpful cross-reference for historical Degree/Honours subject codes and old exam structures.'],
  ['SRC-089', 'National University', 'NU English Honours Poetry, Drama & Novel Study Guides', 'Poetry Foundation, SparkNotes & LitCharts', 'https://www.poetryfoundation.org/', 'Literature Study Portals', 'Full Classic Poems, Novel/Drama Summaries & Analysis', '100% Free / Freemium', 'Live (Browser/403 Bot)', 'Browser / Reference', 'P2 - High', 'Not Started', 0, '08_National_University/04_Reference_PDFs', 'Invaluable for NU Honours/Masters English (Chaucer, Shakespeare, Romantic/Victorian/Modern Poetry & Fiction).'],
  ['SRC-090', 'National University', 'NU Compiled Department Question Banks & Book Lists', 'Scribd (NU Collections)', 'https://www.scribd.com/', 'Document Repository', 'Scanned NU Question Banks, Dept Book Lists', 'Freemium / Preview', 'Verified (200 OK)', 'Manual Search & Curate', 'P2 - High', 'Not Started', 0, '08_National_University/04_Reference_PDFs', 'Hosts scanned NU compilation books (BBA/Honours/Degree All Year Book Lists & Question Banks).'],
  ['SRC-091', 'National University', 'Academic Notes, Papers & Honours Lecture Slides', 'Academia.edu', 'https://www.academia.edu/', 'Academic Repository', 'Student/Professor Lecture Notes & Dept PDFs', 'Freemium (Free Read)', 'Live (Browser/403 Bot)', 'Browser / Search', 'P3 - Medium', 'Not Started', 0, '08_National_University/02_Notes_And_Suggestions', 'Good for NU English, History, Political Science, Sociology & Economics critical essays/notes.'],
  ['SRC-092', 'National University', 'Free Online School/College/University Courses (BD)', '10 Minute School', 'https://10minuteschool.com/', 'BD EdTech Platform', 'Free English, ICT, HSC & Job Skill Notes/Videos', 'Freemium (Free Tier)', 'Verified (200 OK)', 'Manual Reference', 'P3 - Medium', 'Not Started', 0, '08_National_University/02_Notes_And_Suggestions', 'Useful for NU Compulsory English, Applied ICT, and foundational BCS/Bank grammar.'],
  ['SRC-119', 'National University', 'NU Degree (Pass) Books, Guides & Academic PDFs', 'Talimit.Net (Degree Pass & Academic)', 'https://www.talimit.net/', 'BD PDF & Question Bank Portal', 'Degree Pass Guides/Books, HSC/Alim/Fazil/Kamil PDFs', '100% Free', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '08_National_University/04_Reference_PDFs', 'Dedicated Degree (Pass) section + academic guidebooks & PDF downloads on talimit.net.'],

  // --- 10. CORE TEXTBOOKS, BANGLA E-BOOKS & OPEN LIBRARIES (18 sources) ---
  ['SRC-093', 'Core Books & Libraries', 'Official Class 1-12 Textbooks (Bangla & English)', 'NCTB Official E-Book Portal', 'https://nctb.gov.bd/', 'Official Govt Portal', 'Class 1-12 Official PDF Textbooks', '100% Free', 'Live (Gov TLS Chain)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '09_Core_Books_And_Libraries/01_NCTB_Textbooks', 'Essential foundation for BCS, Bank, NTRCA & Primary (Class 6-12 Bangla, English, Math, Science, ICT, BGS).'],
  ['SRC-094', 'Core Books & Libraries', 'Free Bangla University Textbooks (BA/BSS/BBS/BBA/MBA/BEd)', 'Bangladesh Open University (BOU) E-Books', 'https://ebookbou.edu.bd/', 'Official University Library', '150+ Full Bangla & English University Textbooks (PDF)', '100% Free', 'Verified (200 OK)', 'Direct Batch PDF Download', 'P1 - Critical', 'Not Started', 0, '09_Core_Books_And_Libraries/02_BOU_Open_Textbooks', 'MASSIVE GOLDMINE! Direct PDFs for BA/BSS, BBS, BBA, MBA, B.Ed, M.Ed, DCSA, SSC/HSC & Honours guides!'],
  ['SRC-095', 'Core Books & Libraries', 'National Encyclopedia of Bangladesh (EN & BN)', 'Banglapedia', 'https://en.banglapedia.org/', 'Open Reference Encyclopedia', 'Bangladesh History, Geography, Culture, Economy', '100% Free', 'Verified (200 OK)', 'Reference / Topic Export', 'P1 - Critical', 'Not Started', 0, '09_Core_Books_And_Libraries/03_Banglapedia_Ref', 'Authoritative bilingual (EN & bn.banglapedia.org) encyclopedia for BCS BD Affairs & NU History/Sociology.'],
  ['SRC-096', 'Core Books & Libraries', 'Official Bangla Academy Portal & Language Resources', 'Bangla Academy', 'https://banglaacademy.gov.bd/', 'Official Cultural Portal', 'Bangla Spelling Rules, Literary Archives, Notices', '100% Free', 'Live (Gov TLS Chain)', 'Direct PDF Download', 'P2 - High', 'Not Started', 0, '09_Core_Books_And_Libraries/04_Bangla_Literature', 'Authoritative standard for Bangla spelling (à¦ªà§à¦°à¦®à¦¿à¦¤ à¦¬à¦¾à¦‚à¦²à¦¾ à¦¬à¦¾à¦¨à¦¾à¦¨à§‡à¦° à¦¨à¦¿à§Ÿà¦®) tested in BCS/NTRCA/NU Bangla.'],
  ['SRC-097', 'Core Books & Libraries', 'Department of Public Libraries Digital Portal', 'Public Library Bangladesh', 'https://publiclibrary.gov.bd/', 'Official Library Portal', 'E-Book Catalog & Public Library Archives', '100% Free', 'Live (Gov TLS Chain)', 'Reference / Check', 'P3 - Medium', 'Not Started', 0, '09_Core_Books_And_Libraries/04_Bangla_Literature', 'Official government public library network portal in Bangladesh.'],
  ['SRC-098', 'Core Books & Libraries', 'Classic & Contemporary Bangla Literature Library', 'eBanglaLibrary', 'https://www.ebanglalibrary.com/', 'Free Bangla E-Book Library', 'Bangla Novels, Poems, Essays, Literary Texts', '100% Free', 'Verified (200 OK)', 'Web Reference / Curated', 'P1 - Critical', 'Not Started', 0, '09_Core_Books_And_Libraries/04_Bangla_Literature', 'Essential for BCS Bangla Literature and NU Honours/Degree Bangla & History reading lists.'],
  ['SRC-099', 'Core Books & Libraries', 'Public-Domain Bengali Literary Classics (Full Texts)', 'Bangla Wikisource', 'https://bn.wikisource.org/', 'Open Wiki Library', 'Rabindranath, Bankim, Sarat, Vidyasagar, Nazrul, Mir Mosharraf', '100% Free (CC/PD)', 'Verified (200 OK)', 'Direct Export (PDF/EPUB)', 'P1 - Critical', 'Not Started', 0, '09_Core_Books_And_Libraries/04_Bangla_Literature', '100% legal free downloadable PDF/EPUB classics directly matching NU Bangla & BCS Bangla Literature!'],
  ['SRC-100', 'Core Books & Libraries', '70,000+ Free Classic English Literature E-Books', 'Project Gutenberg', 'https://www.gutenberg.org/', 'Open Digital Library', 'Full Classic Novels, Plays, Poetry (PDF/EPUB)', '100% Free (PD)', 'Verified (200 OK)', 'Direct PDF/EPUB Download', 'P1 - Critical', 'Not Started', 0, '09_Core_Books_And_Libraries/05_Open_Academic_Books', 'Every public-domain novel/play/poem on NU Honours English syllabus (Shakespeare, Austen, Dickens, Hardy, Conrad, etc.).'],
  ['SRC-101', 'Core Books & Libraries', 'Peer-Reviewed Free University Textbooks (Science/Biz)', 'OpenStax (Rice University)', 'https://openstax.org/', 'Open Academic Textbooks', 'Free PDF Textbooks (Physics, Chem, Math, Econ, Biz)', '100% Free (CC-BY)', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '09_Core_Books_And_Libraries/05_Open_Academic_Books', 'High-quality legal free PDF textbooks directly matching NU Science, Economics, Accounting, Finance & Management.'],
  ['SRC-102', 'Core Books & Libraries', 'Open Access University Textbooks (All STEM/Humanities)', 'LibreTexts', 'https://www.libretexts.org/', 'Open Academic Textbooks', 'Free PDF Textbooks (Chemistry, Bio, Math, Stats, Soc)', '100% Free (Open)', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '09_Core_Books_And_Libraries/05_Open_Academic_Books', 'Massive open-access textbook library for NU Science, Life Science, Statistics, and Social Science courses.'],
  ['SRC-103', 'Core Books & Libraries', 'South Asian University Textbooks (BA/BSc/BCom/MA/MSc)', 'IGNOU eGyanKosh', 'https://egyankosh.ac.in/', 'Open University Repository', 'Thousands of South Asian University Course PDFs', '100% Free (Open)', 'Live (Edu TLS Chain)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '09_Core_Books_And_Libraries/05_Open_Academic_Books', 'GOLDMINE for NU! IGNOU Honours & Masters syllabus closely mirrors NU BA/BSS/BBS/BSc/MA/MSc/MBA!'],
  ['SRC-104', 'Core Books & Libraries', 'Free IIT University STEM, CS & Humanities Course PDFs', 'NPTEL (IIT/IISc India)', 'https://nptel.ac.in/', 'Open Courseware Portal', 'Lecture Transcripts, PDF Notes, Assignments', '100% Free (CC)', 'Verified (200 OK)', 'Direct PDF Download', 'P1 - Critical', 'Not Started', 0, '09_Core_Books_And_Libraries/05_Open_Academic_Books', 'World-class free lecture notes & PDFs for NU Physics, Chemistry, Math, CSE, ECE, Economics & Engineering jobs!'],
  ['SRC-105', 'Core Books & Libraries', 'National Digital Library (Millions of EN & BN Academic PDFs)', 'NDLI (IIT Kharagpur)', 'https://ndl.iitkgp.ac.in/', 'Open Digital Library', 'University Textbooks, Past Papers (English & Bangla)', '100% Free (Free Reg)', 'Verified (200 OK)', 'Search & Download', 'P2 - High', 'Not Started', 0, '09_Core_Books_And_Libraries/05_Open_Academic_Books', 'Huge open repository including Bengali-language university textbooks and STEM/Humanities archives.'],
  ['SRC-106', 'Core Books & Libraries', 'Directory of Open Access Peer-Reviewed Books', 'DOAB & OAPEN Library', 'https://doabooks.org/', 'Open Academic Books', '80,000+ Peer-Reviewed Open Academic Books (PDF)', '100% Free (Open)', 'Verified (200 OK)', 'Direct PDF Download', 'P2 - High', 'Not Started', 0, '09_Core_Books_And_Libraries/05_Open_Academic_Books', 'Pair doabooks.org with oapen.org for NU Honours/Masters Political Science, Sociology, Economics, Law & History!'],
  ['SRC-107', 'Core Books & Libraries', 'MIT Full University Courses, Lecture Notes & Exams', 'MIT OpenCourseWare (OCW)', 'https://ocw.mit.edu/', 'Open Courseware Portal', 'Lecture Notes PDF, Problem Sets & Exams', '100% Free (CC)', 'Verified (200 OK)', 'Direct ZIP/PDF Download', 'P2 - High', 'Not Started', 0, '09_Core_Books_And_Libraries/05_Open_Academic_Books', 'Top-tier free notes & exams for NU Physics, Math, Chemistry, Economics, Statistics, CSE & Finance.'],
  ['SRC-108', 'Core Books & Libraries', 'Free Interactive Math, Economics, Finance & Science', 'Khan Academy', 'https://www.khanacademy.org/', 'Open Learning Platform', 'Math, Stats, Economics, Physics, Chem, Finance', '100% Free', 'Verified (200 OK)', 'Web Reference', 'P2 - High', 'Not Started', 0, '09_Core_Books_And_Libraries/05_Open_Academic_Books', 'Best free conceptual refresher for BCS/Bank Math, NU Economics, Statistics, Physics & Chemistry.'],
  ['SRC-109', 'Core Books & Libraries', 'Scanned Bangla Academy, BCS & NU Reference Books', 'Internet Archive (Archive.org)', 'https://archive.org/', 'Open Digital Library', 'PDF/EPUB Books, Written Guides, Rare Bangla Texts', '100% Free', 'Live (Slow Timeout)', 'Search & Direct PDF', 'P1 - Critical', 'Not Started', 0, '09_Core_Books_And_Libraries/04_Bangla_Literature', 'Search "BCS written preparation", "Bangla Academy", "National University" for free downloadable PDFs.'],
  ['SRC-110', 'Core Books & Libraries', 'Bangladesh Govt E-Learning & Free Skill Courses', 'Muktopaath (a2i / Govt of BD)', 'https://muktopaath.gov.bd/', 'Official E-Learning Portal', 'Free Courses, Vocational, ICT & Teacher Modules', '100% Free', 'Verified (200 OK)', 'Manual Reference', 'P3 - Medium', 'Not Started', 0, '09_Core_Books_And_Libraries/06_Govt_ELearning', 'Official Bangladesh government open learning platform (useful for ICT, Teacher training, professional skills).'],
  ['SRC-120', 'Core Books & Libraries', 'Large Free Bengali PDF & EPUB Book Library', 'BDeBooks', 'https://bdebooks.com/', 'Free Bangla E-Book Library', 'Bengali Literature, Reference, History & Academic PDFs/EPUBs', '100% Free', 'Live (Browser/Cloudflare)', 'Browser / Direct PDF', 'P2 - High', 'Not Started', 0, '09_Core_Books_And_Libraries/04_Bangla_Literature', 'One of Bangladesh\'s largest free Bengali PDF/EPUB libraries (great for BCS Bangla & NU Bangla/History).'],
];

// ============================================================================
// 2. GROUPED BY WEBSITE â€” 75 UNIQUE LIVE-VERIFIED DOMAINS
// ============================================================================
const groupedByWebsite = [
  // Tier 1: Official Govt, University & Professional Bodies (26)
  ['WEB-01', 'nu.ac.bd', 'https://www.nu.ac.bd/syllabus.php', 'Tier 1 - Official', 'Official University Portal', 'National University (All Syllabi, 10 Official Textbooks, Journals, Regulations)', 'PDF, ZIP, RAR, DOCX', 'Easy - Direct Batch Download', '278 verified direct file URLs already extracted!', '278+ Official Syllabi, Books & Docs', 'Not Started', '2026-12-25'],
  ['WEB-02', 'nbr.gov.bd', 'https://nbr.gov.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'Tax, VAT, Customs, ITP, C&F Agent, NBR Jobs', 'PDF', 'Easy - Direct PDF Download', 'Acts, Rules, SROs, Paripatra & Mushak forms', '50+ Official Acts, Rules & SROs', 'Not Started', '2026-12-25'],
  ['WEB-03', 'bangladeshcustoms.gov.bd', 'https://bangladeshcustoms.gov.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'Customs C&F Agent, NBR Customs/ARO', 'PDF', 'Easy - Direct PDF Download', 'Operative Tariff, HS Codes, Procedure Manuals, ASYCUDA', '30+ Official Customs Docs', 'Not Started', '2026-12-25'],
  ['WEB-04', 'cevta.gov.bd', 'https://cevta.gov.bd/', 'Tier 1 - Official', 'Official Training Academy', 'Customs, Excise, VAT & C&F Agent Licensing', 'PDF, HTML', 'Easy - Direct Download', 'Official training academy for NBR/C&F exams', 'Official Training Modules & Notices', 'Not Started', '2026-12-25'],
  ['WEB-05', 'bdlaws.minlaw.gov.bd', 'http://bdlaws.minlaw.gov.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'Tax, VAT, Customs, C&F, BJS Judiciary, Bar Council, NU LLB', 'HTML, Print-to-PDF', 'Easy - Direct Fetch/Save', 'HTTP portal; consolidated official Bangladesh Acts', '40+ Core Statutory Acts', 'Not Started', '2026-12-25'],
  ['WEB-06', 'dpp.gov.bd/bgpress', 'https://www.dpp.gov.bd/bgpress/', 'Tier 1 - Official', 'Official Govt Portal', 'Tax/VAT/Customs Finance Acts, SROs, Gazette Notices', 'PDF', 'Easy - Direct PDF Download', 'Official Bangladesh Gazette archive', 'Official Finance Acts & SROs', 'Not Started', '2026-12-25'],
  ['WEB-07', 'mincom.gov.bd', 'https://mincom.gov.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'Customs C&F Agent, Trade/Commerce Policy', 'PDF', 'Easy - Direct PDF Download', 'Import Policy Order 2026-2029 & Export Policy PDFs', 'Official Trade Policy PDFs', 'Not Started', '2026-12-25'],
  ['WEB-08', 'mof.gov.bd', 'https://mof.gov.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'BCS Written, Bank Focus Writing, NU Economics', 'PDF', 'Easy - Direct PDF Download', 'Bangladesh Economic Review (Annual BN & EN) & Budget', 'Official Economic Reviews (PDF)', 'Not Started', '2026-12-25'],
  ['WEB-09', 'bbs.gov.bd', 'https://www.bbs.gov.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'BCS Written, Bank Written, NU Statistics/Economics', 'PDF', 'Easy - Direct PDF (Gov TLS)', 'Gov TLS intermediate cert warning in CLI', 'Statistical Yearbook 2025 & Census PDFs', 'Not Started', '2026-12-25'],
  ['WEB-10', 'icab.org.bd', 'https://www.icab.org.bd/page/study-manuals', 'Tier 1 - Official Body', 'Professional Accounting Body', 'Tax (ITP), VAT Consultant, Customs, Accounting, NU BBA/Accounting', 'PDF Manuals', 'Easy - Direct Portal', 'Free CA Study Manuals (Direct Tax, VAT, Customs, Audit, Law)', '15+ Comprehensive CA Manuals', 'Not Started', '2026-12-25'],
  ['WEB-11', 'icmab.gov.bd', 'https://www.icmab.gov.bd/', 'Tier 1 - Official Body', 'Professional Accounting Body', 'Tax, VAT, Cost Accounting, Finance, NU Business', 'PDF / E-Library', 'Easy - Direct Portal', 'ICMAB E-Library with digital study texts & statutory acts', 'CMA Study Texts & Circulars', 'Not Started', '2026-12-25'],
  ['WEB-12', 'bpsc.gov.bd', 'https://bpsc.gov.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'BCS, PSC Non-Cadre', 'PDF', 'Easy - Direct PDF Download', 'Official BCS & Non-Cadre syllabi and notices', '20+ Official Syllabi & Docs', 'Not Started', '2026-12-25'],
  ['WEB-13', 'bb.org.bd / erecruitment.bb.org.bd', 'https://erecruitment.bb.org.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'Govt Banks (Bangladesh Bank & Combined BSC)', 'PDF, HTML', 'Easy - Direct Download', 'Monetary Policy, Annual Reports, Recruitment Circulars', 'Official BB Policies & Circulars', 'Not Started', '2026-12-25'],
  ['WEB-14', 'bibm.org.bd', 'https://www.bibm.org.bd/', 'Tier 1 - Official Body', 'Official Banking Institute', 'Govt Banks & Private Banks (Written/Research)', 'PDF', 'Easy - Direct PDF Download', 'Free banking research monographs & journals', '30+ Banking Research PDFs', 'Not Started', '2026-12-25'],
  ['WEB-15', 'dse.com.bd', 'https://www.dse.com.bd/', 'Tier 1 - Official Body', 'Official Market Portal', 'Bank Finance, NU Finance & PGD Capital Markets', 'PDF, HTML', 'Easy - Direct Reference', 'Capital market rules & investor education docs', 'Market Regulations & Guides', 'Not Started', '2026-12-25'],
  ['WEB-16', 'ntrca.gov.bd', 'https://ntrca.gov.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'NTRCA (School, School-2, College)', 'PDF', 'Easy - Direct (Gov TLS)', 'Gov TLS intermediate cert warning in CLI', 'All Official NTRCA Syllabi', 'Not Started', '2026-12-25'],
  ['WEB-17', 'dpe.gov.bd', 'https://dpe.gov.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'Primary Assistant Teacher & Headmaster', 'PDF', 'Easy - Direct (Gov TLS)', 'Gov TLS intermediate cert warning in CLI', 'Official Notices & Guidelines', 'Not Started', '2026-12-25'],
  ['WEB-18', 'bjsc.gov.bd', 'https://bjsc.gov.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'Bangladesh Judicial Service (BJS)', 'PDF', 'Easy - Direct PDF Download', 'Official BJS Assistant Judge syllabus', 'Official BJS Syllabus & Docs', 'Not Started', '2026-12-25'],
  ['WEB-19', 'barcouncil.gov.bd', 'https://barcouncil.gov.bd/', 'Tier 1 - Official', 'Official Legal Portal', 'Bar Council Advocate Enrolment Exam, NU LLB', 'PDF', 'Browser (403 Bot Filter)', 'Browser access for official syllabus & notices', 'Official Bar Council Syllabus', 'Not Started', '2026-12-25'],
  ['WEB-20', 'issb-bd.org', 'https://issb-bd.org/', 'Tier 1 - Official', 'Official Defence Portal', 'Defence Officer Selection (ISSB)', 'HTML, PDF', 'Easy - Direct Reference', 'Official ISSB procedure, IQ & PPDT guidance', 'Official ISSB Guidelines', 'Not Started', '2026-12-25'],
  ['WEB-21', 'alljobs.teletalk.com.bd', 'https://alljobs.teletalk.com.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'All Bangladesh Govt Job Circulars & Syllabi', 'HTML, PDF', 'Easy - Direct Reference', 'Central government recruitment tracker', 'Active Job Circulars & Syllabi', 'Not Started', '2026-12-25'],
  ['WEB-22', 'nctb.gov.bd', 'https://nctb.gov.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'Core Books (BCS, Bank, NTRCA, Primary Foundation)', 'PDF', 'Easy - Direct (Gov TLS)', 'Gov TLS warning in CLI; free Class 1-12 Bangla & English books', '100+ Official School Textbooks', 'Not Started', '2026-12-25'],
  ['WEB-23', 'ebookbou.edu.bd', 'https://ebookbou.edu.bd/', 'Tier 1 - Official', 'Official University Library', 'National University, BCS, Core Bangla Textbooks', 'PDF', 'Easy - Direct Batch PDF', 'BA/BSS, BBS, BBA, MBA, BEd, MEd, DCSA, SSC/HSC portals mapped!', '150+ Free Bangla Textbooks', 'Not Started', '2026-12-25'],
  ['WEB-24', 'teachers.gov.bd', 'https://teachers.gov.bd/', 'Tier 1 - Official', 'Official Govt Portal', 'Primary Teacher, NTRCA, NCTB Content', 'PDF, PPT', 'Easy - Direct Portal', 'Shikkhok Batayon digital teaching aids & textbook guides', 'Teacher Guides & Slides', 'Not Started', '2026-12-25'],
  ['WEB-25', 'banglaacademy.gov.bd & publiclibrary.gov.bd', 'https://banglaacademy.gov.bd/', 'Tier 1 - Official', 'Official Cultural/Library', 'BCS Bangla, NTRCA Bangla, NU Bangla', 'PDF, HTML', 'Easy - Direct (Gov TLS)', 'Standard Bangla spelling rules & library archives', 'Bangla Spelling Rules & Archives', 'Not Started', '2026-12-25'],
  ['WEB-26', 'banglapedia.org (EN & BN)', 'https://en.banglapedia.org/', 'Tier 1 - Official', 'National Encyclopedia', 'BCS, Bank, NTRCA, NU History/Sociology', 'HTML / Export', 'Easy - MediaWiki Structure', 'Bilingual EN & BN authoritative Bangladesh encyclopedia', 'Thousands of Reference Articles', 'Not Started', '2026-12-25'],

  // Tier 1: Open-Source GitHub & Open-Access Academic Textbook Libraries (13)
  ['WEB-27', 'github.com (Open-Source BD & CS Repos)', 'https://github.com/SangbitDas/bcs-console', 'Tier 1 - Open Source', 'GitHub Repositories', 'BCS (10th-50th), Bangla MCQ, NCTB QA, CS Core Notes', 'JSON, CSV, SQL, MD', 'Easy - Git Clone', '5 verified repos: bcs-console, Bangla-MCQ, LastMinuteNotes, Quiz, curriculum-qa', '5 Full Structured Open Datasets', 'Not Started', '2026-12-25'],
  ['WEB-28', 'openstax.org', 'https://openstax.org/', 'Tier 1 - Open Access', 'Open Academic Textbooks', 'NU Science, Business, Economics, Stats, Psych, Soc', 'Direct PDF', 'Easy - Direct Legal PDF', '100% free CC-BY peer-reviewed university textbooks', '50+ Full University Textbooks', 'Not Started', '2026-12-25'],
  ['WEB-29', 'libretexts.org', 'https://www.libretexts.org/', 'Tier 1 - Open Access', 'Open Academic Textbooks', 'NU Chemistry, Biology, Math, Stats, EnvSci, SoilSci', 'Direct PDF', 'Easy - Direct Legal PDF', 'Open-access textbooks across 14 academic libraries', '100+ STEM/Humanities Textbooks', 'Not Started', '2026-12-25'],
  ['WEB-30', 'egyankosh.ac.in (IGNOU)', 'https://egyankosh.ac.in/', 'Tier 1 - Open Access', 'Open University Repository', 'NU BA/BSS/BBS/BSc/MA/MSc/MBA (South Asian Syllabus)', 'Direct PDF', 'Easy - Direct (Edu TLS)', 'Closely matches NU Honours & Masters course structures!', 'Thousands of Course Book PDFs', 'Not Started', '2026-12-25'],
  ['WEB-31', 'nptel.ac.in (IIT/IISc)', 'https://nptel.ac.in/', 'Tier 1 - Open Access', 'Open Courseware Portal', 'NU Physics, Chem, Math, CSE, ECE, Econ + Engg Govt Jobs', 'PDF Transcripts & Notes', 'Easy - Direct PDF', 'Free IIT professor lecture notes & solved problem sheets', '500+ STEM & Econ Courses', 'Not Started', '2026-12-25'],
  ['WEB-32', 'ndl.iitkgp.ac.in (NDLI)', 'https://ndl.iitkgp.ac.in/', 'Tier 1 - Open Access', 'Open Digital Library', 'NU All Depts (English & Bengali Textbooks)', 'PDF', 'Medium - Free Registration', 'Includes Bengali-language academic books & university archives', 'Millions of Indexed Academic Items', 'Not Started', '2026-12-25'],
  ['WEB-33', 'doabooks.org & oapen.org', 'https://doabooks.org/', 'Tier 1 - Open Access', 'Open Academic Books', 'NU Honours/Masters Humanities, Social Science, Law, Biz', 'Direct PDF', 'Easy - Direct Legal PDF', '80,000+ peer-reviewed open-access monographs', '100+ Relevant NU Monographs', 'Not Started', '2026-12-25'],
  ['WEB-34', 'gutenberg.org', 'https://www.gutenberg.org/', 'Tier 1 - Open Access', 'Open Digital Library', 'NU English Honours/Masters Classic Literature', 'PDF, EPUB, TXT', 'Easy - Direct Bulk Download', '100% public-domain classic novels, plays & poetry', '100+ NU English Syllabus Texts', 'Not Started', '2026-12-25'],
  ['WEB-35', 'bn.wikisource.org', 'https://bn.wikisource.org/', 'Tier 1 - Open Access', 'Open Wiki Library', 'BCS Bangla Literature, NU Honours/Degree Bangla', 'HTML, PDF/EPUB Export', 'Easy - MediaWiki Export', 'Public-domain Rabindranath, Bankim, Sarat, Vidyasagar, Nazrul', '200+ Classic Bangla Texts', 'Not Started', '2026-12-25'],
  ['WEB-36', 'ocw.mit.edu', 'https://ocw.mit.edu/', 'Tier 1 - Open Access', 'Open Courseware Portal', 'NU Physics, Math, Chem, CSE, Economics, Finance', 'PDF, ZIP', 'Easy - Direct Download', 'Complete course lecture notes, problem sets & exams', '100+ Core Course Bundles', 'Not Started', '2026-12-25'],
  ['WEB-37', 'khanacademy.org', 'https://www.khanacademy.org/', 'Tier 1 - Open Access', 'Open Learning Platform', 'BCS/Bank Math, NU Econ/Stats/Science Fundamentals', 'Web / Videos / Exercises', 'Manual Reference', '100% free mastery learning modules', 'Core Math & Science Modules', 'Not Started', '2026-12-25'],
  ['WEB-38', 'archive.org', 'https://archive.org/', 'Tier 1 - Open Library', 'Open Digital Library', 'BCS Written, Bangla Academy, NU Reference Books', 'PDF, EPUB, DJVU', 'Easy - Direct API/PDF', 'Massive free digital library (occasionally slow)', '100+ Reference Books & Guides', 'Not Started', '2026-12-25'],
  ['WEB-39', 'muktopaath.gov.bd', 'https://muktopaath.gov.bd/', 'Tier 1 - Official', 'Official E-Learning Portal', 'ICT, Teacher Training, Vocational & Govt Skills', 'Web Courses', 'Manual Reference', 'Free government open e-learning platform', 'Free Certification Courses', 'Not Started', '2026-12-25'],

  // Tier 2: Trusted Free Bangladesh MCQ, Job, Bank, Tax/VAT & NU Portals (30)
  ['WEB-40', 'sattacademy.com', 'https://sattacademy.com/', 'Tier 2 - Trusted Free', 'Dedicated MCQ Portal', 'BCS, Govt/Private Banks, NTRCA, Primary, BJS, Railway, Ministry', 'HTML MCQ, Explanations', 'Medium - Structured Web', 'Respect rate limits; huge multi-exam BD MCQ hub', '50,000+ MCQs across exams', 'Not Started', '2026-12-25'],
  ['WEB-41', 'livemcq.com (web.livemcq.com)', 'https://web.livemcq.com/', 'Tier 2 - Trusted Free', 'Exam & MCQ Platform', 'BCS, Govt Banks, NTRCA, Primary, Railway, Grade 9-20', 'Web MCQ, Archive PDFs', 'Manual / Freemium', 'Free public archive sections; high accuracy', 'Comprehensive Past Q Archives', 'Not Started', '2026-12-25'],
  ['WEB-42', 'freemcq.com', 'https://freemcq.com/', 'Tier 2 - Trusted Free', 'Dedicated MCQ Portal', 'BCS, Bank, Primary, NTRCA', 'HTML MCQ, Model Tests', 'Medium - Web', 'Unlimited free model tests & past MCQ bank', '10,000+ Free MCQs', 'Not Started', '2026-12-25'],
  ['WEB-43', 'mcquest.com.bd', 'https://mcquest.com.bd/', 'Tier 2 - Trusted Free', 'Dedicated MCQ Portal', 'BCS, Bank, BPSC Non-Cadre', 'HTML MCQ Bank', 'Medium - Web', 'Structured Bangladesh competitive exam MCQ bank', '10,000+ Structured MCQs', 'Not Started', '2026-12-25'],
  ['WEB-44', 'myexaminer.net', 'https://myexaminer.net/', 'Tier 2 - Trusted Free', 'Dedicated MCQ Portal', 'BCS, Govt Jobs (Topic-wise)', 'HTML MCQ Sets', 'Medium - Web', 'Topic-by-topic MCQ drills & practice', 'Topic-wise MCQ Sets', 'Not Started', '2026-12-25'],
  ['WEB-45', 'porikkhabd.com', 'https://porikkhabd.com/', 'Tier 2 - Trusted Free', 'Dedicated MCQ Portal', 'BCS, Primary, Govt Jobs', 'HTML, Direct Print-to-PDF', 'Easy - No Login Required', 'Clean printable layout for saving offline PDFs', '40+ Past BCS & Job Sets', 'Not Started', '2026-12-25'],
  ['WEB-46', 'bcsjobsolution.com', 'https://bcsjobsolution.com/', 'Tier 2 - Trusted Free', 'Dedicated MCQ Portal', 'BCS (10th-48th+)', 'HTML MCQ + Explanations', 'Easy-Medium - Web', 'No login needed for browsing sets', '35+ Full BCS Sets', 'Not Started', '2026-12-25'],
  ['WEB-47', 'porikha.com', 'https://porikha.com/', 'Tier 2 - Trusted Free', 'Job Prep Portal', 'BCS, PSC Non-Cadre, Ministry (DAE/BEPZA/Defence)', 'Direct PDF Compilations', 'Easy - Direct Download', 'Compiled multi-year BCS, Non-Cadre & Ministry PDFs', '50+ Compiled Question PDFs', 'Not Started', '2026-12-25'],
  ['WEB-48', 'exambd.net', 'https://exambd.net/', 'Tier 2 - Trusted Free', 'PDF & Exam Portal', 'BCS, Bank, Current Affairs, Admission, NSI/Govt Jobs', 'Direct PDFs', 'Easy - Direct Download', 'Large archive of monthly current affairs & past exam PDFs', '100+ Downloadable PDFs', 'Not Started', '2026-12-25'],
  ['WEB-49', 'eea.bd', 'https://eea.bd/', 'Tier 2 - Trusted Free', 'Education PDF Portal', 'BCS, Medical/Health, Agriculture, Specialized Posts', 'Direct PDF Booklets', 'Easy - Direct Download', 'Clean curated free PDF solution booklets', '30+ Solution Booklets', 'Not Started', '2026-12-25'],
  ['WEB-50', 'uttoron.academy', 'https://uttoron.academy/HomePage', 'Tier 2 - Trusted Free', 'Coaching & Study Portal', 'BCS & Govt Jobs (Syllabus, Free Resources)', 'PDF, Web', 'Manual / Freemium', 'Udvash-Unmesh BCS wing free syllabus & past Q analysis', 'Free BCS Analysis PDFs', 'Not Started', '2026-12-25'],
  ['WEB-51', 'biddabari.com', 'https://biddabari.com/', 'Tier 2 - Trusted Free', 'Coaching & Study Portal', 'BCS, Primary, NTRCA', 'Blog Solutions, PDFs', 'Easy - Direct Blog PDFs', 'Free analytical solution posts for recent exams', '20+ Analytical Solution PDFs', 'Not Started', '2026-12-25'],
  ['WEB-52', 'questionarchive.com', 'https://www.questionarchive.com/', 'Tier 2 - Trusted Free', 'Dedicated MCQ Portal', 'Govt Banks, Private Banks, Combined BSC', 'HTML MCQ & Written Qs', 'Medium - Web', 'Rich archive of Bangladesh Bank & Commercial Bank papers', '100+ Bank Exam Papers', 'Not Started', '2026-12-25'],
  ['WEB-53', 'masterclass.com.bd', 'https://www.masterclass.com.bd/', 'Tier 2 - Trusted Free', 'Specialized Bank Portal', 'Private Banks (DBBL, City, BRAC, Bank Asia, EBL)', 'HTML / Practice Sets', 'Medium - Web', 'Strong private commercial bank MTO/TO question sets', '30+ Private Bank Sets', 'Not Started', '2026-12-25'],
  ['WEB-54', 'shikkhangon.com', 'https://shikkhangon.com/', 'Tier 2 - Trusted Free', 'Educational Portal', 'Private Banks (Al-Arafah, AB, Dhaka, Islami)', 'HTML / PDF Guides', 'Medium - Web', 'Private bank past questions with answer keys', '25+ Private Bank Guides', 'Not Started', '2026-12-25'],
  ['WEB-55', 'mcqwizard.com', 'https://mcqwizard.com/', 'Tier 2 - Trusted Free', 'Dedicated MCQ Portal', 'NTRCA (1st-18th School/College)', 'HTML / PDF Compilations', 'Easy-Medium - Web', 'Clean NTRCA question bank compilations', '30+ NTRCA Exam Sets', 'Not Started', '2026-12-25'],
  ['WEB-56', 'admissionwar.com', 'https://www.admissionwar.com/', 'Tier 2 - Trusted Free', 'Education & Exam Blog', 'NTRCA, Primary, Admission', 'PDF Download Links', 'Easy - Manual/Direct', 'Hosts curated compiled PDFs', '15+ Compiled PDFs', 'Not Started', '2026-12-25'],
  ['WEB-57', 'vatax.bd', 'https://vatax.bd/', 'Tier 2 - Trusted Free', 'Specialized Tax/VAT Portal', 'VAT Consultant, Tax / ITP, NBR Rules', 'HTML MCQ & Mock Series', 'Medium - Web', 'Chapter-wise VAT & SD Act 2012 MCQs', 'Chapter-wise VAT MCQ Bank', 'Not Started', '2026-12-25'],
  ['WEB-58', 'vatconsbd.com', 'https://vatconsbd.com/', 'Tier 2 - Trusted Free', 'Specialized Tax/VAT Portal', 'ITP (Income Tax Practitioner), VAT Consultant', 'HTML Articles, Past Q PDFs', 'Easy-Medium - Web', 'Past ITP & VAT Consultant written/objective questions', 'Past ITP & VAT Exam Papers', 'Not Started', '2026-12-25'],
  ['WEB-59', 'vattaxbd.net', 'https://www.vattaxbd.net/', 'Tier 2 - Trusted Free', 'Specialized Tax/VAT Portal', 'Income Tax Act 2023, VAT, Mushak & SRO Guides', 'HTML Guides, Tables', 'Easy - Web Reference', 'Practical compliance summaries & updated tax rates', 'Tax/VAT Law Summaries', 'Not Started', '2026-12-25'],
  ['WEB-60', 'bdlawpost.com', 'https://www.bdlawpost.com/', 'Tier 2 - Trusted Free', 'Specialized Law Portal', 'BJS (Judicial Service), Bar Council, NU LLB', 'HTML Past Qs (Prelim & Written)', 'Easy-Medium - Web', 'Subject-wise BJS & Bar Council previous year archives', '15+ Years BJS Past Papers', 'Not Started', '2026-12-25'],
  ['WEB-61', 'mcqstudybd.com', 'https://www.mcqstudybd.com/', 'Tier 2 - Trusted Free', 'Dedicated MCQ Portal', 'BJS, Ministry, Corporate & Govt Jobs', 'HTML MCQ Bank', 'Medium - Web', 'Good coverage of non-BCS ministerial/corporate exams', '50+ Job Exam Sets', 'Not Started', '2026-12-25'],
  ['WEB-62', 'chakrirkhobor.com.bd', 'https://chakrirkhobor.com.bd/', 'Tier 2 - Trusted Free', 'Job News & Solution Portal', 'Bangladesh Railway, Ministry Grade 11-20', 'HTML / PDF Solutions', 'Easy-Medium - Web', 'Publishes recent Railway & Directorate exam solutions', '40+ Recent Job Solutions', 'Not Started', '2026-12-25'],
  ['WEB-63', 'engineeringclassroom.com', 'https://engineeringclassroom.com/', 'Tier 2 - Trusted Free', 'Engineering Job Portal', 'BPDB, PGCB, DESCO, PWD, LGED, HED (BUET Pattern)', 'HTML / PDF Past Qs', 'Easy-Medium - Web', 'Dedicated BD engineering govt job solutions (EEE/Civil/ME/CSE)', '50+ Engineering Past Papers', 'Not Started', '2026-12-25'],
  ['WEB-64', 'zanobd.com', 'https://www.zanobd.com/', 'Tier 2 - Trusted Free', 'NU Resource Portal', 'National University (Honours, Degree, Masters)', 'HTML / PDF Board Qs', 'Medium - Web', 'Department-wise NU previous year board questions & suggestions', '100+ NU Board Q Sets', 'Not Started', '2026-12-25'],
  ['WEB-65', 'nuquestionbank.com', 'https://nuquestionbank.com/', 'Tier 2 - Trusted Free', 'NU Question Archive', 'National University (Honours, Degree, Admission)', 'HTML / Past Qs & Answers', 'Medium - Web', 'Dedicated NU question bank & solution archive', '100+ NU Exam Sets', 'Not Started', '2026-12-25'],
  ['WEB-66', 'nuquestionbank.blogspot.com', 'https://nuquestionbank.blogspot.com/', 'Tier 2 - Trusted Free', 'NU Question Archive', 'National University (All Honours/Degree Depts)', 'Scanned Images / Past Papers', 'Medium - Blogger Crawl', 'Rich historical archive of scanned NU question papers', '200+ Past Exam Papers', 'Not Started', '2026-12-25'],
  ['WEB-67', 'educationsinbd.com', 'https://educationsinbd.com/', 'Tier 2 - Trusted Free', 'NU Resource Portal', 'National University (Honours, Degree, Compulsory)', 'PDF Board Qs & Solutions', 'Easy-Medium - Direct PDF', 'Great for Compulsory English & Board Q PDFs', '50+ NU Board Q PDFs', 'Not Started', '2026-12-25'],
  ['WEB-68', 'nustudyhub.com', 'https://nustudyhub.com/', 'Tier 2 - Trusted Free', 'NU Resource Portal', 'National University (Honours, Degree, Masters)', 'Hand Notes, Suggestions, PDFs', 'Medium - Web', 'Free NU department hand notes and exam suggestions', '80+ Dept Notes & Guides', 'Not Started', '2026-12-25'],
  ['WEB-69', 'courstika.com', 'https://courstika.com/', 'Tier 2 - Trusted Free', 'NU Resource Portal', 'National University (Honours, Degree, Masters)', 'HTML Suggestions, Brief Q&A', 'Medium - Web', 'Strong Part-A brief Q&A and year-wise suggestions', '100+ Subject Guides', 'Not Started', '2026-12-25'],
  ['WEB-70', 'mmritbd.com', 'https://www.mmritbd.com/', 'Tier 2 - Trusted Free', 'NU Resource Portal', 'National University (Honours Accounting, English, Guides)', 'HTML / PDF Guides', 'Medium - Web', 'NU department reading materials & PDF suggestions', '40+ Dept Guides & Notes', 'Not Started', '2026-12-25'],
  ['WEB-71', 'nubd24.com & nubd.info', 'https://nubd24.com/', 'Tier 2 - Trusted Free', 'NU News & Resource Portal', 'National University (Book Lists, Syllabi, Course Codes)', 'HTML Book Lists, PDFs', 'Easy - Web (nubd.info browser)', 'Complete NU book lists, Masters book lists & subject codes', 'All NU Program Book Lists', 'Not Started', '2026-12-25'],
  ['WEB-72', 'ebanglalibrary.com & 10minuteschool.com', 'https://www.ebanglalibrary.com/', 'Tier 2 - Trusted Free', 'Bangla E-Book & EdTech', 'BCS Bangla/English, NU Bangla Literature & ICT', 'HTML E-Books, Notes', 'Easy - Web Reading', 'Huge classic Bengali literature library + free BD edtech guides', '1,000+ Bangla Literary Works', 'Not Started', '2026-12-25'],

  // Tier 2/3: Global Aptitude, CS, Literature & Community Document Repos (6)
  ['WEB-73', 'examveda.com, indiabix.com & careerbless.com', 'https://www.examveda.com/', 'Tier 2 - Trusted Free', 'Global Aptitude Banks', 'Govt/Private Banks, IBA, BCS Math/English/IT, Engg MCQs', 'HTML MCQ + Solutions', 'Medium - Topic-based', 'Primary international banks mirrored in BD Bank & Engg exams', '15,000+ Aptitude/Engg MCQs', 'Not Started', '2026-12-25'],
  ['WEB-74', 'geeksforgeeks.org & sanfoundry.com', 'https://www.geeksforgeeks.org/', 'Tier 2 - Trusted Free', 'Global CS/IT Portals', 'Bank IT Officer, Asst Programmer, NU CSE/ECE, Engg Jobs', 'HTML Notes & MCQs', 'Medium - Topic-based', 'Sanfoundry requires browser (403 bot); GfG 200 OK', '10,000+ CS/IT MCQs & Notes', 'Not Started', '2026-12-25'],
  ['WEB-75', 'gmatclub.com', 'https://gmatclub.com/', 'Tier 2 - Trusted Free', 'Global MBA/Bank Forum', 'Private Bank MTO/YLP & IBA-DU Analytical/Quant/Verbal', 'Forum Q Banks & PDFs', 'Manual / Browser (403 Bot)', 'Best free bank for IBA-pattern analytical puzzles & math', '5,000+ IBA-Style Questions', 'Not Started', '2026-12-25'],
  ['WEB-76', 'poetryfoundation.org, sparknotes.com & litcharts.com', 'https://www.poetryfoundation.org/', 'Tier 2 - Trusted Free', 'Literature Study Portals', 'NU Honours & Masters English Literature', 'Poems, Summaries, Guides', 'Manual / Browser (403 Bot)', 'Full texts of classic poems + critical analyses for NU English', 'All Major NU English Texts', 'Not Started', '2026-12-25'],
  ['WEB-77', 'scribd.com & slideshare.net', 'https://www.scribd.com/', 'Tier 3 - Community Docs', 'Document Repositories', 'BCS, Bank, NTRCA, ITP, VAT, C&F, BPDB, Petrobangla, NU', 'User-Uploaded PDFs & PPTs', 'Manual - Search & Curate', 'Requires targeted search; verify accuracy & copyright', 'High-value niche PDFs (C&F/ITP/BPDB)', 'Not Started', '2026-12-25'],
  ['WEB-78', 'academia.edu', 'https://www.academia.edu/', 'Tier 3 - Community Docs', 'Academic Repository', 'NU Honours/Masters Notes & Research Papers', 'Academic PDFs', 'Manual / Browser (403 Bot)', 'Student & professor lecture notes across humanities/econ/law', 'Dept Lecture Notes & Essays', 'Not Started', '2026-12-25'],
  ['WEB-79', 'talimit.net', 'https://www.talimit.net/', 'Tier 2 - Trusted Free', 'BD PDF & Question Bank Portal', 'BCS, Bank, Primary, NTRCA, NU Degree Pass, SSC/HSC/Madrasah', 'Direct PDFs, Question Banks, Guides', 'Easy - Direct PDF Download', 'Huge BD educational PDF repository (Online Talim Center)', '200+ Job & Academic PDFs', 'Not Started', '2026-12-25'],
  ['WEB-80', 'avijatra.com', 'https://avijatra.com/', 'Tier 2 - Trusted Free', 'BD Education & Q Bank Platform', 'BCS, Bank, Govt Job Solutions, Academic & Admission Q Banks', 'HTML MCQ, Solutions, Question Maker', 'Medium - Web', 'Bangladesh education & question bank platform (à¦…à¦­à¦¿à¦¯à¦¾à¦¤à§à¦°à¦¾)', 'Structured BCS/Bank/Academic Q Banks', 'Not Started', '2026-12-25'],
  ['WEB-81', 'studypress.org', 'https://studypress.org/', 'Tier 2 - Trusted Free', 'Dedicated MCQ Portal', 'BCS, Bank, NTRCA, Primary & Govt Jobs', 'HTML MCQ, Practice Sets', 'Medium - Web', 'Trusted Bangladesh competitive exam preparation portal', '10,000+ Curated MCQs', 'Not Started', '2026-12-25'],
  ['WEB-82', 'bcsstudy.com', 'https://www.bcsstudy.com/', 'Tier 2 - Trusted Free', 'Dedicated MCQ Portal', 'BCS, Bank, Primary & Govt Jobs', 'HTML Past Qs, Study Guides', 'Easy-Medium - Web', 'Long-running Bangladesh BCS & job preparation hub', 'Past BCS & Job Q Banks', 'Not Started', '2026-12-25'],
  ['WEB-83', 'mcqeducation.com', 'https://mcqeducation.com/', 'Tier 2 - Trusted Free', 'Dedicated MCQ Portal', 'BCS & Govt Job MCQs', 'HTML MCQ Sets', 'Medium - Web', 'BCS syllabus & competitive MCQ drills', 'Subject-wise MCQ Bank', 'Not Started', '2026-12-25'],
  ['WEB-84', 'wikijana.com', 'https://www.wikijana.com/', 'Tier 2 - Trusted Free', 'BD Study & PDF Blog', 'BCS, Bank Job Solutions & Bangla Guides', 'HTML / PDF Guides', 'Easy - Web/PDF', 'Hosts BD job solution guides and academic reference PDFs', 'Job Solution & Bangla PDFs', 'Not Started', '2026-12-25'],
  ['WEB-85', 'bdebooks.com', 'https://bdebooks.com/', 'Tier 2 - Trusted Free', 'Free Bangla E-Book Library', 'BCS Bangla Literature, NU Bangla & History Books', 'PDF, EPUB', 'Browser (Cloudflare)', 'Large open Bengali PDF/EPUB digital library', '1,000+ Free Bangla Books', 'Not Started', '2026-12-25'],
  ['WEB-86', 'qztestexam.com', 'https://qztestexam.com/', 'Tier 2 - Freemium', 'Exam & MCQ Platform', 'BCS, Govt Jobs, Admission, HSC, SSC, Madrasah', 'Web/App Interactive MCQ, YouTube Playlist', 'Manual Only (Paywall & robots.txt)', 'Paid subscription for full Q-bank; robots.txt blocks AI crawlers & /api/', 'Interactive Q-Bank & Free Exams', 'Blocked', '2026-12-25'],
];

// ============================================================================
// 3. GRANULAR JOB & LICENSE EXAM CHECKLIST â€” 38 DELIVERABLES
// ============================================================================
const jobChecklist = [
  // BCS
  ['JOB-001', 'BCS', '10thâ€“50th BCS Preliminary', 'Previous Year MCQ Bank (Year-wise)', 'PorikkhaBD, BCS Job Solution, GitHub bcs-console, Porikha.com', 'JSON / PDF / MD', 'P1 - Critical', 'Not Started', '01_BCS/01_Preliminary_MCQ', 'Collect all 10th through latest BCS preliminary questions with answers & explanations.'],
  ['JOB-002', 'BCS', 'BCS Preliminary (All 10 Subjects)', 'Subject-wise Categorized MCQ Bank', 'Satt Academy, Free MCQ, MCQuest, Live MCQ, MyExaminer', 'JSON / PDF', 'P1 - Critical', 'Not Started', '01_BCS/02_Subject_Wise_MCQ', 'Bangla, English, BD Affairs, Intl Affairs, Geography, Science, Computer/IT, Math, Mental Ability, Ethics.'],
  ['JOB-003', 'BCS', 'BCS Written (35thâ€“46th+)', 'Previous Year Written Questions (Compulsory + Cadre)', 'Live MCQ, Biddabari, Uttoron, EEA, Archive.org, Scribd', 'PDF', 'P1 - Critical', 'Not Started', '01_BCS/02_Written_And_Notes', 'Bangla 200, English 200, BD Affairs 200, Intl Affairs 100, Math & Mental Ability 100, Science & Tech 100.'],
  ['JOB-004', 'BCS', 'Official BPSC BCS Syllabus & Economic Data', 'BPSC Syllabus + Bangladesh Economic Review + BBS Yearbook', 'bpsc.gov.bd, mof.gov.bd, bbs.gov.bd', 'Official PDF', 'P1 - Critical', 'Not Started', '01_BCS/00_Official_BPSC', 'Official syllabus PDFs + latest Bangladesh Economic Review & Statistical Yearbook 2025.'],
  ['JOB-005', 'BCS', 'BCS Core Foundation Books & Current Affairs', 'NCTB Class 6â€“12 + Banglapedia + Bangla Academy + ExamBD', 'nctb.gov.bd, ebookbou.edu.bd, banglapedia.org, exambd.net', 'Official PDF', 'P1 - Critical', 'Not Started', '09_Core_Books_And_Libraries', 'Class 9-10 Bangla Grammar, BGS, Science, Math, ICT + HSC Bangla/English/Civics/History + Monthly CA.'],

  // Govt Banks
  ['JOB-006', 'Govt Banks', 'Bangladesh Bank (AD, Officer, Cash, IT)', 'Previous Year MCQ & Written Bank (2001â€“Recent)', 'Question Archive, Satt Academy, Live MCQ, Free MCQ', 'PDF / JSON', 'P1 - Critical', 'Not Started', '02_Govt_Banks/01_Previous_Year_MCQ', 'Assistant Director (General/Stats/Econ/Research), Officer (General/Cash/IT).'],
  ['JOB-007', 'Govt Banks', 'Combined 8/9/10 Govt Banks (BSC)', 'Senior Officer, Officer (General), Officer (Cash)', 'Question Archive, Satt Academy, Live MCQ, erecruitment.bb.org.bd', 'PDF / JSON', 'P1 - Critical', 'Not Started', '02_Govt_Banks/01_Previous_Year_MCQ', 'Sonali, Janata, Agrani, Rupali, BKB, RAKUB, BDBL, Karmasangsthan, Probashi Kallyan, Ansar-VDP.'],
  ['JOB-008', 'Govt Banks', 'Bank Written Math, Focus Writing & Banking Research', 'Written Question Bank + BB Monetary Policy + BIBM Papers', 'bb.org.bd, bibm.org.bd, Live MCQ, SlideShare', 'PDF', 'P1 - Critical', 'Not Started', '02_Govt_Banks/02_Written_Solutions', 'BIBM, Arts Faculty (DU), and IBA written exam patterns + official BB/BIBM banking reports.'],
  ['JOB-009', 'Govt Banks', 'Bank Quantitative, Verbal, Analytical & IT Officer', 'High-Frequency Aptitude & CS Source Banks', 'ExamVeda, IndiaBIX, CareerBless, GeeksforGeeks, Sanfoundry', 'Curated Sets / PDF', 'P1 - Critical', 'Not Started', '02_Govt_Banks/03_Math_English_IT_Banks', 'Quantitative Aptitude, Data Sufficiency, Critical Reasoning, Computer Fundamentals, DBMS, OS & Networking.'],

  // Private Banks
  ['JOB-010', 'Private Banks', 'Tier-1 Private Banks (DBBL, BRAC, City, EBL)', 'MTO, PO, YLP, TAO Previous Year MCQ & Written', 'MasterClass BD, Question Archive, Scribd', 'PDF / JSON', 'P1 - Critical', 'Not Started', '03_Private_Banks/01_MTO_PO_TAO_Papers', 'IBA-DU & BIBM pattern papers for MTO/PO/TAO positions.'],
  ['JOB-011', 'Private Banks', 'Islami & Shariah Banks (IBBL, Al-Arafah, EXIM, SIBL, FSIBL)', 'PO, TAO, Field Officer Past Question Bank', 'Shikkhangon, Satt Academy, Question Archive', 'PDF / JSON', 'P1 - Critical', 'Not Started', '03_Private_Banks/01_MTO_PO_TAO_Papers', 'Includes Islamic Banking & Economics section questions.'],
  ['JOB-012', 'Private Banks', 'Other Commercial Banks (Pubali, Uttara, Prime, MTB, Bank Asia, Dhaka, AB)', 'SO, JO, Cash, TAO Past Question Bank', 'MasterClass BD, Shikkhangon, Question Archive', 'PDF / JSON', 'P2 - High', 'Not Started', '03_Private_Banks/01_MTO_PO_TAO_Papers', 'Compiled private bank recruitment sets across posts.'],
  ['JOB-013', 'Private Banks', 'IBA-DU Pattern Analytical, Critical Reasoning & Quant', 'GMAT/IBA High-Difficulty Problem Bank', 'GMAT Club, CareerBless, ExamVeda', 'Curated PDF / Sets', 'P1 - Critical', 'Not Started', '03_Private_Banks/02_IBA_Analytical_Prep', 'Puzzles, Data Sufficiency, Critical Reasoning & Reading Comprehension heavily used in MTO exams.'],

  // NTRCA
  ['JOB-014', 'NTRCA', '1stâ€“18th/19th NTRCA Preliminary (School, School-2, College)', 'Complete Previous Year MCQ Bank + Explanations', 'MCQ Wizard, Satt Academy, Free MCQ, AdmissionWar, Live MCQ', 'PDF / JSON', 'P1 - Critical', 'Not Started', '04_NTRCA/01_Preliminary_MCQ', 'All three tiers: School, School-2 (Technical/Madrasah), and College.'],
  ['JOB-015', 'NTRCA', 'NTRCA Written Subject-wise Questions & Syllabus', 'Official Subject Syllabi + Past Written Questions', 'ntrca.gov.bd, Satt Academy, Scribd', 'Official PDF', 'P1 - Critical', 'Not Started', '04_NTRCA/00_Official_Syllabus', 'Official NTRCA written syllabi across Bangla, English, Math, ICT, Accounting, Science, etc.'],

  // Primary Teacher
  ['JOB-016', 'Primary Teacher', 'DPE Assistant Teacher & Headmaster (1995â€“Recent)', 'Phase-wise Previous Year MCQ Bank + Model Tests', 'Satt Academy, Live MCQ, PorikkhaBD, Free MCQ, dpe.gov.bd', 'PDF / JSON', 'P1 - Critical', 'Not Started', '05_Primary_Teacher/01_Previous_Year_MCQ', 'All Dhaka/Chattogram/Rajshahi/etc. phase sets with detailed math & grammar solutions.'],

  // Tax, VAT, Customs, ITP & C&F
  ['JOB-017', 'Tax, VAT & C&F', 'Income Tax Practitioner (ITP) License Exam', 'Previous Year Written & MCQ Questions + Syllabus', 'VATCONS BD, NBR, Scribd', 'PDF / MD', 'P1 - Critical', 'Not Started', '06_Tax_VAT_Customs_CNF/03_ITP_Tax_Prep', 'Past NBR ITP exam papers, income computation problems, TDS, rebates, ADR, and appeal procedures.'],
  ['JOB-018', 'Tax, VAT & C&F', 'Income Tax Act, 2023 & Official Finance Acts', 'Official Bangla + Authentic English Act PDF & Gazettes', 'nbr.gov.bd, dpp.gov.bd/bgpress, bdlaws.minlaw.gov.bd', 'Official PDF', 'P1 - Critical', 'Not Started', '06_Tax_VAT_Customs_CNF/00_Official_NBR_Acts', 'Income Tax Act 2023 (replaced ITO 1984), Finance Act amendments, TDS rules & SROs.'],
  ['JOB-019', 'Tax, VAT & C&F', 'ICAB & ICMAB Free Tax, VAT & Customs Study Manuals', 'CA Direct Tax, VAT, Customs & Commercial Law Manuals', 'icab.org.bd/page/study-manuals, icmab.gov.bd', 'Official PDF Manuals', 'P1 - Critical', 'Not Started', '06_Tax_VAT_Customs_CNF/03_ITP_Tax_Prep', 'Structured professional-grade textbooks covering Income Tax Act 2023, VAT Act 2012, Customs & Accounting!'],
  ['JOB-020', 'Tax, VAT & C&F', 'VAT Consultant (Agent) License Exam', 'Previous Year Questions + Chapter-wise VAT MCQ Bank', 'VATax Advisory, VATCONS BD, VATTaxBD, Scribd', 'PDF / JSON', 'P1 - Critical', 'Not Started', '06_Tax_VAT_Customs_CNF/02_VAT_Consultant_Prep', 'VAT & SD Act 2012, VAT Rules 2016, Mushak-6.3/6.5/9.1, ITC, VDS, Turnover Tax.'],
  ['JOB-021', 'Tax, VAT & C&F', 'VAT & Supplementary Duty Act 2012 & Rules 2016', 'Official Consolidated Act, Rules, Mushak Forms & SROs', 'nbr.gov.bd, bdlaws.minlaw.gov.bd', 'Official PDF', 'P1 - Critical', 'Not Started', '06_Tax_VAT_Customs_CNF/00_Official_NBR_Acts', 'Primary statutory text + updated Mushak forms and VDS SROs.'],
  ['JOB-022', 'Tax, VAT & C&F', 'Customs C&F Agent Licensing Exam (CEVTA/NBR)', 'Official Syllabus (100W+20V) + Past Questions + ASYCUDA', 'cevta.gov.bd, bangladeshcustoms.gov.bd, nbr.gov.bd, Scribd', 'PDF / MD', 'P1 - Critical', 'Not Started', '06_Tax_VAT_Customs_CNF/04_CNF_Agent_Prep', 'VAT (30), Customs Laws (20), Allied Laws (20), Bangla/English/Math (20) + Viva (20) + Operative Tariff & ASYCUDA.'],
  ['JOB-023', 'Tax, VAT & C&F', 'Customs Act 2023, Import Policy Order 2026-29 & Allied Laws', 'Official Acts PDF Bundle (Customs, IPO, FERA, MLPA, ACC, PDR)', 'bangladeshcustoms.gov.bd, mincom.gov.bd, bdlaws.minlaw.gov.bd', 'Official PDF', 'P1 - Critical', 'Not Started', '06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws', 'Customs Act 2023 (& 1969 ref), C&F Licensing Rules, Import Policy Order 2026-29, FERA 1947, MLPA 2012, ACC Act 2004.'],
  ['JOB-024', 'Tax, VAT & C&F', 'NBR Recruitment Exams (ARO, Tax Inspector, Auditor, SI)', 'Previous Year MCQ & Written Question Bank', 'Satt Academy, PorikkhaBD, Live MCQ, MCQ Study BD', 'PDF / JSON', 'P1 - Critical', 'Not Started', '06_Tax_VAT_Customs_CNF/05_NBR_Job_Recruitment', 'Assistant Revenue Officer (PSC Non-Cadre), Income Tax Inspector, Customs Sepoy/Office Asst.'],

  // Other Govt Jobs
  ['JOB-025', 'Other Govt Jobs', 'PSC Non-Cadre (Grade 9â€“12)', 'Previous Year MCQ & Written Question Bank', 'Porikha.com, Satt Academy, MCQuest, Live MCQ, bpsc.gov.bd', 'PDF / JSON', 'P1 - Critical', 'Not Started', '07_Other_Govt_Jobs/00_PSC_Non_Cadre', 'Sub-Registrar, ARO, Senior Staff Nurse, Sub-Assistant Engineer, Ministry AO/PO.'],
  ['JOB-026', 'Other Govt Jobs', 'Bangladesh Judicial Service (BJS / Assistant Judge 1stâ€“17th)', 'Preliminary MCQ + Written Past Papers + Core Acts', 'bjsc.gov.bd, BD Law Post, Satt Academy, bdlaws', 'PDF / JSON', 'P1 - Critical', 'Not Started', '07_Other_Govt_Jobs/01_BJS_Judiciary', 'CPC, CrPC, Penal Code, Evidence Act, Constitution, Muslim/Hindu Law, Contract, Specific Relief.'],
  ['JOB-027', 'Other Govt Jobs', 'Bangladesh Bar Council (Advocate Enrolment Exam)', 'Official Syllabus + Past MCQ & Written Papers (7 Core Laws)', 'barcouncil.gov.bd, BD Law Post, bdlaws, Scribd', 'PDF / JSON', 'P1 - Critical', 'Not Started', '07_Other_Govt_Jobs/01_BJS_Judiciary', 'CPC, CrPC, Penal Code, Evidence Act, Specific Relief Act, Limitation Act, Bar Council Order.'],
  ['JOB-028', 'Other Govt Jobs', 'Bangladesh Railway (Station Master, Guard, ALM, SAE, Office Asst)', 'Previous Year MCQ & Written Question Bank', 'Chakrir Khobor BD, Satt Academy, Live MCQ', 'PDF / JSON', 'P2 - High', 'Not Started', '07_Other_Govt_Jobs/03_Railway_And_Grade11_20', 'Both technical (SAE) and general/subordinate railway recruitment papers.'],
  ['JOB-029', 'Other Govt Jobs', 'Ministries, Directorates & Autonomous Bodies (Grade 9â€“20)', 'CGA/Audit, DGFood, LGED, NSI, ACC (Dudok), BRTA, Passport, BEPZA', 'Satt Academy, Porikha.com, MCQ Study BD, Chakrir Khobor BD', 'PDF / JSON', 'P1 - Critical', 'Not Started', '07_Other_Govt_Jobs/02_Ministry_Railway_Misc', 'High-volume recurring ministry & directorate MCQ question banks.'],
  ['JOB-030', 'Other Govt Jobs', 'Defence (ISSB) & Police (SI / Sergeant / Constable) & NSI', 'Official ISSB Guide + Past Police SI / NSI Written & MCQ', 'issb-bd.org, ExamBD, Porikha.com, Satt Academy', 'PDF / MD', 'P2 - High', 'Not Started', '07_Other_Govt_Jobs/05_Defence_ISSB_Police', 'ISSB IQ/PPDT guidelines + Bangladesh Police Sub-Inspector & NSI AD/FO/WO past papers.'],
  ['JOB-031', 'Other Govt Jobs', 'Medical / BCS Health & Agriculture (DAE, BADC, Research)', 'Past Specialized Cadre & Non-Cadre Question Bank', 'EEA (eea.bd), Porikha.com, Satt Academy', 'PDF / JSON', 'P2 - High', 'Not Started', '07_Other_Govt_Jobs/06_Health_Agriculture_Misc', 'BCS Health, Senior Staff Nurse, Upazila Agriculture Officer, DAE SAAO, BADC past questions.'],

  // Engineering & Technical Govt Jobs
  ['JOB-032', 'Engineering & Tech Jobs', 'Power & Energy Sector (BPDB, PGCB, DESCO, DPDC, BREB, Petrobangla)', 'BUET-Pattern Assistant Engineer & SAE Past Papers (EEE/ME/Civil)', 'Engineering Classroom, Scribd, SlideShare', 'PDF', 'P1 - Critical', 'Not Started', '07_Other_Govt_Jobs/04_Power_Energy_Technical', 'BUET-pattern numerical written & MCQ solutions for utility & gas companies (GTCL, BGFCL, SGFL).'],
  ['JOB-033', 'Engineering & Tech Jobs', 'Civil & Construction Authorities (PWD, LGED, BWDB, HED, RHD)', 'Assistant & Sub-Assistant Engineer Past Papers', 'Engineering Classroom, IndiaBIX Civil, Scribd', 'PDF', 'P1 - Critical', 'Not Started', '07_Other_Govt_Jobs/04_Power_Energy_Technical', 'SFD-BMD, RCC design, Soil Mechanics, Surveying & Non-Tech sections.'],
  ['JOB-034', 'Engineering & Tech Jobs', 'Govt & Bank IT / CSE (Assistant Programmer, Network/System Engg)', 'Core CS MCQs, SQL/Coding & Revision Notes', 'GeeksforGeeks, Sanfoundry, GitHub LastMinuteNotes, ExamVeda', 'MD / PDF', 'P1 - Critical', 'Not Started', '07_Other_Govt_Jobs/04_Power_Energy_Technical', 'OS, DBMS, Computer Networks, DSA, OOP, Software Engineering & ICT Act.'],
];

// ============================================================================
// 4. NATIONAL UNIVERSITY (NU) DEPARTMENTS & PROGRAMS MATRIX â€” 54 UNITS
// ============================================================================
const nuDepartments = [
  ['NU-000', 'Compulsory (All Programs)', 'All Faculties', 'Compulsory Courses (History of Bangladesh, Functional English, Applied ICT)', '1st & 2nd Year', 'nu.ac.bd, EducationsInBD, ZanoBD, 10MinSchool', 'P1 - Critical'],
  ['NU-001', 'Honours (4-Year)', 'Faculty of Arts', 'Bangla', '1stâ€“4th Year', 'nu.ac.bd (Official Book!), ZanoBD, nuquestionbank.com, eBanglaLibrary, bn.wikisource, BOU', 'P1 - Critical'],
  ['NU-002', 'Honours (4-Year)', 'Faculty of Arts', 'English', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, MMRITBD, Courstika, Gutenberg, PoetryFoundation, SparkNotes, eGyanKosh', 'P1 - Critical'],
  ['NU-003', 'Honours (4-Year)', 'Faculty of Arts', 'History', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, BOU, Banglapedia, eGyanKosh, DOAB', 'P1 - Critical'],
  ['NU-004', 'Honours (4-Year)', 'Faculty of Arts', 'Islamic History and Culture', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, Courstika, BOU, Archive.org', 'P1 - Critical'],
  ['NU-005', 'Honours (4-Year)', 'Faculty of Arts', 'Philosophy', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, BOU, eGyanKosh, DOAB', 'P2 - High'],
  ['NU-006', 'Honours (4-Year)', 'Faculty of Arts', 'Islamic Studies', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, Courstika, BOU', 'P2 - High'],
  ['NU-007', 'Honours (4-Year)', 'Faculty of Arts', 'Arabic', '1stâ€“4th Year', 'nu.ac.bd, nuquestionbank.blogspot, NUBD24, BOU', 'P3 - Medium'],
  ['NU-008', 'Honours (4-Year)', 'Faculty of Arts', 'Sanskrit', '1stâ€“4th Year', 'nu.ac.bd, NUBD24, eGyanKosh', 'P3 - Medium'],
  ['NU-009', 'Honours (4-Year)', 'Faculty of Arts', 'Pali', '1stâ€“4th Year', 'nu.ac.bd, NUBD24', 'P3 - Medium'],
  ['NU-010', 'Honours (4-Year)', 'Faculty of Arts', 'Music / Fine Arts / Drama & Theatre', '1stâ€“4th Year', 'nu.ac.bd, NUBD24', 'P3 - Medium'],
  ['NU-011', 'Honours (4-Year)', 'Faculty of Social Science', 'Economics', '1stâ€“4th Year', 'nu.ac.bd (3 Official Books!), ZanoBD, OpenStax, NPTEL, eGyanKosh, MIT OCW, BOU', 'P1 - Critical'],
  ['NU-012', 'Honours (4-Year)', 'Faculty of Social Science', 'Political Science', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, NU StudyHub, BOU, eGyanKosh, DOAB', 'P1 - Critical'],
  ['NU-013', 'Honours (4-Year)', 'Faculty of Social Science', 'Sociology', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, OpenStax, BOU, eGyanKosh, DOAB', 'P1 - Critical'],
  ['NU-014', 'Honours (4-Year)', 'Faculty of Social Science', 'Social Work', '1stâ€“4th Year', 'nu.ac.bd (2 Official Books!), ZanoBD, Courstika, eGyanKosh, BOU', 'P1 - Critical'],
  ['NU-015', 'Honours (4-Year)', 'Faculty of Social Science', 'Public Administration', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, eGyanKosh, DOAB, NUBD24', 'P2 - High'],
  ['NU-016', 'Honours (4-Year)', 'Faculty of Social Science', 'Anthropology', '1stâ€“4th Year', 'nu.ac.bd, OpenStax, eGyanKosh, DOAB, NUBD24', 'P2 - High'],
  ['NU-017', 'Honours (4-Year)', 'Faculty of Social Science', 'Library and Information Science (LIS)', '1stâ€“4th Year', 'nu.ac.bd, eGyanKosh (BLIS/MLIS!), NUBD24', 'P2 - High'],
  ['NU-018', 'Honours (4-Year)', 'Faculty of Business Studies', 'Accounting', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, MMRITBD, ICAB/ICMAB Manuals, OpenStax, eGyanKosh, BOU', 'P1 - Critical'],
  ['NU-019', 'Honours (4-Year)', 'Faculty of Business Studies', 'Management', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, Courstika, OpenStax, eGyanKosh, BOU', 'P1 - Critical'],
  ['NU-020', 'Honours (4-Year)', 'Faculty of Business Studies', 'Marketing', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, NU StudyHub, OpenStax, eGyanKosh', 'P1 - Critical'],
  ['NU-021', 'Honours (4-Year)', 'Faculty of Business Studies', 'Finance and Banking', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, OpenStax, ICAB Manuals, BIBM, DSE, Scribd', 'P1 - Critical'],
  ['NU-022', 'Honours (4-Year)', 'Faculty of Science', 'Physics', '1stâ€“4th Year', 'nu.ac.bd, OpenStax, LibreTexts, NPTEL, MIT OCW, eGyanKosh, ZanoBD', 'P1 - Critical'],
  ['NU-023', 'Honours (4-Year)', 'Faculty of Science', 'Chemistry', '1stâ€“4th Year', 'nu.ac.bd, OpenStax, LibreTexts, NPTEL, MIT OCW, eGyanKosh, ZanoBD', 'P1 - Critical'],
  ['NU-024', 'Honours (4-Year)', 'Faculty of Science', 'Mathematics', '1stâ€“4th Year', 'nu.ac.bd, OpenStax, LibreTexts, NPTEL, MIT OCW, KhanAcademy, nuquestionbank', 'P1 - Critical'],
  ['NU-025', 'Honours (4-Year)', 'Faculty of Science', 'Statistics', '1stâ€“4th Year', 'nu.ac.bd, OpenStax, LibreTexts, NPTEL, MIT OCW, ZanoBD', 'P1 - Critical'],
  ['NU-026', 'Honours (4-Year)', 'Faculty of Science', 'Biochemistry and Molecular Biology', '1stâ€“4th Year', 'nu.ac.bd, LibreTexts, OpenStax, NPTEL', 'P2 - High'],
  ['NU-027', 'Honours (4-Year)', 'Faculty of Science', 'Home Economics', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, NUBD24, eGyanKosh', 'P2 - High'],
  ['NU-028', 'Honours (4-Year)', 'Faculty of Life & Earth Science', 'Botany', '1stâ€“4th Year', 'nu.ac.bd, LibreTexts, OpenStax, eGyanKosh, ZanoBD', 'P1 - Critical'],
  ['NU-029', 'Honours (4-Year)', 'Faculty of Life & Earth Science', 'Zoology', '1stâ€“4th Year', 'nu.ac.bd, LibreTexts, OpenStax, eGyanKosh, ZanoBD', 'P1 - Critical'],
  ['NU-030', 'Honours (4-Year)', 'Faculty of Life & Earth Science', 'Psychology', '1stâ€“4th Year', 'nu.ac.bd, OpenStax, eGyanKosh, ZanoBD', 'P2 - High'],
  ['NU-031', 'Honours (4-Year)', 'Faculty of Life & Earth Science', 'Geography and Environment', '1stâ€“4th Year', 'nu.ac.bd, ZanoBD, eGyanKosh, NUBD24', 'P2 - High'],
  ['NU-032', 'Honours (4-Year)', 'Faculty of Life & Earth Science', 'Environmental Science', '1stâ€“4th Year', 'nu.ac.bd, LibreTexts, NPTEL, eGyanKosh, NUBD24', 'P2 - High'],
  ['NU-033', 'Honours (4-Year)', 'Faculty of Life & Earth Science', 'Soil Science', '1stâ€“4th Year', 'nu.ac.bd, LibreTexts, NUBD24', 'P2 - High'],
  ['NU-034', 'Degree Pass (3-Year)', 'Degree Pass', 'B.A. (Pass) â€” All Arts Electives + Compulsory', '1stâ€“3rd Year', 'nu.ac.bd, ZanoBD, nuquestionbank.com, Courstika, EducationsInBD, BOU (ba_bss.php)', 'P1 - Critical'],
  ['NU-035', 'Degree Pass (3-Year)', 'Degree Pass', 'B.S.S. (Pass) â€” Social Science Electives + Compulsory', '1stâ€“3rd Year', 'nu.ac.bd, ZanoBD, Courstika, BOU (ba_bss.php)', 'P1 - Critical'],
  ['NU-036', 'Degree Pass (3-Year)', 'Degree Pass', 'B.B.S. (Pass) â€” Business Studies Electives + Compulsory', '1stâ€“3rd Year', 'nu.ac.bd, ZanoBD, NU StudyHub, BOU (bbs.php)', 'P1 - Critical'],
  ['NU-037', 'Degree Pass (3-Year)', 'Degree Pass', 'B.Sc. (Pass) â€” Science Electives + Compulsory', '1stâ€“3rd Year', 'nu.ac.bd, ZanoBD, OpenStax, LibreTexts, eGyanKosh', 'P1 - Critical'],
  ['NU-038', 'Degree Pass (3-Year)', 'Degree Pass', 'B.Music (Pass) & Specialized Pass Courses', '1stâ€“3rd Year', 'nu.ac.bd', 'P3 - Medium'],
  ['NU-039', 'Masters (Prelim & Final)', 'Postgraduate Arts', 'M.A. (Preliminary & Final â€” All Arts Depts)', 'Prelim + Final', 'nu.ac.bd (Prelim RAR!), ZanoBD, NU StudyHub, NUBD24, eGyanKosh, BOU', 'P1 - Critical'],
  ['NU-040', 'Masters (Prelim & Final)', 'Postgraduate Social Science', 'M.S.S. (Preliminary & Final â€” All Social Science Depts)', 'Prelim + Final', 'nu.ac.bd (Prelim RAR!), ZanoBD, NU StudyHub, eGyanKosh, DOAB, BOU', 'P1 - Critical'],
  ['NU-041', 'Masters (Prelim & Final)', 'Postgraduate Business', 'M.B.S. (Preliminary & Final â€” Accounting/Mgmt/Mkt/Fin)', 'Prelim + Final', 'nu.ac.bd, ZanoBD, NU StudyHub, ICAB/ICMAB Manuals, eGyanKosh, Scribd', 'P1 - Critical'],
  ['NU-042', 'Masters (Prelim & Final)', 'Postgraduate Science', 'M.Sc. (Preliminary & Final â€” All Science & Life Sci Depts)', 'Prelim + Final', 'nu.ac.bd, ZanoBD, LibreTexts, NPTEL, MIT OCW', 'P1 - Critical'],
  ['NU-043', 'Masters (On-Campus)', 'On-Campus Masters', 'On-Campus M.A./M.S.S./MBA/M.Sc. (History, Sociology, CSE, MBA, Bangla)', '1â€“2 Years', 'nu.ac.bd (syllabus-masters.php)', 'P2 - High'],
  ['NU-044', 'Professional (UG)', 'Business & Management', 'BBA (Professional) â€” 4 Years / 8 Semesters', 'Sem 1â€“8', 'nu.ac.bd, NUBD24, BOU (bba.php/osbba.php), OpenStax, ICAB, Scribd', 'P1 - Critical'],
  ['NU-045', 'Professional (UG)', 'Engineering & CS', 'B.Sc. (Hons) in Computer Science & Engineering (CSE)', 'Sem 1â€“8', 'nu.ac.bd, NUBD24, GeeksforGeeks, Sanfoundry, NPTEL, MIT OCW, GitHub LastMinuteNotes, BOU (dcsa)', 'P1 - Critical'],
  ['NU-046', 'Professional (UG)', 'Engineering & CS', 'B.Sc. (Hons) in Electronics & Communication Engg (ECE)', 'Sem 1â€“8', 'nu.ac.bd, NUBD24, NPTEL, LibreTexts, IndiaBIX Electronics', 'P2 - High'],
  ['NU-047', 'Professional (UG)', 'Textile & Fashion', 'B.Sc. (Hons) in AMT / FDT / KMT / TST', 'Sem 1â€“8', 'nu.ac.bd (syllabus-professionals.php), NPTEL Textile', 'P2 - High'],
  ['NU-048', 'Professional (UG)', 'Hospitality & Aviation', 'BBA in THM (4 Official NU Books!), BBA Aviation Mgmt, B.Sc. Aeronautical', 'Sem 1â€“8', 'nu.ac.bd (syllabus-professionals.php & book-publications.php)', 'P2 - High'],
  ['NU-049', 'Professional (UG)', 'Law', 'LLB (Honours 4-Year & Pass 2-Year)', '1stâ€“4th Year / Part 1â€“2', 'nu.ac.bd, BD Law Post, bdlaws.minlaw.gov.bd, barcouncil.gov.bd, BOU Law', 'P1 - Critical'],
  ['NU-050', 'Professional (UG/PG)', 'Education & Physical Ed', 'B.Ed, B.M.Ed, M.Ed, B.P.Ed, M.P.Ed', '1 Year / Semesters', 'nu.ac.bd (syllabus-professionals.php), BOU (b_ed/m_ed/bmed.php!), eGyanKosh', 'P2 - High'],
  ['NU-051', 'Professional (UG)', 'Media & Arts', 'Theatre and Media Studies (Honours)', '1stâ€“4th Year', 'nu.ac.bd (syllabus-professionals.php)', 'P3 - Medium'],
  ['NU-052', 'Professional (PG)', 'Postgraduate Professional', 'MBA (Professional), MBA in THM, MCSE', 'Sem 1â€“4', 'nu.ac.bd, NUBD24, BOU (mba.php/osmba.php), eGyanKosh MBA', 'P2 - High'],
  ['NU-053', 'PGD (Post Graduate Diploma)', 'All 14 PGD Programs', 'ICT, Cyber Security, Data Analytics, Digital Marketing, SCM, Capital Markets, Accounting & Biz Tech, Entrepreneurship, Farming Tech, English, LIS, Photography, Theatre, Tourism', '1 Year / 2 Semesters', 'nu.ac.bd (post-graduate-diploma-(pgd).php), DSE, NPTEL, OpenStax', 'P2 - High'],
];

// ============================================================================
// 5. SEARCH DORKS & DRIVE QUERIES â€” 25 PINPOINT BANGLA + ENGLISH DORKS
// ============================================================================
const searchDorks = [
  ['DRK-01', 'BCS', 'Google Drive Collections', 'site:drive.google.com "BCS" ("Question Bank" OR "10th to 46th" OR "Written") pdf', 'Finds shared Google Drive folders of compiled BCS PDFs & lecture sheets.'],
  ['DRK-02', 'BCS', 'Direct PDF Compilations', 'filetype:pdf "BCS Preliminary" ("Question Bank" OR "Written Question") bangladesh', 'Direct PDF files hosted on educational blogs & institutional servers.'],
  ['DRK-03', 'BCS', 'Bangla BCS Job Solutions', 'filetype:pdf ("à¦¬à¦¿à¦¸à¦¿à¦à¦¸ à¦ªà§à¦°à¦¶à§à¦¨à¦¬à§à¦¯à¦¾à¦‚à¦•" OR "à¦¬à¦¿à¦¸à¦¿à¦à¦¸ à¦²à¦¿à¦–à¦¿à¦¤ à¦ªà§à¦°à¦¶à§à¦¨") à¦¸à¦®à¦¾à¦§à¦¾à¦¨', 'Finds Bangla-titled BCS preliminary & written compiled PDFs.'],
  ['DRK-04', 'Govt Banks', 'Combined Bank & BB PDFs', 'filetype:pdf ("Combined 10 Banks" OR "Bangladesh Bank") "Senior Officer" previous question', 'Direct PDFs of combined state-owned bank & BB past exams.'],
  ['DRK-05', 'Govt Banks', 'Bank Written Math & Focus Writing', 'site:drive.google.com ("Bank Written" OR "Bangladesh Bank AD") ("Math" OR "Focus Writing") pdf', 'Shared drives with BIBM/Arts Faculty bank written math & focus essays.'],
  ['DRK-06', 'Private Banks', 'Private Bank MTO/PO PDFs', 'filetype:pdf ("Private Bank" OR "DBBL" OR "BRAC Bank" OR "City Bank") ("MTO" OR "Management Trainee") question', 'Finds private commercial bank MTO/PO/TAO past question PDFs.'],
  ['DRK-07', 'Private Banks', 'IBA-DU Job Exam Bank PDFs', 'filetype:pdf "IBA" "Job Exam" "Question Bank" bangladesh', 'IBA-DU conducts Tier-1 private bank & corporate MTO tests.'],
  ['DRK-08', 'NTRCA', 'NTRCA Compiled Drives & PDFs', 'site:drive.google.com ("NTRCA" OR "à¦¨à¦¿à¦¬à¦¨à§à¦§à¦¨") ("Question Bank" OR "à¦ªà§à¦°à¦¶à§à¦¨à¦¬à§à¦¯à¦¾à¦‚à¦•") pdf', 'Finds bilingual Bangla/English NTRCA question banks and written suggestions.'],
  ['DRK-09', 'Primary Teacher', 'DPE Primary Past Q PDFs', 'filetype:pdf ("Primary Assistant Teacher" OR "à¦ªà§à¦°à¦¾à¦¥à¦®à¦¿à¦• à¦¸à¦¹à¦•à¦¾à¦°à§€ à¦¶à¦¿à¦•à§à¦·à¦•") ("Question Bank" OR "à¦ªà§à¦°à¦¶à§à¦¨ à¦¸à¦®à¦¾à¦§à¦¾à¦¨")', 'Direct PDFs of DPE primary teacher previous year MCQ sets.'],
  ['DRK-10', 'Tax, VAT & C&F', 'ITP Exam Questions (Bangla+EN)', '("à¦†à¦‡à¦Ÿà¦¿à¦ªà¦¿ à¦ªà¦°à§€à¦•à§à¦·à¦¾à¦° à¦ªà§à¦°à¦¶à§à¦¨" OR "Income Tax Practitioner") ("previous year question" OR "à¦¸à¦®à¦¾à¦§à¦¾à¦¨") pdf', 'Critical Bangla+English dork since most ITP guides are titled in Bangla.'],
  ['DRK-11', 'Tax, VAT & C&F', 'VAT Consultant Exam PDFs', '("NBR VAT Consultant" OR "à¦­à§à¦¯à¦¾à¦Ÿ à¦•à¦¨à¦¸à¦¾à¦²à¦Ÿà§‡à¦¨à§à¦Ÿ") ("question bank" OR "à¦ªà§à¦°à¦¶à§à¦¨") pdf', 'Finds past VAT consultant exams, Mushak case studies & solutions.'],
  ['DRK-12', 'Tax, VAT & C&F', 'Customs C&F Agent Exam PDFs', '("C&F Agent" OR "à¦¸à¦¿à¦à¦¨à§à¦¡à¦à¦« à¦à¦œà§‡à¦¨à§à¦Ÿ") ("exam" OR "à¦ªà¦°à§€à¦•à§à¦·à¦¾") ("question" OR "à¦ªà§à¦°à¦¶à§à¦¨" OR "syllabus") NBR pdf', 'Finds CEVTA/NBR C&F licensing exam past written papers & guides.'],
  ['DRK-13', 'Tax, VAT & C&F', 'ICAB / ICMAB Tax & VAT Manual PDFs', 'filetype:pdf site:icab.org.bd ("Tax" OR "VAT" OR "Customs" OR "Accounting")', 'Finds direct downloadable CA study manual PDFs on ICAB portal.'],
  ['DRK-14', 'Other Govt Jobs', 'BJS / Judiciary Past Papers', 'filetype:pdf "BJS" ("Preliminary" OR "Written") "Question Bank" bangladesh', 'Direct PDFs of Assistant Judge / Judicial Service exams.'],
  ['DRK-15', 'Other Govt Jobs', 'Bar Council Advocate Exam PDFs', 'filetype:pdf ("Bar Council" OR "à¦¬à¦¾à¦° à¦•à¦¾à¦‰à¦¨à§à¦¸à¦¿à¦²") ("MCQ" OR "Written" OR "à¦ªà§à¦°à¦¶à§à¦¨ à¦¸à¦®à¦¾à¦§à¦¾à¦¨") bangladesh', 'Direct PDFs of Bangladesh Bar Council enrolment past papers.'],
  ['DRK-16', 'Other Govt Jobs', 'NSI, Police SI & Ministry Past Qs', 'filetype:pdf ("NSI" OR "Police SI" OR "Sub-Inspector" OR "ACC") "previous question" bangladesh', 'Finds NSI AD/FO/WO, Police SI & ACC (Dudok) past question banks.'],
  ['DRK-17', 'Engineering & Tech Jobs', 'BUET Pattern EEE/Civil/ME Drives', 'site:drive.google.com ("BUET Pattern" OR "BPDB" OR "PGCB" OR "PWD") ("EEE" OR "Civil" OR "Mechanical") question', 'Shared Google Drives containing BUET-pattern engineering job solutions.'],
  ['DRK-18', 'Engineering & Tech Jobs', 'Petrobangla & Power Sector PDFs', 'filetype:pdf ("Petrobangla" OR "BPDB" OR "DESCO" OR "PGCB") ("Assistant Engineer" OR "Assistant Manager") question', 'Direct PDFs of energy & power sector technical + admin exams.'],
  ['DRK-19', 'National University', 'NU Honours/Degree Drive Folders', 'site:drive.google.com "National University" ("Honours" OR "Degree" OR "Masters") ("question bank" OR "notes" OR "book")', 'Finds student-curated NU Google Drive repositories by department.'],
  ['DRK-20', 'National University', 'NU Bangla Dept Handnotes & Past Qs', '("à¦œà¦¾à¦¤à§€à§Ÿ à¦¬à¦¿à¦¶à§à¦¬à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿ" OR "à¦…à¦¨à¦¾à¦°à§à¦¸") ("à¦¬à¦¿à¦—à¦¤ à¦¸à¦¾à¦²à§‡à¦° à¦ªà§à¦°à¦¶à§à¦¨" OR "à¦¹à§à¦¯à¦¾à¦¨à§à¦¡à¦¨à§‹à¦Ÿ") "<Department>" pdf', 'Replace <Department> with Bangla/English name for department-specific Bangla PDFs.'],
  ['DRK-21', 'National University', 'NU Subject-Code Exact Search', '"National University" "<Subject Name>" "<Course Code>" "previous year question" pdf', 'Use exact 6-digit course code from official NU syllabus PDF for pinpoint past papers.'],
  ['DRK-22', 'National University', 'NU CSE / BBA / LLB Professional Drives', 'site:drive.google.com ("NU CSE" OR "NU BBA" OR "NU LLB") ("notes" OR "question" OR "syllabus")', 'Finds semester-wise notes, lab manuals & past questions for NU Professional courses.'],
  ['DRK-23', 'Core Books & Libraries', 'Archive.org Bangla & BCS Books', 'site:archive.org ("BCS" OR "Bangla Academy" OR "National University" OR "à¦¬à¦¾à¦‚à¦²à¦¾")', 'Searches Internet Archive for free downloadable Bangla reference & exam books.'],
  ['DRK-24', 'Core Books & Libraries', 'IGNOU eGyanKosh Course PDFs', 'site:egyankosh.ac.in filetype:pdf "<Subject Name>"', 'Finds direct South Asian university textbook PDFs matching NU Honours/Masters subjects.'],
  ['DRK-25', 'Core Books & Libraries', 'GitHub Open MCQ Datasets', 'site:github.com ("bcs" OR "bangladesh" OR "ntrca") ("mcq" OR "question-bank" OR "question_bank")', 'Finds open-source structured JSON/CSV/SQL question bank repositories.'],
];

// ============================================================================
// 6. NEW SHEET 8: FREE YOUTUBE CHANNELS, ANDROID APPS & STUDY COMMUNITIES
// ============================================================================
const mediaEcosystem = [
  ['ECO-01', 'YouTube Channel', 'BCS & Govt Jobs', 'BCS Online Tutor', 'https://www.youtube.com/results?search_query=BCS+Online+Tutor', 'Free Video Playlists', 'Conceptual Bangladesh Affairs, Intl Affairs, Geography & General Science for BCS Prelim/Written.'],
  ['ECO-02', 'YouTube Channel', 'BCS, Bank, NSI', 'EENGIDS BCS Care', 'https://www.youtube.com/results?search_query=EENGIDS+BCS+Care', 'Free Video Playlists', 'Run by active BCS cadres; high-yield BCS, Bank AD/SO, NSI & Sub-Registrar strategies.'],
  ['ECO-03', 'YouTube Channel', 'BCS & Govt Jobs', 'Uttoron Career & Skills Academy', 'https://www.youtube.com/results?search_query=Uttoron+BCS', 'Free Video Playlists', 'Syllabus breakdowns, prelim/written/viva mark distributions & past paper reviews.'],
  ['ECO-04', 'YouTube Channel', 'BCS & NU Students', 'Self BCS Preparation', 'https://www.youtube.com/results?search_query=Self+BCS+Preparation', 'Free Video Playlists', 'Book lists, self-study roadmaps & balancing Honours coursework with BCS prep.'],
  ['ECO-05', 'YouTube Channel', 'English (All Exams)', 'English Moja (Rafique Sir)', 'https://www.youtube.com/results?search_query=English+Moja', 'Free Video Playlists', 'Top free Bangladesh channel for zero-to-advanced English Grammar, Verbs & Translation (BCS/Bank/NTRCA/NU).'],
  ['ECO-06', 'YouTube Channel', 'English (BCS/NTRCA/Primary)', 'Easiest English by Shahin Sir', 'https://www.youtube.com/results?search_query=Easiest+English+Shahin+Sir', 'Free Video Playlists', 'Rule-based grammar shortcuts specifically tailored to BD competitive MCQ exams.'],
  ['ECO-07', 'YouTube Channel', 'Bank Math & Analytical', 'Mentors / Saifurs / Job Math Tube BD', 'https://www.youtube.com/results?search_query=Bangladesh+Bank+Job+Math+Preparation', 'Free Video Playlists', 'Free masterclasses on Bank Math shortcuts, IBA analytical puzzles & vocabulary.'],
  ['ECO-08', 'YouTube Channel', 'Tax, VAT & Customs', 'BCS Preparation with Dr. Shadhin (Tax Cadre)', 'https://www.youtube.com/results?search_query=Dr+Shadhin+Tax+Cadre+BCS', 'Free Video Playlists', 'Tax Cadre officer sharing BCS Tax/Admin guidance & revenue service insights.'],
  ['ECO-09', 'YouTube Channel', 'Tax, VAT & Customs', 'Career Insights (BCS Customs & Excise)', 'https://www.youtube.com/results?search_query=Career+Insights+BCS+Customs', 'Free Video Playlists', 'Detailed breakdowns of Customs, Excise, VAT & NBR career/exam tracks.'],
  ['ECO-10', 'YouTube Channel', 'National University', 'NU Old Question (NUOQ)', 'https://www.youtube.com/results?search_query=NU+Old+Question+NUOQ', 'Free Videos + PDF Links', 'Regularly shares direct PDF links for NU Honours 1stâ€“4th Year, Degree & Masters past papers (2020â€“2026).'],
  ['ECO-11', 'YouTube Channel', 'National University', 'Departmental NU Lectures (Accounting/English/Econ)', 'https://www.youtube.com/results?search_query=National+University+Honours+Accounting+English+Economics', 'Free Video Playlists', 'Search "<Dept> Honours <Year> NU" for chapter-by-chapter Bangla academic lectures.'],
  ['ECO-12', 'Android App', 'BCS, Bank, Primary, NTRCA', 'Live MCQ (Google Play)', 'https://play.google.com/store/search?q=Live+MCQ+Bangladesh&c=apps', 'Freemium App', 'Bangladesh\'s #1 live model test & past question archive app across all govt/bank exams.'],
  ['ECO-13', 'Android App', 'BCS & BD Govt Jobs', 'BCS & BD Job Question Bank (10thâ€“50th)', 'https://play.google.com/store/search?q=BCS+Question+Bank+Bangladesh&c=apps', 'Free Offline App', 'Offline-capable past 10thâ€“50th BCS & non-cadre MCQ bank with explanations.'],
  ['ECO-14', 'Android App', 'BCS & Bank', 'MCQSolver: Job Exam Preparation', 'https://play.google.com/store/search?q=MCQSolver+Job+Exam+Preparation&c=apps', 'Free / Freemium App', 'Chapter-wise & exam-wise MCQ practice for BD competitive exams.'],
  ['ECO-15', 'Android App', 'NTRCA', 'NTRCA Exam Question Bank (1stâ€“18th)', 'https://play.google.com/store/search?q=NTRCA+Question+Bank&c=apps', 'Free Offline App', 'School, School-2 & College level NTRCA previous year MCQ bank & model tests.'],
  ['ECO-16', 'Android App', 'National University', 'NUQB â€” National University Question Bank', 'https://play.google.com/store/search?q=NUQB+National+University+Question+Bank&c=apps', 'Free Offline App', 'Dedicated PDF previous year board questions for NU Honours, Degree & Admission + CGPA calculator.'],
  ['ECO-17', 'Android App', 'National University', 'NU Books (à¦…à¦¨à¦¾à¦°à§à¦¸ à¦“ à¦¡à¦¿à¦—à§à¦°à§€ à¦—à¦¾à¦‡à¦¡)', 'https://play.google.com/store/search?q=NU+Books+Honours+Degree+Guide&c=apps', 'Free Offline App', 'Department-wise reference books, chapter notes, board questions & final suggestions offline.'],
  ['ECO-18', 'Android App', 'National University', 'N.U. Library (nu BD all books)', 'https://play.google.com/store/search?q=N.U.+Library+nu+BD+all+books&c=apps', 'Free Offline App', 'Aggregates NU textbooks & board questions organized by department, year & subject code.'],
  ['ECO-19', 'Community Hub', 'Engineering Govt Jobs', 'Engineers Jobs BD / BUET Pattern Groups', 'https://www.facebook.com/search/groups/?q=Engineers+Jobs+BD+BUET+Pattern', 'Public FB/Drive Shares', 'Primary channel where seniors share Google Drive ZIPs of BPDB, PGCB, DESCO, PWD & LGED solutions.'],
  ['ECO-20', 'Community Hub', 'Tax, VAT & C&F', 'Dhaka & Chattogram C&F Agents Associations / Tax Forums', 'https://www.google.com/search?q=Dhaka+Chattogram+C%26F+Agents+Association+exam+question', 'Professional Bodies', 'Circulate C&F licensing exam booklets, SRO updates & customs procedure manuals.'],
  ['ECO-21', 'Community Hub', 'National University', 'NU Departmental Study Groups (CSE/BBA/English/Accounting)', 'https://www.facebook.com/search/groups/?q=National+University+Honours+Hand+Notes+PDF', 'Public FB/Drive Shares', 'Department-specific student groups sharing scanned hand notes, test papers & Google Drive archives.'],
  ['ECO-22', 'Android App', 'BCS, Govt Jobs, Admission', 'QZ Test App (Hulkenstein — Google Play)', 'https://play.google.com/store/apps/details?id=com.qztestbd.app', 'Freemium App', 'Official QZ Test Android app for BCS/Job Prep, Admission, HSC/SSC MCQs, Live Exams & Free Exam Challenge.'],
  ['ECO-23', 'YouTube Channel', 'BCS, Jobs & Admission', 'QZ Test Free Guideline Playlist', 'https://qztestexam.com/free-guideline', 'Free Video Playlist', 'Free guideline video playlist & public study guidance from QZ Test (Hulkenstein).'],
];

// ============================================================================
// BUILD WORKBOOK
// ============================================================================
async function buildWorkbook() {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Antigravity Deep-Dive Resource Discovery';
  wb.created = new Date();

  // Extract deduplicated NU Official Direct Files (Syllabi + Books + Regulations + Prelim RAR)
  const nuFiles = [];
  const seenUrls = new Set();
  const pageCategoryMap = {
    'https://www.nu.ac.bd/syllabus-honours.php': ['Honours (Latest 2024-25 & Compulsory)', 'All Faculties'],
    'https://www.nu.ac.bd/syllabus-degree-pass.php': ['Degree Pass (2025-26 & 2013-14)', 'BA/BSS/BBS/BSc Pass'],
    'https://www.nu.ac.bd/syllabus-masters.php': ['Masters & On-Campus', 'Postgraduate'],
    'https://www.nu.ac.bd/syllabus-professionals.php': ['Professional Courses', 'BBA/CSE/ECE/Textile/B.Ed/Aviation'],
    'https://www.nu.ac.bd/syllabus-Bachelor-of-Arts-Honours.php': ['Honours (2013-14 Archive)', 'Faculty of Arts'],
    'https://www.nu.ac.bd/syllabus-Bachelor-of-Social-Science-Honours.php': ['Honours (2013-14 Archive)', 'Faculty of Social Science'],
    'https://www.nu.ac.bd/syllabus-Bachelor-of-Science-Honours.php': ['Honours (2013-14 Archive)', 'Faculty of Science'],
    'https://www.nu.ac.bd/syllabus-Bachelor-of-Business-Studies-Honours.php': ['Honours (2013-14 Archive)', 'Faculty of Business Studies'],
    'https://www.nu.ac.bd/syllabus-Bachelor-of-Life-Earth-science-Honours.php': ['Honours (2013-14 Archive)', 'Faculty of Life & Earth Science'],
    'https://www.nu.ac.bd/post-graduate-diploma-(pgd).php': ['Post Graduate Diploma (PGD)', '14 PGD Programs'],
  };

  // Extra official NU bundles, regulation & textbooks discovered in deep dive
  const extraNuItems = [
    { prog: 'Honours (2013-14 Full Bundle)', fac: 'All Faculties (1st Year)', title: '1st Year Honours Syllabus 2013-14 (Full ZIP)', href: 'https://www.nu.ac.bd/uploads/2017/09/3_1st-Year-Honours-Syllabus-2013-14.zip', src: 'https://www.nu.ac.bd/syllabus.php' },
    { prog: 'Honours (2013-14 Full Bundle)', fac: 'All Faculties (3rd Year)', title: '3rd Year Honours Syllabus 2013-14 (Full ZIP)', href: 'https://www.nu.ac.bd/uploads/2018/3rd%20Year%20Honours%20Syllabus%202013-14.zip', src: 'https://www.nu.ac.bd/syllabus.php' },
    { prog: 'Honours (2013-14 Full Bundle)', fac: 'All Faculties (4th Year)', title: '4th Year Honours Syllabus 2013-14 (Full ZIP)', href: 'https://www.nu.ac.bd/uploads/2018/4th%20Year%20Honours%20Syllabus%202013-14.zip', src: 'https://www.nu.ac.bd/syllabus.php' },
    { prog: 'Masters Preliminary (Full Bundle)', fac: 'All Masters Preliminary Depts', title: 'Preliminary to Masters Complete Revised Syllabus 2016-17 (Full RAR)', href: 'https://www.nu.ac.bd/uploads/2018/Masters%20Syllabus%20(Preliminary)%202016-17%2023.032021.rar', src: 'https://www.nu.ac.bd/' },
    { prog: 'Official Regulation (2025)', fac: 'All Honours Programs', title: 'NU Honours Revised Academic Regulation 2025 (PDF)', href: 'https://www.nu.ac.bd/uploads/notices/CC-NU_Hons_revised_regulation_pub_date_10112025.pdf', src: 'https://www.nu.ac.bd/' },
  ];
  for (const x of extraNuItems) {
    seenUrls.add(x.href);
    nuFiles.push(x);
  }
  // Add the 10 official NU PDF Textbooks & Diary
  for (const [srcPage, items] of Object.entries(EXTRA_DIRECT || {})) {
    if (!srcPage.includes('nu.ac.bd')) continue;
    for (const item of items) {
      if (!seenUrls.has(item.href)) {
        seenUrls.add(item.href);
        const fname = decodeURIComponent(item.href.split('/').pop()).replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ');
        nuFiles.push({
          prog: srcPage.includes('book-publications') ? 'Official NU Published Textbook' : 'Official NU Reference',
          fac: 'NU Official Publications',
          title: `NU Textbook: ${fname}`,
          href: item.href,
          src: srcPage,
        });
      }
    }
  }
  // Add all 262 syllabus files from subpages
  for (const [page, links] of Object.entries(NU_RAW.subpages || {})) {
    const [prog, fac] = pageCategoryMap[page] || ['National University', 'General'];
    for (const l of links) {
      if (/\.(pdf|zip|docx?)$/i.test(l.href) && !/CV|About_National|profile_pdf/i.test(l.href) && !seenUrls.has(l.href)) {
        seenUrls.add(l.href);
        const cleanTitle = l.text.replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
        nuFiles.push({ prog, fac, title: cleanTitle, href: l.href, src: page });
      }
    }
  }

  // Compute live manifest aggregations per sourceId / webId
  const srcCounts = {};
  const webCounts = {};
  const nuManifest = MANIFEST.nuFiles || {};
  const pdfManifest = MANIFEST.officialPdfs || {};
  const repoManifest = MANIFEST.githubRepos || {};

  let nuBooksDone = 0, nuSylDone = 0;
  for (const v of Object.values(nuManifest)) {
    if (v.status === 'Completed') {
      if ((v.localPath || '').includes('Official_NU_Textbooks')) nuBooksDone++;
      else nuSylDone++;
    }
  }
  if (nuSylDone > 0) { srcCounts['SRC-077'] = { status: nuSylDone >= 265 ? 'Completed' : 'Partial', count: nuSylDone }; }
  if (nuBooksDone > 0) { srcCounts['SRC-078'] = { status: nuBooksDone >= 10 ? 'Completed' : 'Partial', count: nuBooksDone }; }
  if (nuSylDone + nuBooksDone > 0) { webCounts['WEB-01'] = nuSylDone + nuBooksDone >= 275 ? 'Completed' : 'Partial'; }

  // GitHub repos
  const repoBySrc = {};
  let repoDoneCount = 0;
  for (const r of Object.values(repoManifest)) {
    if (r.status === 'Completed') {
      repoDoneCount++;
      repoBySrc[r.sourceId] = (repoBySrc[r.sourceId] || 0) + (r.files || 1);
    }
  }
  for (const [sid, cnt] of Object.entries(repoBySrc)) {
    srcCounts[sid] = { status: sid === 'SRC-018' ? 'Partial' : 'Completed', count: cnt };
  }
  if (repoDoneCount > 0) webCounts['WEB-27'] = repoDoneCount >= 6 ? 'Completed' : 'Partial';

  // Official PDFs (NBR, BB, BIBM, CEVTA, MoF, BOU)
  const pdfBySrc = {};
  const pdfByWeb = {};
  const officialPdfRows = [];
  for (const [href, v] of Object.entries(pdfManifest)) {
    officialPdfRows.push({ href, ...v });
    if (v.status === 'Completed') {
      if (v.sourceId) pdfBySrc[v.sourceId] = (pdfBySrc[v.sourceId] || 0) + 1;
      if (v.webId) pdfByWeb[v.webId] = (pdfByWeb[v.webId] || 0) + 1;
    }
  }
  for (const [sid, cnt] of Object.entries(pdfBySrc)) {
    const completeThreshold = { 'SRC-049': 50, 'SRC-020': 15, 'SRC-051': 10, 'SRC-094': 80 };
    srcCounts[sid] = { status: cnt >= (completeThreshold[sid] || 999) ? 'Completed' : 'Partial', count: cnt };
  }
  for (const [wid, cnt] of Object.entries(pdfByWeb)) {
    const completeThreshold = { 'WEB-02': 50, 'WEB-13': 15, 'WEB-04': 10, 'WEB-23': 80 };
    webCounts[wid] = cnt >= (completeThreshold[wid] || 999) ? 'Completed' : 'Partial';
  }

  // Wave 2 Books & Statutory Laws
  const w2 = MANIFEST.wave2BooksAndLaws || {};
  if (w2.bdLaws && w2.bdLaws.actsDownloaded > 0) {
    srcCounts['SRC-054'] = { status: 'Completed', count: w2.bdLaws.files };
    webCounts['WEB-05'] = 'Completed';
  }
  if (w2.gutenberg && w2.gutenberg.books > 0) {
    srcCounts['SRC-100'] = { status: 'Completed', count: w2.gutenberg.files };
    webCounts['WEB-34'] = 'Completed';
  }
  if (w2.banglaWikisource && w2.banglaWikisource.files > 0) {
    srcCounts['SRC-099'] = { status: 'Partial', count: w2.banglaWikisource.files };
    webCounts['WEB-35'] = 'Partial';
  }
  if (w2.openStax && w2.openStax.files > 0) {
    const extraOs = (NU_BOOKS_MEGA.books || []).filter(b => b.source === 'OpenStax').length;
    srcCounts['SRC-101'] = { status: 'Completed', count: w2.openStax.files + extraOs };
    webCounts['WEB-28'] = 'Completed';
  }
  if (w2.gutenberg && w2.gutenberg.books > 0) {
    const extraGut = (NU_BOOKS_MEGA.books || []).filter(b => b.source === 'Project Gutenberg').length;
    srcCounts['SRC-100'] = { status: 'Completed', count: w2.gutenberg.files + extraGut * 2 };
    webCounts['WEB-34'] = 'Completed';
  }
  if ((BOU_FULL.downloadedTotal || BOU_UNI.downloaded || 0) > 0) {
    const prevBou = srcCounts['SRC-094']?.count || 0;
    srcCounts['SRC-094'] = { status: 'Completed', count: prevBou + (BOU_FULL.downloadedTotal || BOU_UNI.downloaded) };
    webCounts['WEB-23'] = 'Completed';
  }
  const doabCount = (NU_BOOKS_MEGA.books || []).filter(b => b.source === 'DOAB/OAPEN').length;
  const iaCount = (NU_BOOKS_MEGA.books || []).filter(b => b.source === 'Internet Archive').length;
  if (doabCount > 0) { srcCounts['SRC-106'] = { status: 'Partial', count: doabCount }; webCounts['WEB-33'] = 'Partial'; }
  if (iaCount > 0) { srcCounts['SRC-109'] = { status: 'Partial', count: iaCount }; webCounts['WEB-38'] = 'Partial'; }

  // Wave 3 Crawled Portals (30+ BD Job, Bank, NTRCA, Tax/VAT, BJS, Engg & NU sites)
  const w3 = MANIFEST.wave3Portals || {};
  const portalSummaryRows = [];
  if (w2.bcsStructuredJson) portalSummaryRows.push(['W2-01', 'BCS Structured JSON (10th-50th)', 'SRC-016', 'bcs-console', w2.bcsStructuredJson.files, 0, 0, w2.bcsStructuredJson.bytes, w2.bcsStructuredJson.status, w2.bcsStructuredJson.dir]);
  if (w2.bdLaws) portalSummaryRows.push(['W2-02', 'Core BD Statutory Acts (HTML+TXT)', 'SRC-054', 'bdlaws.minlaw.gov.bd', w2.bdLaws.files, 0, 0, w2.bdLaws.bytes, w2.bdLaws.status, 'downloads/06_Tax_VAT_Customs_CNF & 07_Other_Govt_Jobs']);
  if (w2.gutenberg) portalSummaryRows.push(['W2-03', 'NU English Classics (TXT+EPUB)', 'SRC-100', 'gutenberg.org', w2.gutenberg.files, 0, 0, w2.gutenberg.bytes, w2.gutenberg.status, w2.gutenberg.dir]);
  if (w2.banglaWikisource) portalSummaryRows.push(['W2-04', 'Bangla Classics (Markdown)', 'SRC-099', 'bn.wikisource.org', w2.banglaWikisource.files, 0, 0, w2.banglaWikisource.bytes, w2.banglaWikisource.status, w2.banglaWikisource.dir]);
  if (w2.openStax) portalSummaryRows.push(['W2-05', 'OpenStax CC-BY NU Textbooks', 'SRC-101', 'openstax.org', w2.openStax.files, w2.openStax.files, 0, w2.openStax.bytes, w2.openStax.status, w2.openStax.dir]);
  if (UNIFIED_MCQ.totalDeduplicated > 0) portalSummaryRows.push(['W5-01', 'Unified Campus365 MCQ Dataset (JSON+CSV)', 'SRC-016', 'Normalized Multi-Source', UNIFIED_MCQ.totalDeduplicated, 0, 0, Math.round(((UNIFIED_MCQ.jsonSizeMB || 0) + (UNIFIED_MCQ.csvSizeMB || 0)) * 1048576), 'Completed', 'downloads/00_UNIFIED_CAMPUS365_DATASET']);
  if (BOU_FULL.downloadedTotal > 0) portalSummaryRows.push(['W5-02', 'BOU Complete Official Library (All 16 Programs)', 'SRC-094', 'https://ebookbou.edu.bd/', BOU_FULL.downloadedTotal, BOU_FULL.downloadedTotal, 0, BOU_FULL.bytes || 0, 'Completed', 'downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/University_Full_Catalog']);
  if (GDRIVE_PUB.downloaded > 0) portalSummaryRows.push(['W5-03', 'Public Google Drive PDFs (12 BD Portals)', 'SRC-111', 'gdrive readonly (public links)', GDRIVE_PUB.downloaded, GDRIVE_PUB.downloaded, GDRIVE_PUB.queued || 0, GDRIVE_PUB.bytes || 0, 'Completed', 'downloads/10_Public_Drive_Collections']);
  if (SATT_DEEP && SATT_DEEP.summary) {
    const ss = SATT_DEEP.summary;
    const sattFiles = (ss.handnotes_downloaded_or_existing || 0) + (ss.pdf_question_scan_files || 0) + (ss.mcq_sets_extracted || 0);
    const sattBytes = Math.round(((ss.handnotes_mb || 0) + (ss.pdf_question_scans_mb || 0)) * 1048576);
    portalSummaryRows.push(['W6-01', 'SattAcademy Deep (Handnotes + 1,300 Q Scans + MCQs)', 'SRC-008', 'https://sattacademy.com/', sattFiles, (ss.handnotes_downloaded_or_existing || 0) + (ss.pdf_question_scan_files || 0), 0, sattBytes, 'Completed', 'downloads/11_Site_Deep_Downloads/sattacademy_com']);
  }
  if (AVI_DEEP && AVI_DEEP.summary) {
    const av = AVI_DEEP.summary;
    const aviPages = (av.jobLeavesWithQ || 0) + (av.acadLeavesWithQ || 0) + (av.boardWithQ || 0);
    portalSummaryRows.push(['W6-02', 'Avijatra Deep (94,105 Structured Qs / 2,371 Pages)', 'SRC-112', 'https://avijatra.com/', av.mcqs_unique || aviPages, 0, 0, 0, 'Completed', 'downloads/11_Site_Deep_Downloads/avijatra_com']);
  }
  if (AVI_BOARD && AVI_BOARD.summary) {
    const ab = AVI_BOARD.summary;
    portalSummaryRows.push(['W6-04', 'Avijatra Board Questions (HSC/SSC/JSC MCQ+CQ)', 'SRC-112', 'https://www.avijatra.com/board-questions', ab.total_papers_saved || 0, 0, 0, 0, 'Completed', 'downloads/11_Site_Deep_Downloads/avijatra_com/03_board_questions']);
  }
  if (AVI_ADM && AVI_ADM.summary) {
    const aa = AVI_ADM.summary;
    portalSummaryRows.push(['W7-01', 'Avijatra University Admission (59 Unis / 3,852 Papers)', 'SRC-112', 'https://www.avijatra.com/admission', aa.mcqs_total_appearances || 0, 0, 0, 0, 'Completed', 'downloads/12_Admission_Database_Pipeline/02_avijatra_admission']);
  }
  if (ADM_DB && ADM_DB.totals) {
    const ad = ADM_DB.totals;
    portalSummaryRows.push(['W7-02', 'Campus365 Open Admission DB v1 (SQLite+Excel+CSV+HTML)', 'SRC-112', 'Gold Drive + Avijatra + SattAcademy', ad.total_canonical_unique_questions || 0, 29, 0, Math.round((ADM_DB.sqlite_mb || 0) * 1048576), 'Completed', 'downloads/12_Admission_Database_Pipeline/06_open_source_release_v1']);
  }
  if (TALI_DEEP && TALI_DEEP.summary) {
    const tl = TALI_DEEP.summary;
    const tlPdfs = (tl.direct_pdfs_downloaded || 0) + (tl.drive_files_downloaded_new || 0) + (tl.drive_files_existing || 0);
    portalSummaryRows.push(['W6-03', 'Talimit.Net Deep (All 1,444 Posts + Direct & Drive PDFs)', 'SRC-111', 'https://www.talimit.net/', tl.posts_crawled || 0, tlPdfs, tl.drive_files_unique_total || 0, Math.round((tl.total_downloaded_mb || 0) * 1048576), 'Completed', 'downloads/11_Site_Deep_Downloads/talimit_net']);
  }

  let w3Idx = 1;
  for (const [key, p] of Object.entries(w3)) {
    const itemTotal = (p.posts || 0) + (p.pdfsDownloaded || 0);
    if (p.sourceId && itemTotal > 0) {
      srcCounts[p.sourceId] = { status: p.status === 'Completed' ? 'Completed' : 'Partial', count: itemTotal };
    }
    if (p.webId && itemTotal > 0) {
      webCounts[p.webId] = p.status === 'Completed' ? 'Completed' : 'Partial';
    }
    portalSummaryRows.push([
      `W3-${String(w3Idx++).padStart(2, '0')}`,
      key,
      p.sourceId || '',
      p.base || '',
      p.posts || 0,
      p.pdfsDownloaded || 0,
      p.driveLinksFound || 0,
      p.bytes || 0,
      p.status || 'Not Started',
      p.dir || '',
    ]);
  }
  if (SATT_DEEP && SATT_DEEP.summary) {
    const ss = SATT_DEEP.summary;
    srcCounts['SRC-008'] = { status: 'Completed', count: (ss.handnotes_downloaded_or_existing || 0) + (ss.pdf_question_scan_files || 0) + (ss.mcq_sets_extracted || 0) };
    webCounts['WEB-40'] = 'Completed';
  }
  if (AVI_DEEP && AVI_DEEP.summary) {
    const av = AVI_DEEP.summary;
    srcCounts['SRC-112'] = { status: 'Completed', count: (av.jobLeavesWithQ || 0) + (av.acadLeavesWithQ || 0) + (av.boardWithQ || 0) };
    webCounts['WEB-80'] = 'Completed';
  }
  if (TALI_DEEP && TALI_DEEP.summary) {
    const tl = TALI_DEEP.summary;
    srcCounts['SRC-111'] = { status: 'Completed', count: (tl.posts_crawled || 0) + (tl.direct_pdfs_downloaded || 0) + (tl.drive_files_downloaded_new || 0) + (tl.drive_files_existing || 0) };
    webCounts['WEB-79'] = 'Completed';
  }
  const mirrorMap = [
    ['SRC-024', 'SRC-008'], ['SRC-036', 'SRC-008'], ['SRC-040', 'SRC-008'], ['SRC-045', 'SRC-008'], ['SRC-067', 'SRC-008'],
    ['SRC-034', 'SRC-023'], ['SRC-047', 'SRC-004'], ['SRC-068', 'SRC-006'], ['SRC-071', 'SRC-015'],
    ['SRC-117', 'SRC-112'], ['SRC-118', 'SRC-111'], ['SRC-119', 'SRC-111'], ['SRC-014', 'SRC-070'],
  ];
  for (const [dst, src] of mirrorMap) {
    if (!srcCounts[dst] && srcCounts[src]) {
      srcCounts[dst] = { status: 'Partial', count: srcCounts[src].count };
    }
  }

  // Apply manifest updates to Job Checklist rows
  const jobStatusOverrides = {};
  if (w2.bcsStructuredJson?.files > 0 && w3.porikha_com?.posts > 0) jobStatusOverrides['JOB-001'] = 'Completed';
  if (SATT_DEEP || AVI_DEEP) jobStatusOverrides['JOB-002'] = 'Completed';
  else if (w3.sattacademy_com?.posts > 0 || w3.avijatra_com?.posts > 0) jobStatusOverrides['JOB-002'] = 'In Progress';
  if (w3.biddabari_com?.posts > 0 || w3.eea_bd?.posts > 0) jobStatusOverrides['JOB-003'] = 'In Progress';
  if (pdfBySrc['SRC-002']) jobStatusOverrides['JOB-004'] = 'In Progress';
  if (pdfBySrc['SRC-094'] >= 80) jobStatusOverrides['JOB-005'] = 'In Progress';
  if (w3.questionarchive_com?.posts > 0) { jobStatusOverrides['JOB-006'] = 'In Progress'; jobStatusOverrides['JOB-007'] = 'In Progress'; }
  if (pdfBySrc['SRC-020'] || pdfBySrc['SRC-021']) jobStatusOverrides['JOB-008'] = 'In Progress';
  if (w3.masterclass_com_bd?.pdfsDownloaded > 0) jobStatusOverrides['JOB-010'] = 'Completed';
  if (w3.shikkhangon_com?.posts > 0) jobStatusOverrides['JOB-011'] = 'In Progress';
  if (w3.questionarchive_com?.posts > 0 && w3.masterclass_com_bd?.posts > 0) jobStatusOverrides['JOB-012'] = 'In Progress';
  if (w3.mcqwizard_com?.pdfsDownloaded > 0 && w3.admissionwar_com?.posts > 0) jobStatusOverrides['JOB-014'] = 'Completed';
  if (SATT_DEEP && AVI_DEEP) jobStatusOverrides['JOB-016'] = 'Completed';
  else if (w3.porikkhabd_com?.posts > 0 && w3.sattacademy_com?.posts > 0) jobStatusOverrides['JOB-016'] = 'In Progress';
  if (w3.vatconsbd_com?.pdfsDownloaded > 0) jobStatusOverrides['JOB-017'] = 'Completed';
  if ((pdfBySrc['SRC-049'] || 0) >= 50) { jobStatusOverrides['JOB-018'] = 'Completed'; jobStatusOverrides['JOB-021'] = 'Completed'; }
  if (w3.vatax_bd?.posts > 0 && w3.vattaxbd_net?.posts > 0) jobStatusOverrides['JOB-020'] = 'Completed';
  if (pdfBySrc['SRC-051']) jobStatusOverrides['JOB-022'] = 'In Progress';
  if (w2.bdLaws?.actsDownloaded >= 15) jobStatusOverrides['JOB-023'] = 'Completed';
  if (w3.porikha_com?.posts > 0) jobStatusOverrides['JOB-025'] = 'In Progress';
  if (w3.bdlawpost_com?.posts > 0 && w2.bdLaws?.actsDownloaded >= 15) { jobStatusOverrides['JOB-026'] = 'Completed'; jobStatusOverrides['JOB-027'] = 'Completed'; }
  if (w3.mcqstudybd_com?.posts > 0) jobStatusOverrides['JOB-029'] = 'In Progress';
  if (w3.eea_bd?.pdfsDownloaded > 0) jobStatusOverrides['JOB-031'] = 'Completed';
  if (w3.engineeringclassroom_com?.posts > 0) { jobStatusOverrides['JOB-032'] = 'In Progress'; jobStatusOverrides['JOB-033'] = 'In Progress'; }
  if (repoBySrc['SRC-075']) jobStatusOverrides['JOB-034'] = 'In Progress';

  const srcEnd = masterSources.length + 1;
  const webEnd = groupedByWebsite.length + 1;
  const jobEnd = jobChecklist.length + 1;
  const nuDeptEnd = nuDepartments.length + 1;
  const nuUrlEnd = nuFiles.length + 1;
  const dorkEnd = searchDorks.length + 1;
  const ecoEnd = mediaEcosystem.length + 1;
  const offPdfEnd = Math.max(2, officialPdfRows.length + 1);
  const portalEnd = Math.max(2, portalSummaryRows.length + 1);
  const nuBookRows = [];
  for (const c of (NU_BOOKLISTS.catalog || [])) {
    nuBookRows.push(['Syllabus Prescribed List', c.folder, c.file, 'Official NU Syllabus', c.bookCount, 0, c.relPath]);
  }
  for (const b of (NU_BOOKS_MEGA.books || [])) {
    nuBookRows.push(['Downloaded Open Book', b.dept, b.title, b.source, 1, b.bytes || 0, b.localPath || 'downloads/08_National_University/05_Books_By_Department']);
  }
  const nuBookEnd = Math.max(2, nuBookRows.length + 1);

  // ==========================================================================
  // SHEET 1: DASHBOARD & SUMMARY
  // ==========================================================================
  const wsDash = wb.addWorksheet('Dashboard & Summary', { views: [{ showGridLines: true }] });
  wsDash.columns = [
    { width: 36 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 42 }
  ];

  wsDash.mergeCells('A1:G1');
  const tCell = wsDash.getCell('A1');
  tCell.value = 'CAMPUS365 COLLECTION - MASTER RESOURCE & DOWNLOAD TRACKER (v3.5)';
  tCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: COLORS.white } };
  tCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.navy } };
  tCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsDash.getRow(1).height = 36;

  wsDash.mergeCells('A2:G2');
  const subCell = wsDash.getCell('A2');
  subCell.value = 'Live-Verified Scope: BCS, Govt/Private Banks, NTRCA, Primary, Tax/VAT/Customs/ITP/C&F, BJS/Bar Council/Engg/Railway/Ministry + National University (All Programs, Syllabi, Books, Past Qs) + Open Libraries';
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: COLORS.navy } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.subHeader } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsDash.getRow(2).height = 24;

  wsDash.getCell('A4').value = 'OVERALL COLLECTION PROGRESS (LIVE FORMULAS)';
  wsDash.getCell('A4').font = { name: 'Calibri', size: 12, bold: true, color: { argb: COLORS.navy } };

  const r5 = wsDash.getRow(5);
  r5.values = ['Tracker Module', 'Total Items', 'Completed', 'In Progress', 'Not Started', '% Complete', 'Sheet Reference'];
  styleHeaderRow(r5, COLORS.teal);

  const kpiRows = [
    ['1. Master Sources (By Prep Type)', `COUNTA('Master Sources (By Prep Type)'!A2:A${srcEnd})`, `COUNTIF('Master Sources (By Prep Type)'!L2:L${srcEnd},"Completed")`, `COUNTIF('Master Sources (By Prep Type)'!L2:L${srcEnd},"In Progress")`, `COUNTIF('Master Sources (By Prep Type)'!L2:L${srcEnd},"Not Started")`, `IF(B6=0,0,C6/B6)`, 'Master Sources (By Prep Type)'],
    ['2. Unique Live Websites / Domains', `COUNTA('Grouped by Website'!A2:A${webEnd})`, `COUNTIF('Grouped by Website'!K2:K${webEnd},"Completed")`, `COUNTIF('Grouped by Website'!K2:K${webEnd},"In Progress")`, `COUNTIF('Grouped by Website'!K2:K${webEnd},"Not Started")`, `IF(B7=0,0,C7/B7)`, 'Grouped by Website'],
    ['3. Job & License Exam Checklist', `COUNTA('Job Exam Checklist'!A2:A${jobEnd})`, `COUNTIF('Job Exam Checklist'!H2:H${jobEnd},"Completed")`, `COUNTIF('Job Exam Checklist'!H2:H${jobEnd},"In Progress")`, `COUNTIF('Job Exam Checklist'!H2:H${jobEnd},"Not Started")`, `IF(B8=0,0,C8/B8)`, 'Job Exam Checklist'],
    ['4. NU Departments (Syllabi Tracked)', `COUNTA('NU Departments & Programs'!A2:A${nuDeptEnd})`, `COUNTIF('NU Departments & Programs'!H2:H${nuDeptEnd},"Completed")`, `COUNTIF('NU Departments & Programs'!H2:H${nuDeptEnd},"In Progress")`, `COUNTIF('NU Departments & Programs'!H2:H${nuDeptEnd},"Not Started")`, `IF(B9=0,0,C9/B9)`, 'NU Departments & Programs'],
    ['5. NU Direct Official Files (nu.ac.bd)', `COUNTA('NU Direct Syllabus & Books'!A2:A${nuUrlEnd})`, `COUNTIF('NU Direct Syllabus & Books'!H2:H${nuUrlEnd},"Completed")`, `COUNTIF('NU Direct Syllabus & Books'!H2:H${nuUrlEnd},"In Progress")`, `COUNTIF('NU Direct Syllabus & Books'!H2:H${nuUrlEnd},"Not Started")`, `IF(B10=0,0,C10/B10)`, 'NU Direct Syllabus & Books'],
    ['6. Search Dorks & Drive Queries', `COUNTA('Search Dorks & Drive Queries'!A2:A${dorkEnd})`, `COUNTIF('Search Dorks & Drive Queries'!F2:F${dorkEnd},"Completed")`, `COUNTIF('Search Dorks & Drive Queries'!F2:F${dorkEnd},"In Progress")`, `COUNTIF('Search Dorks & Drive Queries'!F2:F${dorkEnd},"Not Started")`, `IF(B11=0,0,C11/B11)`, 'Search Dorks & Drive Queries'],
    ['7. YouTube, Apps & Study Communities', `COUNTA('YouTube, Apps & Communities'!A2:A${ecoEnd})`, `COUNTIF('YouTube, Apps & Communities'!H2:H${ecoEnd},"Completed")`, `COUNTIF('YouTube, Apps & Communities'!H2:H${ecoEnd},"In Progress")`, `COUNTIF('YouTube, Apps & Communities'!H2:H${ecoEnd},"Not Started")`, `IF(B12=0,0,C12/B12)`, 'YouTube, Apps & Communities'],
    ['8. Downloaded Official Govt/BOU PDFs', `COUNTA('Downloaded Official PDFs'!A2:A${offPdfEnd})`, `COUNTIF('Downloaded Official PDFs'!G2:G${offPdfEnd},"Completed")`, `COUNTIF('Downloaded Official PDFs'!G2:G${offPdfEnd},"In Progress")`, `COUNTIF('Downloaded Official PDFs'!G2:G${offPdfEnd},"Not Started")`, `IF(B13=0,0,C13/B13)`, 'Downloaded Official PDFs'],
    ['9. Collected Portals, Books & Laws (W2/W3)', `COUNTA('Collected Portals & Books'!A2:A${portalEnd})`, `COUNTIF('Collected Portals & Books'!I2:I${portalEnd},"Completed")`, `COUNTIF('Collected Portals & Books'!I2:I${portalEnd},"In Progress")`, `COUNTIF('Collected Portals & Books'!I2:I${portalEnd},"Not Started")`, `IF(B14=0,0,C14/B14)`, 'Collected Portals & Books'],
    ['10. NU Prescribed Booklists & Dept Books', `COUNTA('NU Books & Writers Catalog'!A2:A${nuBookEnd})`, `COUNTA('NU Books & Writers Catalog'!A2:A${nuBookEnd})`, `0`, `0`, `1`, 'NU Books & Writers Catalog'],
  ];

  kpiRows.forEach((kr, idx) => {
    const row = wsDash.getRow(6 + idx);
    row.getCell(1).value = kr[0];
    row.getCell(2).value = { formula: kr[1] };
    row.getCell(3).value = { formula: kr[2] };
    row.getCell(4).value = { formula: kr[3] };
    row.getCell(5).value = { formula: kr[4] };
    row.getCell(6).value = { formula: kr[5] };
    row.getCell(6).numFmt = '0.0%';
    row.getCell(7).value = kr[6];
    styleDataRow(row, idx % 2 === 1);
    for (let c = 2; c <= 6; c++) row.getCell(c).alignment = { horizontal: 'center', vertical: 'middle' };
  });

  wsDash.getCell('A18').value = 'BREAKDOWN BY PREPARATION TYPE (LIVE FORMULAS)';
  wsDash.getCell('A18').font = { name: 'Calibri', size: 12, bold: true, color: { argb: COLORS.navy } };

  const r19 = wsDash.getRow(19);
  r19.values = ['Preparation Type', 'Sources Found', 'P1 Critical', 'Completed', 'Not Started', '% Complete', 'Target Folder (inside downloads/)'];
  styleHeaderRow(r19, COLORS.navy);

  const prepTypes = [
    ['BCS', 'downloads\\01_BCS'],
    ['Govt Banks', 'downloads\\02_Govt_Banks'],
    ['Private Banks', 'downloads\\03_Private_Banks'],
    ['NTRCA', 'downloads\\04_NTRCA'],
    ['Primary Teacher', 'downloads\\05_Primary_Teacher'],
    ['Tax, VAT & C&F', 'downloads\\06_Tax_VAT_Customs_CNF'],
    ['Other Govt Jobs', 'downloads\\07_Other_Govt_Jobs'],
    ['Engineering & Tech Jobs', 'downloads\\07_Other_Govt_Jobs\\04_Power_Energy_Technical'],
    ['National University', 'downloads\\08_National_University'],
    ['Core Books & Libraries', 'downloads\\09_Core_Books_And_Libraries'],
  ];

  prepTypes.forEach(([pt, folder], idx) => {
    const rNum = 20 + idx;
    const row = wsDash.getRow(rNum);
    row.getCell(1).value = pt;
    row.getCell(2).value = { formula: `COUNTIF('Master Sources (By Prep Type)'!$B$2:$B$${srcEnd}, A${rNum})` };
    row.getCell(3).value = { formula: `COUNTIFS('Master Sources (By Prep Type)'!$B$2:$B$${srcEnd}, A${rNum}, 'Master Sources (By Prep Type)'!$K$2:$K$${srcEnd}, "P1 - Critical")` };
    row.getCell(4).value = { formula: `COUNTIFS('Master Sources (By Prep Type)'!$B$2:$B$${srcEnd}, A${rNum}, 'Master Sources (By Prep Type)'!$L$2:$L$${srcEnd}, "Completed")` };
    row.getCell(5).value = { formula: `COUNTIFS('Master Sources (By Prep Type)'!$B$2:$B$${srcEnd}, A${rNum}, 'Master Sources (By Prep Type)'!$L$2:$L$${srcEnd}, "Not Started")` };
    row.getCell(6).value = { formula: `IF(B${rNum}=0,0,D${rNum}/B${rNum})` };
    row.getCell(6).numFmt = '0.0%';
    row.getCell(7).value = `${folder}\\`;
    styleDataRow(row, idx % 2 === 1);
    for (let c = 2; c <= 6; c++) row.getCell(c).alignment = { horizontal: 'center', vertical: 'middle' };
  });

  const totR = 20 + prepTypes.length;
  const tRow = wsDash.getRow(totR);
  tRow.getCell(1).value = 'TOTAL';
  tRow.getCell(2).value = { formula: `SUM(B20:B${totR - 1})` };
  tRow.getCell(3).value = { formula: `SUM(C20:C${totR - 1})` };
  tRow.getCell(4).value = { formula: `SUM(D20:D${totR - 1})` };
  tRow.getCell(5).value = { formula: `SUM(E20:E${totR - 1})` };
  tRow.getCell(6).value = { formula: `IF(B${totR}=0,0,D${totR}/B${totR})` };
  tRow.getCell(6).numFmt = '0.0%';
  tRow.getCell(7).value = 'All 10 Preparation Tracks Mapped (gitignored downloads/)';
  styleHeaderRow(tRow, COLORS.slate);
  for (let c = 2; c <= 6; c++) tRow.getCell(c).alignment = { horizontal: 'center', vertical: 'middle' };

  // ==========================================================================
  // SHEET 2: MASTER SOURCES (BY PREP TYPE)
  // ==========================================================================
  const wsSrc = wb.addWorksheet('Master Sources (By Prep Type)', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsSrc.columns = [
    { header: 'Source ID', width: 11 },
    { header: 'Preparation Type', width: 24 },
    { header: 'Sub-Category / Exam Coverage', width: 34 },
    { header: 'Website / Platform Name', width: 30 },
    { header: 'Direct URL', width: 38 },
    { header: 'Platform Type', width: 24 },
    { header: 'Content Types', width: 32 },
    { header: 'Access Model', width: 19 },
    { header: 'HTTP Status', width: 20 },
    { header: 'Collection Method', width: 25 },
    { header: 'Priority', width: 15 },
    { header: 'Status', width: 14 },
    { header: 'Files Collected', width: 14 },
    { header: 'Target Local Folder', width: 34 },
    { header: 'Notes & Key Coverage', width: 52 },
  ];
  styleHeaderRow(wsSrc.getRow(1), COLORS.navy);

  masterSources.forEach((s, i) => {
    const rowData = [...s];
    const hit = srcCounts[s[0]];
    if (hit) {
      rowData[11] = hit.status;
      rowData[12] = hit.count;
    }
    rowData[13] = `downloads/${s[13]}`;
    const row = wsSrc.addRow(rowData);
    styleDataRow(row, i % 2 === 1);
    row.getCell(5).value = { text: s[4], hyperlink: s[4] };
    row.getCell(5).font = { name: 'Calibri', size: 10, color: { argb: COLORS.linkBlue }, underline: true };
    applyPriorityStyle(row.getCell(11), s[10]);
    if (rowData[11] === 'Completed') {
      row.getCell(12).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.okFill } };
      row.getCell(12).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.okFont } };
    }
    row.getCell(13).alignment = { horizontal: 'center', vertical: 'top' };
  });
  wsSrc.autoFilter = `A1:O${srcEnd}`;
  applyStatusDropdown(wsSrc, 'L', 2, srcEnd);

  // ==========================================================================
  // SHEET 3: GROUPED BY WEBSITE
  // ==========================================================================
  const wsWeb = wb.addWorksheet('Grouped by Website', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsWeb.columns = [
    { header: 'Web ID', width: 10 },
    { header: 'Website / Domain', width: 34 },
    { header: 'Primary URL', width: 38 },
    { header: 'Trust Tier', width: 22 },
    { header: 'Platform Category', width: 25 },
    { header: 'Covered Preparation Types', width: 44 },
    { header: 'Available Formats', width: 22 },
    { header: 'Automation Feasibility', width: 26 },
    { header: 'Auth / Technical Notes', width: 42 },
    { header: 'Estimated Resource Yield', width: 28 },
    { header: 'Collection Status', width: 15 },
    { header: 'Last Verified', width: 14 },
  ];
  styleHeaderRow(wsWeb.getRow(1), COLORS.teal);

  groupedByWebsite.forEach((w, i) => {
    const rowData = [...w];
    if (webCounts[w[0]]) rowData[10] = webCounts[w[0]];
    const row = wsWeb.addRow(rowData);
    styleDataRow(row, i % 2 === 1);
    row.getCell(3).value = { text: w[2], hyperlink: w[2] };
    row.getCell(3).font = { name: 'Calibri', size: 10, color: { argb: COLORS.linkBlue }, underline: true };
    if (w[3].startsWith('Tier 1')) {
      row.getCell(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.okFill } };
      row.getCell(4).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.okFont } };
    }
    if (rowData[10] === 'Completed') {
      row.getCell(11).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.okFill } };
      row.getCell(11).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.okFont } };
    }
  });
  wsWeb.autoFilter = `A1:L${webEnd}`;
  applyStatusDropdown(wsWeb, 'K', 2, webEnd);

  // ==========================================================================
  // SHEET 4: JOB EXAM CHECKLIST
  // ==========================================================================
  const wsJob = wb.addWorksheet('Job Exam Checklist', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsJob.columns = [
    { header: 'Task ID', width: 11 },
    { header: 'Preparation Type', width: 23 },
    { header: 'Exam / Track Name', width: 38 },
    { header: 'Resource Deliverable', width: 38 },
    { header: 'Primary Free Sources', width: 42 },
    { header: 'Target Format', width: 18 },
    { header: 'Priority', width: 15 },
    { header: 'Status', width: 15 },
    { header: 'Target Local Folder', width: 36 },
    { header: 'Detailed Scope & Notes', width: 52 },
  ];
  styleHeaderRow(wsJob.getRow(1), COLORS.navy);

  jobChecklist.forEach((j, i) => {
    const rowData = [...j];
    if (jobStatusOverrides[j[0]]) rowData[7] = jobStatusOverrides[j[0]];
    rowData[8] = `downloads/${j[8]}`;
    const row = wsJob.addRow(rowData);
    styleDataRow(row, i % 2 === 1);
    applyPriorityStyle(row.getCell(7), j[6]);
    if (rowData[7] === 'Completed') {
      row.getCell(8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.okFill } };
      row.getCell(8).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.okFont } };
    }
  });
  wsJob.autoFilter = `A1:J${jobEnd}`;
  applyStatusDropdown(wsJob, 'H', 2, jobEnd);

  // ==========================================================================
  // SHEET 5: NU DEPARTMENTS & PROGRAMS MATRIX
  // ==========================================================================
  const wsNuDept = wb.addWorksheet('NU Departments & Programs', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsNuDept.columns = [
    { header: 'NU ID', width: 10 },
    { header: 'Program Level', width: 24 },
    { header: 'Faculty / Stream', width: 26 },
    { header: 'Department / Program Name', width: 42 },
    { header: 'Years / Semesters', width: 18 },
    { header: 'Primary Free Sources (Updated Deep-Dive)', width: 44 },
    { header: 'Priority', width: 15 },
    { header: 'Official Syllabus PDF', width: 16 },
    { header: 'Book List Extracted', width: 16 },
    { header: 'Written Past Qs', width: 16 },
    { header: 'Brief / MCQ Bank', width: 16 },
    { header: 'Free PDF Books', width: 16 },
    { header: 'Notes & Suggestions', width: 16 },
  ];
  styleHeaderRow(wsNuDept.getRow(1), COLORS.teal);

  const nuBooksDoneSet = new Set(['NU-001', 'NU-002', 'NU-003', 'NU-005', 'NU-007', 'NU-011', 'NU-012', 'NU-013', 'NU-014', 'NU-015', 'NU-018', 'NU-019', 'NU-020', 'NU-021', 'NU-022', 'NU-023', 'NU-024', 'NU-025', 'NU-028', 'NU-029', 'NU-030', 'NU-033', 'NU-034', 'NU-035', 'NU-036', 'NU-039', 'NU-040', 'NU-041', 'NU-042', 'NU-044', 'NU-045', 'NU-048', 'NU-049', 'NU-050', 'NU-052', 'NU-053']);
  const hasNuPortals = (w3.zanobd_com?.posts || 0) > 0 && (w3.educationsinbd_com?.posts || 0) > 0;
  const hasNuBookLists = (NU_BOOKLISTS.totalBookEntries || 0) > 5000;
  const hasNuNotes = (w3.courstika_com?.posts || 0) > 0 && (w3.nustudyhub_com?.posts || 0) > 0;
  nuDepartments.forEach((d, i) => {
    const sylStatus = nuSylDone >= 265 ? 'Completed' : 'Not Started';
    const blStatus = hasNuBookLists ? 'Completed' : 'Partial';
    const pqStatus = hasNuPortals ? 'Partial' : 'Not Started';
    const briefStatus = hasNuNotes ? 'Partial' : 'Not Started';
    const bookStatus = nuBooksDoneSet.has(d[0]) ? 'Completed' : 'Partial';
    const notesStatus = hasNuNotes ? 'Partial' : 'Not Started';
    const row = wsNuDept.addRow([...d, sylStatus, blStatus, pqStatus, briefStatus, bookStatus, notesStatus]);
    styleDataRow(row, i % 2 === 1);
    applyPriorityStyle(row.getCell(7), d[6]);
    [8, 9, 12].forEach(colIdx => {
      if (row.getCell(colIdx).value === 'Completed') {
        row.getCell(colIdx).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.okFill } };
        row.getCell(colIdx).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.okFont } };
      }
    });
  });
  wsNuDept.autoFilter = `A1:M${nuDeptEnd}`;
  ['H', 'I', 'J', 'K', 'L', 'M'].forEach(col => applyStatusDropdown(wsNuDept, col, 2, nuDeptEnd));

  // ==========================================================================
  // SHEET 6: NU DIRECT SYLLABUS & BOOKS (278 VERIFIED OFFICIAL LINKS)
  // ==========================================================================
  const wsNuUrls = wb.addWorksheet('NU Direct Syllabus & Books', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsNuUrls.columns = [
    { header: 'File ID', width: 11 },
    { header: 'Program Category', width: 32 },
    { header: 'Faculty / Group', width: 30 },
    { header: 'Official Document Title', width: 58 },
    { header: 'File Type', width: 11 },
    { header: 'Direct Download URL', width: 54 },
    { header: 'Source NU Page', width: 38 },
    { header: 'Download Status', width: 15 },
    { header: 'Local Saved Path', width: 36 },
  ];
  styleHeaderRow(wsNuUrls.getRow(1), COLORS.navy);

  nuFiles.forEach((f, i) => {
    const ext = (f.href.match(/\.([a-z0-9]+)$/i)?.[1] || 'PDF').toUpperCase();
    const id = `NUF-${String(i + 1).padStart(3, '0')}`;
    const mf = nuManifest[f.href];
    const dlStatus = mf ? mf.status : 'Not Started';
    const localPath = mf && mf.localPath ? mf.localPath : '';
    const row = wsNuUrls.addRow([id, f.prog, f.fac, f.title, ext, f.href, f.src, dlStatus, localPath]);
    styleDataRow(row, i % 2 === 1);
    row.getCell(5).alignment = { horizontal: 'center', vertical: 'top' };
    row.getCell(6).value = { text: f.href, hyperlink: f.href };
    row.getCell(6).font = { name: 'Calibri', size: 10, color: { argb: COLORS.linkBlue }, underline: true };
    row.getCell(7).value = { text: f.src, hyperlink: f.src };
    row.getCell(7).font = { name: 'Calibri', size: 10, color: { argb: COLORS.linkBlue }, underline: true };
    if (dlStatus === 'Completed') {
      row.getCell(8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.okFill } };
      row.getCell(8).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.okFont } };
    }
  });
  wsNuUrls.autoFilter = `A1:I${nuUrlEnd}`;
  applyStatusDropdown(wsNuUrls, 'H', 2, nuUrlEnd);

  // ==========================================================================
  // SHEET 7: SEARCH DORKS & DRIVE QUERIES (25 QUERIES)
  // ==========================================================================
  const wsDork = wb.addWorksheet('Search Dorks & Drive Queries', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsDork.columns = [
    { header: 'Query ID', width: 11 },
    { header: 'Preparation Type', width: 24 },
    { header: 'Discovery Target', width: 30 },
    { header: 'Exact Search Query / Dork', width: 66 },
    { header: 'Purpose & Usage Notes', width: 48 },
    { header: 'Run Status', width: 15 },
  ];
  styleHeaderRow(wsDork.getRow(1), COLORS.slate);

  searchDorks.forEach((d, i) => {
    const row = wsDork.addRow([...d, 'Not Started']);
    styleDataRow(row, i % 2 === 1);
    row.getCell(4).font = { name: 'Consolas', size: 9.5, color: { argb: 'FF1E3A8A' } };
  });
  wsDork.autoFilter = `A1:F${dorkEnd}`;
  applyStatusDropdown(wsDork, 'F', 2, dorkEnd);

  // ==========================================================================
  // SHEET 8: YOUTUBE, APPS & STUDY COMMUNITIES (21 CURATED ECOSYSTEM RESOURCES)
  // ==========================================================================
  const wsEco = wb.addWorksheet('YouTube, Apps & Communities', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsEco.columns = [
    { header: 'Eco ID', width: 10 },
    { header: 'Channel Type', width: 18 },
    { header: 'Preparation Type', width: 24 },
    { header: 'Channel / App / Community Name', width: 36 },
    { header: 'Direct Search / Store Link', width: 46 },
    { header: 'Format / Access', width: 22 },
    { header: 'Key Value & Content Covered', width: 54 },
    { header: 'Review Status', width: 15 },
  ];
  styleHeaderRow(wsEco.getRow(1), COLORS.indigo);

  mediaEcosystem.forEach((e, i) => {
    const row = wsEco.addRow([...e, 'Not Started']);
    styleDataRow(row, i % 2 === 1);
    row.getCell(5).value = { text: e[4], hyperlink: e[4] };
    row.getCell(5).font = { name: 'Calibri', size: 10, color: { argb: COLORS.linkBlue }, underline: true };
  });
  wsEco.autoFilter = `A1:H${ecoEnd}`;
  applyStatusDropdown(wsEco, 'H', 2, ecoEnd);

  // ==========================================================================
  // SHEET 9: DOWNLOADED OFFICIAL GOVT, NBR, BANKING & BOU PDFs (LIVE MANIFEST)
  // ==========================================================================
  const wsOffPdf = wb.addWorksheet('Downloaded Official PDFs', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsOffPdf.columns = [
    { header: 'PDF ID', width: 11 },
    { header: 'Portal Group', width: 22 },
    { header: 'Source ID', width: 11 },
    { header: 'Document Title', width: 52 },
    { header: 'Size (MB)', width: 12 },
    { header: 'Direct Download URL', width: 50 },
    { header: 'Status', width: 14 },
    { header: 'Local Saved Path', width: 50 },
  ];
  styleHeaderRow(wsOffPdf.getRow(1), COLORS.teal);

  officialPdfRows.forEach((p, i) => {
    const pid = `PDF-${String(i + 1).padStart(3, '0')}`;
    const sizeMb = p.bytes ? Number((p.bytes / 1048576).toFixed(2)) : 0;
    const row = wsOffPdf.addRow([pid, p.key || '', p.sourceId || '', p.title || '', sizeMb, p.href, p.status || 'Not Started', p.localPath || '']);
    styleDataRow(row, i % 2 === 1);
    row.getCell(5).alignment = { horizontal: 'center', vertical: 'top' };
    row.getCell(5).numFmt = '0.00';
    row.getCell(6).value = { text: p.href, hyperlink: p.href };
    row.getCell(6).font = { name: 'Calibri', size: 10, color: { argb: COLORS.linkBlue }, underline: true };
    if (p.status === 'Completed') {
      row.getCell(7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.okFill } };
      row.getCell(7).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.okFont } };
    }
  });
  wsOffPdf.autoFilter = `A1:H${offPdfEnd}`;
  applyStatusDropdown(wsOffPdf, 'G', 2, offPdfEnd);

  // ==========================================================================
  // SHEET 10: COLLECTED PORTALS, BOOKS & LAWS (WAVE 2 + WAVE 3 LIVE RESULTS)
  // ==========================================================================
  const wsPortals = wb.addWorksheet('Collected Portals & Books', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsPortals.columns = [
    { header: 'Batch ID', width: 11 },
    { header: 'Portal / Collection Name', width: 32 },
    { header: 'Source ID', width: 11 },
    { header: 'Source URL / Origin', width: 36 },
    { header: 'Posts / Files', width: 13 },
    { header: 'PDFs Downloaded', width: 16 },
    { header: 'Drive Links Indexed', width: 18 },
    { header: 'Size (MB)', width: 12 },
    { header: 'Status', width: 14 },
    { header: 'Local Folder Path', width: 52 },
  ];
  styleHeaderRow(wsPortals.getRow(1), COLORS.indigo);

  portalSummaryRows.forEach((pr, i) => {
    const mb = pr[7] ? Number((pr[7] / 1048576).toFixed(2)) : 0;
    const row = wsPortals.addRow([pr[0], pr[1], pr[2], pr[3], pr[4], pr[5], pr[6], mb, pr[8], pr[9]]);
    styleDataRow(row, i % 2 === 1);
    [5, 6, 7, 8].forEach(c => { row.getCell(c).alignment = { horizontal: 'center', vertical: 'top' }; });
    row.getCell(8).numFmt = '0.00';
    if (String(pr[3]).startsWith('http')) {
      row.getCell(4).value = { text: pr[3], hyperlink: pr[3] };
      row.getCell(4).font = { name: 'Calibri', size: 10, color: { argb: COLORS.linkBlue }, underline: true };
    }
    if (pr[8] === 'Completed') {
      row.getCell(9).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.okFill } };
      row.getCell(9).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.okFont } };
    }
  });
  wsPortals.autoFilter = `A1:J${portalEnd}`;
  applyStatusDropdown(wsPortals, 'I', 2, portalEnd);

  // ==========================================================================
  // SHEET 11: NU BOOKS & WRITERS CATALOG (EXTRACTED SYLLABI + DOWNLOADED BOOKS)
  // ==========================================================================
  const wsNuBooks = wb.addWorksheet('NU Books & Writers Catalog', { views: [{ state: 'frozen', ySplit: 1 }] });
  wsNuBooks.columns = [
    { header: 'Record Type', width: 24 },
    { header: 'Faculty / Department / Group', width: 38 },
    { header: 'Book / Syllabus File Title', width: 52 },
    { header: 'Source Repository', width: 22 },
    { header: 'Entries / Books', width: 15 },
    { header: 'Size (MB)', width: 12 },
    { header: 'Local Saved Path', width: 56 },
  ];
  styleHeaderRow(wsNuBooks.getRow(1), COLORS.teal);

  nuBookRows.forEach((nr, i) => {
    const mb = nr[5] ? Number((nr[5] / 1048576).toFixed(2)) : 0;
    const row = wsNuBooks.addRow([nr[0], nr[1], nr[2], nr[3], nr[4], mb, nr[6]]);
    styleDataRow(row, i % 2 === 1);
    row.getCell(5).alignment = { horizontal: 'center', vertical: 'top' };
    row.getCell(6).alignment = { horizontal: 'center', vertical: 'top' };
    row.getCell(6).numFmt = '0.00';
  });
  wsNuBooks.autoFilter = `A1:G${nuBookEnd}`;

  await wb.xlsx.writeFile(OUT_XLSX);
  console.log(`SUCCESS: Wrote expanded ${OUT_XLSX}`);
  console.log(`v3.1 Counts -> MasterSources: ${masterSources.length}, Websites: ${groupedByWebsite.length}, NUDepts: ${nuDepartments.length}, NUDirectFiles: ${nuFiles.length}, OfficialPDFs: ${officialPdfRows.length}, CollectedPortalsBooks: ${portalSummaryRows.length}, NUBooksCatalogRows: ${nuBookRows.length} (${NU_BOOKLISTS.totalBookEntries} prescribed writer entries)`);
}

buildWorkbook().catch(err => { console.error(err); process.exit(1); });
