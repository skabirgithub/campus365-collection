# Campus365 Collection — Deep-Dive Master Research & Progress Tracker (v2.2 — Wave 1 Downloaded!)

> **Workspace:** `d:\Campus365\Collection`  
> **Downloads Root (`.gitignore`d):** `d:\Campus365\Collection\downloads\` (**1.02 GB downloaded in Wave 1!**)  
> **Companion Excel Workbook (9 Sheets, Live Formulas):** [Collection_Master_Tracker.xlsx](file:///d:/Campus365/Collection/Collection_Master_Tracker.xlsx)  
> **Last Updated:** 2026-12-25 (Phase 2 — Wave 1 Completed)  
> **Current Phase:** **Phase 2 In Progress** — Wave 1 Official Bulk Downloads Complete (**500 official files + 3,571 open-source repo files = 1,018.1 MB**) → Next: Wave 2 (NCTB/OpenStax/NU Book Lists) & Wave 3 (MCQ Portals)

---

## 1. Executive Summary & Live Progress (v2.2)

| Tracker Module | Total Mapped | Completed (Wave 1) | Size Downloaded | Excel Sheet Tab |
| :--- | :---: | :---: | :---: | :--- |
| **Master Sources (By Preparation Type)** | **120** | **10 Completed + 3 Partial** | — | `Master Sources (By Prep Type)` |
| **Unique Live Websites / Domains** | **85** | **4 Completed + 5 Partial** | — | `Grouped by Website` |
| **Job & License Exam Deliverables** | **34** | **2 Completed + 5 In Progress** | — | `Job Exam Checklist` |
| **National University Departments (Syllabi)** | **54** | **54 / 54 (100% Syllabi!)** | — | `NU Departments & Programs` |
| **Direct Official NU Files (`nu.ac.bd`)** | **278** | **278 / 278 (100.0%)** | **388.93 MB** | `NU Direct Syllabus & Books` |
| **Downloaded Official Govt/NBR/Bank/BOU PDFs** | **230** | **222 / 230 (96.5%)** | **495.31 MB** | `Downloaded Official PDFs` *(NEW!)* |
| **Open-Source GitHub MCQ/CS Datasets** | **6 repos** | **5 / 6 Cloned (3,571 files)** | **133.86 MB** | `Master Sources` (`SRC-016..018, 075`) |
| **Search Dorks & YouTube/App Hubs** | **46** | Ready for Wave 2/3 | — | `Search Dorks` + `YouTube, Apps` |

**Wave 1 Downloaded Breakdown Inside `downloads/` (Gitignored):**
- `downloads/08_National_University/` — **278 files (388.93 MB)**: 2024–25 Honours syllabi + Compulsory ICT/English + Sample Questions + 2013–14 Full ZIPs & Faculty PDFs + Degree Pass 2025–26 + Masters + Preliminary-to-Masters Complete RAR + Professionals + 14 PGDs + 2025 Revised Regulation + **10 Official NU Published Textbooks**!
- `downloads/06_Tax_VAT_Customs_CNF/` — **103 official PDFs**: **89 NBR PDFs** (Income Tax Acts, VAT Acts & Rules, Customs Acts & Rules, main SROs) + **14 CEVTA PDFs**!
- `downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/` — **90 official BOU PDFs**: Program guides, BA/BSS, BBA, MBA, B.Ed, DCSA, SSC & HSC!
- `downloads/02_Govt_Banks/00_Official_BB_BSC/` — **28 official PDFs**: **20 Bangladesh Bank publications** + **8 BIBM banking research PDFs**!
- `downloads/01_BCS/` — **3,483 files (~88 MB)**: `bcs-console` (10th–50th BCS), `Bangla-MCQ` (NOIRBETTIK), `BCS-Question-Bank-And-Online-exam`, `Musayahea/Quiz`, plus **1 MoF Economic Review PDF**!
- `downloads/07_Other_Govt_Jobs/04_Power_Energy_Technical/LastMinuteNotes/` — **88 files (45.84 MB)**: CS Core revision notes (OS, DBMS, Networks, OOP)!

---

## 2. Target Directory Architecture (For Phase 2 Collection)

```text
d:\Campus365\Collection\
├── Collection_Master_Tracker.xlsx          # 8-sheet Excel tracker with live formulas & dropdowns
├── PROGRESS_TRACKER.md                     # This master checklist & deep-dive guide
├── 01_BCS/
│   ├── 00_Official_BPSC/                   # BPSC syllabi + MoF Economic Review + BBS Statistical Yearbook
│   ├── 01_Preliminary_MCQ/                 # 10th–50th BCS Year-wise MCQ banks (JSON/PDF/MD)
│   ├── 02_Subject_Wise_MCQ/                # All 10 BCS Prelim subjects categorized
│   ├── 02_Written_And_Notes/               # 35th–46th+ Written Qs, Uttoron/Biddabari/EEA PDFs
│   ├── 03_OpenSource_Datasets/             # GitHub datasets (bcs-console, Bangla-MCQ, Quiz, QA)
│   └── 04_Reference_PDFs/                  # Monthly Current Affairs (ExamBD) & Archive.org books
├── 02_Govt_Banks/
│   ├── 00_Official_BB_BSC/                 # BB Monetary Policy, Annual Reports, BIBM Research, DSE
│   ├── 01_Previous_Year_MCQ/               # BB AD/Officer/Cash/IT + Combined 8/9/10 Bank past MCQs
│   ├── 02_Written_Solutions/               # Bank written math, focus writing, translation (IBA/BIBM/DU)
│   ├── 03_Math_English_IT_Banks/           # ExamVeda, IndiaBIX, CareerBless, GeeksforGeeks, Sanfoundry
│   └── 04_Reference_PDFs/                  # SlideShare & compiled bank guides
├── 03_Private_Banks/
│   ├── 01_MTO_PO_TAO_Papers/               # DBBL, BRAC, City, EBL, IBBL, Al-Arafah, Pubali, Prime, MTB, etc.
│   ├── 02_IBA_Analytical_Prep/             # GMAT Club & IBA-DU pattern Critical Reasoning / Quant / Puzzles
│   └── 03_Compiled_PDFs/                   # Private bank compiled digests
├── 04_NTRCA/
│   ├── 00_Official_Syllabus/               # School, School-2 & College official NTRCA syllabi
│   ├── 01_Preliminary_MCQ/                 # 1st–18th/19th NTRCA Preliminary MCQ banks
│   └── 02_Written_And_ModelTests/          # Subject-wise written papers & model tests
├── 05_Primary_Teacher/
│   ├── 00_Official_DPE/                    # DPE guidelines & Shikkhok Batayon (teachers.gov.bd) resources
│   └── 01_Previous_Year_MCQ/               # 1995–Recent phase-wise Assistant Teacher & Headmaster MCQs
├── 06_Tax_VAT_Customs_CNF/
│   ├── 00_Official_NBR_Acts/               # Income Tax Act 2023, VAT Act 2012, Customs Act 2023, Operative Tariff, BG Press Gazettes
│   ├── 01_Allied_Laws_BDLaws/              # Import Policy Order 2026–29 (MinCom), FERA 1947, MLPA 2012, ACC Act 2004, PDR Act
│   ├── 02_VAT_Consultant_Prep/             # VAT Consultant past Qs, Mushak forms, VATax MCQs, VATTaxBD guides
│   ├── 03_ITP_Tax_Prep/                    # ITP past Qs (VATCONS BD) + ICAB CA & ICMAB CMA Free Tax/VAT/Customs Manuals!
│   ├── 04_CNF_Agent_Prep/                  # CEVTA / C&F Licensing Syllabus (100W+20V), ASYCUDA World, Past Papers
│   └── 05_NBR_Job_Recruitment/             # ARO, Tax Inspector, Customs SI, Auditor past MCQs
├── 07_Other_Govt_Jobs/
│   ├── 00_PSC_Non_Cadre/                   # Grade 9–12 PSC Non-Cadre MCQ & Written + AllJobs tracker
│   ├── 01_BJS_Judiciary/                   # 1st–17th BJS Assistant Judge + Bangladesh Bar Council + Core Acts
│   ├── 02_Ministry_Railway_Misc/           # CGA/Audit, DGFood, LGED, NSI, ACC, BRTA, Passport, BEPZA, DNCRP
│   ├── 03_Railway_And_Grade11_20/          # Bangladesh Railway (Station Master, Guard, ALM, SAE, Office Asst)
│   ├── 04_Power_Energy_Technical/          # BUET-Pattern Engg Jobs: BPDB, PGCB, DESCO, Petrobangla, PWD, LGED, CSE/IT
│   ├── 05_Defence_ISSB_Police/             # ISSB official guides, Police SI/Sergeant, NSI past papers
│   └── 06_Health_Agriculture_Misc/         # BCS Health, Nursing, DAE SAAO, BADC (EEA & Porikha PDFs)
├── 08_National_University/
│   ├── 00_Official_Syllabi/                # All 267 official syllabi/ZIPs/RAR/Regulation PDFs from nu.ac.bd
│   ├── 01_Previous_Year_Questions/         # Dept-wise written & brief past papers (ZanoBD, nuquestionbank, EducationsInBD)
│   ├── 02_Notes_And_Suggestions/           # Hand notes, Part-A brief Q&A (NU StudyHub, Courstika, MMRITBD, Academia)
│   ├── 03_Book_Lists_And_Guides/           # Extracted course codes & book lists (nu.ac.bd + NUBD24 + NUBD Info)
│   └── 04_Reference_PDFs/                  # 10 Official NU Published Textbooks + NU Journals + English lit guides
└── 09_Core_Books_And_Libraries/
    ├── 01_NCTB_Textbooks/                  # Official Class 6–12 NCTB PDFs (Bangla & English)
    ├── 02_BOU_Open_Textbooks/              # 150+ Free BOU University Bangla/English PDFs (BA/BSS/BBS/BBA/MBA/BEd/DCSA)
    ├── 03_Banglapedia_Ref/                 # Bilingual (EN/BN) Bangladesh Affairs/History encyclopedia exports
    ├── 04_Bangla_Literature/               # Bangla Academy rules, Bangla Wikisource PD classics, eBanglaLibrary, Archive.org
    ├── 05_Open_Academic_Books/             # OpenStax, LibreTexts, IGNOU eGyanKosh, NPTEL, NDLI, DOAB/OAPEN, Gutenberg, MIT OCW
    └── 06_Govt_ELearning/                  # Muktopaath & supplementary guides
