# Project Context — Campus365 Collection

> **Purpose of This Document:** Complete technical, strategic, and operational handoff so **any AI agent or human contributor** can immediately understand everything already accomplished, every design decision made, all known technical caveats, and the exact plan for Phase 2 & Phase 3 execution.

---

## 1. Mission & Project Goal

**Campus365 Collection** is building a comprehensive, well-structured, legally sourced free educational resource repository for Bangladesh covering two main pillars:

1. **Competitive Job & Professional License Exam Preparation (Bangladesh):**
   - **BCS** (10th–50th Preliminary MCQ, Written, Official BPSC Syllabus, Bangladesh Economic Review, BBS Statistical Yearbook)
   - **Government Banks** (Bangladesh Bank AD/Officer/Cash/IT, Combined 8/9/10 BSC Banks, BIBM research, global aptitude/IT banks)
   - **Private Commercial & Islami Banks** (DBBL, BRAC, City, EBL, IBBL, Al-Arafah, Pubali, Uttara, Prime, MTB, Bank Asia, Dhaka, AB — including IBA-DU pattern MTO/YLP)
   - **NTRCA** (1st–18th/19th School, School-2 & College Preliminary + Written)
   - **Primary Assistant Teacher & Headmaster (DPE)** (1995–Recent phase-wise MCQ banks)
   - **Tax, VAT, Customs, ITP & C&F Agent Licensing** (NBR Income Tax Act 2023, VAT & SD Act 2012, VAT Rules 2016, Customs Act 2023, Import Policy Order 2026–29, CEVTA, ICAB/ICMAB free study manuals, VATax, VATCONS BD, VATTaxBD, allied commercial laws from `bdlaws`)
   - **Other Government Jobs** (PSC Non-Cadre Grade 9–12, BJS Assistant Judge, Bangladesh Bar Council Advocate Enrolment, Bangladesh Railway, Ministries & Directorates Grade 9–20, Defence/ISSB, Police SI, NSI, BCS Health/Medical, Agriculture DAE/BADC)
   - **Engineering & Technical Govt Jobs (BUET Pattern)** (BPDB, PGCB, DESCO, DPDC, BREB, Petrobangla & subsidiaries, PWD, LGED, HED, CSE/IT Officer)
2. **National University (NU) Bangladesh — Complete Academic Archive:**
   - All **54 program/department units**: Compulsory courses, 33 Honours departments across 5 faculties (Arts, Social Science, Business Studies, Science, Life & Earth Science), 5 Degree Pass streams (BA/BSS/BBS/BSc/B.Music), 5 Masters streams (Prelim, Final & On-Campus), 9 Professional UG/PG tracks (BBA, CSE, ECE, AMT/FDT/KMT/TST, THM, Aviation, LLB, B.Ed/B.M.Ed/M.Ed/B.P.Ed/M.P.Ed, Theatre & Media, MBA/MCSE), and 14 Post Graduate Diploma (PGD) programs.
   - For **every department**, we track 6 distinct deliverables:
     1. Official Syllabus PDF (`nu.ac.bd`)
     2. Book List & Course Codes (extracted from official syllabus + NUBD24)
     3. Previous Year Written Exam Questions (Part A Brief, Part B Short, Part C Broad)
     4. Brief / MCQ / Viva Question Bank
     5. Free Legal Reference PDF Books (NU Published Books, BOU, OpenStax, LibreTexts, IGNOU eGyanKosh, NPTEL, Project Gutenberg, Bangla Wikisource, DOAB/OAPEN)
     6. Hand Notes & Suggestions

---

## 2. What Has Been Completed (Phase 1 — Discovery & Architecture, v2.1)

Phase 1 was deliberately focused on **analyzing, discovering, live-verifying, and organizing** all sources BEFORE bulk downloading. Everything completed so far:

