#!/usr/bin/env node
/**
 * Campus365 UK MRCOG Complete Official Journey Guide, Coaching Directory
 * & Structured OB/GYN Practice MCQ/Flashcard Bank Extractor
 *
 * Produces inside downloads/16_Medical_Exams_National_International/02_United_Kingdom_Royal_Colleges_And_GMC/04_MRCOG_DRCOG/:
 *   1. 00_Official_Journey_Regulations_And_Curriculum/MRCOG_COMPLETE_JOURNEY_AND_ROADMAP.md
 *   2. 05_International_Coaching_Centers_And_Open_Guides/MRCOG_COACHING_BOOKS_AND_RESOURCES_DIRECTORY.md
 *   3. 06_Practice_MCQ_And_Flashcard_Bank/MRCOG_OBGYN_Practice_MCQs_From_MedQA.json
 *   4. 06_Practice_MCQ_And_Flashcard_Bank/MRCOG_OBGYN_Flashcards_From_MedicalMeadow.json
 *   5. Copies GitHub-safe guide to docs/UK_MRCOG_COMPLETE_GUIDE.md
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE_DIR = path.join(ROOT, 'downloads', '16_Medical_Exams_National_International');
const MRCOG_DIR = path.join(BASE_DIR, '02_United_Kingdom_Royal_Colleges_And_GMC', '04_MRCOG_DRCOG');
const DIR_00 = path.join(MRCOG_DIR, '00_Official_Journey_Regulations_And_Curriculum');
const DIR_05 = path.join(MRCOG_DIR, '05_International_Coaching_Centers_And_Open_Guides');
const DIR_06 = path.join(MRCOG_DIR, '06_Practice_MCQ_And_Flashcard_Bank');

[DIR_00, DIR_05, DIR_06, path.join(ROOT, 'docs')].forEach(d => fs.mkdirSync(d, { recursive: true }));

// 1. Complete Official MRCOG Journey, Parts, Processes, Syllabus & Post-MRCOG UK Pathway
const MRCOG_JOURNEY_MD = `# UK MRCOG — Complete Official Journey, Parts (1, 2, 3), Processes, Syllabus, Guidelines & UK NHS Pathways

> **Governing Royal College:** Royal College of Obstetricians and Gynaecologists (RCOG), London, UK  
> **Official Portal:** https://www.rcog.org.uk/careers-and-training/exams/  
> **Qualification Awarded:** **MRCOG** (Member of the Royal College of Obstetricians and Gynaecologists) — globally recognized specialist qualification and accepted by the **UK General Medical Council (GMC)** as an approved postgraduate qualification for full UK medical registration (exempting candidates from PLAB/UKMLA when paired with OET Grade B / IELTS 7.5!).

---

## 1. End-to-End MRCOG Journey & Official Step-by-Step Process

\`\`\`text
[1] Primary Medical Qualification (MBBS / MD listed in WDOMS)
       ↓
[2] Create RCOG Online Account & Submit Expression of Interest (EOI)
       ↓
[3] MRCOG Part 1 (Basic & Applied Sciences — 200 SBAs via Pearson VUE)
       • Valid for 7 years | Max 6 attempts | Held Jan & Jul globally (incl. Dhaka, Bangladesh)
       ↓
[4] Assessment of Training (AoT) — Verify 4 Years Clinical Experience (incl. ≥ 2 Years O&G)
       ↓
[5] MRCOG Part 2 (Written Clinical O&G — 100 SBAs [40%] + 100 EMQs [60%] via Pearson VUE)
       • Valid for 7 years | Max 6 attempts | Held Jan & Jul globally
       ↓
[6] MRCOG Part 3 (Clinical Assessment OSCE — 14 Tasks × 12 min, 5 Domains)
       • Max 4 attempts | Held May & Nov (UK & selected international centres)
       ↓
[7] Admission Ceremony → Full MRCOG Membership Awarded!
       ↓
[8] Post-MRCOG UK NHS Career Pathways:
       ├── Option A: GMC Full Registration via MRCOG + OET Medicine (Grade B) / IELTS (7.5 overall, 7.0 each)
       ├── Option B: RCOG MTI (Medical Training Initiative) — 2-Year UK NHS Clinical Fellow Post (open after Part 1/2/3)
       ├── Option C: UK Specialty Training (ST3–ST7 O&G) leading to CCT
       └── Option D: GMC Portfolio Pathway (formerly CESR) directly to UK Consultant Specialist Register
\`\`\`

### Official Eligibility, Attempt Limits, Validity & Application Rules
| Rule / Milestone | Official RCOG Requirement |
|---|---|
| **Entry Eligibility (Part 1)** | Registered medical practitioner with a Primary Medical Qualification (PMQ, e.g., Bangladesh MBBS) listed in the World Directory of Medical Schools (WDOMS). No minimum O&G training required to sit Part 1. |
| **Eligibility for Part 2** | Must pass Part 1 (within 7 years) AND submit **Assessment of Training (AoT)** proving **4 years post-graduation clinical experience**, including at least **2 years in Obstetrics & Gynaecology** (at least 1 year in the last 4 years). |
| **Eligibility for Part 3** | Must pass Part 2 (within 7 years). No further training form required beyond approved Part 2 AoT. |
| **Maximum Attempts** | **Part 1:** 6 attempts · **Part 2:** 6 attempts · **Part 3:** 4 attempts. |
| **Validity Period** | Pass in Part 1 remains valid for **7 years** to pass Part 2; pass in Part 2 remains valid for **7 years** to pass Part 3. |
| **Exam Delivery & Centres** | **Part 1 & Part 2:** Computer-based testing (CBT) globally at **Pearson VUE** test centres (including Dhaka, UK, Middle East, India, Pakistan, Malaysia, Australia, etc.). **Part 3:** In-person clinical OSCE in London/UK & selected international hubs (India, UAE, Egypt, Singapore, Hong Kong, Malaysia, Pakistan). |
| **Exam Diet Calendar** | **Part 1 & Part 2:** Twice yearly (**January & July**). **Part 3:** Twice yearly (**May & November**). |
| **Booking Process** | 1) Register on RCOG portal → 2) Submit **Expression of Interest (EOI)** before deadline → 3) Receive booking token → 4) Book slot & pay via Pearson VUE / RCOG. |
| **Standard Setting** | Criterion-referenced **Angoff method** (no fixed quota; pass mark adjusted to exam difficulty, typically ~62–68% for Part 1 & ~65–72% for Part 2). |

---

## 2. MRCOG Part 1 — Basic & Applied Sciences (Complete Syllabus & Strategy)

### Exam Format
- **2 Papers on the same day** (2.5 hours each, 1-hour break)
- **Total Questions:** **200 Single Best Answer (SBA)** MCQs (100 in Paper 1 + 100 in Paper 2), 5 options (A–E), **no negative marking**.

### Exact 4 Domains & 15 Official RCOG Part 1 Syllabus Modules
| Domain | Syllabus Modules | High-Yield Focus Areas |
|---|---|---|
| **Domain 1: Understanding Cells** | 1. Cell & Molecular Biology<br>2. Biochemistry<br>3. Genetics<br>4. Immunology | Cell cycle, DNA/RNA, PCR, Karyotyping, Trisomies, Mendelian & X-linked inheritance, Prenatal screening/NIPT, Hypersensitivity, Rh isoimmunization, HLA & pregnancy immunology |
| **Domain 2: Understanding Structure & Function** | 5. Anatomy<br>6. Embryology<br>7. Physiology<br>8. Endocrinology | **Pelvis, perineum, pelvic floor, ureter course, blood/nerve supply of uterus/ovary/vulva**, Müllerian/Wolffian duct development, Maternal physiological adaptations in pregnancy (CVS, renal, haem, resp), HPO axis, menstrual cycle, thyroid/adrenal/prolactin/placental hormones |
| **Domain 3: Understanding Disease & Therapy** | 9. Pathology<br>10. Microbiology<br>11. Pharmacology<br>12. Biophysics | Inflammation, neoplasia, cervical/endometrial/ovarian pathology, TORCH infections, GBS, HIV/Hep B, STIs, Antibiotics/teratogens in pregnancy, Uterotonics, Tocolytics, Antihypertensives, Contraceptive pharmacology, Ultrasound Doppler physics, Electrosurgery (diathermy), Radiation/MRI |
| **Domain 4: Clinical & Scientific Application** | 13. Epidemiology & Statistics<br>14. Data Interpretation<br>15. Basic Clinical Management | Study designs, Sensitivity/Specificity/PPV/NPV, Likelihood ratios, NNT, Odds Ratio, Forest plots, p-values, Parametric vs Non-parametric tests, Basic CTG/ABG/Lab interpretation |

---

## 3. MRCOG Part 2 — Written Clinical Knowledge (Complete Syllabus & Mandatory Guidelines)

### Exam Format
- **2 Papers on the same day** (3 hours each)
- Each paper has **50 SBAs (40% of total marks)** + **50 EMQs — Extended Matching Questions (60% of total marks)** = **200 questions total**, no negative marking.

### Exact 14 Core Clinical Modules (RCOG Core Curriculum 2024)
1. Clinical Skills (History, Examination, Consent, Safeguarding)
2. Teaching, Appraisal & Assessment
3. Information Technology, Clinical Governance & Research (Audit, Risk Management, Duty of Candour, Root Cause Analysis)
4. Core Surgical Skills (Laparoscopy, Hysteroscopy, Sutures, Electrosurgery, Safe Entry — GTG 49)
5. Postoperative Care (VTE prophylaxis, Sepsis, Bowel/Bladder/Ureteric injury, ERAS)
6. **Antenatal Care** (NICE NG201, Screening, SGA/FGR GTG 31, Reduced fetal movements GTG 57, Twin/Triplet NICE NG137, RhD prophylaxis)
7. **Maternal Medicine** (NICE NG133 Hypertension, NG3 Diabetes, Cardiac/Epilepsy GTG 68/VTE GTG 37a & 37b/Sepsis GTG 64a & 64b/Obstetric Cholestasis GTG 43/Sickle Cell GTG 61/Thalassaemia/Thyroid)
8. **Management of Labour** (NICE NG235 Intrapartum Care, NG229 Fetal Monitoring, NG207 Induction, NG25 Preterm Labour, VBAC GTG 45, Breech GTG 20a/20b)
9. **Management of Delivery** (Operative Vaginal Birth GTG 26, Caesarean Birth NICE NG192, Shoulder Dystocia GTG 42, Cord Prolapse GTG 50, Obstetric Anal Sphincter Injuries GTG 29)
10. **Postpartum Problems** (PPH GTG 52, Postnatal Care NICE NG194, Puerperal Sepsis GTG 64b, Perinatal Mental Health NICE CG192, Maternal Collapse GTG 56)
11. **Gynaecological Problems** (HMB NICE NG88, Endometriosis NICE NG73, PCOS GTG 33, PMS GTG 48, Chronic Pelvic Pain GTG 41, Menopause NICE NG23, Ovarian Cysts in Premenopausal GTG 62 & Postmenopausal GTG 34, Vulval Skin Disorders GTG 58)
12. **Subfertility** (NICE CG156, OHSS GTG 5, Ovulation induction, Tubal/Male factor, Assisted reproduction, HFEA regulations)
13. **Sexual & Reproductive Health** (FSRH UKMEC, Combined/Progestogen/IUC/Emergency Contraception, BASHH STI Guidelines, NICE NG140 Abortion Care)
14. **Early Pregnancy Care, Gynaecological Oncology & Urogynaecology** (NICE NG126 Ectopic/Miscarriage, GTG 21 Ectopic, GTG 17 Recurrent Miscarriage, GTG 38 GTD, GTG 69 Hyperemesis; Cervical/Endometrial/Ovarian/Vulval Cancer NICE CG122 + BGCS; Urogynaecology NICE NG123 & NG210)

### Mandatory Official Guideline Libraries (Downloaded Locally in \`02_Part_2_Written_SBA_EMQ/\`)
- **RCOG Green-top Guidelines (GTGs)** — Primary exam source!
- **NICE Clinical Guidelines (UK NHS)** — 22 core O&G guidelines downloaded directly as official PDFs!
- **RCOG Scientific Impact Papers (SIPs)** & **Good Practice Papers**
- **FSRH / CoSRH Clinical Guidelines & UKMEC** (Contraception)
- **BASHH Guidelines** (UK Sexually Transmitted Infections)
- **MBRRACE-UK Reports** (Saving Lives, Improving Mothers' Care — tested every single diet!)
- **TOG (The Obstetrician & Gynaecologist)** — RCOG quarterly review journal (especially last 3–5 years!)

---

## 4. MRCOG Part 3 — Clinical Assessment (OSCE)

### Exam Format
- **14 Tasks/Stations** arranged in **2 circuits** (7 tasks per circuit), **12 minutes per task** (**2 minutes reading time** + **10 minutes interaction**).
- **2 Task Formats:**
  - **Simulated Patient / Colleague Tasks (~7 stations):** Role-play with trained actors (taking focused history, breaking bad news, consenting, counselling, teaching a junior/medical student, managing an angry patient/colleague, clinical governance debrief).
  - **Structured Discussion Tasks (~7 stations):** Direct viva/structured discussion with examiner (prioritization, emergency management, interpreting CTG/USG/histology, surgical planning, audit/research).
- **Every station is mapped to one of the 14 Core Curriculum Modules.**

### Exact 5 Assessment Domains Graded on Every Station
1. **Patient Safety** (Safe prescribing, red flags, escalation, safeguarding, VTE/sepsis/allergy checks, avoiding harm)
2. **Communicating with Patients & Families** (Empathy, jargon-free lay language aligned with **RCOG Patient Information Leaflets**, shared decision-making, checking understanding)
3. **Communicating with Colleagues** (SBAR handover, multidisciplinary teamwork, teaching, constructive feedback, non-confrontational escalation)
4. **Information Gathering** (Structured, focused history, risk factor screening, systematic review of investigations)
5. **Applied Clinical Knowledge** (Evidence-based UK RCOG/NICE/FSRH/BASHH guidelines applied practically to the patient scenario)

---

## 5. DRCOG (Diploma of RCOG) & UK Subspecialty Training
- **DRCOG:** Designed for General Practitioners (GPs) and Foundation/Core trainees — 1 Written Paper (3 hours: 50 SBAs + 46 EMQs, Pearson VUE).
- **RCOG Subspecialties (Post-MRCOG ST6–ST7):**
  1. Maternal & Fetal Medicine (MFM)
  2. Gynaecological Oncology
  3. Reproductive Medicine
  4. Urogynaecology
  5. Sexual & Reproductive Healthcare (CSRHR / FSRH)
`;

const MRCOG_COACHING_MD = `# International MRCOG Coaching Centers, Practice Books, Q-Banks & Free Study Resources Directory

> Transparent catalog of official RCOG learning portals, top international MRCOG coaching academies, standard Part 1/2/3 practice books, and 100% free open-access O&G study libraries. *(Paid commercial platforms are cataloged cleanly for official reference — never pirated.)*

---

## 1. Official RCOG & UK Free Clinical Learning Platforms
| Platform | Target Part | Cost / Access | What It Offers | Official URL |
|---|---|---|---|---|
| **StratOG (Official RCOG eLearning)** | Part 1, 2, 3 | Official RCOG (Free modules + Paid) | Official RCOG tutorials, SBA/EMQ banks, curriculum-mapped eLearning | https://stratog.rcog.org.uk/ |
| **RCOG Green-top Guidelines & SIPs** | Part 2 & 3 | **100% Free Official PDFs** | Core clinical standards directly tested in Part 2 & 3 (downloaded locally!) | https://www.rcog.org.uk/guidance/ |
| **RCOG Patient Information Leaflets** | Part 3 OSCE | **100% Free Official** | Exact lay-language phrasing for Part 3 Patient Communication stations! | https://www.rcog.org.uk/for-the-public/browse-our-patient-information/ |
| **NICE O&G Clinical Guidelines** | Part 2 & 3 | **100% Free Official PDFs** | 22 core UK NHS guidelines (downloaded locally!) | https://www.nice.org.uk/guidance |
| **FSRH / CoSRH Guidelines & UKMEC** | Part 2 & 3 | **100% Free Official PDFs** | Mandatory UK contraception & sexual health standards | https://www.fsrh.org/standards-and-guidance/ |
| **BASHH STI Guidelines** | Part 2 & 3 | **100% Free Official PDFs** | UK Sexually Transmitted Infections management guidelines | https://www.bashh.org/guidelines |
| **MBRRACE-UK Maternal Reports** | Part 2 & 3 | **100% Free Official PDFs** | UK maternal & perinatal mortality confidential enquiries | https://www.npeu.ox.ac.uk/mbrrace-uk/ |
| **GLOWM (Global Library of Women's Medicine)** | Part 1, 2, 3 | **100% Free Peer-Reviewed Textbook** | 400+ comprehensive peer-reviewed OB/GYN chapters & surgical videos | https://www.glowm.com/ |
| **WHO IMPAC / Managing Complications** | Part 2, 3, FCPS | **100% Free Official PDF** | Downloaded locally in \`11_Open_Clinical_Guidelines_And_MCQ_Datasets/\` | https://iris.who.int/ |

---

## 2. Top International MRCOG Coaching Centers & Question Banks
| Coaching Center / Q-Bank | Parts Covered | Country / Global Reach | Core Offerings & Strengths | Official Website |
|---|---|---|---|---|
| **BeMRCOG** | Part 1, Part 2, Part 3 | UK / Global | Live courses, structured Part 1–3 revision plans, mock circuits & study groups | https://bemrcog.com/ |
| **StudyMRCOG (StudyMEDIC)** | Part 1, Part 2, Part 3 | Global / India / Middle East / UK | Structured long/crash courses, mentor-led Part 3 OSCE role-play circuits & library | https://studymrcog.com/ |
| **PassMRCOG** | Part 1, Part 2, Part 3 | UK / Global | High-yield online SBA/EMQ question bank & guideline summaries | https://passmrcog.com/ |
| **MedExam Expert** | Part 1, Part 2, Part 3 | Global / Pakistan / Middle East / BD | Comprehensive Part 1–3 mentor courses, mock exams & active recall workshops | https://medexamexpert.com/ |
| **Pastest MRCOG** | Part 1 & Part 2 | UK (Legacy Leader) | Large peer-reviewed SBA & EMQ Q-bank + past-theme explanations | https://www.pastest.com/ |
| **BMJ OnExamination MRCOG** | Part 1 & Part 2 | UK (BMJ Group) | High-difficulty SBA/EMQ bank + timed mock exams | https://www.onexamination.com/ |
| **e-MRCOG / ReviseMRCOG** | Part 1, Part 2, Part 3 | UK | Guideline-mapped Q-banks & Part 3 circuit practice | https://www.rcog.org.uk/ |
| **MRCOG Courses (UK NHS Trusts / London / Oxford / Birmingham)** | Part 2 & Part 3 | UK | Consultant-led face-to-face & virtual Part 3 OSCE mock circuits with RCOG examiners | https://www.rcog.org.uk/careers-and-training/events-and-courses/ |
| **TeachMeObGyn** | Part 1 & Part 2 | UK (**Free Open Articles**) | Illustrated concise OB/GYN review articles & exam pearls | https://teachmeobgyn.com/ |
| **Zero to Finals — OB/GYN** | Part 1 & Foundation | UK (**Free Open Notes + YouTube**) | Crystal-clear UK NICE-aligned OB/GYN summaries | https://zerotofinals.com/obgyn/ |
| **Geeky Medics — O&G OSCE** | Part 3 OSCE | UK (**Free/Freemium**) | Step-by-step UK clinical communication & O&G OSCE station checklists | https://geekymedics.com/ |
| **GENESIS / Synapse / MediVerse (Bangladesh MRCOG Batches)** | Part 1 & Part 2 | Bangladesh | Local Dhaka mentor batches tailored for Bangladeshi MBBS/FCPS candidates sitting MRCOG | https://www.genesisedu.info/ |

---

## 3. Recommended Standard Textbooks & Practice Books (Part-by-Part Reference List)

### MRCOG Part 1 Books
1. **Oxford Revision Notes for MRCOG Part 1** — Justin Konje / Aris Papageorghiou (Gold standard core syllabus text!)
2. **Basic Sciences for Obstetrics and Gynaecology** — Tim Chard & Richard Lilford / Phillip Bennett (Cambridge)
3. **SBA Questions for the Part 1 MRCOG** — Andrew Sizer (Cambridge University Press — Official RCOG series!)
4. **Get Through MRCOG Part 1: MCQs & SBAs** — Rekha Wuntakal / Tony Hollingworth
5. **Essential Revision Notes for MRCOG Part 1** — Pastest
6. **Core Clinical Cases / Last's or Snell's Pelvic Anatomy** (focused pelvic floor & neurovascular anatomy)

### MRCOG Part 2 Books
1. **RCOG Green-top Guidelines + NICE O&G Guidelines + TOG (Last 5 Years)** *(Mandatory Primary Bible!)*
2. **Dewhurst's Textbook of Obstetrics & Gynaecology** — Keith Edmonds (Core Reference)
3. **Obstetrics & Gynaecology: An Evidence-Based Text for MRCOG** — David Luesley & Philip Baker
4. **SBA & EMQ Questions for the MRCOG Part 2** — Official Cambridge / RCOG Press series (Justin Konje, Andrew Sizer, Rekha Wuntakal)
5. **MRCOG Part 2: 500 SBAs and EMQs** — Andrew Sizer / PassMRCOG

### MRCOG Part 3 OSCE Books
1. **Mastering the MRCOG Part 3** — Richa Saxena / Justin Konje / Cambridge Official RCOG Guide
2. **Pass the MRCOG Part 3 OSCE** — Official Station Scenarios & 5-Domain Marking Guides
3. **RCOG Patient Information Leaflets + Consent Advice** *(Essential for exact UK lay communication!)*
`;

fs.writeFileSync(path.join(DIR_00, 'MRCOG_COMPLETE_JOURNEY_AND_ROADMAP.md'), MRCOG_JOURNEY_MD, 'utf8');
fs.writeFileSync(path.join(DIR_05, 'MRCOG_COACHING_BOOKS_AND_RESOURCES_DIRECTORY.md'), MRCOG_COACHING_MD, 'utf8');
fs.writeFileSync(path.join(ROOT, 'docs', 'UK_MRCOG_COMPLETE_GUIDE.md'), MRCOG_JOURNEY_MD + '\n\n---\n\n' + MRCOG_COACHING_MD, 'utf8');

// 2. Extract Structured OB/GYN Practice MCQs & Flashcards from Downloaded Open Medical Datasets!
const OBGYN_RX = /\b(pregnan\w*|obstetric\w*|gynaecolog\w*|gynecolog\w*|uterus|uterine|ovary|ovarian|cervix|cervical|placenta\w*|fetus|fetal|foetal|preeclampsia|pre-eclampsia|eclampsia|gestational|trimester|labor|labour|caesarean|cesarean|postpartum|puerper\w*|menstrua\w*|amenorrhea|amenorrhoea|endometriosis|fibroid|leiomyoma|ectopic|miscarriage|abortion|contracept\w*|menopause|pelvic\s+floor|prolapse|infertility|pcos|polycystic\s+ovar|ctg|cardiotocograph|breech|oxytocin|magnesium\s+sulfate|vulva\w*|vagina\w*|hysterectomy|pap\s+smear|colposcopy|molar\s+pregnancy|choriocarcinoma|apgar|bishop\s+score|loch\w*|amniotic|oligohydramnios|polyhydramnios|chorioamnionitis)\b/i;

// Extract from MedQA-USMLE JSONL (train + test)
const medqaDir = path.join(BASE_DIR, '11_Open_Clinical_Guidelines_And_MCQ_Datasets', '01_MedQA_USMLE_11451_MCQs', 'All_Steps_1_2_3', 'All_Specialties_General');
const obgynMcqs = [];
for (const fname of ['MedQA_USMLE_train_10178_MCQs.jsonl', 'MedQA_USMLE_test_1273_MCQs.jsonl']) {
  const fpath = path.join(medqaDir, fname);
  if (!fs.existsSync(fpath)) continue;
  const lines = fs.readFileSync(fpath, 'utf8').split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    try {
      const obj = JSON.parse(line);
      const q = obj.question || '';
      const opts = obj.options || {};
      const blob = `${q} ${Object.values(opts).join(' ')}`;
      if (OBGYN_RX.test(blob)) {
        obgynMcqs.push({
          source: fname.includes('train') ? 'MedQA-USMLE-Train' : 'MedQA-USMLE-Test',
          question: q,
          options: opts,
          answer_idx: obj.answer_idx || null,
          answer: obj.answer || null,
          meta_info: obj.meta_info || 'USMLE'
        });
      }
    } catch {}
  }
}

// Extract from Medical Meadow Flashcards (33,955 flashcards JSON)
const flashDir = path.join(BASE_DIR, '11_Open_Clinical_Guidelines_And_MCQ_Datasets', 'Medical_Meadow_33955_Flashcards', 'Open_MCQ_And_Flashcard_Database', 'All_Specialties_General');
const obgynFlashcards = [];
if (fs.existsSync(flashDir)) {
  for (const fname of fs.readdirSync(flashDir).filter(f => f.endsWith('.json'))) {
    try {
      const arr = JSON.parse(fs.readFileSync(path.join(flashDir, fname), 'utf8'));
      if (Array.isArray(arr)) {
        for (const it of arr) {
          const inp = it.input || it.question || '';
          const out = it.output || it.answer || '';
          if (OBGYN_RX.test(`${inp} ${out}`)) {
            obgynFlashcards.push({ prompt: inp, answer: out, source: 'Medical_Meadow_Flashcards' });
          }
        }
      }
    } catch {}
  }
}

fs.writeFileSync(path.join(DIR_06, 'MRCOG_OBGYN_Practice_MCQs_From_MedQA.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  count: obgynMcqs.length,
  description: 'Open-source clinical OB/GYN SBA MCQs extracted from MedQA-USMLE for MRCOG Part 1/2, FCPS OB/GYN & MBBS Phase 4 practice',
  items: obgynMcqs
}, null, 2));

fs.writeFileSync(path.join(DIR_06, 'MRCOG_OBGYN_Flashcards_From_MedicalMeadow.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  count: obgynFlashcards.length,
  description: 'Open-source OB/GYN active-recall flashcards extracted from Medical Meadow (33,955 cards) for MRCOG Part 1/2/3 & MBBS Phase 4',
  items: obgynFlashcards
}, null, 2));

console.log('=== MRCOG COMPLETE JOURNEY GUIDE & OB/GYN PRACTICE BANK BUILT ===');
console.log(JSON.stringify({
  obgynMcqsExtracted: obgynMcqs.length,
  obgynFlashcardsExtracted: obgynFlashcards.length,
  journeyGuide: path.join(DIR_00, 'MRCOG_COMPLETE_JOURNEY_AND_ROADMAP.md'),
  coachingGuide: path.join(DIR_05, 'MRCOG_COACHING_BOOKS_AND_RESOURCES_DIRECTORY.md'),
  docsCopy: path.join(ROOT, 'docs', 'UK_MRCOG_COMPLETE_GUIDE.md')
}, null, 2));