```

---

## 3. Master Checklist — Grouped by Preparation Type (10 Tracks)

### A. BCS (Bangladesh Civil Service) — 24 Sources
- [ ] **Official Data & Syllabi:**
  - [ ] `https://bpsc.gov.bd/` — Official BCS Preliminary & Written syllabi `[P1]`
  - [ ] `https://mof.gov.bd/` — **Bangladesh Economic Review (বাংলাদেশ অর্থনৈতিক সমীক্ষা)** PDF (Essential for Written!) `[P1]`
  - [ ] `https://www.bbs.gov.bd/` — **Statistical Yearbook of Bangladesh 2025** & Census PDFs `[P1]`
- [ ] **Open-Source Structured Datasets (GitHub):**
  - [x] `https://github.com/SangbitDas/bcs-console` (10th–50th BCS structured dataset — **1,077 files, 34.86 MB downloaded**) `[P1]`
  - [x] `https://github.com/Software-Machine-Intelligence-Lab/Bangla-MCQ` (NOIRBETTIK Bangla MCQ dataset — **9 files, 4.27 MB downloaded**) `[P2]`
  - [x] `https://github.com/shahriarabiddut/BCS-Question-Bank-And-Online-exam` (**2,392 files, 48.87 MB**) & `https://github.com/Musayahea/Quiz` (**5 files**) *(retry `curriculum-based-qa-system` later)* `[P3]`