### 2.1 Live-Verified Master Inventory
- **120 Master Sources** categorized across **10 Preparation Tracks** (`BCS`, `Govt Banks`, `Private Banks`, `NTRCA`, `Primary Teacher`, `Tax, VAT & C&F`, `Other Govt Jobs`, `Engineering & Tech Jobs`, `National University`, `Core Books & Libraries`), with **76+ P1-Critical** sources prioritized.
- **85 Unique Live-Verified Websites / Domains** deduplicated into a domain-level scraping/downloading queue (`Grouped by Website` tab), categorized by Trust Tier (`Tier 1 - Official / Open Source / Open Access`, `Tier 2 - Trusted Free`, `Tier 3 - Community Docs`).
- **Dead/404 domains explicitly tested and filtered out** (e.g., `amie-study.blogspot.com` [404], `icmab.org.bd` [NXDOMAIN — live site is `icmab.gov.bd`], `bgpress.gov.bd` [NXDOMAIN — live site is `dpp.gov.bd/bgpress/`], `nuoldquestionbank.com` [NXDOMAIN], `banglaacademy.portal.gov.bd` [NXDOMAIN — live site is `banglaacademy.gov.bd`]).
- **Notable user-requested & high-yield BD portals verified & added:** `talimit.net`, `avijatra.com`, `studypress.org`, `bcsstudy.com`, `mcqeducation.com`, `wikijana.com`, `bdebooks.com`, `freemcq.com`, `mcquest.com.bd`, `myexaminer.net`, `uttoron.academy`, `exambd.net`, `eea.bd`, `engineeringclassroom.com`, `icab.org.bd/page/study-manuals`, `icmab.gov.bd`, `bangladeshcustoms.gov.bd`, `cevta.gov.bd`, `mof.gov.bd`, `bbs.gov.bd`, `mincom.gov.bd`, `bibm.org.bd`, `mmritbd.com`, `nuquestionbank.com`.

### 2.2 Direct Automated Crawl of National University (`nu.ac.bd`)
- Crawled `https://www.nu.ac.bd/syllabus.php`, all 10 faculty/program syllabus subpages, `national-university-book-publications.php`, `text-book-diary.php`, and homepage notices.
- Extracted **278 verified direct downloadable file URLs** saved in `data/nu_syllabus_raw.json` and `data/extra_direct_files.json` and indexed in Sheet 6 (`NU Direct Syllabus & Books`), including:
  - 109 Honours 2024–25 latest department syllabi + Compulsory ICT/Functional English + 2024–25 Sample Questions
  - 98 Faculty-wise 2013–14 Honours PDFs + 3 full-year ZIP bundles (1st, 3rd, 4th Year)
  - 33 Degree Pass 2025–26 & 2013–14 syllabi
  - 8 Masters & On-Campus Masters syllabi + **Preliminary-to-Masters Complete Syllabus RAR**
  - 37 Professional UG/PG syllabi + 11 PGD syllabus files
  - **10 Official NU Published Textbook PDFs** (Micro Economics, Labour Economics, Environmental Economics, Social Work, Voluntarism & NGOs, Bangla, + 4 Tourism & Hospitality books)
  - **2025 Honours Revised Academic Regulation PDF** & NU Diary

### 2.3 Synchronized Dual-Tracking System
- **`Collection_Master_Tracker.xlsx`** (8 sheets, generated programmatically via `scripts/generate_tracker_xlsx.js` using `exceljs`):
  1. `Dashboard & Summary` — Live Excel formulas (`COUNTA`, `COUNTIF`, `COUNTIFS`, `% Complete`) across all tabs and all 10 preparation tracks.
  2. `Master Sources (By Prep Type)` — 120 sources sorted by Prep Type → Priority, with clickable hyperlinks and status dropdowns.
  3. `Grouped by Website` — 85 deduplicated domains for site-by-site execution.
  4. `Job Exam Checklist` — 34 granular exam deliverables.
  5. `NU Departments & Programs` — 54 NU units × 6 status dropdown columns (324 granular checkpoints).
  6. `NU Direct Syllabus & Books` — All 278 direct `nu.ac.bd` download URLs ready for batch downloading.
  7. `Search Dorks & Drive Queries` — 25 Bangla + English search dorks for Drive/PDF/Archive discovery.
  8. `YouTube, Apps & Communities` — 21 curated free YouTube channels, offline Android apps, and community hubs.
