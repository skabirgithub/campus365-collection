#!/usr/bin/env node
/**
 * Campus365 National & International Medical Exams — Deep Downloader & Organizer
 *
 * Downloads and strictly organizes ALL discovered official exam PDFs, specialty curricula,
 * blueprints, sample question booklets, coaching center open docs, WHO clinical handbooks,
 * and open-source medical MCQ datasets (MedQA-USMLE 11,451 MCQs + MedMCQA 193,155 MCQs)
 * by: Country -> Exam -> Part -> Specialty.
 *
 * Base Directory:
 *   downloads/16_Medical_Exams_National_International/
 *
 * Output Manifest:
 *   downloads/16_Medical_Exams_National_International/00_Master_Catalog_And_Trackers/medical_collection_manifest.json
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const BASE_DIR = path.join(ROOT, 'downloads', '16_Medical_Exams_National_International');
const META_DIR = path.join(BASE_DIR, '00_Master_Catalog_And_Trackers');
const CRAWL_PATH = path.join(META_DIR, 'crawled_medical_all.json');

fs.mkdirSync(META_DIR, { recursive: true });

const RELAXED_DOMAINS = /(bcps\.edu\.bd|bmu\.ac\.bd|bsmmu|bmdc\.org\.bd|dgme\.gov\.bd|dghs\.gov\.bd|bpsc\.gov\.bd|cpsp\.edu\.pk|natboard\.edu\.in|aiimsexams\.ac\.in|genesisedu\.info)/i;

// Filter out non-academic administrative junk PDFs
const JUNK_PDF_RX = /(privacy[-_ ]?policy|cookie[-_ ]?policy|accessibility[-_ ]?statement|gdpr|expense[-_ ]?claim|expenses|equality[-_ ]?diversity|annual[-_ ]?report|financial[-_ ]?statement|safeguarding[-_ ]?policy|whistleblowing|modern[-_ ]?slavery|terms[-_ ]?of[-_ ]?use|tender|procurement|job[-_ ]?advert|vacancy|holiday[-_ ]?list|parking|map[-_ ]?campus|innovate[-_ ]?rap|bylaws|charter)/i;

function sanitizeName(str, maxLen = 95) {
  return String(str || 'document')
    .replace(/\.pdf$/i, '')
    .replace(/%20/g, '_')
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, maxLen) || 'document';
}

// Classify Part (Part 1, Part 2, Mid-Term/Preliminary, Written, OSCE/Clinical, General)
function detectPart(item) {
  const s = `${item.exam} ${item.title} ${item.url}`.toLowerCase();
  if (/part[\s_-]*(1|i)\b|first[\s_-]*frcr|primary[\s_-]*(frca|frcem)|step[\s_-]*1|part[\s_-]*a\b|phase[\s_-]*a\b|fop|tas|paper[\s_-]*a\b|plab[\s_-]*1/i.test(s)) {
    return '01_Part_1_or_Primary_Foundation';
  }
  if (/preliminary|mid[\s_-]*term|intermediate|imm\b|akp|step[\s_-]*2|part[\s_-]*2a\b|paper[\s_-]*b\b/i.test(s)) {
    return '02_Preliminary_MidTerm_or_Part_2_Written';
  }
  if (/part[\s_-]*(2|ii|3|iii)\b|final|osce|paces|casc|clinical|viva|practical|part[\s_-]*b\b|part[\s_-]*2b\b|step[\s_-]*3|phase[\s_-]*b\b|plab[\s_-]*2|nac\b|dissertation|thesis|logbook/i.test(s)) {
    return '03_Part_2_Part_3_Final_OSCE_Clinical';
  }
  if (/mcps|diploma|mphil|m\.?phil|drcog/i.test(s)) {
    return '04_MCPS_Diploma_and_Allied_Qualifications';
  }
  return '00_General_Rules_Syllabi_and_Guidelines';
}

// Classify Specialty
function detectSpecialty(item) {
  const s = `${item.exam} ${item.title} ${item.url}`.toLowerCase();
  if (/obstet|gynae|gyne|obgyn|mrcog|drcog|ranzcog|abog|maternal|fetal|pregnancy/i.test(s)) return 'Obstetrics_and_Gynaecology';
  if (/paed|pediat|child|mrcpch|neonat|abp\b/i.test(s)) return 'Paediatrics_and_Neonatology';
  if (/ophthal|eye|frcophth|vision/i.test(s)) return 'Ophthalmology';
  if (/\bent\b|otolaryng|head[\s_-]*and[\s_-]*neck/i.test(s)) return 'ENT_Otolaryngology';
  if (/anaesth|anesth|frca|critical[\s_-]*care|intensive[\s_-]*care/i.test(s)) return 'Anaesthesiology_and_ICU';
  if (/radiol|imaging|frcr|nuclear[\s_-]*med/i.test(s)) return 'Radiology_and_Imaging';
  if (/oncol|radiotherap|cancer/i.test(s)) return 'Oncology_and_Radiotherapy';
  if (/psychiatr|mrcpsych|mental[\s_-]*health|mhgap/i.test(s)) return 'Psychiatry';
  if (/emergen|frcem|mrcem|trauma|acute[\s_-]*care/i.test(s)) return 'Emergency_Medicine';
  if (/pathol|microbiol|haematol|hematol|biochem|histopath|virol|immunol|frcpath|transfusion/i.test(s)) return 'Pathology_Microbiology_and_Lab_Medicine';
  if (/dermatol|venereol|skin/i.test(s)) return 'Dermatology_and_Venereology';
  if (/orthopaed|orthoped|trauma[\s_-]*and[\s_-]*ortho/i.test(s)) return 'Orthopaedic_Surgery';
  if (/neurosurg|neurolog/i.test(s)) return 'Neurology_and_Neurosurgery';
  if (/cardiol|cardiothorac/i.test(s)) return 'Cardiology_and_Cardiothoracic';
  if (/gastro|hepatol|nephrol|pulmonol|respirat|endocrin|rheumatol|internal[\s_-]*medicine|\bmedicine\b|mrcp\b|abim|racp/i.test(s)) return 'Internal_Medicine_and_Allied';
  if (/surg|mrcs|frcs|urolog|plastic|vascular|colorectal|absurgery/i.test(s)) return 'Surgery_and_Allied';
  if (/dent|oral|maxillofac|orthodont|prosthodont|conservative/i.test(s)) return 'Dentistry_and_Maxillofacial';
  if (/family[\s_-]*med|general[\s_-]*pract|mrcgp|msra|community[\s_-]*med|public[\s_-]*health|preventive/i.test(s)) return 'Family_Community_and_General_Practice';
  if (/physical[\s_-]*med|rehabilit/i.test(s)) return 'Physical_Medicine_and_Rehabilitation';
  if (/anatomy|physiolog|pharmacol|basic[\s_-]*science/i.test(s)) return 'Basic_Medical_Sciences';
  return 'All_Specialties_General';
}

function downloadFile(urlStr, destPath, expectPdf = false, timeoutMs = 25000, maxRedirects = 6) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (!settled) { settled = true; clearTimeout(hardTimer); resolve(val); }
    };
    const hardTimer = setTimeout(() => {
      finish({ ok: false, status: 0, error: 'hard_timeout' });
    }, expectPdf ? 35000 : 120000);
    try {
      const u = new URL(urlStr);
      const isHttps = u.protocol === 'https:';
      const lib = isHttps ? https : http;
      const opts = {
        method: 'GET',
        hostname: u.hostname,
        port: u.port || (isHttps ? 443 : 80),
        path: u.pathname + u.search,
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
          'Accept': '*/*'
        }
      };
      if (isHttps && RELAXED_DOMAINS.test(u.hostname)) opts.rejectUnauthorized = false;

      const req = lib.request(opts, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && maxRedirects > 0) {
          res.resume();
          const next = new URL(res.headers.location, urlStr).href;
          clearTimeout(hardTimer);
          return resolve(downloadFile(next, destPath, expectPdf, timeoutMs, maxRedirects - 1));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return finish({ ok: false, status: res.statusCode, error: `HTTP ${res.statusCode}` });
        }

        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        const tmpPath = destPath + '.part';
        const ws = fs.createWriteStream(tmpPath);
        const hash = crypto.createHash('sha256');
        let bytes = 0;
        let headBuf = Buffer.alloc(0);

        res.on('data', (chunk) => {
          bytes += chunk.length;
          hash.update(chunk);
          if (headBuf.length < 16) headBuf = Buffer.concat([headBuf, chunk.subarray(0, 16 - headBuf.length)]);
        });
        res.on('error', (err) => {
          try { ws.destroy(); fs.unlinkSync(tmpPath); } catch {}
          finish({ ok: false, status: 0, error: err.message });
        });
        res.pipe(ws);
        ws.on('finish', () => {
          ws.close();
          if (bytes < 512) {
            try { fs.unlinkSync(tmpPath); } catch {}
            return finish({ ok: false, status: 200, error: 'file_too_small' });
          }
          if (expectPdf && !headBuf.toString('ascii').includes('%PDF')) {
            try { fs.unlinkSync(tmpPath); } catch {}
            return finish({ ok: false, status: 200, error: 'not_valid_pdf_header' });
          }
          fs.renameSync(tmpPath, destPath);
          finish({ ok: true, status: 200, bytes, sha256: hash.digest('hex') });
        });
        ws.on('error', (err) => {
          try { fs.unlinkSync(tmpPath); } catch {}
          finish({ ok: false, status: 0, error: err.message });
        });
      });
      req.on('timeout', () => { req.destroy(); finish({ ok: false, status: 0, error: 'timeout' }); });
      req.on('error', (err) => finish({ ok: false, status: 0, error: err.code || err.message }));
      req.end();
    } catch (e) {
      finish({ ok: false, status: 0, error: e.message });
    }
  });
}