- [ ] **Dedicated MCQ & Past Paper Portals:**
  - [ ] **PorikkhaBD** (`https://porikkhabd.com/`) — 10th–50th BCS printable PDFs `[P1]`
  - [ ] **BCS Job Solution** (`https://bcsjobsolution.com/`) — Structured BCS prelim sets & explanations `[P1]`
  - [ ] **Porikha.com** (`https://porikha.com/`) — Compiled 10th–48th BCS & Non-Cadre PDFs `[P1]`
  - [ ] **Satt Academy** (`https://sattacademy.com/`) — Subject-wise BCS MCQs (all 10 subjects) `[P1]`
  - [ ] **Free MCQ** (`https://freemcq.com/`) — Unlimited free BCS model tests & past MCQ bank `[P1]`
  - [ ] **MCQuest BD** (`https://mcquest.com.bd/`) — Structured BCS & BPSC MCQ bank `[P1]`
  - [ ] **Live MCQ** (`https://web.livemcq.com/`) — Public BCS prelim & written archive PDFs `[P1]`
  - [ ] **MyExaminer** (`https://myexaminer.net/`) — Topic-wise job MCQ drills `[P2]`
  - [ ] **Talimit.Net** (`https://www.talimit.net/`) — BCS Question Banks (10th–Latest), Govt/Bank Job PDFs, NTRCA, NU Degree Pass & Madrasah/HSC guides `[P1]`
  - [ ] **Avijatra (অভিযাত্রা)** (`https://avijatra.com/`) — BCS, Bank & Govt Job Solutions, Academic Question Bank & Exam Maker `[P1]`
  - [ ] **StudyPress** (`https://studypress.org/`) — Curated BCS, Bank, NTRCA, Primary & Govt Job MCQ practice `[P1]`
  - [ ] **BCS Study** (`https://www.bcsstudy.com/`) — BCS, Bank, Primary & non-cadre past questions & study notes `[P1]`
  - [ ] **MCQ Education** (`https://mcqeducation.com/`) & **WikiJana** (`https://www.wikijana.com/`) — BCS MCQ sets & Bangla job solution PDFs `[P2]`