- **`PROGRESS_TRACKER.md`** — Human-readable Markdown mirror with GitHub checkboxes and target folder layout.

---

## 3. What Is Planned Next (Phase 2 & Phase 3 Roadmap)

### Phase 2 — Systematic Collection & Status Tracking
All downloaded artifacts go into the 9 numbered top-level buckets under the workspace root (detailed in `PROGRESS_TRACKER.md` §2):
- `01_BCS/` through `09_Core_Books_And_Libraries/`

#### Wave 1 — Official Bulk Downloads & Open-Source Datasets (Fastest, Highest ROI)
1. **Batch-download all 278 verified `nu.ac.bd` files** from `Collection_Master_Tracker.xlsx` (`NU Direct Syllabus & Books` tab) into `08_National_University/00_Official_Syllabi/` and `04_Reference_PDFs/`, organizing by program/faculty/year.
2. **Clone/import the 5 verified open-source GitHub datasets** into `01_BCS/03_OpenSource_Datasets/` and `07_Other_Govt_Jobs/04_Power_Energy_Technical/`:
   - `SangbitDas/bcs-console` (10th–50th BCS structured MCQ data)
   - `Software-Machine-Intelligence-Lab/Bangla-MCQ` (NOIRBETTIK dataset)
   - `shahriarabiddut/BCS-Question-Bank-And-Online-exam`
   - `Musayahea/Quiz`, `Munfa/curriculum-based-qa-system`, `anxkhn/LastMinuteNotes`
3. **Download official government & regulatory PDFs:**
   - `nbr.gov.bd` (Income Tax Act 2023 BN+EN, VAT & SD Act 2012, VAT Rules 2016, Customs Act 2023, SROs, Mushak forms)
   - `bangladeshcustoms.gov.bd` (Operative Tariff, HS Codes, Customs Manuals, ASYCUDA) & `cevta.gov.bd`
   - `mincom.gov.bd` (Import Policy Order 2026–29) & `dpp.gov.bd/bgpress/` (Finance Acts)
   - `mof.gov.bd` (Bangladesh Economic Review) & `bbs.gov.bd` (Statistical Yearbook 2025)
   - `bpsc.gov.bd`, `bjsc.gov.bd`, `ntrca.gov.bd`, `dpe.gov.bd`, `bb.org.bd`, `bibm.org.bd`, `icab.org.bd`, `icmab.gov.bd`
   - `bdlaws.minlaw.gov.bd` (Core statutory acts for Tax/VAT/Customs/C&F, BJS, Bar Council & NU LLB)

#### Wave 2 — Free Legal Textbooks & NU Book Lists
1. Parse **course codes & recommended book lists** out of the downloaded `nu.ac.bd` official syllabus PDFs into structured Markdown/JSON/CSV files per department (`08_National_University/03_Book_Lists_And_Guides/`).
2. Batch-download **Bangladesh Open University (`ebookbou.edu.bd`)** university PDFs across `ba_bss`, `bbs`, `bba`, `osbba`, `mba`, `osmba`, `b_ed`, `m_ed`, `bmed`, `dcsa`, `ssc`, `hsc`.
3. Download official **NCTB Class 6–12** Bangla & English textbooks (`nctb.gov.bd`).
4. Map and download core legal open textbooks from **OpenStax**, **LibreTexts**, **IGNOU eGyanKosh**, **NPTEL**, **Project Gutenberg**, and **Bangla Wikisource** to matching NU departments.

#### Wave 3 — MCQ Banks & Past Papers Site-by-Site
1. Systematically collect previous year MCQ & written question banks site-by-site using the deduplicated **85-website queue** (`talimit.net`, `avijatra.com`, `porikkhabd.com`, `bcsjobsolution.com`, `porikha.com`, `sattacademy.com`, `freemcq.com`, `mcquest.com.bd`, `studypress.org`, `bcsstudy.com`, `questionarchive.com`, `masterclass.com.bd`, `shikkhangon.com`, `mcqwizard.com`, `vatax.bd`, `vatconsbd.com`, `bdlawpost.com`, `engineeringclassroom.com`, `zanobd.com`, `nuquestionbank.com`, `educationsinbd.com`, `courstika.com`, `nustudyhub.com`, `mmritbd.com`, `nubd24.com`, etc.).
2. Execute the **25 Bangla + English search dorks** to discover verified shared Google Drive folders and niche PDFs (especially ITP, VAT Consultant, C&F Agent, BPDB/Petrobangla, and NU student drives).
3. Update `Collection_Master_Tracker.xlsx` (status + file counts + local paths) and `PROGRESS_TRACKER.md` after every batch.

