# Session 06 — Deep Open Downloads: SattAcademy, Avijatra & Talimit (13.19 GB / 107,753 MCQs)

- **Date:** 2026-12-25
- **Phase / Wave:** Phase 2 — Wave 6 (Deep Site-Specific Open Resource Collection)
- **Status:** Completed

## User Requests
- Download all freely accessible open documents, files, and resources from **SattAcademy** (`sattacademy.com`), **Avijatra** (`avijatra.com`), and **Talimit** (`talimit.net`).

## Actions Taken & Findings

### 1. Recon & Compliance Verification
- Inspected `robots.txt`, public sitemaps, and HTML payloads across all 3 portals before downloading:
  - **SattAcademy (`robots.txt: Allow: /`)**: Identified 306 open handnotes with direct ZIP/PDF download (`/handnote/download-note/{id}` — HTTP 200 without login), 1,300 PDF question papers (`/pdf-questions?page=1..87`) with open original question-paper scans (`/uploads/upload_question/*`) and structured MCQ banks (`/all/mcq-questions`), plus 258 free books (`/books?price_type=free`). Login-gated endpoints (`/book/download-book/{id}` and `/question-file-download/{id}` redirecting to `/login`) and paid `/checkout/subscription` items were strictly respected and NOT bypassed.
  - **Avijatra (`sitemap.xml`: 1,628 URLs)**: Discovered 24 Job Question Bank hubs linking to **2,475** past-paper & chapter leaf pages, 200 Academic Practice subject hubs linking to **1,114** chapter leaves, and 435 Board Question pages. Public SSR HTML and standard Schema.org `QAPage` JSON-LD expose structured questions, options, and accepted answers openly without login.
  - **Talimit (`robots.txt: Allow: /`, `sitemap.xml?page=1..2`: 1,444 posts)**: Crawled all 1,444 posts, fixed Bengali HTML entity decoding and category classification, expanded 25 public Google Drive folders via `gdrive readonly ls`, and indexed **57 direct `.pdf` links** + **7,683 unique Google Drive file IDs**.

### 2. Deep Downloads Completed (`downloads/11_Site_Deep_Downloads/` — 5,453 files | 5.70 GB)
1. **`sattacademy_com/`** (`2,701 files | 1,374.72 MB / 1.34 GB`):
   - **299 / 306** open handnote ZIP/PDF archives (`689.26 MB`)
   - **1,300 / 1,300 (100%)** PDF question paper sets with **2,280** original exam paper page scans (`678.12 MB`: 862 Jobs, 304 Academic, 134 Admission)
   - **118** structured MCQ sets extracted (`1,680` unique MCQs with verified answers)
   - **258** free book metadata records cataloged (`00_catalogs/free_books_catalog.json`)
2. **`avijatra_com/`** (`2,373 files | 213.16 MB`):
   - Crawled **3,113** public pages (`2,475` Job leaves, `518` Academic Practice chapters, `120` Board Question pages)
   - Extracted **94,105 unique structured questions** (`64,848` with verified Schema.org answers, `53,589` with full multiple-choice options) organized into `01_job_question_bank/`, `02_academic_practice/`, `03_board_questions/`, and `avijatra_all_mcqs_combined.json`
3. **`talimit_net/`** (`379 files | 4,252.03 MB / 4.15 GB`):
   - Crawled and indexed all **1,444** posts (`posts_all_catalog.json` + `TALIMIT_ALL_LINKS_INDEX.md`) and **7,683** unique Google Drive file IDs
   - Downloaded **369 PDFs** (`24` direct PDFs = `152.68 MB` + `345` verified public Google Drive PDFs = `4.06 GB` across `04_Other_Govt_Jobs` [69 PDFs / 1.12 GB], `05_National_University` [154 PDFs / 328 MB], and `06_University_Admission` [122 PDFs / 2.62 GB]; 940 older dead/private links and 146 oversized >50 MB files skipped cleanly)

### 3. Unified MCQ Dataset & Tracker Sync (v3.3)
- Extended `scripts/normalize_campus365_mcqs.js` to ingest both `sattacademy_all_mcqs_combined.json` and `avijatra_all_mcqs_combined.json`.
- Rebuilt `downloads/00_UNIFIED_CAMPUS365_DATASET/` → **107,753 unique deduplicated MCQs** (`120.19 MB` JSON + `75.05 MB` Excel-ready UTF-8 BOM CSV + 12 per-category JSON splits), up from 19,812!
- Updated `scripts/generate_tracker_xlsx.js` to v3.3, added `download:sattacademy`, `download:avijatra`, and `download:talimit` scripts to `package.json`, rebuilt `Collection_Master_Tracker.xlsx` (11 sheets, 42 portal rows), and synchronized `PROGRESS_TRACKER.md`.
- Total local `.gitignore`d archive size: **12,810 files | 13,504.37 MB (13.19 GB)**.

## Files Created / Modified
- `scripts/download_sattacademy_deep.js`
- `scripts/download_avijatra_deep.js`
- `scripts/download_talimit_deep.js`
- `scripts/normalize_campus365_mcqs.js`
- `scripts/generate_tracker_xlsx.js`
- `package.json`
- `data/sattacademy_deep_manifest.json`
- `data/avijatra_deep_manifest.json`
- `data/talimit_deep_manifest.json`
- `data/unified_mcq_stats.json`
- `Collection_Master_Tracker.xlsx` (v3.3)
- `PROGRESS_TRACKER.md` (v3.3)
- `conversations/2026-12-25_session-06_sattacademy-avijatra-talimit-deep.md`
- `conversations/README.md`

## Open Items & Next Steps
- Optional: Run `node scripts/download_talimit_deep.js --all` if the user also wants to download the remaining HSC/SSC/School/Madrasah Drive PDFs from Talimit's 7,683 indexed Drive links.
- Optional: Download remaining `.gov.bd` official PDFs (`nctb.gov.bd`, `ntrca.gov.bd`, `dpe.gov.bd`, `bbs.gov.bd`) via browser or custom intermediate TLS handling.
