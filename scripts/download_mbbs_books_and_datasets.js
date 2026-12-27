#!/usr/bin/env node
/**
 * Campus365 Bangladesh MBBS (Phase 1-4) & Deep Global Medical Downloader
 *
 * Downloads & strictly organizes:
 *   1. 155 Official Bangladesh MBBS PDFs (DGME Curriculum 2021, DMC, AFMC, DNMC, BMC, JMC, EMC, PMC, MMC)
 *      -> Organized strictly by Phase 1-4 & Subject (Anatomy, Physiology, Biochemistry, Pharmacology,
 *         Forensic Medicine, Community Medicine, Pathology, Microbiology, Medicine, Surgery, OB/GYN, Paeds, Eye/ENT)
 *   2. 7 Official WHO Clinical Handbooks (direct DSpace 7 PDF bitstreams)
 *   3. 9 RCOG Green-top Guidelines (MRCOG / FCPS OBGYN / MBBS Phase 4) + 3 RCPath Specialty Curricula
 *   4. OpenStax CC-BY Full Medical/Health Textbooks (Anatomy & Physiology 2e, Microbiology, Pharmacology,
 *      Medical-Surgical, Maternal-Newborn, Clinical Skills, Psychiatric Mental Health, Nutrition, Organic Chemistry)
 *   5. 6 Additional Open-Source Global Medical Exam & Flashcard Datasets from Hugging Face (27 files):
 *      - Medical Meadow Flashcards (33,955 USMLE/MBBS flashcards)
 *      - HeadQA (Spain MIR Medical Residency Exam)
 *      - PubMedQA (Clinical Evidence QA)
 *      - MedXpertQA (Expert Clinical Board MCQs)
 *      - MMLU-PRO-Health (10-option Hard Medical Board MCQs)
 *      - MMLU-Medical (6 subjects: Anatomy, Clinical Knowledge, College Medicine, Genetics, Prof Med, Virology)
 *
 * Merges every newly downloaded file cleanly into:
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
const DEEP_CRAWL_PATH = path.join(META_DIR, 'crawled_mbbs_and_deep_medical.json');
const MANIFEST_PATH = path.join(META_DIR, 'medical_collection_manifest.json');

const RELAXED_DOMAINS = /(\.gov\.bd|\.edu\.bd|\.ac\.bd|\.org\.bd|emcbd\.info|pmcbd\.org|samadmbbs\.com|genesisedu\.info|doctorsgang\.com)/i;
const JUNK_RX = /(tender|quotation|procurement|e-gp|salary|leave|transfer|noc\b|job[-_ ]?circular|vacancy|privacy|cookie|gdpr|citizen[-_ ]?charter|apa\b|integrity|nis\b|grievance|holiday)/i;

function sanitizeName(str, maxLen = 78) {
  return String(str || 'document')
    .replace(/\.pdf$/i, '')
    .replace(/%20/g, '_')
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, maxLen) || 'document';
}

function classifyMbbsPath(item) {
  const s = `${item.source} ${item.title} ${item.url}`.toLowerCase();
  if (/curriculum|operational[\s_-]*manual|bmdc/i.test(s)) {
    return {
      folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/00_BMDC_DGME_Curriculum_2021_And_Manuals',
      part: 'All_Phases_1_to_4',
      specialty: 'All_MBBS_Subjects'
    };
  }
  if (/anatomy|histolog|embryolog/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/01_Phase_1_First_Prof', part: 'Phase_1_First_Prof', specialty: '01_Anatomy' };
  }
  if (/physiolog/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/01_Phase_1_First_Prof', part: 'Phase_1_First_Prof', specialty: '02_Physiology' };
  }
  if (/biochem/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/01_Phase_1_First_Prof', part: 'Phase_1_First_Prof', specialty: '03_Biochemistry' };
  }
  if (/pharmacol/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/02_Phase_2_Second_Prof', part: 'Phase_2_Second_Prof', specialty: '01_Pharmacology_and_Therapeutics' };
  }
  if (/forensic|toxicolog/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/02_Phase_2_Second_Prof', part: 'Phase_2_Second_Prof', specialty: '02_Forensic_Medicine_and_Toxicology' };
  }
  if (/community[\s_-]*med|public[\s_-]*health/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/03_Phase_3_Third_Prof', part: 'Phase_3_Third_Prof', specialty: '01_Community_Medicine_and_Public_Health' };
  }
  if (/patholog/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/03_Phase_3_Third_Prof', part: 'Phase_3_Third_Prof', specialty: '02_Pathology' };
  }
  if (/microbiolog|immunolog|parasitolog/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/03_Phase_3_Third_Prof', part: 'Phase_3_Third_Prof', specialty: '03_Microbiology_and_Immunology' };
  }
  if (/gynae|gyne|obstet|obgyn/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/04_Phase_4_Final_Prof', part: 'Phase_4_Final_Prof', specialty: '03_Obstetrics_and_Gynaecology' };
  }
  if (/paed|pediat/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/04_Phase_4_Final_Prof', part: 'Phase_4_Final_Prof', specialty: '04_Paediatrics' };
  }
  if (/ophthal|\beye\b|\bent\b|otolaryng/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/04_Phase_4_Final_Prof', part: 'Phase_4_Final_Prof', specialty: '05_Ophthalmology_and_ENT' };
  }
  if (/surgery|surgical|ortho/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/04_Phase_4_Final_Prof', part: 'Phase_4_Final_Prof', specialty: '02_Surgery_and_Allied' };
  }
  if (/medicine|ward|clinical|intern/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/04_Phase_4_Final_Prof', part: 'Phase_4_Final_Prof', specialty: '01_Medicine_and_Allied' };
  }
  if (/phase[\s_-]*1|1st[\s_-]*prof|first[\s_-]*prof/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/01_Phase_1_First_Prof', part: 'Phase_1_First_Prof', specialty: '00_Phase_1_General' };
  }
  if (/phase[\s_-]*2|2nd[\s_-]*prof|second[\s_-]*prof/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/02_Phase_2_Second_Prof', part: 'Phase_2_Second_Prof', specialty: '00_Phase_2_General' };
  }
  if (/phase[\s_-]*3|3rd[\s_-]*prof|third[\s_-]*prof/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/03_Phase_3_Third_Prof', part: 'Phase_3_Third_Prof', specialty: '00_Phase_3_General' };
  }
  if (/phase[\s_-]*4|final[\s_-]*prof|4th[\s_-]*prof/i.test(s)) {
    return { folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/04_Phase_4_Final_Prof', part: 'Phase_4_Final_Prof', specialty: '00_Phase_4_General' };
  }
  return {
    folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/05_MBBS_Colleges_Academic_Routines_And_Prof_Notices',
    part: 'All_Phases_1_to_4',
    specialty: sanitizeName(item.source, 35)
  };
}

function downloadFile(urlStr, destPath, expectPdf = false, timeoutMs = 25000, maxRedirects = 6) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (v) => { if (!settled) { settled = true; clearTimeout(hardTimer); resolve(v); } };
    const hardTimer = setTimeout(() => finish({ ok: false, status: 0, error: 'hard_timeout' }), expectPdf ? 90000 : 120000);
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
          clearTimeout(hardTimer);
          const next = new URL(res.headers.location, urlStr).href;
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
        let head = Buffer.alloc(0);

        res.on('data', (c) => {
          bytes += c.length;
          hash.update(c);
          if (head.length < 16) head = Buffer.concat([head, c.subarray(0, 16 - head.length)]);
        });
        res.on('error', (e) => { try { ws.destroy(); fs.unlinkSync(tmpPath); } catch {} finish({ ok: false, status: 0, error: e.message }); });
        res.pipe(ws);
        ws.on('finish', () => {
          ws.close();
          if (bytes < 512) { try { fs.unlinkSync(tmpPath); } catch {} return finish({ ok: false, status: 200, error: 'file_too_small' }); }
          if (expectPdf && !head.toString('ascii').includes('%PDF')) { try { fs.unlinkSync(tmpPath); } catch {} return finish({ ok: false, status: 200, error: 'not_valid_pdf_header' }); }
          fs.renameSync(tmpPath, destPath);
          finish({ ok: true, status: 200, bytes, sha256: hash.digest('hex') });
        });
        ws.on('error', (e) => { try { fs.unlinkSync(tmpPath); } catch {} finish({ ok: false, status: 0, error: e.message }); });
      });
      req.on('timeout', () => { req.destroy(); finish({ ok: false, status: 0, error: 'timeout' }); });
      req.on('error', (e) => finish({ ok: false, status: 0, error: e.code || e.message }));
      req.end();
    } catch (e) {
      finish({ ok: false, status: 0, error: e.message });
    }
  });
}

// OpenStax CC-BY Medical & Health Science Textbooks (Direct CMS API Resolution)
const OPENSTAX_MEDICAL_BOOKS = [
  { slug: 'anatomy-and-physiology-2e', title: 'OpenStax Anatomy and Physiology 2e (CC-BY)', folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/01_Phase_1_First_Prof', part: 'Phase_1_First_Prof', specialty: '01_Anatomy' },
  { slug: 'microbiology', title: 'OpenStax Microbiology (CC-BY)', folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/03_Phase_3_Third_Prof', part: 'Phase_3_Third_Prof', specialty: '03_Microbiology_and_Immunology' },
  { slug: 'pharmacology', title: 'OpenStax Pharmacology (CC-BY)', folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/02_Phase_2_Second_Prof', part: 'Phase_2_Second_Prof', specialty: '01_Pharmacology_and_Therapeutics' },
  { slug: 'medical-surgical-nursing', title: 'OpenStax Medical-Surgical Clinical Care (CC-BY)', folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/04_Phase_4_Final_Prof', part: 'Phase_4_Final_Prof', specialty: '01_Medicine_and_Allied' },
  { slug: 'maternal-newborn-nursing', title: 'OpenStax Maternal-Newborn Obstetrics Care (CC-BY)', folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/04_Phase_4_Final_Prof', part: 'Phase_4_Final_Prof', specialty: '03_Obstetrics_and_Gynaecology' },
  { slug: 'clinical-nursing-skills', title: 'OpenStax Clinical Procedures & Bedside Skills (CC-BY)', folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/04_Phase_4_Final_Prof', part: 'Phase_4_Final_Prof', specialty: '06_Clinical_Wards_OSCE_And_Internship' },
  { slug: 'psychiatric-mental-health', title: 'OpenStax Psychiatric & Mental Health Care (CC-BY)', folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/04_Phase_4_Final_Prof', part: 'Phase_4_Final_Prof', specialty: '01_Medicine_and_Allied' },
  { slug: 'population-health', title: 'OpenStax Population & Community Health (CC-BY)', folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/03_Phase_3_Third_Prof', part: 'Phase_3_Third_Prof', specialty: '01_Community_Medicine_and_Public_Health' },
  { slug: 'nutrition', title: 'OpenStax Human Nutrition & Metabolism (CC-BY)', folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/01_Phase_1_First_Prof', part: 'Phase_1_First_Prof', specialty: '03_Biochemistry' },
  { slug: 'organic-chemistry', title: 'OpenStax Organic Chemistry (CC-BY)', folder: '00_Bangladesh_MBBS_Program_Phase_1_to_4/01_Phase_1_First_Prof', part: 'Phase_1_First_Prof', specialty: '03_Biochemistry' }
];

async function resolveOpenStaxPdf(slug) {
  try {
    const r = await fetch(`https://openstax.org/apps/cms/api/v2/pages/?type=books.Book&slug=${encodeURIComponent(slug)}&fields=*`, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (!r.ok) return null;
    const j = await r.json();
    const item = j.items && j.items[0];
    return (item && (item.low_resolution_pdf_url || item.high_resolution_pdf_url)) || null;
  } catch { return null; }
}

async function run() {
  const deep = JSON.parse(fs.readFileSync(DEEP_CRAWL_PATH, 'utf8'));
  const existingManifest = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    : { downloaded: [], failed: [] };

  const jobs = [];
  const seenUrls = new Set((existingManifest.downloaded || []).map(x => x.url));

  // 1. Bangladesh MBBS PDFs + RCOG Green-top + RCPath Curricula
  for (const p of (deep.pdfs || [])) {
    if (seenUrls.has(p.url)) continue;
    if (JUNK_RX.test(`${p.title} ${p.url}`)) continue;
    seenUrls.add(p.url);

    const shortHash = crypto.createHash('md5').update(p.url).digest('hex').slice(0, 6);
    const urlBase = (() => { try { return decodeURIComponent(path.basename(new URL(p.url).pathname)); } catch { return 'doc.pdf'; } })();
    const label = sanitizeName(p.title && p.title.length >= 5 && !/^pdf|download|click|view$/i.test(p.title.trim()) ? p.title : urlBase, 70);
    const filename = `${label}_${shortHash}.pdf`;

    if (p.group === 'Bangladesh_MBBS') {
      const cls = classifyMbbsPath(p);
      jobs.push({
        country: 'Bangladesh',
        exam: `Bangladesh MBBS (${p.source})`,
        folder: cls.folder,
        part: cls.part,
        specialty: cls.specialty,
        filename,
        url: p.url,
        expectPdf: true,
        title: `${p.source} — ${p.title || urlBase}`
      });
    } else if (p.group === 'UK_RCOG_GreenTop') {
      jobs.push({
        country: 'United Kingdom',
        exam: 'MRCOG & DRCOG (RCOG Green-top Guidelines)',
        folder: '02_United_Kingdom_Royal_Colleges_And_GMC/04_MRCOG_DRCOG',
        part: '02_Preliminary_MidTerm_or_Part_2_Written',
        specialty: 'Obstetrics_and_Gynaecology',
        filename,
        url: p.url,
        expectPdf: true,
        title: p.title || urlBase
      });
    } else if (p.group === 'UK_RCPath_Curricula') {
      jobs.push({
        country: 'United Kingdom',
        exam: 'FRCPath (RCPath Pathology)',
        folder: '02_United_Kingdom_Royal_Colleges_And_GMC/11_FRCPath_Pathology',
        part: '00_General_Rules_Syllabi_and_Guidelines',
        specialty: 'Pathology_Microbiology_and_Lab_Medicine',
        filename,
        url: p.url,
        expectPdf: true,
        title: p.title || urlBase
      });
    }
  }

  // 2. Official WHO Clinical Handbooks (7 direct DSpace PDFs!)
  for (const w of (deep.whoBooks || [])) {
    if (seenUrls.has(w.url)) continue;
    seenUrls.add(w.url);
    jobs.push({
      country: 'Global (WHO Clinical Guidelines)',
      exam: 'WHO Official Clinical Handbooks',
      folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/03_WHO_Official_Clinical_Handbooks',
      part: 'Clinical_Guidelines',
      specialty: w.specialty,
      filename: w.filename,
      url: w.url,
      expectPdf: true,
      title: w.title.replace(/_/g, ' ')
    });
  }

  // 3. OpenStax CC-BY Medical Textbooks (resolve PDF URLs live!)
  console.log('1. Resolving 10 OpenStax CC-BY Medical & Health Textbooks...');
  for (const ob of OPENSTAX_MEDICAL_BOOKS) {
    const pdfUrl = await resolveOpenStaxPdf(ob.slug);
    if (!pdfUrl || seenUrls.has(pdfUrl)) continue;
    seenUrls.add(pdfUrl);
    jobs.push({
      country: 'Global (OpenStax CC-BY Medical Textbooks)',
      exam: 'OpenStax Free Medical Textbooks (MBBS / USMLE / FCPS)',
      folder: ob.folder,
      part: ob.part,
      specialty: `${ob.specialty}/Books_And_Atlases`,
      filename: `OpenStax_${ob.slug}.pdf`,
      url: pdfUrl,
      expectPdf: true,
      title: ob.title
    });
  }

  // 4. 6 Additional Open-Source Global Medical Datasets from Hugging Face (27 files!)
  for (const ds of (deep.hfDatasets || [])) {
    for (const f of (ds.files || [])) {
      if (seenUrls.has(f.url)) continue;
      // Keep reasonable size files (< 120 MB each)
      if (f.size && f.size > 120 * 1024 * 1024) continue;
      seenUrls.add(f.url);
      const cleanSub = sanitizeName(f.path.replace(/\//g, '_'), 90);
      const ext = path.extname(f.path) || '.json';
      const fname = cleanSub.endsWith(ext) ? cleanSub : `${cleanSub}${ext}`;
      jobs.push({
        country: ds.id.includes('headqa') ? 'Spain (Europe)' : 'Global (Open Medical Datasets)',
        exam: ds.exam,
        folder: `11_Open_Clinical_Guidelines_And_MCQ_Datasets/${ds.label}`,
        part: 'Open_MCQ_And_Flashcard_Database',
        specialty: 'All_Specialties_General',
        filename: fname,
        url: f.url,
        expectPdf: false,
        title: `${ds.exam} — ${f.path}`
      });
    }
  }

  console.log(`2. Downloading ${jobs.length} new medical items (MBBS Phase 1-4 PDFs, OpenStax Medical Books, WHO Clinical Handbooks, RCOG/RCPath & 6 HF Datasets)...`);
  const newlyDownloaded = [];
  const newlyFailed = [];
  let idx = 0, done = 0;

  async function worker() {
    while (idx < jobs.length) {
      const job = jobs[idx++];
      const relFolder = path.posix.join(job.folder, job.part, job.specialty);
      const destPath = path.join(BASE_DIR, ...relFolder.split('/'), job.filename);
      if (fs.existsSync(destPath) && fs.statSync(destPath).size > 512) {
        newlyDownloaded.push({ ...job, local_rel_path: path.posix.join(relFolder, job.filename), size_bytes: fs.statSync(destPath).size, status: 'cached' });
        done++;
        continue;
      }
      const res = await downloadFile(job.url, destPath, job.expectPdf);
      done++;
      if (res.ok) {
        newlyDownloaded.push({ ...job, local_rel_path: path.posix.join(relFolder, job.filename), size_bytes: res.bytes, sha256: res.sha256, status: 'downloaded' });
      } else {
        newlyFailed.push({ country: job.country, exam: job.exam, title: job.title, url: job.url, error: res.error || `HTTP ${res.status}` });
      }
      if (done % 25 === 0 || done === jobs.length) {
        console.log(`   Progress: ${done}/${jobs.length} | New OK: ${newlyDownloaded.length} | Failed: ${newlyFailed.length}`);
      }
    }
  }

  await Promise.all(Array.from({ length: 8 }, () => worker()));

  // Merge cleanly with existing manifest
  const allDownloaded = [...(existingManifest.downloaded || []), ...newlyDownloaded];
  const allFailed = [...(existingManifest.failed || []), ...newlyFailed];
  const totalBytes = allDownloaded.reduce((a, x) => a + (x.size_bytes || 0), 0);

  const byCountry = {}, byExam = {}, byPart = {}, bySpecialty = {};
  for (const d of allDownloaded) {
    byCountry[d.country] = (byCountry[d.country] || 0) + 1;
    byExam[d.exam] = (byExam[d.exam] || 0) + 1;
    byPart[d.part] = (byPart[d.part] || 0) + 1;
    bySpecialty[d.specialty] = (bySpecialty[d.specialty] || 0) + 1;
  }

  const merged = {
    generatedAt: new Date().toISOString(),
    summary: {
      totalFilesDownloaded: allDownloaded.length,
      newFilesAddedThisWave: newlyDownloaded.length,
      totalFailed: allFailed.length,
      totalSizeMB: +(totalBytes / 1048576).toFixed(2),
      byCountry,
      byExam,
      byPart,
      bySpecialty
    },
    downloaded: allDownloaded,
    failed: allFailed
  };

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(merged, null, 2));
  console.log('\n=== MBBS + DEEP GLOBAL MEDICAL DOWNLOAD COMPLETE ===');
  console.log(JSON.stringify({
    newFilesAdded: newlyDownloaded.length,
    newFailed: newlyFailed.length,
    grandTotalFiles: allDownloaded.length,
    grandTotalSizeMB: merged.summary.totalSizeMB,
    byCountry
  }, null, 2));
}

run();