- [ ] **Written Solutions, Coaching Free PDFs & Current Affairs:**
  - [ ] **Uttoron Academy** (`https://uttoron.academy/HomePage`) — Syllabus breakdowns & past Q reviews `[P2]`
  - [ ] **Biddabari** (`https://biddabari.com/`) — Analytical BCS solution blog PDFs `[P2]`
  - [ ] **Exclusive Education Aid** (`https://eea.bd/`) — Curated BCS solution booklets `[P2]`
  - [ ] **ExamBD** (`https://exambd.net/`) — Monthly Current Affairs & compiled past PDFs `[P2]`

### B. Government Banks (Bangladesh Bank & Combined BSC Banks) — 13 Sources
- [ ] **Official Banking Authorities & Research:**
  - [x] `https://erecruitment.bb.org.bd/` & `https://www.bb.org.bd/` — **20 official BB publication PDFs downloaded** into `downloads/02_Govt_Banks/00_Official_BB_BSC/` `[P1]`
  - [x] **BIBM** (`https://www.bibm.org.bd/`) — **8 official banking research PDFs downloaded** into `downloads/02_Govt_Banks/00_Official_BB_BSC/BIBM/` `[P1]`
  - [ ] **Dhaka Stock Exchange** (`https://www.dse.com.bd/`) — Capital market rules & literacy publications `[P3]`
- [ ] **Previous Year Bank Question Banks:**
  - [ ] **Question Archive** (`https://www.questionarchive.com/`) — BB AD/Officer/Cash/IT & Combined 8/9/10 Govt Banks `[P1]`
  - [ ] **Satt Academy** (`https://sattacademy.com/`), **Live MCQ** (`https://web.livemcq.com/`), **Free MCQ** (`https://freemcq.com/`), **MCQuest** (`https://mcquest.com.bd/`), **Avijatra** (`https://avijatra.com/`), **StudyPress** (`https://studypress.org/`), **Talimit.Net** (`https://www.talimit.net/`) `[P1]`
