# Campus365 App-Ready Master Relational Database Guide (`v2.0`)

This guide documents the **Campus365 Bangladesh University Admission Master Relational Database (`campus365_app_master`)** designed specifically for building fast, interactive, offline-capable web and mobile admission practice apps (Next.js, Supabase/PostgreSQL, Flutter, React Native, or SQLite).

---

## 1. Release Package Contents (`15_App_Master_Release/`)

| File | Format | Purpose |
|---|---|---|
| `campus365_app_master.sqlite` | SQLite 3 (standalone `DELETE` mode) | Drop-in embedded DB for mobile apps (Flutter/React Native), Electron, or Node/Python backends |
| `campus365_app_master.sql` | Portable SQL (SQLite 3 & PostgreSQL 14+ / Supabase) | Full DDL + batched `INSERT`s + 26 indexes + 8 views |
| `campus365_app_master.sql.gz` | Gzip-compressed SQL | Fast transfer / CI/CD seeding |
| `campus365_app_master_sql.zip` | ZIP archive | Windows-friendly download bundle |
| `campus365_app_master_schema.sql` | Schema-only SQL | Version-controlled schema in `data/campus365_app_master_schema.sql` |
| `campus365_local_media_images.zip` | Local Image Bundle (`media/images/**` + `media_manifest.json`) | **Zero external image links** — every stem/option/explanation figure & offline SVG bundled locally |
| `media/media_manifest.json` | JSON manifest | Full SHA-256 + section + position index mapping for every media asset |
| `app_master_summary.json` | JSON telemetry | Exact row counts, verification audit, repetition network stats |

---

## 2. Quick Import Commands

### SQLite 3 (Instant Local / Mobile App)
```bash
sqlite3 campus365_app.db < campus365_app_master.sql
```

### PostgreSQL 14+ / Supabase
```bash
psql -d campus365_app -f campus365_app_master.sql
```
*(All `CREATE TABLE`, `INSERT`, `CREATE INDEX`, and `CREATE VIEW` statements use standard ANSI SQL compatible with both SQLite 3 and PostgreSQL 14+.)*

---

## 3. Normalized Relational Schema (`11` Tables + `26` Indexes + `8` Views)

### Dimension Tables
1. **`universities`** — Clean registry of all 49 Bangladesh universities/clusters with English & Bangla names, cluster category (`Public General (Big 4)`, `Engineering`, `Medical & Nursing`, `GST Cluster`, `Agricultural`, `Science & Technology`, etc.), exam counts, and year coverage.
2. **`units`** — University × Unit catalog (e.g., `DU — A`, `JU — D`, `RU — C`, `BUET — Engineering`, `GST — A`) linked via `university_id`.
3. **`subjects`** — Cleanly normalized 27 canonical admission subjects (`PHY`, `CHE`, `HMATH`, `MATH`, `BIO`, `ENG`, `BAN`, `ICT`, `GK`, `ACC`, `BOM`, `FIN`, etc.) with Bangla/English labels and stream (`Science`, `Commerce`, `Humanities`, `Common`).
4. **`chapters`** — Subject × Chapter taxonomy with precomputed `question_count`, `total_appearances`, and `high_yield_count`.
5. **`exams`** — All `1,689` previous-year admission exam papers with `university_id`, `unit_id`, `session`, `exam_year`, `shift_or_group`, `version_lang`, `duration_min`, `total_marks`, `negative_marking`, and `qa_status`.

### Core Question, Repetition Graph, Media & QA Tables
6. **`canonical_questions`** — All `51,843` unique deduplicated MCQs:
   - **Zero external image links** in `stem`, `stem_rich`, `option_a..d`, `explanation`, or `primary_media_path`.
   - **Multi-tier easy-to-understand explanations**:
     - `explanation_short` — 1 crisp student-friendly summary sentence (for quick feedback toast / flashcards).
     - `explanation_detailed` — formatted structured study card (`✅ Correct Answer`, `💡 Explanation / Concept`, `📚 Subject & Chapter`, `🎯 Exam History`).
     - `explanation_quality` — transparent badge enum: `rich_author` | `rich_blind_proof` | `rich_curated` | `structured_guide` | `qa_hold`.
   - **Repetition & Yield metrics**: `repetition_count`, `distinct_universities`, `distinct_units`, `distinct_years`, `first_year`, `last_year`, `importance_score`, `importance_tier` (`Must-Know`, `High-Yield`, `Moderate`, `Standard`).
