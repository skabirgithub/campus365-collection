# Session 07 — Avijatra Two-Level Board Questions Deep Crawl (HSC / SSC / JSC MCQ & CQ)

- **Date:** 2026-12-25
- **Phase / Wave:** Phase 2 — Wave 6B (Avijatra Board Questions Deep Fix & Expansion)
- **Status:** Completed

## User Requests
- Analyze two Avijatra Board Questions URLs (`/board-questions/hsc/chb-2024` and `/board-questions/hsc/chb-2024/mcq-hsc---পদার্থ-বিজ্ঞান-২য়-পত্র?subject=...`), fix the hub-vs-leaf crawling gap, extract full details/answers/diagrams, and save them cleanly into organized folders.

## Actions Taken & Findings
1. **Structural Analysis:**
   - Confirmed `/board-questions/<level>/<board-year>` pages (435 total in `sitemap.xml` across HSC, SSC, JSC) are **hub pages** listing separate subject-level **MCQ** (`/mcq-...`) and **CQ / সৃজনশীল** (`/cq-...`) papers.
   - Confirmed every subject leaf page renders full public SSR `Board Exam Question` cards with intact LaTeX math (`$...$`), all 4 MCQ options, **green-highlighted correct answers directly in the DOM** (`bg-emerald-50` / `bg-emerald-500`) + Schema.org `QAPage` JSON-LD fallback, and attached Cloudinary diagram image URLs (`res.cloudinary.com/...webp`).
2. **Full 2-Level Board Questions Crawl (`scripts/download_avijatra_board_questions.js`):**
   - Removed the 120 old flat hub-FAQ stub JSONs from `03_board_questions/`.
   - Scanned all **435** HSC/SSC/JSC board-year hubs (**429 active hubs**) → discovered **9,366** subject leaf URLs (`4,683 MCQ` + `4,683 CQ`).
   - Extracted and organized **4,179+ subject papers** cleanly under:
     `downloads/11_Site_Deep_Downloads/avijatra_com/03_board_questions/<LEVEL>/<BOARD_YEAR>/<MCQ|CQ>/<Subject>.json`
     - **HSC**: 1,171+ MCQ papers (`27,363+` MCQs) + 1,413+ CQ papers (`11,055+` CQs)
     - **SSC**: 934 MCQ papers (`23,781` MCQs) + 616 CQ papers (`4,984` CQs)
     - **JSC**: 42 MCQ papers (`685` MCQs)
   - Verified all 7 active papers under `HSC/chb-2024/` including `MCQ/HSC_-_পদার্থ_বিজ্ঞান_২য়_পত্র.json` (`30` MCQs, `29` w/ answers, `3` diagrams), `MCQ/HSC_-_পদার্থ_বিজ্ঞান_১ম_পত্র.json` (`19` MCQs), `MCQ/HSC_-_ICT.json` (`3` MCQs), `MCQ/HSC_-_জীববিজ্ঞান_২য়_পত্র.json` (`1` MCQ), and all 3 CQ papers (`Physics 1st`, `Physics 2nd`, `ICT`).
   - Cleaned trailing `<div class="grid` stem artifacts across all saved JSONs and added `--resume` support + lower concurrency (`8`) to `scripts/download_avijatra_board_questions.js`.
3. **Unified Dataset & Tracker Sync (v3.4):**
   - Merged `avijatra_board_mcqs_all.json` into `scripts/normalize_campus365_mcqs.js` → **150,968 unique deduplicated MCQs** (`174.05 MB` JSON + `114.45 MB` UTF-8 CSV).
   - Updated `scripts/generate_tracker_xlsx.js` (v3.4, `W6-04` row added), `package.json`, `PROGRESS_TRACKER.md`, and pushed to GitHub.
   - Grand Total Local Archive: **16,872 files | 13,835.12 MB (13.51 GB)**.

## Files Created / Modified
- `scripts/download_avijatra_board_questions.js`
- `scripts/normalize_campus365_mcqs.js`
- `scripts/generate_tracker_xlsx.js`
- `package.json`
- `data/avijatra_board_manifest.json`
- `data/unified_mcq_stats.json`
- `Collection_Master_Tracker.xlsx` (v3.4)
- `PROGRESS_TRACKER.md` (v3.4)
- `conversations/2026-12-25_session-07_avijatra-board-questions-hsc-ssc-jsc.md`
- `conversations/README.md`

## Open Items & Next Steps
- Optional: Run `node scripts/download_avijatra_board_questions.js --resume` to fill in any remaining transient-timeout subject leaves across the 9,366 board URLs.