- [ ] **High-Frequency Global Aptitude, Math, English & Bank IT Sources:**
  - [ ] **ExamVeda** (`https://www.examveda.com/`) — Quantitative, Verbal, Reasoning & Computer MCQs `[P1]`
  - [ ] **IndiaBIX** (`https://www.indiabix.com/`) — Aptitude, DI, Verbal & IT MCQs `[P1]`
  - [ ] **CareerBless** (`https://www.careerbless.com/`) — Quantitative math formulas & solved sets `[P2]`
  - [ ] **GeeksforGeeks** (`https://www.geeksforgeeks.org/`) & **Sanfoundry** (`https://www.sanfoundry.com/`) — Bank IT Officer & Assistant Programmer CS/DBMS/Networking MCQs `[P1]`
  - [ ] **SlideShare** (`https://www.slideshare.net/`) — 500+ Bank MCQ slide decks `[P3]`

### C. Private Commercial & Islami Banks — 6 Sources
- [ ] **MasterClass Bangladesh** (`https://www.masterclass.com.bd/`) — DBBL, City, Bank Asia, BRAC, EBL MTO/PO/TAO sets `[P1]`
- [ ] **Shikkhangon** (`https://shikkhangon.com/`) — Al-Arafah, AB Bank, Dhaka Bank, IBBL past papers `[P1]`
- [ ] **Question Archive** (`https://www.questionarchive.com/`) & **Satt Academy** (`https://sattacademy.com/`) — Pubali, Uttara, Prime, MTB, Islami Bank papers `[P1]`
- [ ] **GMAT Club** (`https://gmatclub.com/`) — **#1 free source** for IBA-DU pattern Private Bank MTO/YLP Critical Reasoning, Puzzles, Data Sufficiency & Quant! `[P1]`
- [ ] **Scribd** (`https://www.scribd.com/`) — Compiled Private Bank MTO & IBA Job Exam digests `[P3]`

### D. NTRCA (School, School-2 & College) — 6 Sources
- [ ] **NTRCA Official Portal** (`https://ntrca.gov.bd/`) — Official Preliminary & Subject-wise Written syllabi `[P1]`
- [ ] **MCQ Wizard** (`https://mcqwizard.com/`), **Talimit.Net** (`https://www.talimit.net/` — dedicated NTRCA PDF section), **StudyPress** (`https://studypress.org/`), **Satt Academy** (`https://sattacademy.com/`), **Free MCQ** (`https://freemcq.com/`), **AdmissionWar** (`https://www.admissionwar.com/`), **Live MCQ** (`https://web.livemcq.com/`) — 1st–18th/19th NTRCA past MCQs & written questions `[P1]`

### E. Primary Assistant Teacher & Headmaster (DPE) — 5 Sources
- [ ] **DPE Official Portal** (`https://dpe.gov.bd/`) & **Teachers Portal / Shikkhok Batayon** (`https://teachers.gov.bd/`) `[P1]`
- [ ] **Satt Academy**, **Live MCQ**, **PorikkhaBD**, **Free MCQ** — 1995–Recent phase-wise Primary MCQ banks `[P1]`

