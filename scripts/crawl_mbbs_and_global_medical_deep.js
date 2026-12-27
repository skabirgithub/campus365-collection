#!/usr/bin/env node
/**
 * Campus365 Bangladesh MBBS (Phase 1-4) & Global Medical Deep Harvester
 *
 * Crawls:
 *   1. Bangladesh MBBS Official & Medical College Portals (DGME, DMC, AFMC, DNMC, BMC, JMC,
 *      EMC, PMC, CMC, RMC, SOMC, MMC, BMDC, SamadMBBS, DoctorsGang, FCPSWorld, Genesis)
 *      -> Curriculum 2021, Phase I-IV Operational Manuals, Item Lists, Card Lists, Practicals,
 *         Logbooks & 2015-2026 University Prof Questions
 *   2. WHO IRIS DSpace 7 REST API -> Exact direct PDF bitstreams for 8 flagship WHO Clinical Handbooks
 *   3. DOAB (Directory of Open Access Books) REST API -> Peer-reviewed free open-access medical textbooks
 *   4. RCOG Green-top Guidelines & UK Royal College specialty curricula (RCPath, RCGP)
 *   5. Hugging Face Open Medical Datasets (MedFlashcards 33.9k, MMLU-Medical, HeadQA-MIR,
 *      PubMedQA, MedXpertQA, MMLU-PRO-Health)
 *
 * Output:
 *   downloads/16_Medical_Exams_National_International/00_Master_Catalog_And_Trackers/crawled_mbbs_and_deep_medical.json
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'downloads', '16_Medical_Exams_National_International', '00_Master_Catalog_And_Trackers');
fs.mkdirSync(OUT_DIR, { recursive: true });

const RELAXED_DOMAINS = /(\.gov\.bd|\.edu\.bd|\.ac\.bd|\.org\.bd|emcbd\.info|pmcbd\.org|samadmbbs\.com|genesisedu\.info|doctorsgang\.com|fcpsworld\.com)/i;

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
          'Accept': 'application/json,text/html,application/xhtml+xml,*/*;q=0.8'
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
          return resolve({ ok: res.statusCode === 200, status: res.statusCode, url: urlStr, isPdf: true, body: '' });
        }
        const chunks = [];
        let bytes = 0;
        res.on('data', (c) => { bytes += c.length; if (bytes <= 1_800_000) chunks.push(c); });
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