### Phase 3 — Normalization & Campus365 Platform Ingestion (Future)
- Deduplicate collected MCQs into a unified schema (JSON/CSV: `exam_category`, `exam_name`, `year`, `subject`, `topic`, `question`, `options`, `correct_answer`, `explanation`, `source_url`).
- Package large binary PDF collections into Google Drive / object storage (keep GitHub repo clean of multi-GB binary blobs; track manifests & structured JSON/MD in Git).

---

## 4. Technical Notes, Caveats & Environment Facts

1. **OS & Tooling:** Primary local dev workspace is Windows (`d:\Campus365\Collection`) running Windows PowerShell 5.1 + Node.js (`node.exe`, `npm.cmd`) + Git. Python is not installed on the local machine — use **Node.js** for all scraping, verification, and Excel generation (`exceljs`).
   - *PowerShell tip:* Execution policy may block `npm.ps1`; invoke `npm.cmd` in PowerShell scripts if needed.
2. **Bangladesh `.gov.bd` TLS Certificate Chains:** Several official portals (`nctb.gov.bd`, `ntrca.gov.bd`, `dpe.gov.bd`, `bbs.gov.bd`, `banglaacademy.gov.bd`, `publiclibrary.gov.bd`, and `egyankosh.ac.in`) are live and serve valid content in browsers but fail Node.js strict TLS verification with `UNABLE_TO_VERIFY_LEAF_SIGNATURE` due to missing intermediate certs on the server. Handle explicitly (browser download or explicit TLS-chain configuration for verified official `.gov.bd` downloads only).
3. **Bot/Cloudflare 403 Responses:** Sites like `sanfoundry.com`, `gmatclub.com`, `careerbless.com`, `barcouncil.gov.bd`, `nubd.info`, `bdebooks.com`, `poetryfoundation.org`, `sparknotes.com`, and `academia.edu` return HTTP 403 to raw `fetch()` calls. Use respectful browser-based inspection or manual curation; **never** attempt to bypass CAPTCHAs or anti-bot gates.
4. **Zero-Dead-Links Policy:** Always run `npm run verify:urls` before adding new websites to the master tracker.
5. **Copyright & Legal Hygiene:** Prioritize official government/university portals, open-source repositories, and CC/public-domain libraries. Do not distribute copyrighted commercial coaching guidebooks inside public GitHub repositories.
6. **GitHub Repo Size Hygiene:** Do NOT commit gigabytes of raw downloaded PDFs directly into Git. Commit metadata, structured JSON/CSV/Markdown indices, scripts, trackers, and small official syllabus/manifest assets; store large binary PDF collections in external storage (e.g., Google Drive / Releases) and reference their links/manifests in the tracker.

---

## 5. How Another Agent Should Resume Right Now

1. Read `AGENTS.md`, `PROJECT_CONTEXT.md` (this file), and `PROGRESS_TRACKER.md`.
2. Check the latest session log in `conversations/` to see what was completed in the most recent turn.
3. Ask the user (or follow their explicit prompt) on which **Wave / Preparation Track** to execute next (default recommendation: **Wave 1 — batch download the 278 official `nu.ac.bd` files + clone the 5 GitHub MCQ repos + download official NBR/MoF/BPSC/ICAB PDFs**).
4. After completing any collection batch:
   - Update `scripts/generate_tracker_xlsx.js` (or update statuses cleanly) and run `npm run build:tracker` to keep `Collection_Master_Tracker.xlsx` synchronized.
   - Check off completed checkboxes in `PROGRESS_TRACKER.md`.
   - Append a new dated session log in `conversations/YYYY-MM-DD_session-XX_<slug>.md` and register it in `conversations/README.md`.
