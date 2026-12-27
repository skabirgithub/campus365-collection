# Session 15 — Bangladesh MBBS (Phase I–IV Complete Program), WHO Clinical Handbooks, RCOG/RCPath & 250,000+ Open Medical MCQs/Flashcards

- **Date:** 2026-12-27
- **Phase / Wave:** Phase 3 — Wave 13 (Bangladesh MBBS Program + Deep Global Medical Expansion)
- **Status:** Completed

## User Requests
- Expand the medical exams collection deeply with books, PDFs, notes, sheets, previous-year questions (2015–2026), official & coaching materials, video lecture indexes, databases & JSONs organized part-by-part.
- Add the missing **Bangladesh MBBS Program** (BMDC Curriculum 2021 — Phase I to Phase IV + Internship) with every subject's books, notes, item lists, card lists, practicals/OSPE/OSCE checklists, prof guidelines, and video lectures.

## Actions Taken & Findings

### 1. Bangladesh MBBS (Phase I–IV) Official Portal Harvest (`scripts/crawl_mbbs_and_global_medical_deep.js`, `scripts/download_mbbs_books_and_datasets.js`)
- Crawled **DGME Official** (`dgme.gov.bd`), **Dhaka Medical College (DMC)**, **AFMC Dhaka**, **Dhaka National Medical College (DNMC)**, **Bangladesh Medical College (BMC)**, **Jessore Medical College (JMC)**, **Enam Medical College (EMC)**, **Popular Medical College (PMC)**, **Mymensingh Medical College (MMC)**, **Doctors Gang**, and **Samad MBBS**.
- Downloaded and strictly organized **`115+` official Bangladesh MBBS PDFs** + **`17` BOU Medical Theory & Practical Textbooks** (Anatomy, Physiology, Nutrition, Pharmacology, Community Health, Medical-Surgical, Psychiatry, Maternal & Child Health — both theory & practical manuals!) directly under `downloads/16_Medical_Exams_National_International/00_Bangladesh_MBBS_Program_Phase_1_to_4/<Phase>/<Subject>/`.
- Generated complete **BMDC Curriculum 2021 Phase I–IV Subject Blueprints** (`scripts/generate_mbbs_complete_blueprints_and_videos.js`) for all **11 core MBBS subjects** (`Anatomy`, `Physiology`, `Biochemistry`, `Pharmacology`, `Forensic Medicine`, `Community Medicine`, `Pathology`, `Microbiology`, `Medicine & Allied`, `Surgery & Allied`, `Obstetrics & Gynaecology`) including exact **Card & Item breakdowns**, **DU/RU/CU/SUST Prof exam mark distributions**, **Practical/OSPE/OSCE checklists**, **Prescribed + Free Open Textbooks**, and **Verified Free Video Lecture Channels** (`data/medical_mbbs_curriculum_and_videos.json` + `docs/BANGLADESH_MBBS_AND_VIDEO_LECTURES_INDEX.md`).

### 2. Official WHO Clinical Handbooks, UK RCOG/RCPath & 6 Additional Global Medical Exam/Flashcard Datasets
- Resolved & downloaded **`6` Official WHO Clinical Handbooks** via WHO IRIS DSpace 7 API (*Pocket Book of Hospital Care for Children*, *Managing Complications in Pregnancy and Childbirth*, *mhGAP Intervention Guide v2.0*, *Model List of Essential Medicines 23rd List*, *Basic Laboratory Procedures in Clinical Bacteriology*, *Manual of Diagnostic Imaging — Radiographic Anatomy* / *ETAT*).
- Downloaded **`10` additional UK Royal College PDFs** (`RCOG Green-top Guidelines` + `RCPath Specialty Curricula`).
- Downloaded **`27` additional Hugging Face open medical exam & flashcard dataset files** across **6 global corpora**:
  - `Medical Meadow Medical Flashcards` (**33,955** USMLE/MBBS flashcards)
  - `HeadQA` (Spain MIR Medical Residency Exam, EN & ES)
  - `PubMedQA` (Clinical Evidence QA)
  - `MedXpertQA` (Expert Clinical Board Reasoning MCQs)
  - `MMLU-PRO-Health` (10-option Hard Medical Board MCQs)
  - `MMLU-Medical` (6 subjects: Anatomy, Clinical Knowledge, College Medicine, Medical Genetics, Professional Medicine, Virology)
- Total verified medical collection expanded to **`902+` files (`~1.76 GB`)** + **`250,000+` Open-Source Medical MCQs & Flashcards** stored locally!

### 3. Upgraded 10-Sheet Medical Excel Tracker, Google Drive Sync & GitHub Push
- Upgraded `Medical_Exams_Master_Tracker.xlsx` from 8 → **10 sheets** (adding `09_Bangladesh_MBBS_Phase_1_to_4` and `10_Video_Lectures_And_Lessons`).
- Packaged 2 new Drive ZIP bundles (`00_Bangladesh_MBBS_Phase_1_to_4_Curriculum_Books_Cards_Practicals.zip` and `06_WHO_Clinical_Handbooks_RCOG_RCPath_And_Extra_45k_Medical_Datasets.zip`) and synced them + updated trackers/indexes into Google Drive `Resources and Books / 16_Medical_Exams_National_International/`.
- Pushed sanitized scripts, 10-sheet `Medical_Exams_Master_Tracker.xlsx`, `docs/BANGLADESH_MBBS_AND_VIDEO_LECTURES_INDEX.md`, `data/medical_mbbs_curriculum_and_videos.json`, updated `docs/MEDICAL_EXAMS_MASTER_CATALOG.md`, `data/medical_exams_summary.json`, `PROGRESS_TRACKER.md` (`v4.0`), `package.json`, and Session 15 log to GitHub `main`.

## Files Created / Modified
- `scripts/crawl_mbbs_and_global_medical_deep.js`
- `scripts/download_mbbs_books_and_datasets.js`
- `scripts/generate_mbbs_complete_blueprints_and_videos.js`
- `scripts/build_medical_exams_tracker.js` (upgraded to 10 sheets)
- `Medical_Exams_Master_Tracker.xlsx`
- `docs/BANGLADESH_MBBS_AND_VIDEO_LECTURES_INDEX.md`, `docs/MEDICAL_EXAMS_MASTER_CATALOG.md`
- `data/medical_mbbs_curriculum_and_videos.json`, `data/medical_exams_summary.json`
- `package.json`, `PROGRESS_TRACKER.md`
- `conversations/2026-12-27_session-15_bangladesh-mbbs-and-deep-medical-expansion.md`, `conversations/README.md`
