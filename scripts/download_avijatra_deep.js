#!/usr/bin/env node
/**
 * Campus365 Collection — Deep Open Question Bank Downloader for Avijatra.com
 *
 * Crawls https://www.avijatra.com/sitemap.xml (1,628 URLs) + all linked past-paper
 * and chapter leaf pages under /job-question-bank/*, /academic-practice/*, and /board-questions/*.
 *
 * Extracts ALL publicly served questions, 4 options, and Schema.org QAPage acceptedAnswers
 * from public SSR HTML (no login bypass, strictly public pages).
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'downloads', '11_Site_Deep_Downloads', 'avijatra_com');
const JOB_DIR = path.join(OUT_DIR, '01_job_question_bank');
const ACAD_DIR = path.join(OUT_DIR, '02_academic_practice');
const BOARD_DIR = path.join(OUT_DIR, '03_board_questions');
const MANIFEST_PATH = path.join(ROOT, 'data', 'avijatra_deep_manifest.json');

for (const d of [OUT_DIR, JOB_DIR, ACAD_DIR, BOARD_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function fetchBuffer(url, maxRedirects = 4, timeoutMs = 25000) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch (e) { return reject(e); }
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.get(url, {
      headers: { 'User-Agent': UA },
      timeout: timeoutMs,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        const nextUrl = new URL(res.headers.location, url).toString();
        res.resume();
        return resolve(fetchBuffer(nextUrl, maxRedirects - 1, timeoutMs));
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ url, status: res.statusCode, headers: res.headers, buf: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('TIMEOUT')); });
  });
}

async function fetchWithRetry(url, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    try {
      const r = await fetchBuffer(url);
      if (r.status >= 500 && i < retries) {
        await new Promise(res => setTimeout(res, 700 * (i + 1)));
        continue;
      }
      return r;
    } catch (e) {
      if (i === retries) throw e;
      await new Promise(res => setTimeout(res, 700 * (i + 1)));
    }
  }
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const i = idx++;
      try {
        results[i] = await worker(items[i], i);
      } catch (e) {
        results[i] = { error: e.message };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
  return results;
}

function decodeHtml(s) {
  return String(s || '')
    .replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function safeFilename(str, maxLen = 75) {
  let clean = String(str || 'page')
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!clean) clean = 'page';
  return clean.slice(0, maxLen);
}

function extractNextFHrefs(html, prefixFilter) {
  const hrefs = new Set();
  // Check both plain href="..." and RSC __next_f "href":"..."
  for (const m of html.matchAll(/href="(\/[^"]+)"/g)) {
    const h = decodeHtml(m[1]);
    if (prefixFilter(h)) hrefs.add(h);
  }
  const pushes = [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)];
  for (const p of pushes) {
    try {
      const decoded = JSON.parse('"' + p[1] + '"');
      for (const m of decoded.matchAll(/"href":"(\/[^"]+)"/g)) {
        const h = m[1];
        if (prefixFilter(h)) hrefs.add(h);
      }
    } catch {}
  }
  return [...hrefs];
}

function extractQuestionsFromAvijatraHtml(html, sourceUrl, category, examTitle) {
  const results = [];

  // 1. Parse all Schema.org QAPage JSON-LD blocks (gives clean Question + acceptedAnswer!)
  const qaMap = new Map();
  const qaOrdered = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const obj = JSON.parse(m[1]);
      const entities = [];
      if (obj['@type'] === 'QAPage' && Array.isArray(obj.mainEntity)) entities.push(...obj.mainEntity);
      else if (obj['@type'] === 'FAQPage' && Array.isArray(obj.mainEntity)) entities.push(...obj.mainEntity);
      else if (Array.isArray(obj['@graph'])) {
        for (const g of obj['@graph']) {
          if (Array.isArray(g.mainEntity)) entities.push(...g.mainEntity);
        }
      }
      for (const e of entities) {
        if (e && e['@type'] === 'Question' && e.name) {
          const q = decodeHtml(String(e.name)).replace(/\s+/g, ' ').trim();
          const ans = e.acceptedAnswer && e.acceptedAnswer.text
            ? decodeHtml(String(e.acceptedAnswer.text)).replace(/\s+/g, ' ').trim()
            : null;
          if (q.length >= 4 && !q.includes('প্রশ্ন কোথায় পাবো') && !q.includes('অবশ্যই') && !q.includes('Avijatra')) {
            const key = q.toLowerCase();
            if (!qaMap.has(key)) {
              const rec = { question: q, options: [], correct_answer: ans, correct_index: null };
              qaMap.set(key, rec);
              qaOrdered.push(rec);
            }
          }
        }
      }
    } catch {}
  }

  // 2. Parse options from visible text blocks: "<num> . <question> ক <opt1> খ <opt2> গ <opt3> ঘ <opt4>" or "a ... b ... c ... d ..."
  const cleanText = decodeHtml(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, '\n')
  ).replace(/[ \t]+/g, ' ').replace(/\n+/g, '\n');

  const lines = cleanText.split('\n').map(l => l.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    // Look for option label sequence: (ক, খ, গ, ঘ) or (a, b, c, d)
    if ((lines[i] === 'ক' || lines[i] === 'a' || lines[i] === 'A') && i >= 2) {
      const opts = [];
      const labelsBn = ['ক', 'খ', 'গ', 'ঘ'];
      const labelsEn = ['a', 'b', 'c', 'd'];
      const labelsEnU = ['A', 'B', 'C', 'D'];
      const targetLabels = lines[i] === 'ক' ? labelsBn : (lines[i] === 'a' ? labelsEn : labelsEnU);
      let cursor = i;
      for (const lbl of targetLabels) {
        if (cursor < lines.length - 1 && lines[cursor] === lbl) {
          const optText = lines[cursor + 1];
          if (optText && !targetLabels.includes(optText) && !optText.startsWith('সঠিক উত্তর')) {
            opts.push(optText);
            cursor += 2;
          } else {
            break;
          }
        } else {
          break;
        }
      }
      if (opts.length >= 2) {
        // Look backwards up to 4 lines for question text
        let qText = '';
        for (let b = i - 1; b >= Math.max(0, i - 4); b--) {
          if (/^\d+$/.test(lines[b]) || lines[b] === '.' || lines[b] === 'Job Exam Question') continue;
          qText = lines[b].replace(/^\d+\s*\.\s*/, '').trim();
          if (qText.length >= 4) break;
        }
        if (qText.length >= 4) {
          const key = qText.toLowerCase();
          if (qaMap.has(key)) {
            const existing = qaMap.get(key);
            if (existing.options.length === 0) existing.options = opts;
          } else {
            // Try partial match against qaOrdered (in case whitespace/punctuation differed slightly)
            const matched = qaOrdered.find(x => x.options.length === 0 && (
              x.question.slice(0, 35) === qText.slice(0, 35) ||
              qText.includes(x.question.slice(0, 30))
            ));
            if (matched) {
              matched.options = opts;
            } else {
              const rec = { question: qText, options: opts, correct_answer: null, correct_index: null };
              qaMap.set(key, rec);
              qaOrdered.push(rec);
            }
          }
        }
      }
    }
  }

  for (const q of qaOrdered) {
    let correctIndex = null;
    if (q.correct_answer && q.options.length > 0) {
      const idx = q.options.findIndex(o => o.trim().toLowerCase() === q.correct_answer.trim().toLowerCase());
      if (idx !== -1) correctIndex = idx;
    }
    results.push({
      question: q.question,
      options: q.options,
      correct_index: correctIndex,
      correct_answer: q.correct_answer,
      exam_title: examTitle,
      category,
      source: 'avijatra.com',
      source_url: sourceUrl,
    });
  }
  return results;
}

