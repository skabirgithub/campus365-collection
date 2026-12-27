# Conversation History Archive (`conversations/`)

This directory stores structured, sanitized chronological logs of every AI-assisted planning, research, and collection session for **Campus365 Collection** so any new agent or contributor can trace *why* decisions were made, *what* was verified, and *where* work left off.

> **Privacy Policy:** Because this is a public repository, conversation logs must NEVER include private Google Drive folder links, personal email addresses, API keys, passwords, or private local credentials.

---

## Session Index

| Session ID | Date | Topic | Key Deliverables / Outcomes | Log File |
| :---: | :---: | :--- | :--- | :--- |
| **Session 00** | 2026-12-24 | Sibling Campus365 Admission Context | Guccho (GST) & Rajshahi University (RU) admission test analysis & production template pipeline (sibling track) | [2026-12-24_session-00_campus365-sibling-context.md](./2026-12-24_session-00_campus365-sibling-context.md) |
| **Session 01** | 2026-12-25 | Phase 1 Discovery, Deep Dive & Repo Setup | Discovered & live-verified 120 sources / 85 websites, crawled 278 official `nu.ac.bd` files, added Talimit.Net & Avijatra, built 8-sheet `Collection_Master_Tracker.xlsx`, `PROGRESS_TRACKER.md`, `PROJECT_CONTEXT.md`, and portable scripts | [2026-12-25_session-01_discovery-and-deep-dive.md](./2026-12-25_session-01_discovery-and-deep-dive.md) |
| **Session 02** | 2026-12-25 | Phase 2 Wave 1 Bulk Downloads & Live Tracking | Added `downloads/` to `.gitignore`, downloaded 278/278 NU official files (388.9 MB), 222/230 NBR/BB/BIBM/CEVTA/MoF/BOU PDFs (495.3 MB), and 5 GitHub MCQ/CS repos (133.9 MB), synced live `download_manifest.json` into 9-sheet Excel tracker & `PROGRESS_TRACKER.md` | [2026-12-25_session-02_wave1-bulk-download.md](./2026-12-25_session-02_wave1-bulk-download.md) |
| **Session 03** | 2026-12-25 | Phase 2 Waves 2 & 3 Full Collection (3.22 GB) | Organized 42 BCS JSON files, downloaded 21 BD statutory acts, 25 Gutenberg NU English classics, 9 Bangla Wikisource classics, 16 OpenStax NU textbooks (1.42 GB), crawled 30 BD Job/Bank/Tax/Law/NU portals (3,863 posts/pages + 204 direct PDFs + 1,669 Drive links indexed), upgraded Excel tracker to 10 sheets (v3.0) | [2026-12-25_session-03_wave2-3-full-collection.md](./2026-12-25_session-03_wave2-3-full-collection.md) |
| **Session 04** | 2026-12-25 | NU All-Department Books & 9,199 Writers Catalog (5.77 GB) | Extracted 9,199 prescribed writers/books from 246 NU syllabi, cataloged 2,810 BOU PDFs & downloaded 480 more BOU university PDFs (386.3 MB), downloaded 18 more OpenStax textbooks (2.02 GB), 46 more Gutenberg NU English books (Year 1–Masters), and 10 DOAB/Archive.org dept books; upgraded Excel tracker to 11 sheets (v3.1) | [2026-12-25_session-04_nu-all-books-collection.md](./2026-12-25_session-04_nu-all-books-collection.md) |
| **Session 05** | 2026-12-25 | Unified 19,812 MCQs, Complete BOU Library & Public Drive PDFs | Normalized 19,812 deduplicated MCQs (JSON + UTF-8 CSV), downloaded 2,560/2,571 official BOU PDFs (1.47 GB), downloaded 111 public Google Drive PDFs (504.4 MB) via `gdrive readonly`, synced v3.2 Excel & MD trackers and pushed to GitHub | [2026-12-25_session-05_unified-mcqs-bou-gdrive.md](./2026-12-25_session-05_unified-mcqs-bou-gdrive.md) |
| **Session 06** | 2026-12-25 | Deep Downloads: SattAcademy, Avijatra & Talimit (13.19 GB / 107,753 MCQs) | Downloaded 299 SattAcademy open handnotes + 1,300/1,300 PDF question scans (1.34 GB), extracted 94,105 Avijatra structured questions (2,373 files), crawled all 1,444 Talimit posts & downloaded 369 PDFs (4.15 GB), expanded unified MCQ dataset to 107,753 unique MCQs, synced v3.3 Excel & MD trackers | [2026-12-25_session-06_sattacademy-avijatra-talimit-deep.md](./2026-12-25_session-06_sattacademy-avijatra-talimit-deep.md) |
| **Session 07** | 2026-12-25 | Avijatra 2-Level Board Questions Crawl (HSC/SSC/JSC — 150,968 MCQs) | Followed all 435 HSC/SSC/JSC board-year hubs → 9,366 MCQ & CQ subject leaves, saved 4,179+ papers organized as `<LEVEL>/<BOARD_YEAR>/<MCQ\|CQ>/<Subject>.json` with 44,383 unique Board MCQs (99.4% w/ verified answers), 12,829 unique CQs & 8,422 diagram links; expanded unified dataset to 150,968 MCQs & synced v3.4 trackers | [2026-12-25_session-07_avijatra-board-questions-hsc-ssc-jsc.md](./2026-12-25_session-07_avijatra-board-questions-hsc-ssc-jsc.md) |
| **Session 08** | 2026-12-26 | 72-Hour BD University Admission Open Database v1.0 (47,268 MCQs / 59 Unis) | Synced 249 Gold Drive Publications (DU/JU/RU/GST = 28,898 MCQs), crawled 3,852 Avijatra Admission papers (35,280 MCQs across 59 universities) & 3,511 SattAcademy open MCQs, built indexed SQLite DB + repetition/importance/chapter/verification analytics, exported Master 6-sheet Excel, 28 per-uni `.xlsx`, 4 CSVs & 27 Offline Interactive HTML Practice Sheets | [2026-12-26_session-08_72hr-admission-open-db-v1.md](./2026-12-26_session-08_72hr-admission-open-db-v1.md) |
| **Session 09** | 2026-12-26 | Portable SQL Export, Local-to-Drive Sync & Team Handoff | Generated & 100%-verified full portable SQL dump (`57.96 MB` SQL / `6.33 MB` ZIP / `4.8 KB` schema + 4 analytical views), synced 111 new files (`650.59 MB`) into Drive `Resources and Books` (complete `12_Admission_Database_Pipeline/` + v3.5 trackers), and emailed the team with the SQL attachment, Drive links, and next-step action items | [2026-12-26_session-09_sql-export-drive-sync-and-handoff.md](./2026-12-26_session-09_sql-export-drive-sync-and-handoff.md) |
| **Session 10** | 2026-12-26 | Exact Gold Outputs: BUET, KUET, RUET, CUET & CKRUET (91 Sets) | Mirrored 106 Drive Engineering JSONs + cross-merged Avijatra & SattAcademy; built **91 exact Gold sets** (`questions.json`, `keys.json`, `source.md`, ZIP, and exact `Offline-Interactive-Exam.html`) across BUET (24), KUET (23), RUET (17), CUET (15), and CKRUET (12) totaling `5,748` MCQs + `899` Written Qs — **91/91 PASS** on strict `validate.py` rules | [2026-12-26_session-10_engineering-exact-gold-outputs.md](./2026-12-26_session-10_engineering-exact-gold-outputs.md) |
| **Session 11** | 2026-12-27 | Engineering Blind Double-Check Solving (+1,399 Keys), 32 Remaining Universities (472 Sets) & Drive Sync | Blind-solved & numerically verified 10 newest flagship Engineering full papers (`822/965` solved) + cross-lingual option matching (`3,786/5,748` Engineering keys unlocked, `91/91 PASS`); built exact Gold outputs for **32 more universities** (`472` sets, `17,251` MCQs, `96.5%` verified, `472/472 PASS`); synced all **37 universities (563 sets)** to Drive `Publication/` & `Resources and Books` | [2026-12-27_session-11_engineering-blind-solve-and-32-unis-gold.md](./2026-12-27_session-11_engineering-blind-solve-and-32-unis-gold.md) |
| **Session 12** | 2026-12-27 | Complete 45-University Gold Coverage (`IUT`, `MIST`, `BUTEX`, `SBAU`, `NU`, `JUST` + Blind Solving) & Full Drive `Publication/` Sync | Pulled 89 extra Drive files (`IUT` 14 MCQ, `MIST` 10 Written, `BUTEX` EN/Written, `NU`, `JUST`); blind-solved 8 newest `IUT`/`BUTEX` papers (`687/760` = `90.4%`); built all **40 remaining universities** (`523/523` MCQ `PASS` + `19` Written = `542` sets, `19,956` MCQs `92.0%` keyed); rebuilt Admission DB v1.2 (`51,843` unique MCQs, `66,826` appearances) & synced every university to Drive `Publication/` & `Resources and Books` | [2026-12-27_session-12_all-45-universities-complete-and-drive-pub-sync.md](./2026-12-27_session-12_all-45-universities-complete-and-drive-pub-sync.md) |
| **Session 13** | 2026-12-27 | App-Ready Master Relational SQL (`v2.0`), Local Media Archive (`0` External Links), Repetition Graph & Answer Cross-Check | Downloaded 535/559 external images locally + generated offline SVGs (`1,098` `question_media` mappings, `0` external URLs); cross-checked 51,843 MCQs across 6 corpora (`25,720` audit rows, `471/471` conflicts resolved/audited, `15` wrong keys fixed); built `campus365_app_master` (`11` tables, `26` indexes, `8` views, `21,339` `question_relations` repetition edges, `18,680` rich explanations + `28,350` bilingual study cards); 100% verified SQL import parity; synced to Drive & GitHub | [2026-12-27_session-13_app-master-sql-media-and-explanations.md](./2026-12-27_session-13_app-master-sql-media-and-explanations.md) |
| **Session 14** | 2026-12-27 | National & International Medical Exams Collection (`727` Docs / `1.53 GB` + `204,606` Open Medical MCQs) | Cataloged 40+ national & international medical exam systems across 18+ countries (FCPS, MCPS, BSMMU MD/MS, BMDC, UKMLA/PLAB, MRCP, MRCS/FRCS, MRCOG, MRCPCH, MRCPsych, FRCA, FRCR, FRCEM, FRCOphth, FRCPath, MRCGP, USMLE, COMLEX, ABMS Boards, MCCQE, AMC, MRCPI, SMLE/DHA, CPSP FCPS, NEET-PG/FMGE, OET) + 29 coaching/open portals; downloaded & organized **727 verified files (`1,563.64 MB`)** by Country → Exam → Part → Specialty + **204,606 Open Medical MCQs** (`MedQA-USMLE` + `MedMCQA`); built 8-sheet `Medical_Exams_Master_Tracker.xlsx` & synced to Drive & GitHub | [2026-12-27_session-14_national-international-medical-exams-collection.md](./2026-12-27_session-14_national-international-medical-exams-collection.md) |
| **Session 15** | 2026-12-27 | Bangladesh MBBS (Phase I–IV Complete Program), WHO Clinical Handbooks, RCOG/RCPath & `250k+` Medical MCQs/Flashcards | Added full **Bangladesh MBBS Program (BMDC 2021 Phase I–IV)** (`115+` DGME/DMC/AFMC/DNMC/BMC/JMC/EMC/PMC/MMC PDFs + `17` BOU medical theory/practical textbooks + all `11` subject Card/Item/OSPE/OSCE/Video blueprints); downloaded **6 Official WHO Clinical Handbooks**, `10` UK RCOG Green-top & RCPath curricula, and `6` more global Hugging Face medical datasets (`Medical Meadow 33.9k Flashcards`, `HeadQA MIR`, `PubMedQA`, `MedXpertQA`, `MMLU-PRO-Health`, `MMLU-Medical`); upgraded `Medical_Exams_Master_Tracker.xlsx` to **10 sheets** & synced to Drive & GitHub | [2026-12-27_session-15_bangladesh-mbbs-and-deep-medical-expansion.md](./2026-12-27_session-15_bangladesh-mbbs-and-deep-medical-expansion.md) |

---

## Template for Future Sessions

Create `conversations/YYYY-MM-DD_session-XX_<short-slug>.md`:

```markdown
# Session XX — <Title>

- **Date:** YYYY-MM-DD
- **Phase / Wave:** e.g., Phase 2 — Wave 1
- **Status:** Completed / In Progress

## User Requests
- Bullet summary of user prompts in this session.

## Actions Taken & Findings
- What was downloaded, verified, parsed, or updated.

## Files Created / Modified
- List of workspace files added or updated.

## Open Items & Next Steps
- Exact handoff point for the next session.
```
