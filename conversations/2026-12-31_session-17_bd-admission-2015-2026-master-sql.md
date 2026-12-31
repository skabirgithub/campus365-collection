# Session 17 — Clean Bangladesh University Admission Master SQL (2015–2026 Flagship & Full 1988–2026 Archive)

- **Date:** 2026-12-31
- **Phase / Wave:** Phase 3 — Wave 15 (Production Bangladesh University Admission SQL v2.1)
- **Status:** Completed

## User Requests
- Prepare a clean master SQL file containing all Bangladesh university admission test questions (2015–2026), all universities, all units, verified answers, explanations, and per-question repetition relationships by exam, unit, university, and year, and upload to Google Drive.

## Actions Taken & Findings
- Audited `campus365_app_master.sqlite` and identified 3 cleanup improvements:
  1. Excluded 9 non-university HSC Education Boards (`BB`, `CB`, `CHB`, `DB`, `DIB`, `JB`, `MSB`, `RB`, `SB`) and 6 PSC/BCS/BTEB entries so `universities` contains 100% genuine Bangladesh universities & admission clusters.
  2. Normalized 15 Bengali-titled 2025–26 & 2026–27 admission sets (`DU`, `GST`, `NU`, `DU_7_Colleges`, `Medical_MBBS`) with ASCII years & clean unit codes, and normalized bare-year unit labels (`2025`/`2026`/`GROUP` → `Combined`).
  3. Ingested **`1,742` written admission questions** (`1,221` from 2015–2026 across `MIST`, `BUET`, `BUTEX`, `KUET`, `RUET`, `CUET`) into a dedicated `written_questions` table so `MIST` and written engineering papers are included alongside all MCQs.
  4. Upgraded `question_relations` with explicit `source_exam_id` and `target_exam_id` plus `v_question_repetition_by_exam_unit_uni_year` and `v_university_overview` (12 tables, 28 indexes, 10 views).
- Built & 100% verified via fresh `:memory:` SQLite re-import (`scripts/build_bd_admission_2015_2026_master_sql.js`):
  - **Flagship 2015–2026 (`campus365_bd_university_admission_2015_2026_master.sql`, `84.68 MB` / `.sql.gz` `7.71 MB` / `.sqlite` `108.55 MB`):** **51 Bangladesh Universities**, **181 Units**, **1,000 Exams**, **38,553 Unique MCQs**, **50,528 Appearances**, **1,221 Written Qs**, **15,874 Repetition Relationships** (`3,989` cross-university, `2,011` cross-unit, `1,174` cross-year, `8,700` multi-shift), **23,475 Cross-Checks**, **488 Local Media Rows** (`0` external URLs, `0` board codes, `0` out-of-range years, verified in `2.14s`).
  - **Complete 1988–2026 (`campus365_bd_university_admission_all_years_1988_2026_master.sql`, `115.89 MB` / `.sql.gz` `10.13 MB`):** **52 Universities**, **193 Units**, **1,741 Exams**, **51,351 Unique MCQs**, **66,252 Appearances**, **1,742 Written Qs**, **21,153 Repetition Relationships** (verified in `3.14s`).
- Uploaded complete release package to Google Drive (`Resources and Books / 17_BD_University_Admission_SQL_2015_2026/`) and pushed sanitized script, schema SQL, summary JSON, and logs to GitHub `main`.

## Files Created / Modified
- `scripts/build_bd_admission_2015_2026_master_sql.js`
- `data/campus365_bd_admission_2015_2026_schema.sql`
- `data/admission_sql_2015_2026_summary.json`
- `package.json`, `conversations/2026-12-31_session-17_bd-admission-2015-2026-master-sql.md`, `conversations/README.md`