// Curated High-Value Open Medical Datasets & Official Direct Handbooks
const EXTRA_DIRECT_RESOURCES = [
  // Open-Source Medical MCQ Datasets (204,606+ MCQs!)
  {
    country: 'United States',
    exam: 'USMLE Open MCQ Dataset (MedQA 4-Options)',
    folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/01_MedQA_USMLE_11451_MCQs',
    part: 'All_Steps_1_2_3',
    specialty: 'All_Specialties_General',
    filename: 'MedQA_USMLE_train_10178_MCQs.jsonl',
    url: 'https://huggingface.co/datasets/GBaker/MedQA-USMLE-4-options/resolve/main/phrases_no_exclude_train.jsonl',
    expectPdf: false,
    title: 'MedQA USMLE Step 1/2/3 Training Set (10,178 MCQs, JSONL)'
  },
  {
    country: 'United States',
    exam: 'USMLE Open MCQ Dataset (MedQA 4-Options)',
    folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/01_MedQA_USMLE_11451_MCQs',
    part: 'All_Steps_1_2_3',
    specialty: 'All_Specialties_General',
    filename: 'MedQA_USMLE_test_1273_MCQs.jsonl',
    url: 'https://huggingface.co/datasets/GBaker/MedQA-USMLE-4-options/resolve/main/phrases_no_exclude_test.jsonl',
    expectPdf: false,
    title: 'MedQA USMLE Step 1/2/3 Test Set (1,273 MCQs, JSONL)'
  },
  {
    country: 'India',
    exam: 'AIIMS & NEET-PG Open MCQ Dataset (MedMCQA 21 Specialties)',
    folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/02_MedMCQA_AIIMS_NEETPG_193k_MCQs',
    part: 'PG_Entrance_All_21_Subjects',
    specialty: 'All_Specialties_General',
    filename: 'MedMCQA_train_182822_MCQs.parquet',
    url: 'https://huggingface.co/datasets/openlifescienceai/medmcqa/resolve/main/data/train-00000-of-00001.parquet',
    expectPdf: false,
    title: 'MedMCQA AIIMS & NEET-PG Train Set (182,822 MCQs across 21 Medical Subjects)'
  },
  {
    country: 'India',
    exam: 'AIIMS & NEET-PG Open MCQ Dataset (MedMCQA 21 Specialties)',
    folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/02_MedMCQA_AIIMS_NEETPG_193k_MCQs',
    part: 'PG_Entrance_All_21_Subjects',
    specialty: 'All_Specialties_General',
    filename: 'MedMCQA_validation_4183_MCQs.parquet',
    url: 'https://huggingface.co/datasets/openlifescienceai/medmcqa/resolve/main/data/validation-00000-of-00001.parquet',
    expectPdf: false,
    title: 'MedMCQA AIIMS & NEET-PG Validation Set (4,183 MCQs across 21 Medical Subjects)'
  },
  {
    country: 'India',
    exam: 'AIIMS & NEET-PG Open MCQ Dataset (MedMCQA 21 Specialties)',
    folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/02_MedMCQA_AIIMS_NEETPG_193k_MCQs',
    part: 'PG_Entrance_All_21_Subjects',
    specialty: 'All_Specialties_General',
    filename: 'MedMCQA_test_6150_MCQs.parquet',
    url: 'https://huggingface.co/datasets/openlifescienceai/medmcqa/resolve/main/data/test-00000-of-00001.parquet',
    expectPdf: false,
    title: 'MedMCQA AIIMS & NEET-PG Test Set (6,150 MCQs across 21 Medical Subjects)'
  },
  // WHO Official Clinical Handbooks (Direct Verified IRIS Bitstream PDFs)
  {
    country: 'Global (WHO Clinical Guidelines)',
    exam: 'WHO Clinical Handbooks',
    folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/03_WHO_Official_Clinical_Handbooks',
    part: 'Clinical_Guidelines',
    specialty: 'Paediatrics_and_Neonatology',
    filename: 'WHO_Pocket_Book_of_Hospital_Care_for_Children_2nd_Ed.pdf',
    url: 'https://iris.who.int/bitstream/handle/10665/81170/9789241548373_eng.pdf',
    expectPdf: true,
    title: 'WHO Pocket Book of Hospital Care for Children (2nd Edition)'
  },
  {
    country: 'Global (WHO Clinical Guidelines)',
    exam: 'WHO Clinical Handbooks',
    folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/03_WHO_Official_Clinical_Handbooks',
    part: 'Clinical_Guidelines',
    specialty: 'Obstetrics_and_Gynaecology',
    filename: 'WHO_Managing_Complications_in_Pregnancy_and_Childbirth_2nd_Ed.pdf',
    url: 'https://iris.who.int/bitstream/handle/10665/255760/9789241565493-eng.pdf',
    expectPdf: true,
    title: 'WHO Managing Complications in Pregnancy and Childbirth (2nd Edition)'
  },
  {
    country: 'Global (WHO Clinical Guidelines)',
    exam: 'WHO Clinical Handbooks',
    folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/03_WHO_Official_Clinical_Handbooks',
    part: 'Clinical_Guidelines',
    specialty: 'Surgery_and_Allied',
    filename: 'WHO_Surgical_Care_at_the_District_Hospital.pdf',
    url: 'https://iris.who.int/bitstream/handle/10665/42646/9241545755.pdf',
    expectPdf: true,
    title: 'WHO Surgical Care at the District Hospital'
  },
  {
    country: 'Global (WHO Clinical Guidelines)',
    exam: 'WHO Clinical Handbooks',
    folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/03_WHO_Official_Clinical_Handbooks',
    part: 'Clinical_Guidelines',
    specialty: 'Psychiatry',
    filename: 'WHO_mhGAP_Intervention_Guide_v2.pdf',
    url: 'https://iris.who.int/bitstream/handle/10665/250239/9789241549790-eng.pdf',
    expectPdf: true,
    title: 'WHO mhGAP Intervention Guide v2.0 (Psychiatry & Neurology)'
  },
  {
    country: 'Global (WHO Clinical Guidelines)',
    exam: 'WHO Clinical Handbooks',
    folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/03_WHO_Official_Clinical_Handbooks',
    part: 'Clinical_Guidelines',
    specialty: 'Internal_Medicine_and_Allied',
    filename: 'WHO_Model_List_of_Essential_Medicines_23rd_List.pdf',
    url: 'https://iris.who.int/bitstream/handle/10665/371090/WHO-MHP-HPS-EML-2023.02-eng.pdf',
    expectPdf: true,
    title: 'WHO Model List of Essential Medicines (23rd List)'
  },
  // USMLE Official Content Outline & Sample Booklets (Direct Verified PDFs)
  {
    country: 'United States',
    exam: 'USMLE Content Outline & Bulletin',
    folder: '03_United_States_USMLE_COMLEX_Boards/04_ECFMG_and_COMLEX',
    part: '00_General_Rules_Syllabi_and_Guidelines',
    specialty: 'All_Specialties_General',
    filename: 'USMLE_Content_Outline.pdf',
    url: 'https://www.usmle.org/sites/default/files/2021-08/USMLE_Content_Outline.pdf',
    expectPdf: true,
    title: 'USMLE Official Content Outline (All Steps)'
  }
];

