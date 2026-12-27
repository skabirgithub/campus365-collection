#!/usr/bin/env node
/**
 * Campus365 Medical Exams Wave 2 Deep Portal & Direct PDF Harvester
 *
 * Expands Wave 1 (517 PDFs) by deeply crawling:
 *   - USMLE Step 1, Step 2 CK, Step 3, Bulletin & Content Outline (usmle.org)
 *   - UK Royal Colleges: RCOG (MRCOG + Green-top), ICBSE/RCS (MRCS/FRCS), RCR (FRCR),
 *     RCEM (FRCEM), RCPath (FRCPath), RCGP (MRCGP), RCPCH, RCPsych, RCOphth, GMC
 *   - Ireland (RCPI MRCPI, RCSI MRCSI), Australia/NZ (RACP, RACS, RANZCOG, AMC)
 *   - Pakistan (CPSP FCPS Part 1/2/IMM), India (AIIMS/NBEMS), GCC (SCFHS/DHA/Oman/Qatar)
 *   - WHO IRIS Clinical Handbooks (Paediatrics, Obstetrics, Surgery, Mental Health, Essential Meds)
 *   - Bangladesh & International Coaching Centers (genesisedu.info, doctorsgang.com, fcpsworld.com,
 *     synapsepg.org, mediversebd.com, neuronpg.com, zerotofinals, geekymedics, teachme*, litfl)
 *   - Open Medical MCQ Datasets (MedQA-USMLE, MedMCQA, PubMedQA)
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'downloads', '16_Medical_Exams_National_International', '00_Master_Catalog_And_Trackers');
const W1_PATH = path.join(OUT_DIR, 'crawled_medical_pdfs.json');

const RELAXED_DOMAINS = /(bcps\.edu\.bd|bmu\.ac\.bd|bsmmu|bmdc\.org\.bd|dgme\.gov\.bd|dghs\.gov\.bd|bpsc\.gov\.bd|cpsp\.edu\.pk|natboard\.edu\.in|aiimsexams\.ac\.in|genesisedu\.info)/i;

function fetchUrl(urlStr, timeoutMs = 15000, maxRedirects = 5) {
  return new Promise((resolve) => {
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
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9'
        }
      };
      if (isHttps && RELAXED_DOMAINS.test(u.hostname)) opts.rejectUnauthorized = false;
      const req = lib.request(opts, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && maxRedirects > 0) {
          res.resume();
          const next = new URL(res.headers.location, urlStr).href;
          return resolve(fetchUrl(next, timeoutMs, maxRedirects - 1));
        }
        const ct = String(res.headers['content-type'] || '');
        if (/application\/pdf/i.test(ct)) {
          res.resume();
          return resolve({ ok: res.statusCode === 200, status: res.statusCode, url: urlStr, contentType: ct, isPdf: true, body: '' });
        }
        const chunks = [];
        let bytes = 0;
        res.on('data', (c) => { bytes += c.length; if (bytes <= 1_500_000) chunks.push(c); });
        res.on('end', () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 400, status: res.statusCode, url: urlStr, contentType: ct, isPdf: false, body: Buffer.concat(chunks).toString('utf8') }));
      });
      req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 0, url: urlStr, error: 'timeout' }); });
      req.on('error', (e) => resolve({ ok: false, status: 0, url: urlStr, error: e.code || e.message }));
      req.end();
    } catch (e) {
      resolve({ ok: false, status: 0, url: urlStr, error: e.message });
    }
  });
}

function extractLinks(html, baseUrl) {
  const links = [];
  const rx = /<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = rx.exec(html)) !== null) {
    const rawHref = m[1].trim();
    if (!rawHref || /^(mailto:|tel:|javascript:)/i.test(rawHref)) continue;
    try {
      const abs = new URL(rawHref, baseUrl).href;
      const text = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      links.push({ url: abs, text });
    } catch {}
  }
  return links;
}

const WAVE2_HUBS = [
  // USMLE Official
  { country: 'United States', exam: 'USMLE Step 1', folder: '03_United_States_USMLE_COMLEX_Boards/01_USMLE_Step_1', url: 'https://www.usmle.org/step-1', depth: 2, followRx: /sample|material|content|outline|practice|pdf|bulletin/i },
  { country: 'United States', exam: 'USMLE Step 2 CK', folder: '03_United_States_USMLE_COMLEX_Boards/02_USMLE_Step_2_CK', url: 'https://www.usmle.org/step-2-clinical-knowledge-ck', depth: 2, followRx: /sample|material|content|outline|practice|pdf/i },
  { country: 'United States', exam: 'USMLE Step 3', folder: '03_United_States_USMLE_COMLEX_Boards/03_USMLE_Step_3', url: 'https://www.usmle.org/step-3', depth: 2, followRx: /sample|material|content|outline|practice|pdf/i },
  { country: 'United States', exam: 'USMLE Content Outline & Bulletin', folder: '03_United_States_USMLE_COMLEX_Boards/04_ECFMG_and_COMLEX', url: 'https://www.usmle.org/bulletin-information', depth: 1 },
  { country: 'United States', exam: 'USMLE Content Outline & Bulletin', folder: '03_United_States_USMLE_COMLEX_Boards/04_ECFMG_and_COMLEX', url: 'https://www.usmle.org/sites/default/files/2024-05/USMLE-Content-Outline-2024.pdf', depth: 1 },
  { country: 'United States', exam: 'USMLE Step 1', folder: '03_United_States_USMLE_COMLEX_Boards/01_USMLE_Step_1', url: 'https://www.usmle.org/sites/default/files/2021-10/Step_1_Sample_Items.pdf', depth: 1 },
  { country: 'United States', exam: 'USMLE Step 2 CK', folder: '03_United_States_USMLE_COMLEX_Boards/02_USMLE_Step_2_CK', url: 'https://www.usmle.org/sites/default/files/2021-10/Step2_CK_Sample_Questions.pdf', depth: 1 },
  { country: 'United States', exam: 'USMLE Step 3', folder: '03_United_States_USMLE_COMLEX_Boards/03_USMLE_Step_3', url: 'https://www.usmle.org/sites/default/files/2021-10/Step3_Sample_Items.pdf', depth: 1 },
  { country: 'United States', exam: 'ABIM Internal Medicine Board', folder: '03_United_States_USMLE_COMLEX_Boards/05_US_Specialty_Boards_ABIM_ABS_ABOG_ABP', url: 'https://www.abim.org/certification/exam-information/internal-medicine/exam-content', depth: 1 },
  { country: 'United States', exam: 'ABOG OB/GYN Board', folder: '03_United_States_USMLE_COMLEX_Boards/05_US_Specialty_Boards_ABIM_ABS_ABOG_ABP', url: 'https://www.abog.org/specialty-certification/qualifying-exam', depth: 1 },

  // UK Royal Colleges Deep Subpages
  { country: 'United Kingdom', exam: 'MRCS & FRCS (ICBSE / RCS)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', url: 'https://www.intercollegiatemrcsexams.org.uk/', depth: 2, followRx: /mrcs|part-a|part-b|syllabus|guidance|regulation|sample|blueprint|content/i },
  { country: 'United Kingdom', exam: 'MRCS & FRCS (ICBSE / RCS)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', url: 'https://www.rcseng.ac.uk/education-and-exams/exams/search/intercollegiate-mrcs/', depth: 2, followRx: /mrcs|syllabus|part|guidance|sample|regulation/i },
  { country: 'United Kingdom', exam: 'MRCS & FRCS (ICBSE / RCS)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', url: 'https://www.rcsed.ac.uk/exams/mrcs-part-a', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCOG & DRCOG (RCOG)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/04_MRCOG_DRCOG', url: 'https://www.rcog.org.uk/careers-and-training/exams/', depth: 2, followRx: /mrcog|drcog|part-1|part-2|part-3|syllabus|blueprint|sample|curriculum|green-top/i },
  { country: 'United Kingdom', exam: 'MRCOG & DRCOG (RCOG)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/04_MRCOG_DRCOG', url: 'https://www.rcog.org.uk/careers-and-training/training/curriculum/og-curriculum-2024/', depth: 1 },
  { country: 'United Kingdom', exam: 'FRCR (RCR Radiology & Oncology)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/08_FRCR_Radiology_Oncology', url: 'https://www.rcr.ac.uk/exams-training/rcr-exams/clinical-radiology-exams/', depth: 2, followRx: /first-frcr|part-2a|part-2b|curriculum|syllabus|sample|guidance|physics|anatomy/i },
  { country: 'United Kingdom', exam: 'FRCR (RCR Radiology & Oncology)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/08_FRCR_Radiology_Oncology', url: 'https://www.rcr.ac.uk/exams-training/rcr-exams/clinical-oncology-exams/', depth: 2, followRx: /first-frcr|part-2|curriculum|syllabus|sample|guidance/i },
  { country: 'United Kingdom', exam: 'FRCEM (RCEM Emergency Medicine)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/09_FRCEM_Emergency_Medicine', url: 'https://rcem.ac.uk/exams/', depth: 2, followRx: /primary|intermediate|sba|osce|final|curriculum|syllabus|guidance|sample|regulation/i },
  { country: 'United Kingdom', exam: 'FRCPath (RCPath Pathology)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/11_FRCPath_Pathology', url: 'https://www.rcpath.org/trainees/examinations/examinations-by-specialty.html', depth: 2, followRx: /histopathology|microbiology|haematology|chemical|immunology|virology|part-1|part-2|syllabus|sample/i },
  { country: 'United Kingdom', exam: 'MRCGP & MSRA (RCGP)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/12_MRCGP_and_MSRA', url: 'https://www.rcgp.org.uk/mrcgp-exams/gp-curriculum/curriculum-topic-guides', depth: 2, followRx: /akt|sca|curriculum|topic-guide|sample|blueprint|super-condensed/i },
  { country: 'United Kingdom', exam: 'FRCOphth (RCOphth Ophthalmology)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/10_FRCOphth_Ophthalmology', url: 'https://www.rcophth.ac.uk/examinations/part-1-frcophth/', depth: 1 },
  { country: 'United Kingdom', exam: 'FRCOphth (RCOphth Ophthalmology)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/10_FRCOphth_Ophthalmology', url: 'https://www.rcophth.ac.uk/examinations/part-2-frcophth-written-examination/', depth: 1 },

  // Ireland, Australia/NZ, Pakistan
  { country: 'Ireland', exam: 'MRCPI & PRES (RCPI)', folder: '06_Ireland_PRES_MRCPI_MRCSI', url: 'https://www.rcpi.ie/Healthcare-Leadership/Examinations', depth: 2, followRx: /mrcpi|general-medicine|paediatrics|obstetrics|part-i|part-ii|clinical|syllabus|regulation/i },
  { country: 'Ireland', exam: 'MRCSI (RCSI)', folder: '06_Ireland_PRES_MRCPI_MRCSI', url: 'https://www.rcsi.com/surgery/exams/mrcs', depth: 1 },
  { country: 'Australia & New Zealand', exam: 'RACP Physicians Fellowship', folder: '05_Australia_NZ_AMC_RACP_RACS_RANZCOG', url: 'https://www.racp.edu.au/trainees/examinations/divisional-written-examination', depth: 1 },
  { country: 'Australia & New Zealand', exam: 'RANZCOG OB/GYN Fellowship', folder: '05_Australia_NZ_AMC_RACP_RACS_RANZCOG', url: 'https://ranzcog.edu.au/training/franzcog-training/assessments-and-examinations/', depth: 1 },
  { country: 'Pakistan', exam: 'CPSP FCPS Pakistan & IMM', folder: '08_South_Asia_CPSP_FCPS_PK_NEETPG_INICET_FMGE_PGIM/01_Pakistan_CPSP_FCPS', url: 'https://www.cpsp.edu.pk/examinations.php', depth: 2, followRx: /fcps|mcps|imm|syllabus|curriculum|guideline|medicine|surgery|gynae|paed/i },

  // WHO IRIS Clinical Handbooks (Direct Bitstream Harvest)
  { country: 'Global (WHO Clinical Guidelines)', exam: 'WHO Clinical Handbooks (Paeds/OBGYN/Surgery/Psychiatry)', folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/WHO_Clinical_Handbooks', url: 'https://iris.who.int/handle/10665/81170', depth: 1 },
  { country: 'Global (WHO Clinical Guidelines)', exam: 'WHO Clinical Handbooks (Paeds/OBGYN/Surgery/Psychiatry)', folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/WHO_Clinical_Handbooks', url: 'https://iris.who.int/handle/10665/255760', depth: 1 },
  { country: 'Global (WHO Clinical Guidelines)', exam: 'WHO Clinical Handbooks (Paeds/OBGYN/Surgery/Psychiatry)', folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/WHO_Clinical_Handbooks', url: 'https://iris.who.int/handle/10665/42646', depth: 1 },
  { country: 'Global (WHO Clinical Guidelines)', exam: 'WHO Clinical Handbooks (Paeds/OBGYN/Surgery/Psychiatry)', folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/WHO_Clinical_Handbooks', url: 'https://iris.who.int/handle/10665/250239', depth: 1 },
  { country: 'Global (WHO Clinical Guidelines)', exam: 'WHO Clinical Handbooks (Paeds/OBGYN/Surgery/Psychiatry)', folder: '11_Open_Clinical_Guidelines_And_MCQ_Datasets/WHO_Clinical_Handbooks', url: 'https://iris.who.int/handle/10665/371090', depth: 1 },

  // Bangladesh Coaching & Open Medical Sites
  { country: 'Bangladesh', exam: 'Bangladesh Medical Coaching Open Docs', folder: '01_Bangladesh_National/04_Bangladesh_Coaching_Centers_Open_Docs', url: 'https://www.genesisedu.info/', depth: 2, followRx: /fcps|residency|syllabus|notice|course|free|pdf|book|routine|guideline/i },
  { country: 'Bangladesh', exam: 'Bangladesh Medical Coaching Open Docs', folder: '01_Bangladesh_National/04_Bangladesh_Coaching_Centers_Open_Docs', url: 'https://doctorsgang.com/', depth: 2, followRx: /fcps|residency|bmdc|bcs|syllabus|question|pdf/i },
  { country: 'Bangladesh', exam: 'Bangladesh Medical Coaching Open Docs', folder: '01_Bangladesh_National/04_Bangladesh_Coaching_Centers_Open_Docs', url: 'https://fcpsworld.com/', depth: 2, followRx: /fcps|syllabus|medicine|surgery|gynae|paed|pdf|book/i },

  // OET Medicine
  { country: 'Global (Medical English)', exam: 'OET Medicine (Official Samples)', folder: '09_Europe_AsiaPacific_Global_FSP_MIR_LMCHK_OET/OET_Medicine', url: 'https://oet.com/prepare/sample-tests', depth: 2, followRx: /medicine|sample|test|reading|writing|listening|speaking|pdf/i }
];

async function run() {
  const w1 = JSON.parse(fs.readFileSync(W1_PATH, 'utf8'));
  const pdfMap = new Map();
  for (const p of w1.pdfs) pdfMap.set(p.url, p);

  const visited = new Set();
  const pageStatus = [...(w1.pageStatus || [])];

  async function processHub(hub, curDepth) {
    if (visited.has(hub.url)) return;
    visited.add(hub.url);
    const res = await fetchUrl(hub.url);
    pageStatus.push({ country: hub.country, exam: hub.exam, url: hub.url, status: res.status, ok: res.ok, error: res.error || null });
    if (!res.ok) return;
    if (res.isPdf) {
      if (!pdfMap.has(res.url)) pdfMap.set(res.url, { url: res.url, title: hub.exam + ' - ' + path.basename(new URL(res.url).pathname), country: hub.country, exam: hub.exam, folder: hub.folder, foundOn: hub.url });
      return;
    }

    const links = extractLinks(res.body, res.url);
    const subPages = [];
    for (const l of links) {
      const isPdfLink = /\.pdf(\?|$)/i.test(l.url) || /\/bitstreams\/[a-f0-9-]+\/download/i.test(l.url) || /\/bitstream\/handle\/.+\.pdf/i.test(l.url);
      if (isPdfLink) {
        if (!pdfMap.has(l.url)) {
          pdfMap.set(l.url, {
            url: l.url,
            title: l.text || path.basename(new URL(l.url).pathname),
            country: hub.country,
            exam: hub.exam,
            folder: hub.folder,
            foundOn: res.url
          });
        }
      } else if (curDepth > 1 && hub.followRx && hub.followRx.test(l.url + ' ' + l.text)) {
        try {
          const sameHost = new URL(l.url).hostname.replace(/^www\./, '') === new URL(res.url).hostname.replace(/^www\./, '');
          if (sameHost && !visited.has(l.url) && subPages.length < 15) {
            subPages.push({ ...hub, url: l.url, depth: curDepth - 1 });
          }
        } catch {}
      }
    }

    for (const sp of subPages) await processHub(sp, curDepth - 1);
  }

  console.log(`Wave 2 crawling ${WAVE2_HUBS.length} deep medical hubs (concurrency=6)...`);
  let idx = 0;
  async function worker() {
    while (idx < WAVE2_HUBS.length) {
      const h = WAVE2_HUBS[idx++];
      await processHub(h, h.depth || 1);
    }
  }
  await Promise.all(Array.from({ length: 6 }, () => worker()));

  const pdfList = Array.from(pdfMap.values());
  const byCountry = {};
  const byExam = {};
  for (const p of pdfList) {
    byCountry[p.country] = (byCountry[p.country] || 0) + 1;
    byExam[p.exam] = (byExam[p.exam] || 0) + 1;
  }

  const out = {
    crawledAt: new Date().toISOString(),
    pagesChecked: pageStatus.length,
    pagesOk: pageStatus.filter(p => p.ok).length,
    totalPdfsDiscovered: pdfList.length,
    byCountry,
    byExam,
    pageStatus,
    pdfs: pdfList
  };
  fs.writeFileSync(path.join(OUT_DIR, 'crawled_medical_all.json'), JSON.stringify(out, null, 2));
  console.log('\n=== WAVE 2 COMBINED MEDICAL CRAWL COMPLETE ===');
  console.log(JSON.stringify({ totalPdfsDiscovered: out.totalPdfsDiscovered, byCountry, byExam }, null, 2));
}

run();
