# Agent Onboarding & Operating Instructions (`AGENTS.md`)

Welcome to **Campus365 Collection**. Before making changes or starting collection tasks, follow these rules:

## 1. Mandatory Reading Order
1. Read **`PROJECT_CONTEXT.md`** for the full mission, Phase 1 completion state, Phase 2/3 roadmap, and technical caveats.
2. Read **`PROGRESS_TRACKER.md`** to see exact remaining checkboxes and target folder structure.
3. Check **`conversations/README.md`** and the latest log in **`conversations/`** to understand recent decisions and user preferences.

## 2. Single Source of Truth Rules
- **Excel Workbook (`Collection_Master_Tracker.xlsx`)** is generated programmatically by **`scripts/generate_tracker_xlsx.js`** using `data/nu_syllabus_raw.json` and `data/extra_direct_files.json`.
  - When adding new sources, websites, or updating statuses in bulk, update `scripts/generate_tracker_xlsx.js` and run `npm run build:tracker` so all 8 sheets, live formulas, hyperlinks, and dropdowns stay valid and never drift.
- Keep **`PROGRESS_TRACKER.md`** synchronized with `Collection_Master_Tracker.xlsx` after every wave/batch.

## 3. Verification & Quality Rules
- **Verify every new URL** before adding it (`npm run verify:urls`). Remove dead/NXDOMAIN/404 domains.
- Note any `.gov.bd` intermediate TLS quirks or 403 bot-filters transparently in the `HTTP Status` / `Notes` columns.
- **Never** bypass CAPTCHAs, paywalls, or anti-bot gates.
- **Never** commit personal credentials, private Google Drive URLs, or copyrighted commercial guidebooks to this public repository.
- Avoid committing multi-hundred-MB raw PDF archives directly into Git; commit structured metadata, JSON/CSV datasets, manifests, scripts, and trackers, and keep heavy PDF archives in external storage (or `.gitignore`d local collection folders).

## 4. Conversation Logging Requirement
At the end of every meaningful work session, add a concise, sanitized session log to **`conversations/YYYY-MM-DD_session-XX_<short-topic>.md`** and add a row to **`conversations/README.md`** so future agents have complete chronological context.
