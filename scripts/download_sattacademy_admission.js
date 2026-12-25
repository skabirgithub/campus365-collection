#!/usr/bin/env node
/**
 * Campus365 72-Hour Pipeline — Step 1C: SattAcademy Open University Admission MCQ Crawler
 *
 * Crawls open public /ques-bank/<university>/mcq pages (robots.txt Allow: /, no login)
 * across 22 major Bangladesh universities & admission tracks to serve as:
 *   1. Independent 2nd-source answer key cross-verification against Avijatra & OCR scans
 *   2. Extra coverage for recent 2023-27 admission MCQs & exam tags
 *
 * Saves cleanly into:
 *   downloads/12_Admission_Database_Pipeline/03_sattacademy_admission/<UNIVERSITY>.json
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline', '03_sattacademy_admission');
const MANIFEST_PATH = path.join(ROOT, 'data', 'sattacademy_admission_manifest.json');
fs.mkdirSync(OUT_DIR, { recursive: true });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const MAX_PAGES_PER_UNI = process.argv.includes('--full') ? 250 : 35; // 35 pages * 15 = ~525 recent MCQs/uni (~11,500 total in ~5 mins)

const UNIVERSITIES = [
  { code: 'DU', slug: 'dhaka-university' },
  { code: 'JU', slug: 'jahangirnagar-university' },
  { code: 'RU', slug: 'rajshahi-university' },
  { code: 'CU', slug: 'chittagong-university' },
  { code: 'GST', slug: 'gucch-biswbidzalygst' },
  { code: 'JnU', slug: 'jagannath-university' },
  { code: 'KU', slug: 'khulna-university' },
  { code: 'SUST', slug: 'sust' },
  { code: 'CoU', slug: 'cumilla-university' },
  { code: 'IU', slug: 'islamic-university' },
  { code: 'HSTU', slug: 'hstu' },
  { code: 'BRUR', slug: 'begum-rokeya-university' },
  { code: 'BU', slug: 'barishal-university' },
  { code: 'BUP', slug: 'bup' },
  { code: 'Medical_MBBS', slug: 'mat' },
  { code: 'Dental_BDS', slug: 'dat' },
  { code: 'BUET', slug: 'buet' },
  { code: 'RUET', slug: 'ruet' },
  { code: 'KUET', slug: 'kuet' },
  { code: 'CUET', slug: 'cuet' },
  { code: 'Agri_BAU', slug: 'bangladesh-agricultural-university' },
  { code: 'Agri_SBAU', slug: 'shere-bangla-agricultural-university' },
];

function fetchBuffer(url, timeoutMs = 25000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(err); else resolve(val);
    };
    let req;
    const timer = setTimeout(() => { try { if (req) req.destroy(); } catch {} finish(new Error('HARD_TIMEOUT')); }, timeoutMs);
    req = https.get(url, { headers: { 'User-Agent': UA }, timeout: 18000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        clearTimeout(timer);
        settled = true;
        return resolve(fetchBuffer(new URL(res.headers.location, url).toString(), timeoutMs));
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => finish(null, { status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', e => finish(e));
    });
    req.on('error', e => finish(e));
    req.on('timeout', () => { try { req.destroy(); } catch {} finish(new Error('SOCKET_TIMEOUT')); });
  });
}

async function fetchRetry(url, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    try {
      const r = await fetchBuffer(url);
      if (r.status >= 500 && i < retries) { await new Promise(x => setTimeout(x, 700 * (i + 1))); continue; }
      return r;
    } catch (e) {
      if (i === retries) throw e;
      await new Promise(x => setTimeout(x, 700 * (i + 1)));
    }
  }
}

async function runPool(items, concurrency, worker) {
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const i = idx++;
      try { await worker(items[i], i); } catch {}
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
}

function decodeHtml(str) {
  return String(str || '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#039;/g, "'").replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
}

function stripTags(html) {
  return decodeHtml(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function parseMcqs(html, uniCode, pageUrl) {
  const mcqs = [];
  const blocks = html.split(/<div class="card-body pb-3 pt-5 fs-md-5 parent-card-body">/);
  for (let i = 1; i < blocks.length; i++) {
    const prev = blocks[i - 1];
    const body = blocks[i];

    const hIdx = prev.lastIndexOf('card-header');
    const hHtml = hIdx !== -1 ? prev.slice(hIdx) : prev.slice(-2200);
    let qText = '';
    const qm = hHtml.match(/<a[^>]+href="https:\/\/sattacademy\.com\/(?:job-solution|admission|academic|ques)[^"]*"[^>]*>([\s\S]*?)<\/a>/i)
      || hHtml.match(/<span[^>]+class="[^"]*fs-(?:3|4|5)[^"]*fw-bold[^"]*"[^>]*>([\s\S]*?)<\/span>/i)
      || hHtml.match(/<div[^>]+class="[^"]*card-title[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    if (qm) qText = stripTags(qm[1]);
    else {
      const cleaned = hHtml.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<button[\s\S]*?<\/button>/gi, '').replace(/Created:[\s\S]*$/i, '');
      qText = stripTags(cleaned).replace(/^.*?card-header[^>]*>/, '');
    }
    qText = qText.replace(/^[\d০-৯]+\s*\.\s*/, '').replace(/Created:.*$/i, '').replace(/Updated:.*$/i, '').trim();

    const tIdx = body.indexOf('test-mode-data');
    if (tIdx === -1) continue;
    const tPart = body.slice(tIdx, tIdx + 6000);
    const ansM = tPart.match(/<input[^>]+name="answer"[^>]+value="(\d+)"/i);
    const ansNum = ansM ? Number(ansM[1]) : null;

    const options = [];
    for (let o = 1; o <= 4; o++) {
      const re = new RegExp(`data-option_value="${o}"[\\s\\S]{0,400}?<span class="overflow-auto scroll-bar-none">([\\s\\S]*?)<\\/span>`, 'i');
      const om = tPart.match(re);
      if (om) {
        const v = stripTags(om[1]);
        if (v) options.push(v);
      }
    }
    if (!qText || qText.length < 4 || options.length < 2) continue;
    const correctIndex = (ansNum && ansNum >= 1 && ansNum <= options.length) ? (ansNum - 1) : null;

    // Extract exam/year tags shown in footer badges of this card (e.g. "DU A 2023-24")
    const footerPart = body.slice(tIdx, tIdx + 9500);
    const badges = [...new Set([...footerPart.matchAll(/class="badge[^"]*"[^>]*>([\s\S]*?)<\/(?:span|a)>/gi)].map(m => stripTags(m[1])).filter(b => b.length >= 2 && b.length <= 70))];

    mcqs.push({
      question: qText,
      options,
      correct_index: correctIndex,
      correct_answer: correctIndex !== null ? options[correctIndex] : null,
      university: uniCode,
      tags: badges.slice(0, 12),
      source: 'sattacademy.com/ques-bank',
      source_url: pageUrl,
    });
  }
  return mcqs;
}

(async () => {
  const started = new Date().toISOString();
  console.log(`=== Campus365 72-Hour Pipeline: SattAcademy Open Admission MCQ Crawler (max ${MAX_PAGES_PER_UNI} pages/uni) ===`);
  const allMcqs = [];
  const byUni = {};

  for (const uni of UNIVERSITIES) {
    const base = `https://sattacademy.com/ques-bank/${uni.slug}/mcq`;
    try {
      const r1 = await fetchRetry(base);
      if (r1.status !== 200) { console.log(`  [SKIP] ${uni.code}: HTTP ${r1.status}`); continue; }
      const uniMcqs = parseMcqs(r1.body, uni.code, base);

      // Discover all open subject sub-pages (/ques-bank/<uni>/<subject>/mcq) — each is openly accessible without login!
      const subjRe = new RegExp(`href="(https://sattacademy\\.com/ques-bank/${uni.slug}/[^"/]+/mcq)"`, 'gi');
      const subjUrls = [...new Set([...r1.body.matchAll(subjRe)].map(m => m[1]))].filter(u => u !== base);

      await runPool(subjUrls, 8, async (su) => {
        const rs = await fetchRetry(su);
        if (rs.status === 200) uniMcqs.push(...parseMcqs(rs.body, uni.code, su));
      });

      // Deduplicate per uni
      const seen = new Set();
      const dedup = [];
      for (const m of uniMcqs) {
        const k = m.question.toLowerCase().replace(/\s+/g, ' ');
        if (!seen.has(k)) { seen.add(k); dedup.push(m); }
      }
      fs.writeFileSync(path.join(OUT_DIR, `${uni.code}.json`), JSON.stringify({
        university: uni.code,
        base_url: base,
        subject_pages_crawled: subjUrls.length,
        mcq_count: dedup.length,
        mcqs: dedup,
      }, null, 2));

      byUni[uni.code] = { subjectPagesCrawled: subjUrls.length, mcqs: dedup.length };
      allMcqs.push(...dedup);
      console.log(`  [${uni.code}] crawled 1 + ${subjUrls.length} open subject pages -> ${dedup.length} unique MCQs (running total: ${allMcqs.length})`);
    } catch (e) {
      console.log(`  [ERR] ${uni.code}: ${e.message}`);
    }
  }

  fs.writeFileSync(path.join(OUT_DIR, 'sattacademy_admission_mcqs_all.json'), JSON.stringify(allMcqs, null, 2));
  const manifest = {
    source: 'sattacademy.com/ques-bank',
    started_at: started,
    completed_at: new Date().toISOString(),
    output_dir: 'downloads/12_Admission_Database_Pipeline/03_sattacademy_admission',
    summary: {
      universities_crawled: Object.keys(byUni).length,
      total_mcqs_collected: allMcqs.length,
      by_university: byUni,
    },
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log('\n=== SATTACADEMY ADMISSION CRAWL COMPLETE ===');
  console.log(JSON.stringify({ universities: manifest.summary.universities_crawled, total_mcqs: manifest.summary.total_mcqs_collected }, null, 2));
})();