const MBBS_AND_PORTAL_HUBS = [
  // Bangladesh Official MBBS Curriculum & Medical Colleges
  { group: 'Bangladesh_MBBS', source: 'DGME Official', url: 'https://dgme.gov.bd/', depth: 2, followRx: /curriculum|mbbs|bds|phase|manual|syllabus|academic|notice|admission/i },
  { group: 'Bangladesh_MBBS', source: 'DGME Curriculum Page', url: 'https://dgme.gov.bd/site/page/8622b180-c780-4c9a-9456-e32b51343a49', depth: 1 },
  { group: 'Bangladesh_MBBS', source: 'Dhaka Medical College (DMC)', url: 'https://dmc.gov.bd/', depth: 2, followRx: /curriculum|mbbs|phase|department|anatomy|physiology|biochem|pharma|forensic|patho|micro|medicine|surgery|gynae|notice|syllabus|routine|card|item/i },
  { group: 'Bangladesh_MBBS', source: 'AFMC Dhaka', url: 'https://afmc.edu.bd/', depth: 2, followRx: /curriculum|mbbs|phase|syllabus|academic|department|notice|manual|question/i },
  { group: 'Bangladesh_MBBS', source: 'Dhaka National Medical College', url: 'https://dnmc.edu.bd/', depth: 2, followRx: /curriculum|mbbs|phase|syllabus|academic|manual|department/i },
  { group: 'Bangladesh_MBBS', source: 'Bangladesh Medical College', url: 'https://bmc-bd.edu.bd/', depth: 2, followRx: /curriculum|mbbs|phase|syllabus|academic|manual/i },
  { group: 'Bangladesh_MBBS', source: 'Jessore Medical College', url: 'https://jmc.gov.bd/', depth: 2, followRx: /curriculum|mbbs|phase|manual|syllabus|academic/i },
  { group: 'Bangladesh_MBBS', source: 'Enam Medical College', url: 'https://emcbd.info/', depth: 2, followRx: /curriculum|mbbs|phase|card|item|syllabus|academic/i },
  { group: 'Bangladesh_MBBS', source: 'Popular Medical College', url: 'https://pmcbd.org/', depth: 2, followRx: /curriculum|mbbs|phase|syllabus|academic/i },
  { group: 'Bangladesh_MBBS', source: 'Chittagong Medical College', url: 'https://cmc.edu.bd/', depth: 2, followRx: /curriculum|mbbs|phase|syllabus|academic|notice/i },
  { group: 'Bangladesh_MBBS', source: 'Rajshahi Medical College', url: 'https://rmc.ac.bd/', depth: 2, followRx: /curriculum|mbbs|phase|syllabus|academic|notice/i },
  { group: 'Bangladesh_MBBS', source: 'Sylhet MAG Osmani Medical College', url: 'https://magomc.gov.bd/', depth: 2, followRx: /curriculum|mbbs|phase|syllabus|academic|notice/i },
  { group: 'Bangladesh_MBBS', source: 'Mymensingh Medical College', url: 'https://mmc.gov.bd/', depth: 2, followRx: /curriculum|mbbs|phase|syllabus|academic|notice/i },
  { group: 'Bangladesh_MBBS', source: 'Samad MBBS BD Portal', url: 'https://samadmbbs.com/', depth: 2, followRx: /mbbs|prof|question|curriculum|phase|anatomy|physiology|biochem|pharma|forensic|pathology|micro|medicine|surgery|gynae|item|card|note/i },
  { group: 'Bangladesh_MBBS', source: 'Doctors Gang BD', url: 'https://doctorsgang.com/', depth: 2, followRx: /mbbs|prof|question|fcps|residency|curriculum|phase|syllabus|note/i },

  // RCOG Green-top Guidelines & UK Royal College Extra Curricula
  { group: 'UK_RCOG_GreenTop', source: 'RCOG Green-top Guidelines', url: 'https://www.rcog.org.uk/guidance/browse-all-guidance/green-top-guidelines/', depth: 2, followRx: /green-top-guideline|gtg/i },
  { group: 'UK_RCPath_Curricula', source: 'RCPath Specialty Curricula', url: 'https://www.rcpath.org/trainees/training/training-by-specialty.html', depth: 2, followRx: /histopathology|haematology|microbiology|chemical-pathology|immunology|virology|curriculum/i },
  { group: 'UK_RCGP_Guides', source: 'RCGP Curriculum Guides', url: 'https://www.rcgp.org.uk/mrcgp-exams/gp-curriculum/curriculum-topic-guides', depth: 2, followRx: /topic-guide|super-condensed|clinical/i }
];

// WHO IRIS Handles -> Resolve real DSpace 7 PDF bitstream via API
const WHO_HANDLES = [
  { handle: '10665/81170', specialty: 'Paediatrics_and_Neonatology', title: 'WHO_Pocket_Book_of_Hospital_Care_for_Children_2nd_Ed' },
  { handle: '10665/255760', specialty: 'Obstetrics_and_Gynaecology', title: 'WHO_Managing_Complications_in_Pregnancy_and_Childbirth_2nd_Ed' },
  { handle: '10665/42646', specialty: 'Surgery_and_Allied', title: 'WHO_Surgical_Care_at_the_District_Hospital' },
  { handle: '10665/250239', specialty: 'Psychiatry', title: 'WHO_mhGAP_Intervention_Guide_v2' },
  { handle: '10665/371090', specialty: 'Pharmacology_and_Therapeutics', title: 'WHO_Model_List_of_Essential_Medicines_23rd_List' },
  { handle: '10665/42660', specialty: 'Microbiology_and_Immunology', title: 'WHO_Basic_Laboratory_Procedures_in_Clinical_Bacteriology_2nd_Ed' },
  { handle: '10665/44529', specialty: 'Radiology_and_Imaging', title: 'WHO_Manual_of_Diagnostic_Imaging_Radiographic_Anatomy' },
  { handle: '10665/204463', specialty: 'Emergency_Medicine', title: 'WHO_Emergency_Triage_Assessment_and_Treatment_ETAT' }
];

