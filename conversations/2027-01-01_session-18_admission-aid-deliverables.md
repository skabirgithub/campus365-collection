# Session 18 — Admission Aid Dataset Shareables, QA Fixes & 2026–27 Admission Circulars

- **Date:** 2027-01-01
- **Phase / Wave:** Phase 3 — Wave 16 (Partner Dataset Packaging & Delivery)
- **Status:** Completed

## User Requests
- Read the two incoming specification files placed locally in `Admission Aid/` (`Admission_Aid_Data_Form.xlsx` and `Campus365_QuestionBank_UI_Screens.pdf`), fulfill all requested dataset priorities from existing verified local collections plus live internet search for missing official information, package the shareables to exact schema/packaging specs, upload to Google Drive, and email the Drive URL and instructions to the requested recipients.

## Actions Taken & Findings
1. **Complete Specification Audit (`11` Excel Sheets + `11` UI PDF Pages):**
   - Inspected all 11 sheets (`শুরু এখানে`, `চেকলিস্ট`, `১ শুধু নিয়ম দরকার`, `২ পেপার`, `৩ প্রশ্ন`, `৪ অনুচ্ছেদ`, `৫ ছবি`, `৬ ভর্তি তথ্য`, `৭ উত্তর ঠিক করা`, `লেখার নিয়ম`, `তালিকা`), all Excel data validations, and all green auto-check formulas (`<= 20 papers`, `<= 2,000 questions` per workbook).
2. **Priority 1 (`১ শুধু নিয়ম দরকার` — `60/60` RU & GST Historical Rules):**
   - Verified year-specific duration, MCQ counts, marks per correct answer, negative marking, optional-subject rules, and official sources for all **48 rules-only** RU & GST papers plus all **12 unkeyed 2024–25 / 2025–26** RU & GST papers (including historical shifts such as 2019–20 RU 60-MCQ/50-min hybrid format, 2016–19 RU A 100-MCQ format, 2017–18 RU J-IBA 50-MCQ format, 2020–21 vs 2021–26 GST A optional rules, and 2024–26 RU B Commerce 92-printed / 80-answered optional rules).
3. **Priority 2 (`৭ উত্তর ঠিক করা` — `12/12` Doubtful Questions + `5/5` Stuck Papers):**
   - Resolved all **12 doubtful MCQs** with authoritative citations (NCTB HSC/SSC textbooks, Bangla Academy dictionaries, Oxford/Cambridge Dictionaries, Bangladesh Companies Act 1994), fixing incorrect keys (e.g., `RU_B_2023-24` Q63 → B, Q66 → D, Q80 → B; `GST_C_2020-21` Q82 → D), marking valid multi-answer questions (`C,D`), and annotating the time-sensitive cyclone item (`RU_A_2023-24_G3` Q58).
   - Diagnosed and patched all **5 stuck HTML papers** (`DU_A_2016-17_EN` `<frac>`, `DU_A_2017-18_EN` Q58 MathML / Q76 inline `style=` / `<mmultiscripts>`, `DU_A_2019-20_EN` Q29 template leak & `<mmultiscripts>`, `JU_A_2024-25_S2` Q11 `<code>` tag, and `JU_H_2018-19_S1` missing Q44) into `source/stuck_papers_fixed/`.
4. **Priority 3 (`৬ ভর্তি তথ্য` — Live 2026–27 Admission Circulars):**
   - Verified and populated **48 live 2026–27 unit rows across 20 Bangladesh universities** (`DU`, `RU`, `CU`, `JU`, `GST`, `BUET`, `KUET`, `RUET`, `CUET`, `BUTEX`, `MIST`, `IUT`, `BUP`, `JnU`, `KU`, `SUST`, `Medical_MBBS`, `Dental_BDS`, `AFMC`, `ACAS`, `NU`) with official URLs, application windows, exam dates, fees, seats, and Bangla/English GPA eligibility checked on `2027-01-01`.
5. **Priority 4 (3 Strict-Schema Shareable Packages — `50` Papers / `4,433` MCQs / `120` Local Images):**
   - Built `scripts/build_admission_aid_deliverables.js` preserving all template formatting, data validations, and green formulas with built-in zero-defect formula & case-insensitive duplicate-option validation:
     - **Primary Package (`Campus365_Admission_Aid_Dataset_Shareable.zip`):** `20/20` papers (`পাঠানোর জন্য তৈরি`), `1,890` MCQs, `62` local images (`<= 400 KB`), `2` passages, plus all global sheets (`60/60` rules, `12/12` + `5/5` fixes, `48` admission rows, `21/21` checklist).
     - **Companion Batch 02:** All `12/12` unkeyed RU & GST 2024–25 / 2025–26 papers (`821` MCQs, `9` local images, `3` passages).
     - **Companion Batch 03:** `18/18` additional recent Engineering, Medical, Dental, Agri, CU, SUST, and BUP papers (`1,722` MCQs, `49` local images).
6. **Cloud Upload & Email Handoff:**
   - Uploaded all 5 shareable artifacts (`3` ZIPs + standalone `questions.xlsx` + `DELIVERY_NOTES_AND_QA_REPORT.md`) to Google Drive (`18_Admission_Aid_Shareables`), enabled reader sharing for the requested team recipients, and sent the formatted HTML handoff email with direct links and import instructions.
7. **`mcqassets/` Organized Image Folder & SQL v2.2/v2.3 Complete 96-University Upgrade:**
   - Built `scripts/organize_mcqassets_and_tag_sql.js` (`714` MCQ figures/SVGs incl. `12` extracted inline SVGs) and `scripts/build_all_universities_directory_and_sql_v23.js` + `data/bd_universities_seed.js` covering **all 96 Bangladesh Universities** (`64` Public/Engineering/Agricultural/Science & Tech/Medical/Defence/National/Clusters + `32` Top UGC-Approved Private Universities) with full 10-point bilingual profiles (briefs, `192` local SVG logos/banners in `mcqassets/universities_media/`, Google Maps lat/lng + URLs, units, `74` live 2026–27 schedules, official websites/portals/circulars/samples, campus facilities, residential halls & staying info, step-by-step travel routes, and helplines/emails).
   - Upgraded BOTH Master SQL databases (`2015–2026` Flagship: `14` tables, `13` verified views, `96` universities, `38,553` MCQs, `50,528` appearances, `1,221` written Qs, `15,874` relations, `500` media rows; `1988–2026` Full: `51,351` MCQs, `66,252` appearances, `977` media rows) + built 5-sheet `Bangladesh_All_Universities_Master_Directory_Public_Private.xlsx` + `mcqassets.zip` (`906` local files, `0` missing, `0` external links) + downloaded official AIUB sample PDFs; synced all updates to Google Drive, shared with all 3 requested team members, and emailed full links & integration instructions.

## Files Created / Modified
- `scripts/build_admission_aid_deliverables.js` — reusable, sanitized builder & formula validator for Admission Aid deliverables.
- `.gitignore` — ignored local `Admission Aid/` incoming partner folder.
- `conversations/2027-01-01_session-18_admission-aid-deliverables.md` & `conversations/README.md` — session log added.
- Local artifacts (gitignored under `downloads/18_Admission_Aid_Deliverables/`): 3 shareable ZIPs, standalone `questions.xlsx`, and `DELIVERY_NOTES_AND_QA_REPORT.md`.

## Open Items & Next Steps
- Await Admission Aid team feedback after importing Batch 01–03; additional batches from the 1,000-exam 2015–2026 Master SQL database can be exported on demand using `scripts/build_admission_aid_deliverables.js`.