### F. Tax, VAT, Customs, ITP & C&F Agent Licensing (NBR / CEVTA / ICAB / ICMAB) — 12 Sources
- [ ] **Official Laws, Tariffs & Gazettes:**
  - [x] **NBR** (`https://nbr.gov.bd/`) — **89 official PDFs downloaded** (Income Tax Acts, VAT Acts & Rules, Customs Acts & Rules, SROs) into `downloads/06_Tax_VAT_Customs_CNF/00_Official_NBR_Acts/` `[P1]`
  - [ ] **Bangladesh Customs** (`https://bangladeshcustoms.gov.bd/`) — Operative Tariff PDFs, HS Codes, Customs Procedure Manuals, Bonded Warehouse & ASYCUDA World `[P1]`
  - [x] **CEVTA** (`https://cevta.gov.bd/`) — **14 official CEVTA PDFs downloaded** into `downloads/06_Tax_VAT_Customs_CNF/04_CNF_Agent_Prep/CEVTA/` `[P1]`
  - [ ] **Ministry of Commerce** (`https://mincom.gov.bd/`) — **Import Policy Order 2026–2029** & Export Policy PDFs (tested directly in C&F exam!) `[P1]`
  - [ ] **BG Press** (`https://www.dpp.gov.bd/bgpress/`) — Official Bangladesh Gazette & Finance Act PDFs `[P1]`
  - [ ] **BD Laws** (`http://bdlaws.minlaw.gov.bd/`) — Consolidated allied laws (FERA 1947, Import-Export Control Act 1950, MLPA 2012, PDR Act 1913, ACC Act 2004, Copyright Act) `[P1]`
- [ ] **Free Professional Tax, VAT & Customs Textbooks (GAME-CHANGER!):**
  - [ ] **ICAB Study Manuals** (`https://www.icab.org.bd/page/study-manuals`) — Free CA manuals on Direct Tax (Income Tax Act 2023), VAT, Customs, Audit & Commercial Law `[P1]`
  - [ ] **ICMAB E-Library** (`https://www.icmab.gov.bd/`) — Free CMA texts, Tax/VAT laws & circulars `[P1]`
- [ ] **Dedicated Tax/VAT/ITP/C&F Question Banks & Guides:**
  - [ ] **VATax Advisory** (`https://vatax.bd/`) — Chapter-wise free VAT & SD Act 2012 MCQ test series `[P1]`
  - [ ] **VATCONS BD** (`https://vatconsbd.com/`) — Past ITP & VAT Consultant questions & solutions `[P1]`
  - [ ] **VATTaxBD** (`https://www.vattaxbd.net/`) — Practical Income Tax Act 2023, Mushak & SRO summaries `[P2]`
  - [ ] **Scribd + Bangla/EN Dorks** — Scanned past ITP, VAT Consultant & C&F Agent exam papers `[P2]`

### G. Other Government Jobs (BJS, Bar Council, Non-Cadre, Railway, Ministry, ISSB/Police, Health/Agri) — 11 Sources
- [ ] **Law & Judiciary:** **BJSC** (`https://bjsc.gov.bd/`), **Bangladesh Bar Council** (`https://barcouncil.gov.bd/`), **BD Law Post** (`https://www.bdlawpost.com/`) — 1st–17th BJS & Bar Council Prelim/Written + Core Acts from `bdlaws` `[P1]`
- [ ] **PSC Non-Cadre & Ministries:** **AllJobs Teletalk** (`https://alljobs.teletalk.com.bd/`), **Porikha.com** (DAE/BEPZA/Defence/DNCRP), **Satt Academy**, **MCQ Study BD** (`https://www.mcqstudybd.com/`) `[P1]`
- [ ] **Bangladesh Railway:** **Chakrir Khobor BD** (`https://chakrirkhobor.com.bd/`), Satt Academy & Live MCQ `[P2]`
- [ ] **Defence (ISSB), Police SI & NSI:** **ISSB Official** (`https://issb-bd.org/`), **ExamBD** (`https://exambd.net/`), Porikha.com, SlideShare `[P2]`
- [ ] **Medical / BCS Health & Agriculture (DAE, BADC):** **EEA** (`https://eea.bd/`), Porikha.com, Satt Academy `[P2]`