const HF_DATASETS = [
  { id: 'medalpaca/medical_meadow_medical_flashcards', label: 'Medical_Meadow_33955_Flashcards', exam: 'USMLE & MBBS Flashcards (33,955 Cards)' },
  { id: 'EleutherAI/headqa', label: 'HeadQA_Spain_MIR_Medical_Exam', exam: 'Spain MIR Medical Exam (HeadQA EN+ES)' },
  { id: 'qiaojin/PubMedQA', label: 'PubMedQA_Clinical_Research_QA', exam: 'PubMedQA Clinical Evidence QA' },
  { id: 'TsinghuaC3I/MedXpertQA', label: 'MedXpertQA_Board_Reasoning', exam: 'MedXpertQA Expert Clinical Board MCQs' },
  { id: 'OctoMed/MMLU-PRO-Health', label: 'MMLU_PRO_Health_10Option_MCQs', exam: 'MMLU-Pro Health Hard Board MCQs' },
  { id: 'cais/mmlu', label: 'MMLU_Medical_6_Subsets', exam: 'MMLU Medical (Anatomy, Clinical, Genetics, Prof Med, Virology)' }
];

async function resolveWhoHandle(h) {
  const apiUrl = `https://iris.who.int/server/api/pid/find?id=${h.handle}`;
  const r1 = await fetchUrl(apiUrl, 15000);
  if (!r1.ok) return null;
  let item;
  try { item = JSON.parse(r1.body); } catch { return null; }
  const uuid = item.uuid || item.id;
  if (!uuid) return null;

  const bUrl = `https://iris.who.int/server/api/core/items/${uuid}/bundles`;
  const r2 = await fetchUrl(bUrl, 15000);
  if (!r2.ok) return null;
  let bundles;
  try { bundles = JSON.parse(r2.body); } catch { return null; }
  const orig = (bundles._embedded && bundles._embedded.bundles || []).find(b => b.name === 'ORIGINAL');
  if (!orig || !orig._links || !orig._links.bitstreams) return null;

  const r3 = await fetchUrl(orig._links.bitstreams.href, 15000);
  if (!r3.ok) return null;
  let bs;
  try { bs = JSON.parse(r3.body); } catch { return null; }
  const pdf = (bs._embedded && bs._embedded.bitstreams || []).find(x => /\.pdf$/i.test(x.name || '') && /eng|92415|who/i.test(x.name || ''))
    || (bs._embedded && bs._embedded.bitstreams || []).find(x => /\.pdf$/i.test(x.name || ''));
  if (!pdf || !pdf._links || !pdf._links.content) return null;
  return {
    group: 'WHO_Clinical_Handbooks',
    source: 'WHO IRIS Official',
    specialty: h.specialty,
    title: h.title,
    filename: `${h.title}.pdf`,
    url: pdf._links.content.href,
    sizeBytes: pdf.sizeBytes || 0
  };
}

