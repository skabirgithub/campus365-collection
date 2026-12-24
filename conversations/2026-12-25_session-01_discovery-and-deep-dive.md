# Session 01 — Phase 1 Resource Discovery, Deep Dive, Live Verification & Repo Handoff

- **Date:** 2026-12-25
- **Phase:** Phase 1 — Discovery, Live Verification, Master Tracker Architecture & GitHub Packaging (v1.0 → v2.1)
- **Status:** Phase 1 Complete; Ready for Phase 2 (Wave 1 Bulk Collection)

---

## Turn-by-Turn Conversation History

### Turn 1 — Initial Scope & Analysis Request
**User Request:**
> Search the internet and collect all MCQ banks for previous year questions of different government jobs, private banks, govt banks, BCS, NTRCA, Tax, VAT, C&F, and all other materials from trusted free websites, books, and PDFs — along with National University all departments, all book lists, all programs, all semesters, all previous year questions, all MCQ banks, written exam questions, PDF books, and materials. First analyze where to collect all of them (websites, links, drives, files) in an Excel sheet and detailed progress tracker MD grouped by websites, preparation type, and other necessary grouping and sorting before collecting.

**Agent Actions & Outcomes (v1.0):**
1. Inspected workspace (`d:\Campus365\Collection`) and confirmed Node.js (`node.exe`, `npm.cmd`) is available; installed `exceljs` to build genuine formatted `.xlsx` workbooks with live Excel formulas, hyperlinks, frozen headers, auto-filters, and status dropdowns.
2. Conducted multi-wave web research across BCS, Govt Banks, Private Banks, NTRCA, Primary Teacher, Tax/VAT/Customs/ITP/C&F, BJS/Railway/Ministry/Power Sector, National University Bangladesh, and Core Open Libraries.
3. Live-verified 48 initial URLs via HTTP fetch.
4. Directly crawled `https://www.nu.ac.bd/syllabus.php` and all 10 official NU syllabus subpages, extracting **265 unique direct downloadable `.pdf`, `.zip`, and `.docx` links** (including 2024–25 Honours syllabi & sample questions, 2013–14 full ZIP bundles, 2025–26 Degree Pass, Masters, Professionals, and 14 PGD programs).
5. Built initial **v1.0** `Collection_Master_Tracker.xlsx` (7 sheets: 61 sources, 39 websites, 27 job deliverables, 54 NU departments × 6 checkpoints, 265 direct NU URLs, 15 search dorks) and `PROGRESS_TRACKER.md`.

---

### Turn 2 — Deep-Dive Resource Expansion
**User Request:**
> Make a deep dive and collect more resources list.

**Agent Actions & Outcomes (v2.0):**
1. Conducted 12+ targeted Bangla and English deep-dive searches across underrepresented tracks:
   - **Tax, VAT, Customs & C&F:** Discovered `icab.org.bd/page/study-manuals` (free CA manuals covering Income Tax Act 2023, VAT Act 2012, Customs, Audit & Commercial Law), `icmab.gov.bd` (CMA E-Library), `bangladeshcustoms.gov.bd` (Operative Tariff, HS Codes, Procedure Manuals, ASYCUDA), `cevta.gov.bd`, `mincom.gov.bd` (Import Policy Order 2026–2029), `dpp.gov.bd/bgpress/` (Official Gazettes & Finance Acts), and `vattaxbd.net`.
   - **BCS, Banks & Govt Jobs:** Discovered `mof.gov.bd` (*Bangladesh Economic Review*), `bbs.gov.bd` (*Statistical Yearbook 2025*), `bibm.org.bd` (banking research), `dse.com.bd`, `freemcq.com`, `mcquest.com.bd`, `myexaminer.net`, `uttoron.academy`, `exambd.net`, `eea.bd` (BCS/Medical/Agriculture), `alljobs.teletalk.com.bd`, `barcouncil.gov.bd`, `issb-bd.org`, `teachers.gov.bd`, `gmatclub.com` (IBA/MTO Analytical & Quant), `careerbless.com`, `geeksforgeeks.org`.
   - **Engineering & Tech Govt Jobs (BUET Pattern):** Added dedicated track with `engineeringclassroom.com` (BPDB, PGCB, DESCO, PWD, LGED, HED) and `github.com/anxkhn/LastMinuteNotes`.
   - **National University Official Books & Open Libraries:** Crawled `nu.ac.bd/national-university-book-publications.php` and extracted **10 direct free official NU textbook PDFs** plus the **Preliminary-to-Masters Complete Syllabus RAR** and **2025 Honours Revised Academic Regulation PDF** (expanding direct `nu.ac.bd` files from 265 → **278**). Mapped `ebookbou.edu.bd` program sub-portals (`ba_bss`, `bbs`, `bba`, `osbba`, `mba`, `osmba`, `b_ed`, `m_ed`, `bmed`, `dcsa`, `ssc`, `hsc`). Added `nuquestionbank.com`, `mmritbd.com`, `nubd.info`, `egyankosh.ac.in`, `nptel.ac.in`, `ndl.iitkgp.ac.in`, `doabooks.org`, `oapen.org`, `gutenberg.org`, `bn.wikisource.org`, `ocw.mit.edu`, `khanacademy.org`, `poetryfoundation.org`, `sparknotes.com`, `litcharts.com`, `academia.edu`, `10minuteschool.com`, `banglaacademy.gov.bd`, `publiclibrary.gov.bd`.
