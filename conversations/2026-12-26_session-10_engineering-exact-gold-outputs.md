# Session 10 — Exact Gold Output Build for BUET, KUET, RUET, CUET & CKRUET

- **Date:** 2026-12-26
- **Phase / Wave:** Phase 2 — Wave 8 (Engineering Exact Gold Publications)
- **Status:** Completed (91/91 sets validated PASS)

## User Requests
- Build exact output files matching the Campus365 `question-bank-engine` & `Publication/` Gold templates for all questions of **BUET, KUET, RUET, CUET** (and **CKRUET** Engineering Cluster).

## Actions Taken & Findings
1. **Extracted Exact Gold Spec & Templates:** Audited `question-bank-engine` (`AGENTS.md`, `PLAYBOOK.md`, `questions.template.json`, `keys.template.json`, `source.template.md`, `validate.py`, `preview.py`) and the Gold `Offline-Interactive-Exam.html` shell (`const EXAM = {...}`, OMR bubble sheet supporting A–E / ক–ঙ, timer, Instant Explanation Mode, dark theme, `held` non-scored items).
2. **Mirrored Drive Engineering JSON Sources (`scripts/sync_drive_engineering_sources.js`):** Downloaded all **106 structured JSON files** for BUET, CKRUET, CUET, KUET, and RUET (`json_mcq/`, `json_written/`, `real_mcq_exams/`, `by_subject/`) from the Drive Engineering archive into `.gitignore`d `downloads/13_Engineering_Exact_Outputs/00_drive_raw_json/`.
3. **Built Exact Gold Outputs (`scripts/build_engineering_exact_outputs.js`):**
   - Cross-merged Avijatra Admission + SattAcademy Open + Drive Engineering JSONs + SQLite cross-verification index (`46,495` keyed stems) + `25` Written exam sessions (`BUET`, `KUET`, `RUET`, `CUET`).
   - Built **91 complete Gold sets** (`49` Bangla-Version keyed sets + `42` English-Version full-paper sets) under `downloads/13_Engineering_Exact_Outputs/Publication/<UNI>/`:
     - **BUET:** 24 sets (`12` Bangla, `12` English) — `1,815` MCQs (`659` verified, `44` solved, `1,112` held) + `712` Written questions.
     - **KUET:** 23 sets (`12` Bangla, `11` English) — `1,610` MCQs (`608` verified, `32` solved, `970` held) + `51` Written questions.
     - **RUET:** 17 sets (`8` Bangla, `9` English) — `725` MCQs (`305` verified, `22` solved, `398` held) + `136` Written questions.
     - **CUET:** 15 sets (`9` Bangla, `6` English) — `883` MCQs (`373` verified, `23` solved, `487` held).
     - **CKRUET:** 12 sets (`8` Bangla, `4` English) — `715` MCQs (`289` verified, `32` solved, `394` held).
   - Every set contains: `questions.json`, `keys.json`, `source.md`, a packaged `<UNI>_<Unit>_<session>_<Version>_Set-1.zip`, and an exact Gold `Campus365_<UNI>_Unit-<Unit>_Admission-<session>_<Version>_Offline-Interactive-Exam.html` (with 100% offline LaTeX math formatting and attached Written section), plus per-university `TRACKER.md` & `index.html` and master `Publication/index.html`.
4. **Strict Validation (`scripts/validate_sets.js`):** Ported `validate.py` 1-to-1 to Node.js and validated all **91 / 91 sets → `PASS (0 errors)`**.

## Files Created / Modified
- `scripts/sync_drive_engineering_sources.js` — Env-var-parameterized Drive Engineering JSON synchronizer.
- `scripts/build_engineering_exact_outputs.js` — Exact Gold set (`questions.json`, `keys.json`, `source.md`), ZIP, HTML, and portal generator.
- `scripts/validate_sets.js` — Faithful Node.js port of `question-bank-engine/scripts/validate.py`.
- `package.json`, `conversations/2026-12-26_session-10_engineering-exact-gold-outputs.md`, `conversations/README.md`.

## Open Items & Next Steps
- Decide whether to upload the **49 Bangla-Version keyed sets** (or all 91 sets) into Drive `Publication/<UNI>` and/or `Resources and Books/13_Engineering_Exact_Outputs/`.
- Unlock & double-verify the `held` keys on the 42 English-Version full-paper sets (including BUET 2024–25, CUET 2025–26, KUET 2024–25, CKRUET 2020–24) using the archived Drive PDFs (`BUET_Question_Bank_(2026-27).pdf`, `KUET/RUET/CUET_Question_Bank_2025-26.pdf`) or a two-route blind solver pass.