async function queryDoabBooks() {
  const queries = [
    { q: 'anatomy textbook', subj: 'Anatomy' },
    { q: 'human physiology', subj: 'Physiology' },
    { q: 'clinical biochemistry', subj: 'Biochemistry' },
    { q: 'pharmacology clinical', subj: 'Pharmacology' },
    { q: 'forensic medicine', subj: 'Forensic_Medicine' },
    { q: 'general pathology', subj: 'Pathology' },
    { q: 'medical microbiology', subj: 'Microbiology' },
    { q: 'internal medicine clinical', subj: 'Medicine' },
    { q: 'surgery textbook', subj: 'Surgery' },
    { q: 'obstetrics gynecology', subj: 'Obstetrics_and_Gynaecology' },
    { q: 'pediatrics clinical', subj: 'Paediatrics' },
    { q: 'ophthalmology clinical', subj: 'Ophthalmology' }
  ];
  const books = [];
  const seen = new Set();
  for (const item of queries) {
    const url = `https://directory.doabooks.org/rest/search?query=${encodeURIComponent(item.q)}&expand=metadata,bitstreams&limit=6`;
    const res = await fetchUrl(url, 15000);
    if (!res.ok) continue;
    let arr;
    try { arr = JSON.parse(res.body); } catch { continue; }
    if (!Array.isArray(arr)) continue;
    for (const b of arr) {
      const meta = b.metadata || [];
      const getM = (k) => (meta.find(m => m.key === k) || {}).value || '';
      const lang = getM('dc.language');
      if (lang && !/^en/i.test(lang)) continue;
      const title = getM('dc.title') || b.name || '';
      const uri = getM('oapen.relation.isbn') || getM('dc.identifier.uri') || '';
      const pdfBit = (b.bitstreams || []).find(bs => /\.pdf$/i.test(bs.name || '') || /pdf/i.test(bs.mimeType || ''));
      const directUrl = pdfBit && pdfBit.retrieveLink ? `https://directory.doabooks.org${pdfBit.retrieveLink}` : null;
      if (directUrl && !seen.has(directUrl)) {
        seen.add(directUrl);
        books.push({
          group: 'DOAB_Open_Medical_Textbooks',
          source: 'DOAB Open Access',
          specialty: item.subj,
          title,
          url: directUrl,
          license: getM('dc.rights') || 'Open Access'
        });
      }
    }
  }
  return books;
}

async function inspectHfDatasets() {
  const out = [];
  for (const ds of HF_DATASETS) {
    const api = `https://huggingface.co/api/datasets/${ds.id}/tree/main`;
    const r = await fetchUrl(api, 15000);
    if (!r.ok) continue;
    let tree;
    try { tree = JSON.parse(r.body); } catch { continue; }
    const files = [];
    for (const f of tree) {
      if (f.type === 'file' && /\.(json|jsonl|parquet|csv)$/i.test(f.path)) {
        files.push({ path: f.path, size: f.size, url: `https://huggingface.co/datasets/${ds.id}/resolve/main/${f.path}` });
      } else if (f.type === 'directory' && /^(data|text|pqa_labeled|anatomy|clinical_knowledge|college_medicine|medical_genetics|professional_medicine|virology|en)$/i.test(f.path)) {
        const sub = await fetchUrl(`https://huggingface.co/api/datasets/${ds.id}/tree/main/${f.path}`, 15000);
        if (sub.ok) {
          try {
            const subArr = JSON.parse(sub.body);
            for (const sf of subArr) {
              if (sf.type === 'file' && /\.(json|jsonl|parquet|csv)$/i.test(sf.path)) {
                files.push({ path: sf.path, size: sf.size, url: `https://huggingface.co/datasets/${ds.id}/resolve/main/${sf.path}` });
              }
            }
          } catch {}
        }
      }
    }
    out.push({ ...ds, files });
  }
  return out;
}

