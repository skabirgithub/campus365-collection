# Campus365 Collection

A structured, live-verified master directory, research index, and collection progress tracker for **Bangladesh Competitive Exam Preparation** and **National University (NU) Bangladesh Academic Resources**.

## Scope Covered

1. **Bangladesh Competitive & Professional Exams**
   - **BCS** (10th–50th Preliminary MCQ, Written, Official BPSC Syllabus, MoF Economic Review, BBS Yearbook)
   - **Government Banks** (Bangladesh Bank AD/Officer/Cash/IT, Combined 8/9/10 BSC Banks, BIBM Research, Global Aptitude/IT Banks)
   - **Private Banks** (DBBL, BRAC, City, EBL, Islami Bank, Al-Arafah, Pubali, Uttara, Prime, MTB, IBA-DU MTO/YLP Pattern)
   - **NTRCA** (1st–18th/19th School, School-2 & College Preliminary & Written)
   - **Primary Assistant Teacher & Headmaster (DPE)** (1995–Recent Phase-wise MCQ Banks)
   - **Tax, VAT, Customs, ITP & C&F Agent Licensing** (NBR Income Tax Act 2023, VAT & SD Act 2012, Customs Act 2023, Import Policy Order 2026–29, CEVTA, ICAB/ICMAB Free Manuals, VATax, VATCONS BD, Allied Commercial Laws)
   - **Other Government Jobs** (PSC Non-Cadre, BJS Judiciary, Bangladesh Bar Council, Bangladesh Railway, Ministries & Directorates, Defence/ISSB, Police SI, NSI, Health & Agriculture)
   - **Engineering & Technical Govt Jobs (BUET Pattern)** (BPDB, PGCB, DESCO, DPDC, Petrobangla, PWD, LGED, HED, CSE/IT Officer)
2. **National University (NU) Bangladesh**
   - **All 54 Program & Department Units**: Compulsory courses, 33 Honours departments across 5 faculties, 5 Degree Pass streams, 5 Masters streams (Prelim, Final & On-Campus), 9 Professional UG/PG programs (BBA, CSE, ECE, Textile, THM, Aviation, LLB, B.Ed/M.Ed/B.P.Ed/M.P.Ed, Theatre & Media), and 14 PGD programs.
   - **278 Direct Official Downloadable Files** crawled directly from `nu.ac.bd` (including 2024–25 Honours syllabi & sample questions, 2013–14 ZIP bundles, 2025–26 Degree Pass, Preliminary-to-Masters RAR, 2025 Honours Regulation, and 10 official NU published textbooks).
   - **6 Checkpoints per Department**: Official Syllabus PDF, Book List, Written Past Questions, Brief/MCQ Bank, Free PDF Books, and Hand Notes/Suggestions.
3. **Core Textbooks & Open Academic Libraries**
   - NCTB Class 1–12 Official PDFs, Bangladesh Open University (`ebookbou.edu.bd`), Banglapedia, Bangla Academy, Bangla Wikisource, eBanglaLibrary, BDeBooks, Internet Archive, OpenStax, LibreTexts, IGNOU eGyanKosh, NPTEL, NDLI, DOAB/OAPEN, Project Gutenberg, MIT OCW, and Khan Academy.

---

## Current Inventory Snapshot (Phase 1 — v2.1)

| Module | Count | Tracker Location |
| :--- | :---: | :--- |
| **Live-Verified Master Sources** | **120** | `Collection_Master_Tracker.xlsx` → `Master Sources (By Prep Type)` |
| **Unique Verified Websites / Domains** | **85** | `Collection_Master_Tracker.xlsx` → `Grouped by Website` |
| **Job & License Exam Deliverables** | **34** | `Collection_Master_Tracker.xlsx` → `Job Exam Checklist` |
| **National University Departments & Programs** | **54** *(×6 cols = 324 checks)* | `Collection_Master_Tracker.xlsx` → `NU Departments & Programs` |
| **Direct Official NU Files (`nu.ac.bd`)** | **278** | `Collection_Master_Tracker.xlsx` → `NU Direct Syllabus & Books` |
| **Bangla + English Search Dorks & Drive Queries** | **25** | `Collection_Master_Tracker.xlsx` → `Search Dorks & Drive Queries` |
| **Free YouTube, Android Apps & Community Hubs** | **21** | `Collection_Master_Tracker.xlsx` → `YouTube, Apps & Communities` |

---

## Repository Structure

```text
.
├── README.md                          # Project overview & quickstart
├── PROJECT_CONTEXT.md                 # Complete handoff context for AI agents & contributors
├── AGENTS.md                          # Agent operating rules & workflow instructions
├── PROGRESS_TRACKER.md                # Human-readable Markdown checklist & wave plan
├── Collection_Master_Tracker.xlsx     # 8-sheet Excel workbook (live formulas, hyperlinks, dropdowns)
├── package.json                       # Node.js scripts for rebuilding tracker & verifying URLs
├── data/
│   ├── nu_syllabus_raw.json           # Crawled official nu.ac.bd syllabus links
│   └── extra_direct_files.json        # Crawled official NU published textbook PDFs
├── scripts/
│   ├── generate_tracker_xlsx.js       # Rebuilds Collection_Master_Tracker.xlsx from source data
│   ├── crawl_nu_syllabi.js            # Refreshes direct syllabus/book URLs from nu.ac.bd
│   └── verify_urls.js                 # Live HTTP liveness checker for inventory URLs
└── conversations/
    ├── README.md                      # Session log index & template
    ├── 2026-12-24_session-00_campus365-sibling-context.md
    └── 2026-12-25_session-01_discovery-and-deep-dive.md
```

---

## Quickstart (Rebuilding the Excel Tracker or Verifying URLs)

Requires **Node.js 18+**.

```bash
npm install
npm run build:tracker   # Regenerates Collection_Master_Tracker.xlsx
npm run crawl:nu        # Re-crawls official nu.ac.bd syllabi & books into data/
npm run verify:urls     # Checks live HTTP status of tracked domains
```

---

## For AI Agents & Contributors

Read **[PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md)** and **[AGENTS.md](./AGENTS.md)** before starting Phase 2 collection or modifying the tracker. Log every completed session in **[conversations/](./conversations/)**.
