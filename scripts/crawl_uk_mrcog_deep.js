#!/usr/bin/env node
/**
 * Campus365 UK Medical Deep Crawler — Phase 1: Complete MRCOG & UK O&G Ecosystem
 *
 * Deeply crawls official UK portals to harvest EVERY public official PDF:
 *   1. RCOG (rcog.org.uk):
 *      - MRCOG Part 1, Part 2, Part 3 & DRCOG regulations, syllabi, blueprints, sample questions
 *      - Core Curriculum 2024 & Subspecialty Curricula
 *      - ALL Green-top Guidelines (GTGs)
 *      - Scientific Impact Papers (SIPs), Good Practice Papers, Consent Advice & Patient Info
 *      - MTI (Medical Training Initiative) official handbooks
 *   2. NICE (nice.org.uk):
 *      - All 20+ core UK Obstetrics & Gynaecology NICE Clinical Guidelines (NG201, NG235, NG133,
 *        NG3, NG192, NG126, NG88, NG73, NG23, NG25, NG194, NG207, NG137, NG210, CG156, CG122,
 *        NG123, NG195, CG192, NG147, NG121) — direct official PDF downloads!
 *   3. BASHH (bashh.org), CoSRH/FSRH (cosrh.org / fsrh.org) & MBRRACE-UK (npeu.ox.ac.uk/mbrrace-uk)
 *      - UK STI guidelines, UKMEC/Contraception guidelines, Confidential Enquiries into Maternal Deaths
 *   4. International MRCOG Coaching Centers & Free Portals (bemrcog, passmrcog, studymrcog,
 *      medexamexpert, teachmeobgyn, zerotofinals, geekymedics, stratog) — open PDFs & resource audit
 *
 * Output:
 *   downloads/16_Medical_Exams_National_International/02_United_Kingdom_Royal_Colleges_And_GMC/04_MRCOG_DRCOG/00_Official_Journey_Regulations_And_Curriculum/mrcog_crawled_resources.json
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const MRCOG_DIR = path.join(ROOT, 'downloads', '16_Medical_Exams_National_International', '02_United_Kingdom_Royal_Colleges_And_GMC', '04_MRCOG_DRCOG');
const OUT_DIR = path.join(MRCOG_DIR, '00_Official_Journey_Regulations_And_Curriculum');
fs.mkdirSync(OUT_DIR, { recursive: true });

function fetchUrl(urlStr, timeoutMs = 18000, maxRedirects = 6) {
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
          'Accept-Language': 'en-GB,en;q=0.9'
        }
      };
      const req = lib.request(opts, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && maxRedirects > 0) {
          res.resume();
          const next = new URL(res.headers.location, urlStr).href;
          return resolve(fetchUrl(next, timeoutMs, maxRedirects - 1));
        }
        const ct = String(res.headers['content-type'] || '');
        if (/application\/pdf/i.test(ct)) {
          res.resume();
          return resolve({ ok: res.statusCode === 200, status: res.statusCode, url: urlStr, isPdf: true, body: '' });
        }
        const chunks = [];
        let bytes = 0;
        res.on('data', (c) => { bytes += c.length; if (bytes <= 2_500_000) chunks.push(c); });
        res.on('end', () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 400, status: res.statusCode, url: urlStr, isPdf: false, body: Buffer.concat(chunks).toString('utf8') }));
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

// 1. Official RCOG, BASHH, CoSRH/FSRH, MBRRACE-UK & MRCOG Coaching Seed Hubs
const SEED_HUBS = [
  // RCOG Official Exams & Curriculum
  { cat: '00_Official_Journey_Regulations_And_Curriculum', src: 'RCOG Exams Hub', url: 'https://www.rcog.org.uk/careers-and-training/exams/', depth: 2, followRx: /mrcog|drcog|part-1|part-2|part-3|regulation|syllabus|sample|calendar|fee|guidance|blueprint|pearson/i },
  { cat: '01_Part_1_Basic_Sciences', src: 'RCOG Part 1', url: 'https://www.rcog.org.uk/careers-and-training/exams/mrcog-part-1/', depth: 2, followRx: /part-1|syllabus|sample|format|blueprint|regulation|guidance|reading/i },
  { cat: '02_Part_2_Written_SBA_EMQ', src: 'RCOG Part 2', url: 'https://www.rcog.org.uk/careers-and-training/exams/mrcog-part-2/', depth: 2, followRx: /part-2|syllabus|sample|sba|emq|blueprint|regulation|guidance/i },
  { cat: '03_Part_3_Clinical_OSCE', src: 'RCOG Part 3', url: 'https://www.rcog.org.uk/careers-and-training/exams/mrcog-part-3/', depth: 2, followRx: /part-3|syllabus|sample|task|domain|blueprint|regulation|guidance|circuit/i },
  { cat: '04_DRCOG_And_Subspecialties', src: 'RCOG DRCOG & Curriculum', url: 'https://www.rcog.org.uk/careers-and-training/exams/drcog/', depth: 2, followRx: /drcog|syllabus|sample|regulation/i },
  { cat: '00_Official_Journey_Regulations_And_Curriculum', src: 'RCOG Core Curriculum 2024', url: 'https://www.rcog.org.uk/careers-and-training/training/curriculum/og-curriculum-2024/', depth: 2, followRx: /curriculum|syllabus|cip|matrix|guide|subspecialty|atsm/i },
  { cat: '00_Official_Journey_Regulations_And_Curriculum', src: 'RCOG MTI Scheme', url: 'https://www.rcog.org.uk/careers-and-training/working-in-the-uk/medical-training-initiative-mti/', depth: 2, followRx: /mti|handbook|eligibility|application|guide/i },

  // RCOG Official Clinical Guidelines (Green-top, SIPs, Good Practice, Consent Advice)
  { cat: '02_Part_2_Written_SBA_EMQ/RCOG_Green_Top_Guidelines', src: 'RCOG Green-top Guidelines', url: 'https://www.rcog.org.uk/guidance/browse-all-guidance/green-top-guidelines/', depth: 2, followRx: /green-top-guidelines\/.+\/|page=/i, maxSub: 65 },
  { cat: '02_Part_2_Written_SBA_EMQ/RCOG_Scientific_Impact_Papers', src: 'RCOG Scientific Impact Papers', url: 'https://www.rcog.org.uk/guidance/browse-all-guidance/scientific-impact-papers/', depth: 2, followRx: /scientific-impact-papers\/.+\//i, maxSub: 25 },
  { cat: '02_Part_2_Written_SBA_EMQ/RCOG_Good_Practice_Papers', src: 'RCOG Good Practice Papers', url: 'https://www.rcog.org.uk/guidance/browse-all-guidance/good-practice-papers/', depth: 2, followRx: /good-practice-papers\/.+\//i, maxSub: 25 },
  { cat: '03_Part_3_Clinical_OSCE/RCOG_Consent_Advice', src: 'RCOG Consent Advice', url: 'https://www.rcog.org.uk/guidance/browse-all-guidance/consent-advice/', depth: 2, followRx: /consent-advice\/.+\//i, maxSub: 20 },

  // UK Allied Mandatory O&G Guidelines: MBRRACE-UK, BASHH, FSRH/CoSRH
  { cat: '02_Part_2_Written_SBA_EMQ/MBRRACE_UK_Maternal_Reports', src: 'MBRRACE-UK Maternal Reports', url: 'https://www.npeu.ox.ac.uk/mbrrace-uk/reports/maternal-mortality-reports', depth: 1 },
  { cat: '02_Part_2_Written_SBA_EMQ/MBRRACE_UK_Maternal_Reports', src: 'MBRRACE-UK Perinatal Reports', url: 'https://www.npeu.ox.ac.uk/mbrrace-uk/reports/perinatal-mortality-surveillance', depth: 1 },
  { cat: '02_Part_2_Written_SBA_EMQ/BASHH_STI_Guidelines', src: 'BASHH UK STI Guidelines', url: 'https://www.bashh.org/guidelines', depth: 2, followRx: /guideline|chlamydia|gonorrhoea|syphilis|herpes|bv|trichomonas|pid|hiv/i, maxSub: 20 },
  { cat: '02_Part_2_Written_SBA_EMQ/FSRH_CoSRH_Contraception_Guidelines', src: 'CoSRH / FSRH Guidelines', url: 'https://www.fsrh.org/standards-and-guidance/clinical-guidelines/', depth: 2, followRx: /ukmec|combined|progestogen|intrauterine|emergency|postnatal|menopause|guideline/i, maxSub: 20 },

  // International MRCOG Coaching Centers & Open Study Portals (Open PDFs/Syllabi/Guides only)
  { cat: '05_International_Coaching_Centers_And_Open_Guides', src: 'BeMRCOG Coaching', url: 'https://bemrcog.com/', depth: 1 },
  { cat: '05_International_Coaching_Centers_And_Open_Guides', src: 'PassMRCOG', url: 'https://passmrcog.com/', depth: 1 },
  { cat: '05_International_Coaching_Centers_And_Open_Guides', src: 'StudyMRCOG / StudyMEDIC', url: 'https://studymrcog.com/', depth: 1 },
  { cat: '05_International_Coaching_Centers_And_Open_Guides', src: 'MedExam Expert MRCOG', url: 'https://medexamexpert.com/mrcog-part-1/', depth: 1 },
  { cat: '05_International_Coaching_Centers_And_Open_Guides', src: 'TeachMeObGyn Open Portal', url: 'https://teachmeobgyn.com/', depth: 1 },
  { cat: '05_International_Coaching_Centers_And_Open_Guides', src: 'Zero to Finals OBGYN', url: 'https://zerotofinals.com/obgyn/', depth: 1 },
  { cat: '05_International_Coaching_Centers_And_Open_Guides', src: 'GLOWM Free OBGYN Library', url: 'https://www.glowm.com/', depth: 1 }
];

// 2. All 22 Core UK NICE Obstetrics & Gynaecology Clinical Guidelines (Direct Official Pages -> PDF Extraction!)
const NICE_OBGYN_IDS = [
  { id: 'ng201', title: 'NICE NG201 Antenatal Care' },
  { id: 'ng235', title: 'NICE NG235 Intrapartum Care' },
  { id: 'ng133', title: 'NICE NG133 Hypertension in Pregnancy' },
  { id: 'ng3', title: 'NICE NG3 Diabetes in Pregnancy' },
  { id: 'ng192', title: 'NICE NG192 Caesarean Birth' },
  { id: 'ng126', title: 'NICE NG126 Ectopic Pregnancy and Miscarriage' },
  { id: 'ng88', title: 'NICE NG88 Heavy Menstrual Bleeding' },
  { id: 'ng73', title: 'NICE NG73 Endometriosis Diagnosis and Management' },
  { id: 'ng23', title: 'NICE NG23 Menopause Diagnosis and Management' },
  { id: 'ng25', title: 'NICE NG25 Preterm Labour and Birth' },
  { id: 'ng194', title: 'NICE NG194 Postnatal Care' },
  { id: 'ng207', title: 'NICE NG207 Inducing Labour' },
  { id: 'ng137', title: 'NICE NG137 Twin and Triplet Pregnancy' },
  { id: 'ng210', title: 'NICE NG210 Pelvic Floor Dysfunction' },
  { id: 'ng123', title: 'NICE NG123 Urinary Incontinence and Pelvic Organ Prolapse in Women' },
  { id: 'cg156', title: 'NICE CG156 Fertility Problems Assessment and Treatment' },
  { id: 'cg122', title: 'NICE CG122 Ovarian Cancer Recognition and Initial Management' },
  { id: 'ng195', title: 'NICE NG195 Neonatal Infection Antibiotics for Prevention and Treatment' },
  { id: 'cg192', title: 'NICE CG192 Antenatal and Postnatal Mental Health' },
  { id: 'ng121', title: 'NICE NG121 Intrapartum Care for Women with Existing Medical Conditions' },
  { id: 'ng140', title: 'NICE NG140 Abortion Care' },
  { id: 'ng229', title: 'NICE NG229 Fetal Monitoring in Labour' }
];

async function resolveNicePdf(g) {
  const url = `https://www.nice.org.uk/guidance/${g.id}`;
  const res = await fetchUrl(url, 15000);
  if (!res.ok) return null;
  const links = extractLinks(res.body, res.url);
  // NICE official PDF link pattern: /guidance/ng201/resources/...pdf-...
  const pdfLink = links.find(l => /\/guidance\/[a-z]+\d+\/resources\/.*pdf/i.test(l.url))
    || links.find(l => /\.pdf(\?|$)/i.test(l.url));
  if (!pdfLink) return null;
  return {
    cat: '02_Part_2_Written_SBA_EMQ/NICE_OBGYN_Clinical_Guidelines',
    src: 'NICE Official UK Guideline',
    title: g.title,
    url: pdfLink.url,
    foundOn: url
  };
}

async function run() {
  const visited = new Set();
  const pdfMap = new Map();
  const pageStatus = [];

  async function processHub(hub, curDepth) {
    if (visited.has(hub.url)) return;
    visited.add(hub.url);
    const res = await fetchUrl(hub.url);
    pageStatus.push({ cat: hub.cat, src: hub.src, url: hub.url, status: res.status, ok: res.ok, error: res.error || null });
    if (!res.ok) return;
    if (res.isPdf) {
      if (!pdfMap.has(res.url)) pdfMap.set(res.url, { cat: hub.cat, src: hub.src, title: path.basename(new URL(res.url).pathname), url: res.url, foundOn: hub.url });
      return;
    }

    const links = extractLinks(res.body, res.url);
    const subPages = [];
    const limit = hub.maxSub || 15;
    for (const l of links) {
      if (/\.pdf(\?|$)/i.test(l.url) || /\/media\/[a-z0-9]+\/.*\.pdf/i.test(l.url)) {
        if (!pdfMap.has(l.url)) {
          pdfMap.set(l.url, {
            cat: hub.cat,
            src: hub.src,
            title: l.text || path.basename(new URL(l.url).pathname),
            url: l.url,
            foundOn: res.url
          });
        }
      } else if (curDepth > 1 && hub.followRx && hub.followRx.test(l.url + ' ' + l.text)) {
        try {
          const sameHost = new URL(l.url).hostname.replace(/^www\./, '') === new URL(res.url).hostname.replace(/^www\./, '');
          if (sameHost && !visited.has(l.url) && subPages.length < limit) {
            subPages.push({ ...hub, url: l.url, depth: curDepth - 1 });
          }
        } catch {}
      }
    }
    for (const sp of subPages) await processHub(sp, curDepth - 1);
  }

  console.log(`1. Deep crawling ${SEED_HUBS.length} official RCOG, MBRRACE-UK, BASHH, FSRH & MRCOG coaching hubs...`);
  let idx = 0;
  async function worker() {
    while (idx < SEED_HUBS.length) {
      const h = SEED_HUBS[idx++];
      await processHub(h, h.depth || 1);
    }
  }
  await Promise.all(Array.from({ length: 6 }, () => worker()));

  console.log(`2. Resolving direct official PDF links for all ${NICE_OBGYN_IDS.length} core UK NICE O&G Clinical Guidelines...`);
  const nicePdfs = [];
  for (let i = 0; i < NICE_OBGYN_IDS.length; i += 6) {
    const chunk = await Promise.all(NICE_OBGYN_IDS.slice(i, i + 6).map(resolveNicePdf));
    for (const item of chunk) {
      if (item && !pdfMap.has(item.url)) {
        pdfMap.set(item.url, item);
        nicePdfs.push(item);
      }
    }
  }

  const allPdfs = Array.from(pdfMap.values());
  const byCategory = {};
  for (const p of allPdfs) byCategory[p.cat] = (byCategory[p.cat] || 0) + 1;

  const out = {
    crawledAt: new Date().toISOString(),
    summary: {
      pagesChecked: pageStatus.length,
      pagesOk: pageStatus.filter(x => x.ok).length,
      totalPdfsDiscovered: allPdfs.length,
      niceObgynPdfsResolved: nicePdfs.length,
      byCategory
    },
    pdfs: allPdfs,
    pageStatus
  };

  fs.writeFileSync(path.join(OUT_DIR, 'mrcog_crawled_resources.json'), JSON.stringify(out, null, 2));
  console.log('\n=== UK MRCOG & O&G DEEP CRAWL COMPLETE ===');
  console.log(JSON.stringify(out.summary, null, 2));
}

run();
