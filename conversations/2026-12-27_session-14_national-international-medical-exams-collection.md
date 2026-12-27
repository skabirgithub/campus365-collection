# Session 14 — National & International Medical Exams Master Collection (FCPS, MRCP, MRCS, MRCOG, USMLE, PLAB/UKMLA, AMC, MCCQE, SMLE, CPSP, NEET-PG & 204k Open Medical MCQs)

- **Date:** 2026-12-27
- **Phase / Wave:** Phase 3 — Wave 12 (Global & National Medical Postgraduate / Licensing Exams Collection)
- **Status:** Completed

## User Requests
- Research, catalog, and collect national (Bangladesh) and international medical exam materials (FCPS, MRCS, MRCOG, MRCP, USMLE, PLAB/UKMLA, MCCQE, AMC, SMLE/DHA, CPSP FCPS, NEET-PG/INI-CET/FMGE, OET Medicine, and all other major country medical licensing & specialty exams).
- Organize every collected document strictly by **Country → Exam → Part → Specialty** covering official governing bodies and open coaching center resources.
- Store locally, generate a comprehensive Excel tracker & catalog, and sync cleanly to Google Drive and GitHub.

## Actions Taken & Findings

### 1. Deep Multi-Country Official & Coaching Portal Crawl (`scripts/crawl_medical_exams_portals.js`, `scripts/crawl_medical_wave2.js`)
- Crawled official governing bodies & open coaching portals across 18+ countries/regions, discovering **`761` live direct PDF links** across **20 major exam tracks**:
  - **Bangladesh:** BCPS (`bcps.edu.bd` — FCPS Part 1, Preliminary/Mid-Term, Part 2 Final, MCPS), Bangladesh Medical University / BSMMU (`bmu.ac.bd` — MD/MS Residency, Diploma, M.Phil), BMDC, and Bangladesh coaching open portals (`genesisedu.info`, `synapsepg.org`, `mediversebd.com`, `neuronpg.com`, `doctorsgang.com`, `fcpsworld.com`).
  - **United Kingdom:** GMC (UKMLA/PLAB), Federation of Royal Colleges (MRCP UK & SCE), ICBSE/RCS (MRCS & FRCS), RCOG (MRCOG & DRCOG), RCPCH (MRCPCH), RCPsych (MRCPsych), RCoA (FRCA), RCR (FRCR Radiology & Oncology), RCEM (FRCEM/MRCEM), RCOphth (FRCOphth), RCPath (FRCPath), RCGP (MRCGP & MSRA).
  - **United States:** NBME/FSMB (USMLE Step 1, Step 2 CK, Step 3, Content Outline & Bulletin), NBOME (COMLEX-USA), ABMS Specialty Boards (ABIM, ABS, ABOG, ABP).
  - **Other Countries & Global:** Canada (MCCQE1, NAC OSCE, RCPSC, CFPC), Australia & NZ (AMC, RACP, RACS, RANZCOG, ACEM, ANZCA, RACGP), Ireland (PRES, MRCPI, MRCSI), Middle East GCC (Saudi SMLE/SCFHS, Dubai DHA, Abu Dhabi DOH, UAE MOHAP, Qatar QCHP, Oman OMSB, Bahrain NHRA, Arab Board), South Asia (Pakistan CPSP FCPS/IMM/MCPS, PMDC NRE; India NEET-PG/NExT, INI-CET, FMGE; Nepal NMCLE; Sri Lanka PGIM), Europe & Asia-Pacific (Germany FSP/Kenntnisprüfung, France EDN/ECOS, Spain MIR, Singapore SMLE/MMed, Hong Kong LMCHK, Japan NMLE, Korea KMLE, Malaysia MMC), and Global Medical English (OET Medicine).

### 2. Verified Download & Strict Hierarchy Organization (`scripts/download_and_organize_medical_exams.js`)
- Downloaded and strictly validated **`727 / 743` (`97.8%`)** files totaling **`1,563.64 MB` (`1.53 GB`)** under `downloads/16_Medical_Exams_National_International/<Country>/<Exam>/<Part>/<Specialty>/`:
  - **Bangladesh (`480` files):** BCPS FCPS/MCPS (`254` PDFs), BSMMU/BMU MD-MS/Diploma (`201` PDFs), BD Coaching Open Docs (`25` PDFs).
  - **United Kingdom (`196` PDFs):** FRCEM (`87`), FRCR Radiology & Oncology (`56`), MRCS & FRCS (`31`), MRCPCH (`10`), FRCOphth (`8`), MRCPsych (`2`), MRCOG (`2`).
  - **United States (`28` files):** USMLE Step 1/2CK/3/Content Outline (`18` PDFs), COMLEX-USA (`3`), ABP Pediatrics (`5`) + **`MedQA-USMLE` (`11,451` real USMLE Step 1/2/3 MCQs, JSONL)**.
  - **Pakistan (`13` CPSP FCPS PDFs)**, **India (`193,155` `MedMCQA` AIIMS & NEET-PG MCQs across 21 medical specialties, Parquet)**, **Australia (`3` AMC PDFs)**, **Ireland (`3` MRCPI PDFs)**, **Saudi Arabia (`1` SMLE PDF)**.
- Every exam folder is subdivided into `00_General_Rules_Syllabi_and_Guidelines`, `01_Part_1_or_Primary_Foundation`, `02_Preliminary_MidTerm_or_Part_2_Written`, `03_Part_2_Part_3_Final_OSCE_Clinical`, and `04_MCPS_Diploma_and_Allied_Qualifications`, and further sorted into **19+ specialty folders**.

### 3. 8-Sheet Master Excel Tracker, Catalog, Drive Sync & GitHub Push (`scripts/build_medical_exams_tracker.js`)
- Generated **`Medical_Exams_Master_Tracker.xlsx`** (8 sheets with live Excel formulas, hyperlinks, and full 727-file inventory) + **`docs/MEDICAL_EXAMS_MASTER_CATALOG.md`** + **`data/medical_exams_summary.json`**.
- Packaged 5 clean regional ZIP bundles (`1.5+ GB`) and synced the entire `16_Medical_Exams_National_International/` collection + trackers to Google Drive `Resources and Books / 16_Medical_Exams_National_International/`.
- Pushed sanitized scripts, `Medical_Exams_Master_Tracker.xlsx`, `docs/MEDICAL_EXAMS_MASTER_CATALOG.md`, `data/medical_exams_summary.json`, `PROGRESS_TRACKER.md` (v3.9), `package.json`, and Session 14 log to GitHub `main`.

## Files Created / Modified
- `scripts/crawl_medical_exams_portals.js`
- `scripts/crawl_medical_wave2.js`
- `scripts/download_and_organize_medical_exams.js`
- `scripts/build_medical_exams_tracker.js`
- `Medical_Exams_Master_Tracker.xlsx`
- `docs/MEDICAL_EXAMS_MASTER_CATALOG.md`
- `data/medical_exams_summary.json`
- `package.json`, `PROGRESS_TRACKER.md`
- `conversations/2026-12-27_session-14_national-international-medical-exams-collection.md`, `conversations/README.md`

## Open Items & Next Steps
- Optional next wave: convert the `MedQA-USMLE` (`11,451` MCQs) and `MedMCQA` (`193,155` MCQs) open datasets into a Campus365 Medical App-Ready SQLite/SQL database following the same `v2.0` schema used for Bangladesh university admissions.