async function run() {
  const visited = new Set();
  const pdfMap = new Map();
  const driveLinks = new Map();
  const pageStatus = [];

  async function processHub(hub, curDepth) {
    if (visited.has(hub.url)) return;
    visited.add(hub.url);
    const res = await fetchUrl(hub.url);
    pageStatus.push({ group: hub.group, source: hub.source, url: hub.url, status: res.status, ok: res.ok, error: res.error || null });
    if (!res.ok) return;
    if (res.isPdf) {
      if (!pdfMap.has(res.url)) pdfMap.set(res.url, { group: hub.group, source: hub.source, title: path.basename(new URL(res.url).pathname), url: res.url, foundOn: hub.url });
      return;
    }

    const links = extractLinks(res.body, res.url);
    const subPages = [];
    for (const l of links) {
      if (/drive\.google\.com\/(file\/d\/|drive\/folders\/)/i.test(l.url)) {
        if (!driveLinks.has(l.url)) driveLinks.set(l.url, { group: hub.group, source: hub.source, title: l.text || 'Google Drive Resource', url: l.url, foundOn: res.url });
      }
      if (/\.pdf(\?|$)/i.test(l.url)) {
        if (!pdfMap.has(l.url)) {
          pdfMap.set(l.url, {
            group: hub.group,
            source: hub.source,
            title: l.text || path.basename(new URL(l.url).pathname),
            url: l.url,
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
    for (const sp of subPages) await processHub(sp, curDepth - 1);
  }

  console.log(`1. Crawling ${MBBS_AND_PORTAL_HUBS.length} Bangladesh MBBS & UK guideline hubs...`);
  let idx = 0;
  async function worker() {
    while (idx < MBBS_AND_PORTAL_HUBS.length) {
      const h = MBBS_AND_PORTAL_HUBS[idx++];
      await processHub(h, h.depth || 1);
    }
  }
  await Promise.all(Array.from({ length: 6 }, () => worker()));

  console.log('2. Resolving 8 WHO IRIS Clinical Handbooks via DSpace 7 API...');
  const whoBooks = (await Promise.all(WHO_HANDLES.map(resolveWhoHandle))).filter(Boolean);
  console.log(`   WHO IRIS direct PDFs resolved: ${whoBooks.length}/${WHO_HANDLES.length}`);

  console.log('3. Querying DOAB Open-Access Medical Textbooks API...');
  const doabBooks = await queryDoabBooks();
  console.log(`   DOAB open medical PDFs discovered: ${doabBooks.length}`);

  console.log('4. Inspecting 6 Hugging Face Open Medical Datasets (Flashcards, MIR, PubMedQA, MedXpertQA, MMLU)...');
  const hfDatasets = await inspectHfDatasets();
  const hfFileTotal = hfDatasets.reduce((a, d) => a + d.files.length, 0);
  console.log(`   HF datasets resolved: ${hfDatasets.length} (${hfFileTotal} direct data files)`);

  const pdfList = Array.from(pdfMap.values());
  const byGroup = {};
  for (const p of pdfList) byGroup[p.group] = (byGroup[p.group] || 0) + 1;

  const out = {
    crawledAt: new Date().toISOString(),
    summary: {
      pagesChecked: pageStatus.length,
      pagesOk: pageStatus.filter(x => x.ok).length,
      portalPdfsDiscovered: pdfList.length,
      byGroup,
      publicDriveLinksFound: driveLinks.size,
      whoBooksResolved: whoBooks.length,
      doabBooksDiscovered: doabBooks.length,
      hfDatasetsResolved: hfDatasets.length,
      hfDataFiles: hfFileTotal
    },
    pdfs: pdfList,
    whoBooks,
    doabBooks,
    hfDatasets,
    driveLinks: Array.from(driveLinks.values()),
    pageStatus
  };

  fs.writeFileSync(path.join(OUT_DIR, 'crawled_mbbs_and_deep_medical.json'), JSON.stringify(out, null, 2));
  console.log('\n=== DEEP MBBS & GLOBAL MEDICAL CRAWL COMPLETE ===');
  console.log(JSON.stringify(out.summary, null, 2));
}

run();