7. **`question_appearances`** — All `66,826` exact exam appearances linking `canonical_id` ↔ `exam_id` ↔ `(university_id, unit_id, session, exam_year, shift_or_group, question_no)`.
8. **`question_relations`** — **Explicit Directed Repetition Graph** linking pairs of appearances for repeated questions chronologically (`source_year <= target_year`):
   - `relation_type`:
     - `cross_university` — Same question repeated across two different universities (e.g., `DU A 2019-20 → GST A 2023-24 (+4y)`).
     - `same_university_cross_unit` — Repeated across different units of the same university (e.g., `JU A → JU D`).
     - `same_university_cross_year` — Repeated in the same university & unit in a later year.
     - `same_exam_multi_shift` — Repeated across shifts/sets in the same session.
   - `year_gap` — Exact number of years between original appearance and repeat appearance.
9. **`question_media`** — **100% Local Image Mapping** (zero external hotlinks!):
   - `canonical_id`, `section` (`stem` | `option_a` | `option_b` | `option_c` | `option_d` | `explanation`), `position_index` (`1, 2, 3...`), `local_path` (`media/images/...`), `mime_type`, `file_size_bytes`, `sha256`, `origin_type` (`downloaded_original` | `gold_figure` | `fallback_offline_svg` | `placeholder_diagram_svg`), `alt_text`.
10. **`question_cross_checks`** — Full verification audit trail across Gold Drive Publications, 18 independent Blind-Solver Engineering/IUT/BUTEX key sets, Avijatra HSC/SSC Board MCQs, Avijatra Academic Practice, Unified 150k MCQ dataset, and Editorial Conflict QA.
11. **`chapter_weightage`** — Pre-aggregated University × Subject × Chapter matrix for instant dashboard charts & syllabi heatmaps.

---

## 4. Ready-to-Use App Queries

### A. Filter Practice Feed (Subject + Chapter + High-Yield + Verified Only)
```sql
SELECT *
FROM v_app_question_feed
WHERE subject_code = 'PHY'
  AND importance_tier IN ('Must-Know', 'High-Yield')
  AND verification_status NOT IN ('held', 'needs_key')
ORDER BY importance_score DESC, repetition_count DESC
LIMIT 25 OFFSET 0;
```

### B. Load Full Question Card with Local Media (Ordered by Section & Position)
```sql
-- 1) Fetch question
SELECT * FROM v_app_question_feed WHERE canonical_id = 'C365-ADM-011956';

-- 2) Fetch all local images mapped to exact section & position
SELECT section, position_index, local_path, mime_type, origin_type, alt_text
FROM question_media
WHERE canonical_id = 'C365-ADM-011956'
ORDER BY section, position_index;

-- 3) Fetch full repetition timeline across universities, units & years
SELECT source_university, source_unit, source_session,
       target_university, target_unit, target_session,
       year_gap, relation_type, relation_label
FROM question_relations
WHERE canonical_id = 'C365-ADM-011956'
ORDER BY source_year, target_year;
```

### C. "Questions Repeated Between DU and GST" (Interactive Comparison Tool)
```sql
SELECT DISTINCT q.canonical_id, q.subject_group, q.chapter, q.stem, q.correct_answer, r.relation_label
FROM question_relations r
JOIN canonical_questions q ON q.canonical_id = r.canonical_id
WHERE (r.source_university = 'DU' AND r.target_university = 'GST')
   OR (r.source_university = 'GST' AND r.target_university = 'DU')
ORDER BY q.importance_score DESC
LIMIT 50;
```

### D. University-to-University Repetition Heatmap / Network Graph
```sql
SELECT source_university, target_university, shared_unique_questions, total_repeat_links, avg_year_gap
FROM v_repetition_network_edges
WHERE relation_type = 'cross_university'
ORDER BY shared_unique_questions DESC
LIMIT 30;
```

### E. Full Past-Year Exam Simulator (Ordered by Original Question Number)
```sql
SELECT a.question_no, q.canonical_id, q.subject_group, q.stem,
       q.option_a, q.option_b, q.option_c, q.option_d,
       q.correct_key, q.explanation_short, q.explanation_detailed,
       q.has_media, q.primary_media_path, q.repeated_in_summary
FROM question_appearances a
JOIN canonical_questions q ON q.canonical_id = a.canonical_id
WHERE a.university = 'DU' AND a.unit = 'A' AND a.session = '2023-24'
ORDER BY a.question_no ASC;
```

---

## 5. Serving Local Media in Your App
Unzip `campus365_local_media_images.zip` into your app's static public directory (e.g., Next.js `public/` or Flutter `assets/`):
- Every `question_media.local_path` is a clean POSIX relative path starting with `media/images/...`
- Example: `<img src="/${media.local_path}" alt="${media.alt_text}" />`
- Group `question_media` rows by `section` (`stem`, `option_a`, `option_b`, `option_c`, `option_d`, `explanation`) and render in `position_index` ascending order.
- **Zero external CDNs required** — works 100% offline!
