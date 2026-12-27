#!/usr/bin/env node
/**
 * Campus365 Medical Exams Deep Portal Crawler & Direct PDF Harvester
 *
 * Crawls official national (Bangladesh) and international medical exam portals,
 * Royal Colleges, licensing boards, WHO guidelines, and open coaching pages
 * to discover live, verified direct PDF links and structured resource metadata.
 *
 * Output:
 *   downloads/16_Medical_Exams_National_International/00_Master_Catalog_And_Trackers/crawled_medical_pdfs.json
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'downloads', '16_Medical_Exams_National_International', '00_Master_Catalog_And_Trackers');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Relaxed TLS only for known .gov.bd / .edu.bd / .org.bd / .edu.pk / .edu.in portals with incomplete intermediate chains
const RELAXED_DOMAINS = /(bcps\.edu\.bd|bmu\.ac\.bd|bsmmu\.edu\.bd|bsmmu\.ac\.bd|bmdc\.org\.bd|dgme\.gov\.bd|dghs\.gov\.bd|bpsc\.gov\.bd|cpsp\.edu\.pk|natboard\.edu\.in|aiimsexams\.ac\.in)/i;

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
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
        }
      };
      if (isHttps && RELAXED_DOMAINS.test(u.hostname)) {
        opts.rejectUnauthorized = false;
      }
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
        res.on('data', (c) => {
          bytes += c.length;
          if (bytes <= 1_500_000) chunks.push(c);
        });
        res.on('end', () => {
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 400,
            status: res.statusCode,
            url: urlStr,
            contentType: ct,
            isPdf: false,
            body: Buffer.concat(chunks).toString('utf8')
          });
        });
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

// Seed hubs organized by Country -> Exam -> Target Folder
const SEED_HUBS = [
  // === 1. BANGLADESH NATIONAL ===
  { country: 'Bangladesh', exam: 'BCPS FCPS & MCPS', folder: '01_Bangladesh_National/01_BCPS_FCPS_MCPS', url: 'https://www.bcps.edu.bd/', depth: 2, followRx: /curriculum|syllabus|exam|notice|guideline|prospectus|training|fcps|mcps|rtmd|dissertation|logbook/i },
  { country: 'Bangladesh', exam: 'BCPS FCPS & MCPS', folder: '01_Bangladesh_National/01_BCPS_FCPS_MCPS', url: 'https://www.bcps.edu.bd/curriculum.php', depth: 1 },
  { country: 'Bangladesh', exam: 'BCPS FCPS & MCPS', folder: '01_Bangladesh_National/01_BCPS_FCPS_MCPS', url: 'https://www.bcps.edu.bd/examination.php', depth: 1 },
  { country: 'Bangladesh', exam: 'BCPS FCPS & MCPS', folder: '01_Bangladesh_National/01_BCPS_FCPS_MCPS', url: 'https://www.bcps.edu.bd/notice.php', depth: 1 },
  { country: 'Bangladesh', exam: 'BCPS FCPS & MCPS', folder: '01_Bangladesh_National/01_BCPS_FCPS_MCPS', url: 'https://bcps.edu.bd/curriculum/', depth: 1 },
  { country: 'Bangladesh', exam: 'BSMMU / BMU MD-MS Residency & Diploma', folder: '01_Bangladesh_National/02_BSMMU_BMU_MD_MS_Residency_Diploma', url: 'https://www.bmu.ac.bd/', depth: 2, followRx: /residency|admission|curriculum|syllabus|notice|exam|faculty|md|ms|diploma/i },
  { country: 'Bangladesh', exam: 'BSMMU / BMU MD-MS Residency & Diploma', folder: '01_Bangladesh_National/02_BSMMU_BMU_MD_MS_Residency_Diploma', url: 'https://bsmmu.ac.bd/', depth: 1 },
  { country: 'Bangladesh', exam: 'BMDC Licensing & MBBS Curriculum', folder: '01_Bangladesh_National/03_BMDC_Licensing_And_BCS_Health', url: 'https://www.bmdc.org.bd/', depth: 2, followRx: /curriculum|exam|qualifying|notice|guideline|syllabus|mbbs|bds/i },
  { country: 'Bangladesh', exam: 'DGME Medical Education', folder: '01_Bangladesh_National/03_BMDC_Licensing_And_BCS_Health', url: 'https://dgme.gov.bd/', depth: 1 },
  { country: 'Bangladesh', exam: 'Bangladesh Medical Coaching Open Docs', folder: '01_Bangladesh_National/04_Bangladesh_Coaching_Centers_Open_Docs', url: 'https://genesisbd.me/', depth: 1 },
  { country: 'Bangladesh', exam: 'Bangladesh Medical Coaching Open Docs', folder: '01_Bangladesh_National/04_Bangladesh_Coaching_Centers_Open_Docs', url: 'https://www.synapsepg.org/', depth: 1 },
  { country: 'Bangladesh', exam: 'Bangladesh Medical Coaching Open Docs', folder: '01_Bangladesh_National/04_Bangladesh_Coaching_Centers_Open_Docs', url: 'https://mediversebd.com/', depth: 1 },
  { country: 'Bangladesh', exam: 'Bangladesh Medical Coaching Open Docs', folder: '01_Bangladesh_National/04_Bangladesh_Coaching_Centers_Open_Docs', url: 'https://neuronpg.com/', depth: 1 },
  { country: 'Bangladesh', exam: 'Bangladesh Medical Coaching Open Docs', folder: '01_Bangladesh_National/04_Bangladesh_Coaching_Centers_Open_Docs', url: 'https://doctorsgang.com/', depth: 1 },
  { country: 'Bangladesh', exam: 'Bangladesh Medical Coaching Open Docs', folder: '01_Bangladesh_National/04_Bangladesh_Coaching_Centers_Open_Docs', url: 'https://fcpsworld.com/', depth: 1 },

  // === 2. UNITED KINGDOM (GMC & ROYAL COLLEGES) ===
  { country: 'United Kingdom', exam: 'UKMLA & PLAB (GMC)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/01_UKMLA_PLAB', url: 'https://www.gmc-uk.org/education/medical-licensing-assessment/mla-content-map', depth: 1 },
  { country: 'United Kingdom', exam: 'UKMLA & PLAB (GMC)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/01_UKMLA_PLAB', url: 'https://www.gmc-uk.org/registration-and-licensing/join-the-register/plab/plab-1-guide/sample-questions', depth: 1 },
  { country: 'United Kingdom', exam: 'UKMLA & PLAB (GMC)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/01_UKMLA_PLAB', url: 'https://www.gmc-uk.org/registration-and-licensing/join-the-register/plab/plab-2-guide', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCP (UK) & SCE', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', url: 'https://www.thefederation.uk/examinations/part-1', depth: 2, followRx: /sample|blueprint|regulation|format|curriculum|part-1|part-2|paces|specialty-certificate/i },
  { country: 'United Kingdom', exam: 'MRCP (UK) & SCE', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', url: 'https://www.thefederation.uk/examinations/part-2-written', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCP (UK) & SCE', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', url: 'https://www.thefederation.uk/examinations/paces', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCP (UK) & SCE', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', url: 'https://www.thefederation.uk/examinations/specialty-certificate-examinations', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCS & FRCS (ICBSE / JCIE)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', url: 'https://www.intercollegiatemrcsexams.org.uk/mrcs/candidate-guidance/', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCS & FRCS (ICBSE / JCIE)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', url: 'https://www.intercollegiatemrcsexams.org.uk/mrcs/part-a/', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCS & FRCS (ICBSE / JCIE)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', url: 'https://www.intercollegiatemrcsexams.org.uk/mrcs/part-b-osce/', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCS & FRCS (ICBSE / JCIE)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', url: 'https://www.jcie.org.uk/content/content.aspx?ID=12', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCOG & DRCOG (RCOG)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/04_MRCOG_DRCOG', url: 'https://www.rcog.org.uk/careers-and-training/exams/mrcog-part-1/', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCOG & DRCOG (RCOG)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/04_MRCOG_DRCOG', url: 'https://www.rcog.org.uk/careers-and-training/exams/mrcog-part-2/', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCOG & DRCOG (RCOG)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/04_MRCOG_DRCOG', url: 'https://www.rcog.org.uk/careers-and-training/exams/mrcog-part-3/', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCPCH (RCPCH Paediatrics)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/05_MRCPCH_Paediatrics', url: 'https://www.rcpch.ac.uk/education-careers/examinations', depth: 2, followRx: /fop|tas|akp|clinical|syllabus|sample|regulation|blueprint/i },
  { country: 'United Kingdom', exam: 'MRCPsych (RCPsych Psychiatry)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/06_MRCPsych_Psychiatry', url: 'https://www.rcpsych.ac.uk/training/exams/preparing-for-exams', depth: 1 },
  { country: 'United Kingdom', exam: 'FRCA (RCoA Anaesthesia)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/07_FRCA_Anaesthesia', url: 'https://www.rcoa.ac.uk/examinations/primary-frca-examination', depth: 1 },
  { country: 'United Kingdom', exam: 'FRCA (RCoA Anaesthesia)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/07_FRCA_Anaesthesia', url: 'https://www.rcoa.ac.uk/examinations/final-frca-examination', depth: 1 },
  { country: 'United Kingdom', exam: 'FRCR (RCR Radiology & Oncology)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/08_FRCR_Radiology_Oncology', url: 'https://www.rcr.ac.uk/exams-training/rcr-exams/clinical-radiology-exams/', depth: 1 },
  { country: 'United Kingdom', exam: 'FRCEM (RCEM Emergency Medicine)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/09_FRCEM_Emergency_Medicine', url: 'https://rcem.ac.uk/exams/', depth: 1 },
  { country: 'United Kingdom', exam: 'FRCOphth (RCOphth Ophthalmology)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/10_FRCOphth_Ophthalmology', url: 'https://www.rcophth.ac.uk/examinations/', depth: 1 },
  { country: 'United Kingdom', exam: 'FRCPath (RCPath Pathology)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/11_FRCPath_Pathology', url: 'https://www.rcpath.org/trainees/examinations/regulations-and-guidelines.html', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCGP & MSRA (RCGP)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/12_MRCGP_and_MSRA', url: 'https://www.rcgp.org.uk/mrcgp-exams/applied-knowledge-test', depth: 1 },
  { country: 'United Kingdom', exam: 'MRCGP & MSRA (RCGP)', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/12_MRCGP_and_MSRA', url: 'https://medical.hee.nhs.uk/medical-training-recruitment/medical-specialty-training/general-practice-gp/how-apply-gp-specialty-training/gp-specialty-training-recruitment/msra', depth: 1 },

  // === 3. UNITED STATES (USMLE, COMLEX, SPECIALTY BOARDS) ===
  { country: 'United States', exam: 'USMLE Step 1', folder: '03_United_States_USMLE_COMLEX_Boards/01_USMLE_Step_1', url: 'https://www.usmle.org/prepare-your-exam/step-1-materials', depth: 1 },
  { country: 'United States', exam: 'USMLE Step 2 CK', folder: '03_United_States_USMLE_COMLEX_Boards/02_USMLE_Step_2_CK', url: 'https://www.usmle.org/prepare-your-exam/step-2-ck-materials', depth: 1 },
  { country: 'United States', exam: 'USMLE Step 3', folder: '03_United_States_USMLE_COMLEX_Boards/03_USMLE_Step_3', url: 'https://www.usmle.org/prepare-your-exam/step-3-materials', depth: 1 },
  { country: 'United States', exam: 'USMLE Content Outline & Bulletin', folder: '03_United_States_USMLE_COMLEX_Boards/04_ECFMG_and_COMLEX', url: 'https://www.usmle.org/exam-resources/usmle-content-outline', depth: 1 },
  { country: 'United States', exam: 'COMLEX-USA (NBOME)', folder: '03_United_States_USMLE_COMLEX_Boards/04_ECFMG_and_COMLEX', url: 'https://www.nbome.org/assessments/comlex-usa/master-blueprint/', depth: 1 },
  { country: 'United States', exam: 'ABIM Internal Medicine Board', folder: '03_United_States_USMLE_COMLEX_Boards/05_US_Specialty_Boards_ABIM_ABS_ABOG_ABP', url: 'https://www.abim.org/certification/exam-information/internal-medicine/exam-content', depth: 1 },
  { country: 'United States', exam: 'ABS Surgery Board', folder: '03_United_States_USMLE_COMLEX_Boards/05_US_Specialty_Boards_ABIM_ABS_ABOG_ABP', url: 'https://www.absurgery.org/get-certified/general-surgery/qualifying-exam/', depth: 1 },
  { country: 'United States', exam: 'ABP Pediatrics Board', folder: '03_United_States_USMLE_COMLEX_Boards/05_US_Specialty_Boards_ABIM_ABS_ABOG_ABP', url: 'https://www.abp.org/content/general-pediatrics-content-outline', depth: 1 },

  // === 4. CANADA, AUSTRALIA/NZ, IRELAND ===
  { country: 'Canada', exam: 'MCCQE Part I & NAC OSCE', folder: '04_Canada_MCCQE_NAC_RCPSC', url: 'https://mcc.ca/examinations-assessments/mccqe-part-i/', depth: 1 },
  { country: 'Canada', exam: 'MCCQE Part I & NAC OSCE', folder: '04_Canada_MCCQE_NAC_RCPSC', url: 'https://mcc.ca/examinations-assessments/nac-examination/', depth: 1 },
  { country: 'Australia & New Zealand', exam: 'AMC CAT MCQ & Clinical', folder: '05_Australia_NZ_AMC_RACP_RACS_RANZCOG', url: 'https://www.amc.org.au/assessment/mcq/', depth: 1 },
  { country: 'Australia & New Zealand', exam: 'AMC CAT MCQ & Clinical', folder: '05_Australia_NZ_AMC_RACP_RACS_RANZCOG', url: 'https://www.amc.org.au/assessment/clinical-exam/', depth: 1 },
  { country: 'Ireland', exam: 'MRCPI & PRES (RCPI)', folder: '06_Ireland_PRES_MRCPI_MRCSI', url: 'https://www.rcpi.ie/Healthcare-Leadership/Examinations', depth: 1 },

  // === 5. MIDDLE EAST / GCC, SOUTH ASIA, GLOBAL & OET ===
  { country: 'Middle East (GCC)', exam: 'SMLE (Saudi SCFHS)', folder: '07_Middle_East_GCC_SMLE_DHA_DOH_MOH_QCHP_ArabBoard', url: 'https://scfhs.org.sa/en/exams/saudi-medical-licensure-examination-smle', depth: 1 },
  { country: 'Pakistan', exam: 'CPSP FCPS Pakistan & IMM', folder: '08_South_Asia_CPSP_FCPS_PK_NEETPG_INICET_FMGE_PGIM/01_Pakistan_CPSP_FCPS', url: 'https://www.cpsp.edu.pk/fcps-part1-syllabus.php', depth: 1 },
  { country: 'Pakistan', exam: 'CPSP FCPS Pakistan & IMM', folder: '08_South_Asia_CPSP_FCPS_PK_NEETPG_INICET_FMGE_PGIM/01_Pakistan_CPSP_FCPS', url: 'https://www.cpsp.edu.pk/', depth: 1 },
  { country: 'India', exam: 'NBEMS NEET-PG & FMGE', folder: '08_South_Asia_CPSP_FCPS_PK_NEETPG_INICET_FMGE_PGIM/02_India_NEETPG_INICET_FMGE', url: 'https://natboard.edu.in/', depth: 1 },
  { country: 'Global (Medical English)', exam: 'OET Medicine (Official Samples)', folder: '09_Europe_AsiaPacific_Global_FSP_MIR_LMCHK_OET/OET_Medicine', url: 'https://oet.com/ready/free-sample-tests/medicine', depth: 1 }
];

async function run() {
  const visited = new Set();
  const pdfMap = new Map(); // url -> meta
  const pageStatus = [];

  async function processHub(hub, curDepth) {
    if (visited.has(hub.url)) return;
    visited.add(hub.url);
    const res = await fetchUrl(hub.url);
    pageStatus.push({ country: hub.country, exam: hub.exam, url: hub.url, status: res.status, ok: res.ok, error: res.error || null });
    if (!res.ok) return;
    if (res.isPdf) {
      if (!pdfMap.has(res.url)) pdfMap.set(res.url, { url: res.url, title: hub.exam, country: hub.country, exam: hub.exam, folder: hub.folder, foundOn: hub.url });
      return;
    }

    const links = extractLinks(res.body, res.url);
    const subPages = [];
    for (const l of links) {
      if (/\.pdf(\?|$)/i.test(l.url) || /\/download\b.*\bpdf\b/i.test(l.url)) {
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
          if (sameHost && !visited.has(l.url) && subPages.length < 18) {
            subPages.push({ ...hub, url: l.url, depth: curDepth - 1 });
          }
        } catch {}
      }
    }

    for (const sp of subPages) {
      await processHub(sp, curDepth - 1);
    }
  }

  console.log(`Crawling ${SEED_HUBS.length} official medical exam & coaching hubs (concurrency=6)...`);
  let idx = 0;
  async function worker() {
    while (idx < SEED_HUBS.length) {
      const h = SEED_HUBS[idx++];
      await processHub(h, h.depth || 1);
    }
  }
  await Promise.all(Array.from({ length: 6 }, () => worker()));

  const pdfList = Array.from(pdfMap.values());
  const byCountry = {};
  for (const p of pdfList) byCountry[p.country] = (byCountry[p.country] || 0) + 1;

  const out = {
    crawledAt: new Date().toISOString(),
    pagesChecked: pageStatus.length,
    pagesOk: pageStatus.filter(p => p.ok).length,
    totalPdfsDiscovered: pdfList.length,
    byCountry,
    pageStatus,
    pdfs: pdfList
  };
  fs.writeFileSync(path.join(OUT_DIR, 'crawled_medical_pdfs.json'), JSON.stringify(out, null, 2));
  console.log('\n=== MEDICAL PORTAL CRAWL COMPLETE ===');
  console.log(JSON.stringify({ pagesChecked: out.pagesChecked, pagesOk: out.pagesOk, totalPdfsDiscovered: out.totalPdfsDiscovered, byCountry }, null, 2));
}

run();