async function run() {
  const crawled = JSON.parse(fs.readFileSync(CRAWL_PATH, 'utf8'));
  const rawPdfs = crawled.pdfs || [];

  // Filter & deduplicate crawled PDFs, keeping high-value academic/exam documents
  const jobs = [];
  const seenUrls = new Set();

  for (const r of EXTRA_DIRECT_RESOURCES) {
    seenUrls.add(r.url);
    jobs.push(r);
  }

  // Cap noisy repetitive daily notices from BSMMU/BCPS while keeping ALL syllabi, curricula, guidelines, sample papers, training & specialty docs
  let bsmmuNoticeCount = 0;
  for (const p of rawPdfs) {
    if (seenUrls.has(p.url)) continue;
    const textCheck = `${p.title} ${p.url}`;
    if (JUNK_PDF_RX.test(textCheck)) continue;

    // For BSMMU (207 PDFs), prioritize curricula, syllabi, residency admission, schedules, guidelines (avoid downloading 150 identical tender/office orders)
    if (p.exam.includes('BSMMU')) {
      const isHighVal = /syllabus|curriculum|residency|admission|md\b|ms\b|diploma|mphil|phase|exam|routine|schedule|guideline|prospectus|faculty|result|notice/i.test(textCheck);
      if (!isHighVal) continue;
      if (/office[-_ ]?order|noc|leave|transfer|tender|go[-_ ]?order/i.test(textCheck)) continue;
      if (bsmmuNoticeCount >= 85 && !/syllabus|curriculum|residency|admission|prospectus|guideline/i.test(textCheck)) continue;
      bsmmuNoticeCount++;
    }

    seenUrls.add(p.url);
    const part = detectPart(p);
    const specialty = detectSpecialty(p);
    const urlBase = (() => { try { return decodeURIComponent(path.basename(new URL(p.url).pathname)); } catch { return 'doc.pdf'; } })();
    const shortHash = crypto.createHash('md5').update(p.url).digest('hex').slice(0, 6);
    const baseLabel = sanitizeName(p.title && p.title.length >= 6 && !/^download|pdf|click|here|view$/i.test(p.title.trim()) ? p.title : urlBase, 80);
    const filename = `${baseLabel}_${shortHash}.pdf`;

    jobs.push({
      country: p.country,
      exam: p.exam,
      folder: p.folder,
      part,
      specialty,
      filename,
      url: p.url,
      expectPdf: true,
      title: p.title || urlBase
    });
  }

  console.log(`Prepared ${jobs.length} organized download jobs (Official PDFs + Coaching Docs + WHO Handbooks + 204k Open Medical MCQs)...`);

  const downloaded = [];
  const failed = [];
  let idx = 0;
  let done = 0;

  async function worker() {
    while (idx < jobs.length) {
      const job = jobs[idx++];
      const relFolder = path.posix.join(job.folder, job.part, job.specialty);
      const destPath = path.join(BASE_DIR, ...relFolder.split('/'), job.filename);

      // Skip if already cleanly downloaded
      if (fs.existsSync(destPath) && fs.statSync(destPath).size > 512) {
        const size = fs.statSync(destPath).size;
        downloaded.push({
          ...job,
          local_rel_path: path.posix.join(relFolder, job.filename),
          size_bytes: size,
          status: 'cached'
        });
        done++;
        continue;
      }

      const res = await downloadFile(job.url, destPath, job.expectPdf);
      done++;
      if (res.ok) {
        downloaded.push({
          ...job,
          local_rel_path: path.posix.join(relFolder, job.filename),
          size_bytes: res.bytes,
          sha256: res.sha256,
          status: 'downloaded'
        });
      } else {
        failed.push({
          country: job.country,
          exam: job.exam,
          title: job.title,
          url: job.url,
          error: res.error || `HTTP ${res.status}`
        });
      }
      if (done % 50 === 0 || done === jobs.length) {
        console.log(`   Progress: ${done}/${jobs.length} | OK: ${downloaded.length} | Failed: ${failed.length}`);
      }
    }
  }

  await Promise.all(Array.from({ length: 10 }, () => worker()));

  const totalBytes = downloaded.reduce((acc, x) => acc + (x.size_bytes || 0), 0);
  const byCountry = {};
  const byExam = {};
  const bySpecialty = {};
  const byPart = {};

  for (const d of downloaded) {
    byCountry[d.country] = (byCountry[d.country] || 0) + 1;
    byExam[d.exam] = (byExam[d.exam] || 0) + 1;
    bySpecialty[d.specialty] = (bySpecialty[d.specialty] || 0) + 1;
    byPart[d.part] = (byPart[d.part] || 0) + 1;
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    summary: {
      totalJobsAttempted: jobs.length,
      totalFilesDownloaded: downloaded.length,
      totalFailed: failed.length,
      totalSizeMB: +(totalBytes / 1048576).toFixed(2),
      byCountry,
      byExam,
      byPart,
      bySpecialty
    },
    downloaded,
    failed
  };

  fs.writeFileSync(path.join(META_DIR, 'medical_collection_manifest.json'), JSON.stringify(manifest, null, 2));
  console.log('\n=== MEDICAL EXAMS DOWNLOAD & ORGANIZATION COMPLETE ===');
  console.log(JSON.stringify(manifest.summary, null, 2));
}

run();
