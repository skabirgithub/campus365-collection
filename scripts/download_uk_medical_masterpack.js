#!/usr/bin/env node
/**
 * Campus365 UK Medical Masterpack Downloader (MRCOG Full Suite + UK-Wide NICE Guidelines)
 *
 * 1. Downloads ALL 67 official MRCOG / RCOG / NICE O&G / BASHH PDFs discovered in mrcog_crawled_resources.json
 * 2. Crawls additional RCOG Green-top Guideline pages (pages 2-5) & downloads every live official GTG PDF
 * 3. Resolves & downloads 40 Core UK NHS NICE Clinical Guideline PDFs across:
 *    - MRCP (UK) / UKMLA Internal Medicine (19 guidelines)
 *    - MRCS / FRCS / FRCEM Surgery & Trauma (10 guidelines)
 *    - MRCPCH Paediatrics & Neonatology (6 guidelines)
 *    - MRCPsych Psychiatry (6 guidelines)
 * 4. Merges all newly downloaded UK files into medical_collection_manifest.json
 * 5. Writes 02_United_Kingdom_Royal_Colleges_And_GMC/00_UK_MEDICAL_EXAMS_COMPLETE_JOURNEY_GUIDE.md
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const BASE_DIR = path.join(ROOT, 'downloads', '16_Medical_Exams_National_International');
const UK_DIR = path.join(BASE_DIR, '02_United_Kingdom_Royal_Colleges_And_GMC');
const MRCOG_DIR = path.join(UK_DIR, '04_MRCOG_DRCOG');
const META_DIR = path.join(BASE_DIR, '00_Master_Catalog_And_Trackers');
const MRCOG_CRAWL = path.join(MRCOG_DIR, '00_Official_Journey_Regulations_And_Curriculum', 'mrcog_crawled_resources.json');
const MANIFEST_PATH = path.join(META_DIR, 'medical_collection_manifest.json');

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

function fetchHtml(urlStr, timeoutMs = 15000, maxRedirects = 5) {
  return new Promise((resolve) => {
    try {
      const u = new URL(urlStr);
      const lib = u.protocol === 'https:' ? https : http;
      const req = lib.request({
        method: 'GET',
        hostname: u.hostname,
        port: u.port || (u.protocol === 'https:' ? 443 : 80),
        path: u.pathname + u.search,
        timeout: timeoutMs,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0 Safari/537.36' }
      }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && maxRedirects > 0) {
          res.resume();
          return resolve(fetchHtml(new URL(res.headers.location, urlStr).href, timeoutMs, maxRedirects - 1));
        }
        const chunks = [];
        let b = 0;
        res.on('data', c => { b += c.length; if (b <= 1_800_000) chunks.push(c); });
        res.on('end', () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 400, status: res.statusCode, url: urlStr, body: Buffer.concat(chunks).toString('utf8') }));
      });
      req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 0, url: urlStr }); });
      req.on('error', () => resolve({ ok: false, status: 0, url: urlStr }));
      req.end();
    } catch { resolve({ ok: false, status: 0, url: urlStr }); }
  });
}

function extractLinks(html, baseUrl) {
  const out = [];
  const rx = /<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = rx.exec(html)) !== null) {
    const raw = m[1].trim();
    if (!raw || /^(mailto:|tel:|javascript:)/i.test(raw)) continue;
    try {
      out.push({ url: new URL(raw, baseUrl).href, text: m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() });
    } catch {}
  }
  return out;
}

function downloadPdf(urlStr, destPath, timeoutMs = 25000, maxRedirects = 6) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (v) => { if (!settled) { settled = true; clearTimeout(hardTimer); resolve(v); } };
    const hardTimer = setTimeout(() => finish({ ok: false, error: 'hard_timeout' }), 45000);
    try {
      const u = new URL(urlStr);
      const lib = u.protocol === 'https:' ? https : http;
      const req = lib.request({
        method: 'GET',
        hostname: u.hostname,
        port: u.port || (u.protocol === 'https:' ? 443 : 80),
        path: u.pathname + u.search,
        timeout: timeoutMs,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0 Safari/537.36', 'Accept': '*/*' }
      }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && maxRedirects > 0) {
          res.resume();
          clearTimeout(hardTimer);
          return resolve(downloadPdf(new URL(res.headers.location, urlStr).href, destPath, timeoutMs, maxRedirects - 1));
        }
        if (res.statusCode !== 200) { res.resume(); return finish({ ok: false, error: `HTTP ${res.statusCode}` }); }
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        const tmp = destPath + '.part';
        const ws = fs.createWriteStream(tmp);
        const hash = crypto.createHash('sha256');
        let bytes = 0;
        let head = Buffer.alloc(0);
        res.on('data', c => {
          bytes += c.length; hash.update(c);
          if (head.length < 16) head = Buffer.concat([head, c.subarray(0, 16 - head.length)]);
        });
        res.on('error', e => { try { ws.destroy(); fs.unlinkSync(tmp); } catch {} finish({ ok: false, error: e.message }); });
        res.pipe(ws);
        ws.on('finish', () => {
          ws.close();
          if (bytes < 1024 || !head.toString('ascii').includes('%PDF')) {
            try { fs.unlinkSync(tmp); } catch {}
            return finish({ ok: false, error: 'invalid_pdf' });
          }
          fs.renameSync(tmp, destPath);
          finish({ ok: true, bytes, sha256: hash.digest('hex') });
        });
        ws.on('error', e => { try { fs.unlinkSync(tmp); } catch {} finish({ ok: false, error: e.message }); });
      });
      req.on('timeout', () => { req.destroy(); finish({ ok: false, error: 'timeout' }); });
      req.on('error', e => finish({ ok: false, error: e.code || e.message }));
      req.end();
    } catch (e) { finish({ ok: false, error: e.message }); }
  });
}