### H. Engineering & Technical Government Jobs (BUET Pattern — Power, Energy, Civil, CSE/IT) — 5 Sources
- [ ] **Engineering Classroom** (`https://engineeringclassroom.com/`) — BPDB, PGCB, DESCO, DPDC, PWD, LGED, HED past papers & BUET-pattern written solutions `[P1]`
- [ ] **GeeksforGeeks** (`https://www.geeksforgeeks.org/`) & **Sanfoundry** (`https://www.sanfoundry.com/`) & **IndiaBIX Engineering** (`https://www.indiabix.com/`) — EEE, Civil, Mechanical & CSE technical MCQs `[P1]`
- [x] **GitHub: `anxkhn/LastMinuteNotes`** (`https://github.com/anxkhn/LastMinuteNotes`) — **88 files (45.84 MB) cloned** into `downloads/07_Other_Govt_Jobs/04_Power_Energy_Technical/LastMinuteNotes/` `[P2]`
- [ ] **Scribd & SlideShare** — Petrobangla (GTCL/BGFCL/SGFL), BPDB & BUET EEE/Civil compiled job solutions `[P2]`

### I. National University (NU Bangladesh — All Programs, Departments, Books & Past Questions) — 16 Sources
- [x] **Batch Download ALL 278 Verified Direct Official `nu.ac.bd` Files (`NU Direct Syllabus & Books` tab) — 278/278 (100%, 388.93 MB) DOWNLOADED!**
  - [x] 265 Official Syllabi & Sample Questions (Honours 2024–25 & 2013–14, Degree Pass 2025–26, Masters, Professionals, 14 PGDs) `[P1]`
  - [x] **10 Official NU Published Textbook PDFs** (`downloads/08_National_University/04_Reference_PDFs/Official_NU_Textbooks/`) `[P1]`
  - [x] **Preliminary-to-Masters Complete Syllabus RAR** + **NU Honours Revised Regulation 2025 PDF** + **NU Diary** `[P1]`
  - [ ] **NU Academic Journals** (`https://www.nu.ac.bd/journals.php`) `[P3]`
- [ ] **Dedicated NU Question Bank, Notes & Book List Portals:**
  - [ ] **ZanoBD** (`https://www.zanobd.com/`), **NU Question Bank** (`https://nuquestionbank.com/`), **NU Question Bank Blogspot** (`https://nuquestionbank.blogspot.com/`), **EducationsInBD** (`https://educationsinbd.com/`) — Past board questions & Compulsory English PDFs `[P1]`
  - [ ] **NU StudyHub** (`https://nustudyhub.com/`), **Courstika** (`https://courstika.com/`), **MMRITBD** (`https://www.mmritbd.com/`) — Hand notes, Part-A brief Q&A, Accounting/English guides & suggestions `[P1]`
  - [ ] **NUBD24** (`https://nubd24.com/`), **NUBD Info** (`https://nubd.info/`) & **Talimit.Net** (`https://www.talimit.net/` — Degree Pass guides & academic PDFs) — Complete Honours, Degree & Masters book lists, guides and course codes `[P1]`
  - [ ] **Poetry Foundation** (`https://www.poetryfoundation.org/`), **SparkNotes** (`https://www.sparknotes.com/`), **LitCharts** (`https://www.litcharts.com/`), **Academia.edu**, **10 Minute School** `[P2]`

### J. Core Textbooks, Bangla E-Books & Global Open Academic Libraries — 18 Sources
- [ ] **Bangladesh Official Textbooks:**
  - [ ] **NCTB** (`https://nctb.gov.bd/`) — Class 6–12 Bangla & English official PDFs `[P1]`
  - [x] **BOU E-Books** (`https://ebookbou.edu.bd/`) — **90 official BOU PDFs downloaded** into `downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/` (Guides, BA/BSS, BBA, MBA, B.Ed, DCSA, SSC, HSC) `[P1]`
