# Session 02 — Phase 2 Wave 1 Bulk Downloads, Folder Organization & Live Manifest Tracking

- **Date:** 2026-12-25
- **Phase / Wave:** Phase 2 — Wave 1 (Official Bulk Downloads & Open-Source Datasets)
- **Status:** Completed (**1.02 GB downloaded locally** inside `.gitignore`d `downloads/`)

## User Requests
- Download all direct files, organize them cleanly into structured folders, track progress properly in Excel & Markdown, and add `downloads/` to `.gitignore`.

## Actions Taken & Download Results
1. Added `downloads/` to `.gitignore` so large local PDF/ZIP/RAR/dataset collections stay cleanly excluded from Git while manifests and trackers stay version-controlled.
2. Created 3 resumable Node.js download scripts in `scripts/`:
   - `scripts/download_wave1_nu.js` (`npm run download:nu`)
   - `scripts/download_wave1_repos.js` (`npm run download:repos`)
   - `scripts/download_wave1_official_pdfs.js` (`npm run download:official`)
3. Executed Wave 1 downloads and persisted all results to `data/download_manifest.json` and `data/official_pdfs_catalog.json`:
   - **National University (`nu.ac.bd`):** **278 / 278 files (100% — 388.93 MB)** organized across `01_Honours_2024_25_Latest/`, `02_Honours_Sample_Questions/`, `03_Honours_2013_14_Full_ZIPs/`, `04_Honours_2013_14_By_Faculty/` (5 faculty subfolders), `05_Degree_Pass/`, `06_Masters_And_Preliminary/`, `07_Professionals/`, `08_PGD_14_Programs/`, `09_Regulations_And_Diary/`, and `04_Reference_PDFs/Official_NU_Textbooks/` (10 official NU published textbooks).
   - **Official Govt, Tax/VAT/Customs, Banking & BOU PDFs:** **222 / 230 files (96.5% — 495.31 MB)** organized under `downloads/`:
     - **NBR (`nbr.gov.bd`):** 89 official PDFs (Main, Income Tax Acts, VAT Acts & Rules, Customs Acts & Rules)
     - **BOU (`ebookbou.edu.bd`):** 90 official university textbook PDFs & program guides (Guides, BA/BSS, BBA, MBA, B.Ed, DCSA, SSC, HSC)
     - **Bangladesh Bank (`bb.org.bd`):** 20 official publication PDFs
     - **CEVTA (`cevta.gov.bd`):** 14 official Customs/VAT Training Academy PDFs
     - **BIBM (`bibm.org.bd`):** 8 banking research PDFs
     - **Ministry of Finance (`mof.gov.bd`):** 1 Economic Review PDF
   - **Open-Source GitHub Datasets:** **5 / 6 repos (3,571 files — 133.86 MB)**: `bcs-console` (1,077 files), `Bangla-MCQ` (9 files), `BCS-Question-Bank-And-Online-exam` (2,392 files), `Musayahea/Quiz` (5 files), and `LastMinuteNotes` (88 files). (`curriculum-based-qa-system` timed out and can be retried.)
4. Upgraded `scripts/generate_tracker_xlsx.js` to read `data/download_manifest.json` automatically, added **Sheet 9 (`Downloaded Official PDFs`)**, regenerated `Collection_Master_Tracker.xlsx` (v2.2) with live formula counts and exact local paths, and updated `PROGRESS_TRACKER.md`.

## Files Created / Modified (Tracked in Git)
- `.gitignore`, `package.json`, `PROGRESS_TRACKER.md`, `Collection_Master_Tracker.xlsx`
- `scripts/download_wave1_nu.js`, `scripts/download_wave1_repos.js`, `scripts/download_wave1_official_pdfs.js`, `scripts/generate_tracker_xlsx.js`
- `data/download_manifest.json`, `data/official_pdfs_catalog.json`
- `conversations/README.md`, `conversations/2026-12-25_session-02_wave1-bulk-download.md`

## Next Steps (Wave 2 & Wave 3)
- **Wave 2:** Parse NU book lists & course codes out of the 278 downloaded official NU syllabi; download NCTB Class 6–12 PDFs, OpenStax core NU Science/Business textbooks, Bangla Wikisource classics, and additional BPSC/MinCom/ICAB/BJSC PDFs.
- **Wave 3:** Collect previous year MCQ & written question banks site-by-site across `talimit.net`, `avijatra.com`, `porikkhabd.com`, `bcsjobsolution.com`, `porikha.com`, `sattacademy.com`, `questionarchive.com`, `masterclass.com.bd`, `shikkhangon.com`, `mcqwizard.com`, `vatax.bd`, `vatconsbd.com`, `bdlawpost.com`, `engineeringclassroom.com`, and NU board-question portals.