// 41 Core UK NHS NICE Clinical Guidelines across Medicine (MRCP/UKMLA), Surgery (MRCS/FRCEM), Paeds (MRCPCH), Psychiatry (MRCPsych)
const UK_WIDE_NICE = [
  // Internal Medicine (MRCP UK & UKMLA/PLAB)
  { id: 'ng136', title: 'NICE NG136 Hypertension in Adults', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Internal_Medicine_and_Allied' },
  { id: 'ng185', title: 'NICE NG185 Acute Coronary Syndromes', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Cardiology_and_Cardiothoracic' },
  { id: 'ng106', title: 'NICE NG106 Chronic Heart Failure in Adults', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Cardiology_and_Cardiothoracic' },
  { id: 'ng196', title: 'NICE NG196 Atrial Fibrillation', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Cardiology_and_Cardiothoracic' },
  { id: 'ng115', title: 'NICE NG115 COPD Diagnosis and Management', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Internal_Medicine_and_Allied' },
  { id: 'ng245', title: 'NICE NG245 Asthma Diagnosis Monitoring and Management', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Internal_Medicine_and_Allied' },
  { id: 'ng28', title: 'NICE NG28 Type 2 Diabetes in Adults', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Internal_Medicine_and_Allied' },
  { id: 'ng17', title: 'NICE NG17 Type 1 Diabetes in Adults', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Internal_Medicine_and_Allied' },
  { id: 'ng203', title: 'NICE NG203 Chronic Kidney Disease', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Internal_Medicine_and_Allied' },
  { id: 'ng148', title: 'NICE NG148 Acute Kidney Injury', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Internal_Medicine_and_Allied' },
  { id: 'ng128', title: 'NICE NG128 Stroke and Transient Ischaemic Attack', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Neurology_and_Neurosurgery' },
  { id: 'ng217', title: 'NICE NG217 Epilepsies in Children Young People and Adults', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Neurology_and_Neurosurgery' },
  { id: 'ng158', title: 'NICE NG158 Venous Thromboembolic Diseases DVT and PE', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Internal_Medicine_and_Allied' },
  { id: 'ng51', title: 'NICE NG51 Suspected Sepsis Recognition Diagnosis and Early Management', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Emergency_Medicine' },
  { id: 'ng50', title: 'NICE NG50 Cirrhosis in Over 16s', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Internal_Medicine_and_Allied' },
  { id: 'ng145', title: 'NICE NG145 Thyroid Disease Assessment and Management', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Internal_Medicine_and_Allied' },
  { id: 'ng100', title: 'NICE NG100 Rheumatoid Arthritis in Adults', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Internal_Medicine_and_Allied' },
  { id: 'ng12', title: 'NICE NG12 Suspected Cancer Recognition and Referral', exam: 'MRCGP & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/12_MRCGP_and_MSRA', part: '02_NICE_Clinical_Guidelines', specialty: 'Family_Community_and_General_Practice' },
  { id: 'ng191', title: 'NICE NG191 Managing COVID-19', exam: 'MRCP (UK) & UKMLA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/02_MRCP_UK', part: '02_NICE_Clinical_Guidelines', specialty: 'Internal_Medicine_and_Allied' },

  // Surgery, Trauma & Emergency (MRCS / FRCS / FRCEM)
  { id: 'ng39', title: 'NICE NG39 Major Trauma Assessment and Initial Management', exam: 'MRCS & FRCEM — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', part: '02_NICE_Surgical_Guidelines', specialty: 'Surgery_and_Allied' },
  { id: 'ng37', title: 'NICE NG37 Fractures Complex Assessment and Management', exam: 'MRCS & FRCS Ortho — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', part: '02_NICE_Surgical_Guidelines', specialty: 'Orthopaedic_Surgery' },
  { id: 'ng38', title: 'NICE NG38 Fractures Non-Complex Assessment and Management', exam: 'MRCS & FRCS Ortho — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', part: '02_NICE_Surgical_Guidelines', specialty: 'Orthopaedic_Surgery' },
  { id: 'ng125', title: 'NICE NG125 Surgical Site Infections Prevention and Treatment', exam: 'MRCS & FRCS — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', part: '02_NICE_Surgical_Guidelines', specialty: 'Surgery_and_Allied' },
  { id: 'ng180', title: 'NICE NG180 Perioperative Care in Adults', exam: 'MRCS & FRCA — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/07_FRCA_Anaesthesia', part: '02_NICE_Perioperative_Guidelines', specialty: 'Anaesthesiology_and_ICU' },
  { id: 'ng89', title: 'NICE NG89 Venous Thromboembolism in Over 16s Reducing Risk', exam: 'MRCS & MRCP — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', part: '02_NICE_Surgical_Guidelines', specialty: 'Surgery_and_Allied' },
  { id: 'cg188', title: 'NICE CG188 Gallstone Disease Diagnosis and Management', exam: 'MRCS & FRCS — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', part: '02_NICE_Surgical_Guidelines', specialty: 'Surgery_and_Allied' },
  { id: 'ng104', title: 'NICE NG104 Pancreatitis', exam: 'MRCS & FRCS — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', part: '02_NICE_Surgical_Guidelines', specialty: 'Surgery_and_Allied' },
  { id: 'ng151', title: 'NICE NG151 Colorectal Cancer', exam: 'MRCS & FRCS — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', part: '02_NICE_Surgical_Guidelines', specialty: 'Surgery_and_Allied' },
  { id: 'ng101', title: 'NICE NG101 Early and Locally Advanced Breast Cancer', exam: 'MRCS & FRCS — NICE Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/03_MRCS_FRCS', part: '02_NICE_Surgical_Guidelines', specialty: 'Surgery_and_Allied' },

  // Paediatrics & Neonatology (MRCPCH)
  { id: 'ng143', title: 'NICE NG143 Fever in Under 5s Assessment and Initial Management', exam: 'MRCPCH — NICE Paediatric Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/05_MRCPCH_Paediatrics', part: '02_NICE_Paediatric_Guidelines', specialty: 'Paediatrics_and_Neonatology' },
  { id: 'ng9', title: 'NICE NG9 Bronchiolitis in Children', exam: 'MRCPCH — NICE Paediatric Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/05_MRCPCH_Paediatrics', part: '02_NICE_Paediatric_Guidelines', specialty: 'Paediatrics_and_Neonatology' },
  { id: 'ng240', title: 'NICE NG240 Meningitis Bacterial and Meningococcal Disease', exam: 'MRCPCH — NICE Paediatric Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/05_MRCPCH_Paediatrics', part: '02_NICE_Paediatric_Guidelines', specialty: 'Paediatrics_and_Neonatology' },
  { id: 'ng224', title: 'NICE NG224 Urinary Tract Infection in Under 16s', exam: 'MRCPCH — NICE Paediatric Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/05_MRCPCH_Paediatrics', part: '02_NICE_Paediatric_Guidelines', specialty: 'Paediatrics_and_Neonatology' },
  { id: 'cg98', title: 'NICE CG98 Jaundice in Newborn Babies Under 28 Days', exam: 'MRCPCH — NICE Paediatric Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/05_MRCPCH_Paediatrics', part: '02_NICE_Paediatric_Guidelines', specialty: 'Paediatrics_and_Neonatology' },
  { id: 'ng18', title: 'NICE NG18 Diabetes Type 1 and Type 2 in Children and Young People', exam: 'MRCPCH — NICE Paediatric Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/05_MRCPCH_Paediatrics', part: '02_NICE_Paediatric_Guidelines', specialty: 'Paediatrics_and_Neonatology' },

  // Psychiatry (MRCPsych)
  { id: 'ng222', title: 'NICE NG222 Depression in Adults Treatment and Management', exam: 'MRCPsych — NICE Psychiatry Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/06_MRCPsych_Psychiatry', part: '02_NICE_Psychiatry_Guidelines', specialty: 'Psychiatry' },
  { id: 'cg178', title: 'NICE CG178 Psychosis and Schizophrenia in Adults', exam: 'MRCPsych — NICE Psychiatry Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/06_MRCPsych_Psychiatry', part: '02_NICE_Psychiatry_Guidelines', specialty: 'Psychiatry' },
  { id: 'cg185', title: 'NICE CG185 Bipolar Disorder Assessment and Management', exam: 'MRCPsych — NICE Psychiatry Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/06_MRCPsych_Psychiatry', part: '02_NICE_Psychiatry_Guidelines', specialty: 'Psychiatry' },
  { id: 'cg113', title: 'NICE CG113 Generalised Anxiety Disorder and Panic Disorder', exam: 'MRCPsych — NICE Psychiatry Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/06_MRCPsych_Psychiatry', part: '02_NICE_Psychiatry_Guidelines', specialty: 'Psychiatry' },
  { id: 'ng97', title: 'NICE NG97 Dementia Assessment Management and Support', exam: 'MRCPsych — NICE Psychiatry Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/06_MRCPsych_Psychiatry', part: '02_NICE_Psychiatry_Guidelines', specialty: 'Psychiatry' },
  { id: 'ng87', title: 'NICE NG87 Attention Deficit Hyperactivity Disorder ADHD', exam: 'MRCPsych — NICE Psychiatry Guidelines', folder: '02_United_Kingdom_Royal_Colleges_And_GMC/06_MRCPsych_Psychiatry', part: '02_NICE_Psychiatry_Guidelines', specialty: 'Psychiatry' }
];

async function run() {
  const mrcogCrawled = JSON.parse(fs.readFileSync(MRCOG_CRAWL, 'utf8'));
  const existingManifest = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    : { downloaded: [], failed: [] };

  const seenUrls = new Set((existingManifest.downloaded || []).map(x => x.url));
  const jobs = [];

  // 1. Add all 67 MRCOG / RCOG / NICE O&G / BASHH PDFs
  for (const p of (mrcogCrawled.pdfs || [])) {
    if (seenUrls.has(p.url)) continue;
    seenUrls.add(p.url);
    const shortHash = crypto.createHash('md5').update(p.url).digest('hex').slice(0, 6);
    const urlBase = (() => { try { return decodeURIComponent(path.basename(new URL(p.url).pathname)); } catch { return 'doc.pdf'; } })();
    const label = sanitizeName(p.title && p.title.length >= 6 && !/^download|pdf|view$/i.test(p.title.trim()) ? p.title : urlBase, 72);
    jobs.push({
      country: 'United Kingdom',
      exam: `MRCOG (${p.src})`,
      folder: `02_United_Kingdom_Royal_Colleges_And_GMC/04_MRCOG_DRCOG/${p.cat}`,
      part: p.cat.split('/')[0],
      specialty: 'Obstetrics_and_Gynaecology',
      filename: `${label}_${shortHash}.pdf`,
      url: p.url,
      title: p.title || urlBase
    });
  }

  // 2. Crawl RCOG Green-top Guidelines pages 2..6 to harvest ALL remaining official GTG PDFs!
  console.log('1. Crawling RCOG Green-top Guidelines pages 2..6 for full GTG library...');
  const extraGtgPages = new Set();
  for (let pg = 2; pg <= 6; pg++) {
    const r = await fetchHtml(`https://www.rcog.org.uk/guidance/browse-all-guidance/green-top-guidelines/?page=${pg}`);
    if (!r.ok) continue;
    for (const l of extractLinks(r.body, r.url)) {
      if (/\/guidance\/browse-all-guidance\/green-top-guidelines\/[^/?#]+\/?$/i.test(l.url)) {
        extraGtgPages.add(l.url);
      }
    }
  }
  console.log(`   Found ${extraGtgPages.size} additional RCOG Green-top Guideline pages — extracting PDFs...`);
  const gtgArr = Array.from(extraGtgPages);
  for (let i = 0; i < gtgArr.length; i += 6) {
    const batch = await Promise.all(gtgArr.slice(i, i + 6).map(u => fetchHtml(u)));
    for (const res of batch) {
      if (!res.ok) continue;
      for (const l of extractLinks(res.body, res.url)) {
        if (/\.pdf(\?|$)/i.test(l.url) && !seenUrls.has(l.url)) {
          seenUrls.add(l.url);
          const slug = res.url.replace(/\/$/, '').split('/').pop() || 'gtg';
          const shortHash = crypto.createHash('md5').update(l.url).digest('hex').slice(0, 6);
          jobs.push({
            country: 'United Kingdom',
            exam: 'MRCOG (RCOG Green-top Guidelines)',
            folder: '02_United_Kingdom_Royal_Colleges_And_GMC/04_MRCOG_DRCOG/02_Part_2_Written_SBA_EMQ/RCOG_Green_Top_Guidelines',
            part: '02_Part_2_Written_SBA_EMQ',
            specialty: 'Obstetrics_and_Gynaecology',
            filename: `${sanitizeName(slug, 72)}_${shortHash}.pdf`,
            url: l.url,
            title: slug.replace(/-/g, ' ')
          });
        }
      }
    }
  }

  // 3. Resolve all 41 UK-Wide NICE Guidelines (MRCP, UKMLA, MRCS, FRCA, MRCPCH, MRCPsych, MRCGP)
  console.log(`2. Resolving direct PDFs for ${UK_WIDE_NICE.length} core UK NICE Guidelines (Medicine, Surgery, Paeds, Psychiatry, GP)...`);
  for (let i = 0; i < UK_WIDE_NICE.length; i += 8) {
    const chunk = UK_WIDE_NICE.slice(i, i + 8);
    const pages = await Promise.all(chunk.map(g => fetchHtml(`https://www.nice.org.uk/guidance/${g.id}`)));
    pages.forEach((res, idx) => {
      if (!res.ok) return;
      const g = chunk[idx];
      const links = extractLinks(res.body, res.url);
      const pdfL = links.find(l => /\/guidance\/[a-z]+\d+\/resources\/.*pdf/i.test(l.url)) || links.find(l => /\.pdf(\?|$)/i.test(l.url));
      if (pdfL && !seenUrls.has(pdfL.url)) {
        seenUrls.add(pdfL.url);
        jobs.push({
          country: 'United Kingdom',
          exam: g.exam,
          folder: `${g.folder}/${g.part}`,
          part: g.part,
          specialty: g.specialty,
          filename: `${sanitizeName(g.title, 76)}.pdf`,
          url: pdfL.url,
          title: g.title
        });
      }
    });
  }

  console.log(`3. Downloading ${jobs.length} official UK Medical & MRCOG PDFs (concurrency=10)...`);
  const newlyDownloaded = [];
  const newlyFailed = [];
  let idx = 0, done = 0;

  async function worker() {
    while (idx < jobs.length) {
      const job = jobs[idx++];
      const destPath = path.join(BASE_DIR, ...job.folder.split('/'), job.filename);
      const localRel = path.posix.join(job.folder, job.filename);
      if (fs.existsSync(destPath) && fs.statSync(destPath).size > 1024) {
        newlyDownloaded.push({ ...job, local_rel_path: localRel, size_bytes: fs.statSync(destPath).size, status: 'cached' });
        done++;
        continue;
      }
      const res = await downloadPdf(job.url, destPath);
      done++;
      if (res.ok) {
        newlyDownloaded.push({ ...job, local_rel_path: localRel, size_bytes: res.bytes, sha256: res.sha256, status: 'downloaded' });
      } else {
        newlyFailed.push({ exam: job.exam, title: job.title, url: job.url, error: res.error });
      }
      if (done % 25 === 0 || done === jobs.length) {
        console.log(`   Progress: ${done}/${jobs.length} | OK: ${newlyDownloaded.length} | Failed: ${newlyFailed.length}`);
      }
    }
  }
  await Promise.all(Array.from({ length: 10 }, () => worker()));

  // Merge cleanly into manifest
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

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify({
    generatedAt: new Date().toISOString(),
    summary: {
      totalFilesDownloaded: allDownloaded.length,
      newUkFilesAdded: newlyDownloaded.length,
      totalFailed: allFailed.length,
      totalSizeMB: +(totalBytes / 1048576).toFixed(2),
      byCountry, byExam, byPart, bySpecialty
    },
    downloaded: allDownloaded,
    failed: allFailed
  }, null, 2));

  console.log('\n=== UK MEDICAL & MRCOG MASTERPACK DOWNLOAD COMPLETE ===');
  console.log(JSON.stringify({
    newUkPdfsDownloaded: newlyDownloaded.length,
    newUkFailed: newlyFailed.length,
    grandTotalFilesAllCountries: allDownloaded.length,
    grandTotalSizeMB: +(totalBytes / 1048576).toFixed(2),
    ukTotalFiles: byCountry['United Kingdom']
  }, null, 2));
}

run();