(async () => {
  const started = new Date().toISOString();
  console.log('=== Campus365: Avijatra.com Deep Open Question Bank Downloader ===');

  // 1. Fetch sitemap
  const sm = await fetchWithRetry('https://www.avijatra.com/sitemap.xml');
  const locs = [...new Set([...sm.buf.toString('utf8').matchAll(/<loc>([^<]+)<\/loc>/gi)].map(m => m[1].trim()))];
  console.log(`Sitemap loaded: ${locs.length} URLs`);

  const jobHubs = locs.filter(u => u.includes('/job-question-bank/') || u.includes('/job-preparation/'));
  const academicSubjectPages = locs.filter(u => u.includes('/academic-practice/'));
  const boardPages = locs.filter(u => u.includes('/board-questions/'));
  console.log(`Hubs: job=${jobHubs.length}, academic-practice=${academicSubjectPages.length}, board-questions=${boardPages.length}`);

  // 2. Discover ALL leaf links from job hubs (past papers + subject chapters)
  const jobLeaves = new Map();
  console.log('\n[1/4] Discovering all past-paper & chapter links from Job Question Bank hubs...');
  await runPool(jobHubs, 6, async (hubUrl) => {
    const r = await fetchWithRetry(hubUrl);
    if (r.status !== 200) return;
    const html = r.buf.toString('utf8');
    const slug = new URL(hubUrl).pathname.split('/').filter(Boolean)[1] || 'general';
    const hrefs = extractNextFHrefs(html, h =>
      (h.startsWith('/job-question-bank/') || h.startsWith('/job-preparation/')) &&
      h.split('/').filter(Boolean).length >= 3
    );
    for (const h of hrefs) {
      const full = 'https://www.avijatra.com' + h;
      if (!jobLeaves.has(full)) jobLeaves.set(full, { url: full, category: slug });
    }
  });
  console.log(`  Discovered ${jobLeaves.size} unique Job Question Bank leaf pages (past papers + chapters)!`);

  // 3. Discover chapter leaf links from Job-related + Academic Practice subject pages
  const acadLeaves = new Map();
  // Prioritize all Job categories in /academic-practice first, plus HSC/SSC
  const jobAcadHubs = academicSubjectPages.filter(u =>
    /BCS|BJS|NTRCA|Bank|Railway|Defense|Grade|Health|NSI|Power|Subject-wise|Primary/i.test(decodeURIComponent(u))
  );
  const schoolAcadHubs = academicSubjectPages.filter(u => !jobAcadHubs.includes(u));
  console.log(`\n[2/4] Discovering chapter leaf links from ${academicSubjectPages.length} /academic-practice pages (${jobAcadHubs.length} Job + ${schoolAcadHubs.length} HSC/SSC/School)...`);
  await runPool([...jobAcadHubs, ...schoolAcadHubs], 8, async (subUrl) => {
    const r = await fetchWithRetry(subUrl);
    if (r.status !== 200) return;
    const html = r.buf.toString('utf8');
    const parts = new URL(subUrl).pathname.split('/').filter(Boolean).map(s => decodeURIComponent(s));
    const cat = parts[1] || 'Academic';
    const hrefs = extractNextFHrefs(html, h =>
      h.startsWith('/academic-practice/') && h.split('/').filter(Boolean).length >= 4
    );
    for (const h of hrefs) {
      const full = 'https://www.avijatra.com' + h;
      if (!acadLeaves.has(full)) acadLeaves.set(full, { url: full, category: cat });
    }
  });
  console.log(`  Discovered ${acadLeaves.size} unique /academic-practice chapter leaf pages!`);

  // 4. Crawl ALL Job Question Bank leaves + Academic Practice Job/HSC leaves + Board Question pages
  const allMcqs = [];
  const pageStats = { jobLeavesCrawled: 0, jobLeavesWithQ: 0, acadLeavesCrawled: 0, acadLeavesWithQ: 0, boardCrawled: 0, boardWithQ: 0 };

  // 4A. Job Question Bank leaves (ALL of them!)
  const jobLeafList = [...jobLeaves.values()];
  console.log(`\n[3/4] Crawling ALL ${jobLeafList.length} Job Question Bank past papers & chapter pages...`);
  await runPool(jobLeafList, 10, async (item, i) => {
    const r = await fetchWithRetry(item.url);
    pageStats.jobLeavesCrawled++;
    if (r.status !== 200) return;
    const html = r.buf.toString('utf8');
    const titleM = html.match(/<title>([\s\S]*?)<\/title>/i);
    const title = decodeHtml(titleM ? titleM[1] : item.url).replace(/\s*\|\s*Avijatra.*$/i, '').trim();
    const qs = extractQuestionsFromAvijatraHtml(html, item.url, `Job:${item.category}`, title);
    if (qs.length > 0) {
      pageStats.jobLeavesWithQ++;
      allMcqs.push(...qs);
      const catDir = path.join(JOB_DIR, safeFilename(item.category, 40));
      fs.mkdirSync(catDir, { recursive: true });
      const uObj = new URL(item.url);
      const namePart = uObj.searchParams.get('paperName') || uObj.searchParams.get('chapter') || path.basename(uObj.pathname);
      fs.writeFileSync(path.join(catDir, `${String(i + 1).padStart(3, '0')}_${safeFilename(namePart, 60)}.json`), JSON.stringify({
        title, category: item.category, url: item.url, count: qs.length, questions: qs,
      }, null, 2));
    }
    if ((i + 1) % 50 === 0) {
      console.log(`    Job leaves: ${i + 1}/${jobLeafList.length} -> ${allMcqs.length} MCQs so far`);
    }
  });
  console.log(`  [Done Job Leaves] ${pageStats.jobLeavesWithQ}/${pageStats.jobLeavesCrawled} pages yielded questions (total MCQs: ${allMcqs.length})`);

  // 4B. Academic Practice leaves (ALL Job-category chapters + up to 350 HSC/SSC chapters)
  const acadAll = [...acadLeaves.values()];
  const acadJob = acadAll.filter(x => /BCS|BJS|NTRCA|Bank|Railway|Defense|Grade|Health|NSI|Power|Subject-wise|Primary/i.test(x.category));
  const acadOther = acadAll.filter(x => !acadJob.includes(x));
  const acadTargets = [...acadJob, ...acadOther.slice(0, 350)];
  console.log(`\n[4/4] Crawling ${acadTargets.length} Academic Practice chapters (${acadJob.length} Job + ${acadTargets.length - acadJob.length} HSC/SSC) + ${Math.min(120, boardPages.length)} Board pages...`);

  await runPool(acadTargets, 10, async (item, i) => {
    const r = await fetchWithRetry(item.url);
    pageStats.acadLeavesCrawled++;
    if (r.status !== 200) return;
    const html = r.buf.toString('utf8');
    const titleM = html.match(/<title>([\s\S]*?)<\/title>/i);
    const title = decodeHtml(titleM ? titleM[1] : item.url).replace(/\s*\|\s*Avijatra.*$/i, '').trim();
    const qs = extractQuestionsFromAvijatraHtml(html, item.url, `Practice:${item.category}`, title);
    if (qs.length > 0) {
      pageStats.acadLeavesWithQ++;
      allMcqs.push(...qs);
      const catDir = path.join(ACAD_DIR, safeFilename(item.category, 40));
      fs.mkdirSync(catDir, { recursive: true });
      const leafSlug = decodeURIComponent(path.basename(new URL(item.url).pathname));
      fs.writeFileSync(path.join(catDir, `${String(i + 1).padStart(4, '0')}_${safeFilename(leafSlug, 55)}.json`), JSON.stringify({
        title, category: item.category, url: item.url, count: qs.length, questions: qs,
      }, null, 2));
    }
    if ((i + 1) % 100 === 0) {
      console.log(`    Academic practice: ${i + 1}/${acadTargets.length} -> ${allMcqs.length} total MCQs`);
    }
  });

  // 4C. Sample/crawl Board Question pages (HSC/SSC)
  const boardTargets = boardPages.slice(0, 120);
  await runPool(boardTargets, 10, async (url, i) => {
    const r = await fetchWithRetry(url);
    pageStats.boardCrawled++;
    if (r.status !== 200) return;
    const html = r.buf.toString('utf8');
    const titleM = html.match(/<title>([\s\S]*?)<\/title>/i);
    const title = decodeHtml(titleM ? titleM[1] : url).replace(/\s*\|\s*Avijatra.*$/i, '').trim();
    const qs = extractQuestionsFromAvijatraHtml(html, url, 'BoardQuestions', title);
    if (qs.length > 0) {
      pageStats.boardWithQ++;
      allMcqs.push(...qs);
      const slug = new URL(url).pathname.split('/').filter(Boolean).slice(1).join('_');
      fs.writeFileSync(path.join(BOARD_DIR, `${safeFilename(slug, 65)}.json`), JSON.stringify({
        title, url, count: qs.length, questions: qs,
      }, null, 2));
    }
  });

  // Deduplicate combined MCQs
  const seen = new Set();
  const deduped = [];
  let withAnswer = 0, withOptions = 0;
  for (const m of allMcqs) {
    const key = m.question.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(m);
      if (m.correct_answer) withAnswer++;
      if (m.options && m.options.length >= 2) withOptions++;
    }
  }

  fs.writeFileSync(path.join(OUT_DIR, 'avijatra_all_mcqs_combined.json'), JSON.stringify(deduped, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'avijatra_sitemap_index.json'), JSON.stringify({
    total_sitemap_urls: locs.length,
    job_hubs: jobHubs.length,
    job_leaves_discovered: jobLeafList.length,
    academic_subject_hubs: academicSubjectPages.length,
    academic_chapters_discovered: acadAll.length,
    board_pages_total: boardPages.length,
  }, null, 2));

  const manifest = {
    source: 'avijatra.com',
    started_at: started,
    completed_at: new Date().toISOString(),
    output_dir: 'downloads/11_Site_Deep_Downloads/avijatra_com',
    login_bypass_used: false,
    summary: {
      sitemap_urls: locs.length,
      job_leaves_discovered: jobLeafList.length,
      academic_chapters_discovered: acadAll.length,
      ...pageStats,
      mcqs_raw: allMcqs.length,
      mcqs_unique: deduped.length,
      mcqs_with_answer: withAnswer,
      mcqs_with_options: withOptions,
      notes: 'Extracted purely from public SSR HTML and Schema.org QAPage JSON-LD across Job Question Bank past papers, chapter pages, Academic Practice chapters, and Board Questions.',
    },
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log('\n=== AVIJATRA.COM COMPLETE ===');
  console.log(JSON.stringify(manifest.summary, null, 2));
})();