- [ ] **Bangla Language, History & Public-Domain Literature:**
  - [ ] **Banglapedia** (`https://en.banglapedia.org/` & `https://bn.banglapedia.org/`) `[P1]`
  - [ ] **Bangla Academy** (`https://banglaacademy.gov.bd/`) — Standard Bangla spelling rules `[P2]`
  - [ ] **Bangla Wikisource** (`https://bn.wikisource.org/`) — Legal free PDF/EPUB classics (Rabindranath, Bankim, Sarat, Vidyasagar, Nazrul, Mir Mosharraf) `[P1]`
  - [ ] **eBanglaLibrary** (`https://www.ebanglalibrary.com/`), **BDeBooks** (`https://bdebooks.com/`) & **Internet Archive** (`https://archive.org/`) `[P1]`
- [ ] **Global Open-Access University Textbook Libraries (Mapped to NU Departments):**
  - [ ] **IGNOU eGyanKosh** (`https://egyankosh.ac.in/`) — South Asian university syllabus PDFs matching NU BA/BSS/BBS/BSc/MA/MSc/MBA! `[P1]`
  - [ ] **OpenStax** (`https://openstax.org/`) & **LibreTexts** (`https://www.libretexts.org/`) — Peer-reviewed free PDF textbooks for Physics, Chem, Math, Stats, Bio, Econ, Accounting, Finance, Management, Soc, Psych `[P1]`
  - [ ] **NPTEL** (`https://nptel.ac.in/`) & **MIT OCW** (`https://ocw.mit.edu/`) — STEM, CS, ECE, Economics & Engineering lecture notes/PDFs `[P1]`
  - [ ] **Project Gutenberg** (`https://www.gutenberg.org/`) — 70,000+ free classic English literature texts for NU English Honours `[P1]`
  - [ ] **DOAB** (`https://doabooks.org/`), **OAPEN** (`https://oapen.org/`), **NDLI** (`https://ndl.iitkgp.ac.in/`), **Khan Academy** (`https://www.khanacademy.org/`), **Muktopaath** (`https://muktopaath.gov.bd/`) `[P2]`

---

## 4. Free YouTube, Android Apps & Study Communities Summary (Full List in Excel Sheet 8)

- **Top Free YouTube Channels:** *BCS Online Tutor*, *EENGIDS BCS Care*, *Uttoron BCS*, *Self BCS Preparation*, *English Moja (Rafique Sir)*, *Easiest English (Shahin Sir)*, *Job Math Tube BD / Mentors / Saifurs*, *Dr. Shadhin (Tax Cadre)*, *Career Insights (BCS Customs)*, *NU Old Question (NUOQ)* (shares direct NU past paper PDFs!).
- **Top Free Android Apps:** *Live MCQ*, *BCS & BD Job Question Bank (10th–50th)*, *MCQSolver*, *NTRCA Exam Question Bank*, *NUQB — National University Question Bank*, *NU Books (অনার্স ও ডিগ্রী গাইড)*, *N.U. Library (nu BD all books)*.
- **High-Yield Community Hubs:** *Engineers Jobs BD / BUET Pattern* groups, *Dhaka & Chattogram C&F Agents Associations*, and *NU Departmental Hand-Note Groups*.

---

## 5. Recommended Phase 2 Collection Waves

1. **Wave 1 — Official Bulk Downloads (Fastest, 100% Authoritative):** Download all **278 verified `nu.ac.bd` files** (syllabi + 10 NU textbooks + Prelim-to-Masters RAR + 2025 Regulation), clone all **5 verified GitHub repos**, and download official **NBR/Customs/MinCom/MoF/BPSC/BJSC/ICAB** core PDFs.
2. **Wave 2 — Free Legal Textbooks:** Batch catalog & download **BOU (`ebookbou.edu.bd`)** university Bangla PDFs, **NCTB Class 6–12**, and **OpenStax / Gutenberg / Bangla Wikisource / eGyanKosh** core NU textbooks.
3. **Wave 3 — MCQ Banks & Past Papers Site-by-Site:** Collect past MCQ & written papers across all 10 tracks using our deduplicated **78-website queue** and **25 Bangla+English search dorks**, updating both [Collection_Master_Tracker.xlsx](file:///d:/Campus365/Collection/Collection_Master_Tracker.xlsx) and this tracker after every wave.