2. Live-verified 53 newly discovered URLs and explicitly filtered out dead/404/NXDOMAIN sites (`amie-study.blogspot.com` [404], `icmab.org.bd`, `bgpress.gov.bd`, `nuoldquestionbank.com`, `banglaacademy.portal.gov.bd`).
3. Added **Sheet 8 (`YouTube, Apps & Communities`)** with 21 curated free Bangladesh YouTube channels, offline Android question-bank/NU apps, and community Drive hubs.
4. Upgraded workbook to **v2.0** (110 sources, 78 unique live websites, 34 job deliverables, 278 direct NU files, 25 search dorks, 21 media/app hubs) and verified every Excel formula with zero errors.

---

### Turn 3 — Checking & Adding Talimit.Net and Avijatra
**User Request:**
> Is talimit and avijatra listed?

**Agent Actions & Outcomes (v2.1):**
1. Confirmed they were not yet listed, searched and live-verified both platforms (`200 OK`) plus 5 strong sibling Bangladeshi educational portals:
   - **`https://www.talimit.net/`** (*Talimit.Net / Online Talim Center*): BCS Question Banks (10th–Latest), Govt/Bank Job PDFs, dedicated **NTRCA Exam**, **NU Degree (Pass)**, plus SSC/HSC/Madrasah (Dakhil/Alim/Fazil/Kamil) guides (`P1 - Critical`).
   - **`https://avijatra.com/`** (*Avijatra / অভিযাত্রা*): Bangladesh Education & Question Bank Platform covering BCS, Bank & Govt Job Solutions, Academic Q Bank, and Question Paper Maker (`P1 - Critical`).
   - **`https://studypress.org/`** (*StudyPress*): BCS, Bank, NTRCA, Primary & Govt Job MCQ practice (`P1 - Critical`).
   - **`https://www.bcsstudy.com/`** (*BCS Study*): BCS, Bank, Primary & non-cadre past questions & study guides (`P1 - Critical`).
   - **`https://mcqeducation.com/`** (*MCQ Education*): BCS syllabus & MCQ drills (`P2 - High`).
   - **`https://www.wikijana.com/`** (*WikiJana*): BD Job Solutions & Bangla grammar/literature PDFs (`P2 - High`).
   - **`https://bdebooks.com/`** (*BDeBooks*): Large free Bengali PDF/EPUB digital library (`P2 - High`, Cloudflare browser check).
2. Updated both `Collection_Master_Tracker.xlsx` and `PROGRESS_TRACKER.md` to **v2.1**: **120 Master Sources** across **85 Unique Live Websites**.

---

### Turn 4 — Project Context, Conversations Archive & Public GitHub Repo Preparation
**User Request:**
> Prepare a context file so that any other agent can understand what has been done and what we are planning to do (everything on the project). Also add a `conversations/` folder with the history of different conversations, add necessary project-related files, and upload to GitHub in a new public repo.

**Agent Actions & Outcomes:**
1. Created full portable repository structure inside `d:\Campus365\Collection\`:
   - `README.md`, `PROJECT_CONTEXT.md`, `AGENTS.md`, `.gitignore`, `package.json`
   - `data/nu_syllabus_raw.json` & `data/extra_direct_files.json`
   - `scripts/generate_tracker_xlsx.js`, `scripts/crawl_nu_syllabi.js`, `scripts/verify_urls.js`
   - `conversations/README.md`, `conversations/2026-12-24_session-00_campus365-sibling-context.md`, `conversations/2026-12-25_session-01_discovery-and-deep-dive.md`
2. Verified portable script execution and clean local Git initialization/commit.
3. Checked GitHub CLI availability (`gh` not yet installed/authenticated locally) and surfaced the official **GitHub** Marketplace plugin (`antigravity-plugins-official/plugin/github`) so the user can authenticate cleanly and push to a new public GitHub repository.

---

## Handoff State (Ready for Session 02)
- **Next Immediate Step (GitHub):** Push the committed local repo to a new public GitHub repository once GitHub plugin / `gh` auth is connected.
- **Next Collection Step (Phase 2 — Wave 1):** Batch-download all **278 verified `nu.ac.bd` files**, clone the **5 verified open-source GitHub MCQ repos**, and download official **NBR / Bangladesh Customs / MinCom / MoF / BBS / BPSC / BJSC / ICAB** PDFs, updating `Collection_Master_Tracker.xlsx` and `PROGRESS_TRACKER.md`.
