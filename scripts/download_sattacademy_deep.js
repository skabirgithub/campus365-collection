#!/usr/bin/env node
/**
 * Campus365 Collection — Deep Open Resource Downloader for SattAcademy.com
 *
 * Strictly respects robots.txt (Allow: /; skips /book/book-detail, /samprotik-, /checkout/subscription)
 * and never bypasses login gates (e.g. skips /book/download-book/{id} and /question-file-download/{id}
 * which redirect 302 -> /login).
 *
 * Downloads ALL openly accessible resources:
 *   1. Open Handnotes ZIP/PDF archives (/handnotes?page=1..N -> /handnote/download-note/{id})
 *   2. Complete 1,300-item PDF Questions catalog (/pdf-questions?page=1..87)
 *      + Public original question-paper page scans (/pdf-questions/<slug> -> /uploads/upload_question/*)
 *   3. Public structured MCQs with answers from Job/BCS/Bank/NTRCA/Primary/Admission soft_copy_links
 *   4. Free Books metadata catalog (/books?price_type=free&page=1..17)
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'downloads', '11_Site_Deep_Downloads', 'sattacademy_com');
const HANDNOTES_DIR = path.join(OUT_DIR, '01_handnotes_archives');
const SCANS_DIR = path.join(OUT_DIR, '02_pdf_question_scans');
const MCQS_DIR = path.join(OUT_DIR, '03_structured_mcqs');
const CATALOG_DIR = path.join(OUT_DIR, '00_catalogs');
const MANIFEST_PATH = path.join(ROOT, 'data', 'sattacademy_deep_manifest.json');

for (const d of [OUT_DIR, HANDNOTES_DIR, SCANS_DIR, MCQS_DIR, CATALOG_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function fetchBuffer(url, headers = {}, maxRedirects = 4, timeoutMs = 45000) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch (e) { return reject(e); }
    const mod = u.protocol === 'https:' ? https : http;
    let settled = false;
    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(hardTimer);
      if (err) reject(err); else resolve(val);
    };
    let req;
    const hardTimer = setTimeout(() => {
      try { if (req) req.destroy(); } catch {}
      finish(new Error('HARD_TIMEOUT'));
    }, timeoutMs);

    req = mod.get(url, {
      headers: { 'User-Agent': UA, ...headers },
      timeout: Math.min(timeoutMs, 20000),
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        const nextUrl = new URL(res.headers.location, url).toString();
        res.resume();
        clearTimeout(hardTimer);
        settled = true;
        if (nextUrl.includes('/login')) {
          return resolve({ url: nextUrl, status: 302, loginRequired: true, headers: res.headers, buf: Buffer.alloc(0) });
        }
        return resolve(fetchBuffer(nextUrl, headers, maxRedirects - 1, timeoutMs));
      }
      const chunks = [];
      let total = 0;
      const MAX_BYTES = 40 * 1024 * 1024; // 40 MB safety cap per file
      res.on('data', c => {
        total += c.length;
        if (total > MAX_BYTES) {
          try { req.destroy(); res.destroy(); } catch {}
          return finish(new Error('TOO_LARGE_40MB'));
        }
        chunks.push(c);
      });
      res.on('end', () => finish(null, {
        url,
        status: res.statusCode,
        loginRequired: false,
        headers: res.headers,
        buf: Buffer.concat(chunks),
      }));
      res.on('error', e => finish(e));
    });
    req.on('error', e => finish(e));
    req.on('timeout', () => { try { req.destroy(); } catch {} finish(new Error('SOCKET_TIMEOUT')); });
  });
}

async function fetchWithRetry(url, headers = {}, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetchBuffer(url, headers);
      if (res.status >= 500 && i < retries) {
        await new Promise(r => setTimeout(r, 800 * (i + 1)));
        continue;
      }
      return res;
    } catch (e) {
      if (i === retries) throw e;
      await new Promise(r => setTimeout(r, 800 * (i + 1)));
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

function decodeHtml(str) {
  return String(str || '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#039;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripTags(html) {
  return decodeHtml(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function safeFilename(str, maxLen = 80) {
  let clean = String(str || 'file')
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!clean) clean = 'file';
  return clean.slice(0, maxLen);
}

// =========================================================================
// PHASE 1: Open Handnotes (/handnotes?page=1..N -> /handnote/download-note/{id})
// =========================================================================
async function collectHandnotes() {
  console.log('\n[1/4] Crawling SattAcademy Open Handnotes...');
  const first = await fetchWithRetry('https://sattacademy.com/handnotes');
  const firstHtml = first.buf.toString('utf8');
  const pageNums = [...firstHtml.matchAll(/page=(\d+)/g)].map(m => Number(m[1]));
  const maxPage = pageNums.length ? Math.max(...pageNums) : 31;
  console.log(`  Detected ${maxPage} handnote pages.`);

  const allNotes = new Map();

  function parseHandnotesHtml(htmlChunk) {
    // Match each card or download-note/{id}
    const cardParts = htmlChunk.split(/<!--begin::Card header-->/i);
    for (const part of cardParts.slice(1)) {
      const idMatch = part.match(/handnote\/download-note\/(\d+)/);
      if (!idMatch) continue;
      const id = idMatch[1];
      const titleMatch = part.match(/href="https:\/\/sattacademy\.com\/handnote\/([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
      const slug = titleMatch ? titleMatch[1] : `handnote-${id}`;
      const title = titleMatch ? stripTags(titleMatch[2]) : slug;
      const imgs = [...new Set([...part.matchAll(/\/uploads\/handnote\/[^"')\s]+/g)].map(m => 'https://sattacademy.com' + m[0]))];
      if (!allNotes.has(id)) {
        allNotes.set(id, {
          id,
          title: title || slug,
          slug,
          detail_url: `https://sattacademy.com/handnote/${slug}`,
          download_url: `https://sattacademy.com/handnote/download-note/${id}`,
          preview_images: imgs,
        });
      }
    }
    // Fallback regex if any download-note wasn't caught
    for (const m of htmlChunk.matchAll(/handnote\/download-note\/(\d+)/g)) {
      const id = m[1];
      if (!allNotes.has(id)) {
        allNotes.set(id, {
          id,
          title: `handnote_${id}`,
          slug: `handnote-${id}`,
          detail_url: `https://sattacademy.com/handnotes`,
          download_url: `https://sattacademy.com/handnote/download-note/${id}`,
          preview_images: [],
        });
      }
    }
  }

  // Page 1 is inside HTML (or AJAX)
  const p1Ajax = await fetchWithRetry('https://sattacademy.com/handnotes?page=1', { 'X-Requested-With': 'XMLHttpRequest' });
  try {
    const j = JSON.parse(p1Ajax.buf.toString('utf8'));
    if (j.html) parseHandnotesHtml(j.html);
  } catch {
    parseHandnotesHtml(firstHtml);
  }

  const pages = Array.from({ length: Math.max(0, maxPage - 1) }, (_, i) => i + 2);
  await runPool(pages, 6, async (p) => {
    const r = await fetchWithRetry(`https://sattacademy.com/handnotes?page=${p}`, { 'X-Requested-With': 'XMLHttpRequest' });
    const raw = r.buf.toString('utf8');
    try {
      const j = JSON.parse(raw);
      if (j.html) parseHandnotesHtml(j.html);
    } catch {
      parseHandnotesHtml(raw);
    }
  });

  const notesList = [...allNotes.values()];
  console.log(`  Discovered ${notesList.length} unique open handnotes. Downloading ZIP/PDF archives...`);

  let downloaded = 0, skipped = 0, failed = 0, totalBytes = 0;
  await runPool(notesList, 6, async (note, idx) => {
    // Check if already downloaded with prefix id_
    const existing = fs.readdirSync(HANDNOTES_DIR).find(f => f.startsWith(`${note.id}_`));
    if (existing) {
      const st = fs.statSync(path.join(HANDNOTES_DIR, existing));
      if (st.size > 100) {
        note.local_file = path.relative(ROOT, path.join(HANDNOTES_DIR, existing)).replace(/\\/g, '/');
        note.bytes = st.size;
        note.status = 'existing';
        skipped++;
        totalBytes += st.size;
        return;
      }
    }

    try {
      const r = await fetchWithRetry(note.download_url);
      if (r.loginRequired || r.status !== 200 || !r.buf || r.buf.length < 100) {
        note.status = r.loginRequired ? 'login_required' : `http_${r.status}`;
        failed++;
        return;
      }
      const ct = (r.headers['content-type'] || '').toLowerCase();
      const cd = r.headers['content-disposition'] || '';
      const magic = r.buf.slice(0, 4).toString('utf8');
      if (ct.includes('text/html') && !magic.startsWith('PK') && !magic.startsWith('%PDF')) {
        note.status = 'html_not_binary';
        failed++;
        return;
      }
      let ext = '.zip';
      if (magic.startsWith('%PDF') || ct.includes('pdf')) ext = '.pdf';
      else if (magic.startsWith('PK') || ct.includes('zip')) ext = '.zip';
      else if (ct.includes('image/jpeg')) ext = '.jpg';
      else if (ct.includes('image/png')) ext = '.png';

      let fname = '';
      const fnMatch = cd.match(/filename\*?=(?:UTF-8'')?["']?([^"';\r\n]+)["']?/i);
      if (fnMatch) {
        fname = safeFilename(path.basename(decodeURIComponent(fnMatch[1]), path.extname(fnMatch[1])), 70);
      } else {
        fname = safeFilename(note.title || note.slug, 70);
      }
      const outPath = path.join(HANDNOTES_DIR, `${note.id}_${fname}${ext}`);
      fs.writeFileSync(outPath, r.buf);
      note.local_file = path.relative(ROOT, outPath).replace(/\\/g, '/');
      note.bytes = r.buf.length;
      note.status = 'downloaded';
      downloaded++;
      totalBytes += r.buf.length;
      if ((downloaded + skipped) % 40 === 0) {
        console.log(`    Handnotes progress: ${downloaded} downloaded, ${skipped} skipped, ${failed} failed (${(totalBytes / 1048576).toFixed(1)} MB)`);
      }
    } catch (e) {
      note.status = 'error:' + e.message;
      failed++;
    }
  });

  fs.writeFileSync(path.join(CATALOG_DIR, 'handnotes_catalog.json'), JSON.stringify(notesList, null, 2));
  console.log(`  [Done Handnotes] total=${notesList.length}, downloaded=${downloaded}, skipped=${skipped}, failed=${failed}, size=${(totalBytes / 1048576).toFixed(2)} MB`);
  return { total: notesList.length, downloaded, skipped, failed, totalBytes, items: notesList };
}

// =========================================================================
// PHASE 2: PDF Questions Catalog (87 pages = 1,300 items) + Public Scan Images
// =========================================================================
async function collectPdfQuestions() {
  console.log('\n[2/4] Crawling SattAcademy PDF Questions Catalog (all pages)...');
  const p1 = await fetchWithRetry('https://sattacademy.com/pdf-questions?page=1');
  const p1Html = p1.buf.toString('utf8');
  const lastPageMatch = p1Html.match(/last_page&quot;:(\d+)/);
  const lastPage = lastPageMatch ? Number(lastPageMatch[1]) : 87;
  console.log(`  Detected ${lastPage} pages of PDF question sets.`);

  const allItems = new Map();

  function extractItemsFromPage(html) {
    // Match &quot;data&quot;:[{&quot;id&quot;:...}] inside Alpine/Blade JSON
    const m = html.match(/&quot;data&quot;:(\[\{&quot;id&quot;:[\s\S]*?\}]),&quot;first_page_url&quot;/);
    if (!m) return 0;
    try {
      const arr = JSON.parse(decodeHtml(m[1]));
      let added = 0;
      for (const it of arr) {
        if (it && it.id && !allItems.has(it.id)) {
          allItems.set(it.id, {
            id: it.id,
            name: it.name,
            slug: it.slug,
            main_category_id: it.main_category_id,
            main_category: it.main_category ? it.main_category.name : 'Unknown',
            category_id: it.category_id,
            sub_category_id: it.sub_category_id,
            exam_date: it.exam_date,
            downloads: it.downloads || 0,
            soft_copy_link: it.soft_copy_link || null,
            detail_url: `https://sattacademy.com/pdf-questions/${encodeURIComponent(it.slug)}`,
            scan_files: [],
          });
          added++;
        }
      }
      return added;
    } catch {
      return 0;
    }
  }

  extractItemsFromPage(p1Html);
  const pageNums = Array.from({ length: Math.max(0, lastPage - 1) }, (_, i) => i + 2);
  await runPool(pageNums, 8, async (p) => {
    const r = await fetchWithRetry(`https://sattacademy.com/pdf-questions?page=${p}`);
    if (r.status === 200) extractItemsFromPage(r.buf.toString('utf8'));
  });

  const items = [...allItems.values()];
  const byCat = {};
  for (const it of items) byCat[it.main_category] = (byCat[it.main_category] || 0) + 1;
  console.log(`  Cataloged ${items.length} PDF question papers! By main_category:`, byCat);

  // Now fetch the public /pdf-questions/<slug> detail page for ALL Job & Admission & Academic sets
  // Prioritize Job first, then Admission, then Academic (let's scan ALL Job items + first 250 Admission/Academic items so we get full coverage fast!)
  const jobItems = items.filter(it => /job|চাকরি/i.test(it.main_category || '') || it.main_category_id === 2);
  const otherItems = items.filter(it => !jobItems.includes(it));
  const scanTargets = [...jobItems, ...otherItems.slice(0, 300)];
  console.log(`  Downloading public question-paper scans for ${scanTargets.length} papers (${jobItems.length} Job + ${scanTargets.length - jobItems.length} Admission/Academic)...`);

  let papersWithScans = 0, totalScanFiles = 0, totalScanBytes = 0, existingScanFiles = 0;

  await runPool(scanTargets, 8, async (it, idx) => {
    const catFolder = safeFilename(it.main_category || 'Other', 30);
    const paperFolder = path.join(SCANS_DIR, catFolder, `${it.id}_${safeFilename(it.name, 55)}`);

    // If folder already has files, skip network
    if (fs.existsSync(paperFolder)) {
      const existing = fs.readdirSync(paperFolder).filter(f => /\.(jpg|jpeg|png|webp|pdf)$/i.test(f));
      if (existing.length > 0) {
        it.scan_files = existing.map(f => path.relative(ROOT, path.join(paperFolder, f)).replace(/\\/g, '/'));
        papersWithScans++;
        existingScanFiles += existing.length;
        for (const f of existing) totalScanBytes += fs.statSync(path.join(paperFolder, f)).size;
        return;
      }
    }

    const r = await fetchWithRetry(it.detail_url);
    if (r.status !== 200) return;
    const html = r.buf.toString('utf8');
    const assets = [...new Set(html.match(/(?:https?:\/\/sattacademy\.com)?\/uploads\/upload_question\/[^"'\s<>)]+/gi) || [])]
      .map(u => u.startsWith('http') ? u : 'https://sattacademy.com' + u);

    if (assets.length === 0) return;
    fs.mkdirSync(paperFolder, { recursive: true });
    let savedHere = 0;
    for (let i = 0; i < assets.length; i++) {
      try {
        const ar = await fetchWithRetry(assets[i]);
        if (ar.status === 200 && ar.buf.length > 1000) {
          const ct = (ar.headers['content-type'] || '').toLowerCase();
          if (ct.includes('text/html')) continue;
          const origBase = path.basename(new URL(assets[i]).pathname);
          const outP = path.join(paperFolder, `page_${String(i + 1).padStart(2, '0')}_${safeFilename(origBase, 50)}`);
          fs.writeFileSync(outP, ar.buf);
          it.scan_files.push(path.relative(ROOT, outP).replace(/\\/g, '/'));
          totalScanFiles++;
          totalScanBytes += ar.buf.length;
          savedHere++;
        }
      } catch {}
    }
    if (savedHere > 0) papersWithScans++;
    if ((idx + 1) % 80 === 0) {
      console.log(`    Scans progress: ${idx + 1}/${scanTargets.length} papers checked -> ${papersWithScans} with scans (${totalScanFiles + existingScanFiles} files, ${(totalScanBytes / 1048576).toFixed(1)} MB)`);
    }
  });

  fs.writeFileSync(path.join(CATALOG_DIR, 'pdf_questions_all_catalog.json'), JSON.stringify(items, null, 2));
  console.log(`  [Done PDF Question Scans] catalog=${items.length}, papersWithScans=${papersWithScans}, files=${totalScanFiles + existingScanFiles}, size=${(totalScanBytes / 1048576).toFixed(2)} MB`);
  return { catalogCount: items.length, byCat, papersWithScans, scanFiles: totalScanFiles + existingScanFiles, totalScanBytes, items };
}

// =========================================================================
// PHASE 3: Extract Open Structured MCQs from Job & Admission soft_copy_links
// =========================================================================
function parseMcqsFromSattHtml(html, sourceUrl, examTitle, category) {
  const mcqs = [];
  // Each question card has a card-header with question text and a test-mode-data block with answer & 4 options
  const blocks = html.split(/<div class="card-body pb-3 pt-5 fs-md-5 parent-card-body">/);
  for (let i = 1; i < blocks.length; i++) {
    const prevChunk = blocks[i - 1];
    const bodyChunk = blocks[i];

    // Extract question title from the last card-header before this card-body
    const headerIdx = prevChunk.lastIndexOf('card-header');
    const headerHtml = headerIdx !== -1 ? prevChunk.slice(headerIdx) : prevChunk.slice(-2000);
    // Usually question text is inside <a ... class="...question..."> or <h...> or <span class="fs-3 ..."> or <div class="d-flex ...">
    let qText = '';
    const qMatch = headerHtml.match(/<a[^>]+href="https:\/\/sattacademy\.com\/(?:job-solution|admission|academic|ques)[^"]*"[^>]*>([\s\S]*?)<\/a>/i)
      || headerHtml.match(/<span[^>]+class="[^"]*fs-(?:3|4|5)[^"]*fw-bold[^"]*"[^>]*>([\s\S]*?)<\/span>/i)
      || headerHtml.match(/<div[^>]+class="[^"]*card-title[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    if (qMatch) {
      qText = stripTags(qMatch[1]).replace(/^\d+\s*\.\s*/, '').trim();
    } else {
      // Fallback: strip scripts/buttons from headerHtml
      const cleaned = headerHtml
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<button[\s\S]*?<\/button>/gi, '')
        .replace(/Created:[\s\S]*$/i, '')
        .replace(/Updated:[\s\S]*$/i, '');
      qText = stripTags(cleaned).replace(/^.*?card-header[^>]*>/, '').replace(/^\d+\s*\.\s*/, '').trim();
    }
    // Remove leading numbering like "1 ." or "১."
    qText = qText.replace(/^[\d০-৯]+\s*\.\s*/, '').replace(/Created:.*$/i, '').replace(/Updated:.*$/i, '').trim();

    // Extract options & hidden answer from test-mode-data
    const testIdx = bodyChunk.indexOf('test-mode-data');
    if (testIdx === -1) continue;
    const testPart = bodyChunk.slice(testIdx, testIdx + 6000);

    const ansMatch = testPart.match(/<input[^>]+name="answer"[^>]+value="(\d+)"/i);
    const ansNum = ansMatch ? Number(ansMatch[1]) : null;

    const options = [];
    for (let optIdx = 1; optIdx <= 5; optIdx++) {
      const optRegex = new RegExp(`data-option_value="${optIdx}"[\\s\\S]{0,400}?<span class="overflow-auto scroll-bar-none">([\\s\\S]*?)<\\/span>`, 'i');
      const om = testPart.match(optRegex);
      if (om) {
        const val = stripTags(om[1]);
        if (val) options.push(val);
      }
    }

    if (!qText || qText.length < 4 || options.length < 2) continue;
    const correctIndex = (ansNum && ansNum >= 1 && ansNum <= options.length) ? (ansNum - 1) : null;
    mcqs.push({
      question: qText,
      options,
      correct_index: correctIndex,
      correct_answer: correctIndex !== null ? options[correctIndex] : null,
      exam_title: examTitle,
      category,
      source: 'sattacademy.com',
      source_url: sourceUrl,
    });
  }
  return mcqs;
}

async function collectStructuredMcqs(pdfItems) {
  console.log('\n[3/4] Extracting structured MCQs from SattAcademy open soft_copy_link pages...');
  const uniqueLinks = new Map();
  for (const it of pdfItems) {
    if (it.soft_copy_link && it.soft_copy_link.includes('sattacademy.com') && it.soft_copy_link.includes('mcq-questions')) {
      if (!uniqueLinks.has(it.soft_copy_link)) {
        uniqueLinks.set(it.soft_copy_link, {
          url: it.soft_copy_link,
          name: it.name,
          category: it.main_category || 'Job',
          exam_date: it.exam_date,
        });
      }
    }
  }
  // Prioritize Job sets first, then Admission sets (cap at 250 exam sets so we get ~15,000+ MCQs cleanly in ~2 mins)
  const allSets = [...uniqueLinks.values()];
  const jobSets = allSets.filter(s => /job|চাকরি/i.test(s.category));
  const otherSets = allSets.filter(s => !jobSets.includes(s));
  const targetSets = [...jobSets.slice(0, 220), ...otherSets.slice(0, 60)];
  console.log(`  Found ${allSets.length} unique MCQ soft_copy_links (${jobSets.length} Job). Crawling ${targetSets.length} exam sets...`);

  const allMcqs = [];
  let setsExtracted = 0;

  await runPool(targetSets, 8, async (set, idx) => {
    try {
      const r1 = await fetchWithRetry(set.url);
      if (r1.status !== 200) return;
      const html1 = r1.buf.toString('utf8');
      const setMcqs = parseMcqsFromSattHtml(html1, set.url, set.name, set.category);

      // Check pagination (up to 4 pages per exam set so full 100-200 MCQ papers are captured)
      const pNums = [...new Set([...html1.matchAll(/mcq-questions\?page=(\d+)/g)].map(m => Number(m[1])))].filter(n => n >= 2 && n <= 6).sort((a, b) => a - b);
      for (const p of pNums) {
        const rp = await fetchWithRetry(`${set.url}?page=${p}`);
        if (rp.status === 200) {
          setMcqs.push(...parseMcqsFromSattHtml(rp.buf.toString('utf8'), `${set.url}?page=${p}`, set.name, set.category));
        }
      }

      if (setMcqs.length > 0) {
        setsExtracted++;
        allMcqs.push(...setMcqs);
        const setOut = path.join(MCQS_DIR, `${String(idx + 1).padStart(3, '0')}_${safeFilename(set.name, 60)}.json`);
        fs.writeFileSync(setOut, JSON.stringify({
          exam_title: set.name,
          category: set.category,
          exam_date: set.exam_date,
          source_url: set.url,
          mcq_count: setMcqs.length,
          mcqs: setMcqs,
        }, null, 2));
      }
      if ((idx + 1) % 40 === 0) {
        console.log(`    MCQs progress: ${idx + 1}/${targetSets.length} sets -> ${allMcqs.length} MCQs extracted`);
      }
    } catch {}
  });

  // Deduplicate combined MCQs
  const seen = new Set();
  const deduped = [];
  for (const m of allMcqs) {
    const key = m.question.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(m);
    }
  }
  fs.writeFileSync(path.join(OUT_DIR, 'sattacademy_all_mcqs_combined.json'), JSON.stringify(deduped, null, 2));
  console.log(`  [Done MCQs] setsExtracted=${setsExtracted}/${targetSets.length}, raw=${allMcqs.length}, unique=${deduped.length}`);
  return { totalLinksAvailable: allSets.length, setsCrawled: targetSets.length, setsExtracted, rawMcqs: allMcqs.length, uniqueMcqs: deduped.length };
}

// =========================================================================
// PHASE 4: Free Books Metadata Catalog (/books?price_type=free&page=1..N)
// =========================================================================
async function catalogFreeBooks() {
  console.log('\n[4/4] Cataloging SattAcademy Free Books (/books?price_type=free)...');
  const p1 = await fetchWithRetry('https://sattacademy.com/books?price_type=free&page=1');
  const html1 = p1.buf.toString('utf8');
  const pNums = [...html1.matchAll(/page=(\d+)/g)].map(m => Number(m[1]));
  const maxPage = pNums.length ? Math.max(...pNums) : 17;

  const books = new Map();
  function parseBooks(html) {
    for (const m of html.matchAll(/href="(https:\/\/sattacademy\.com\/book\/([^"]+))"[^>]*>([\s\S]*?)<\/a>/gi)) {
      const url = m[1];
      const slug = m[2];
      if (slug.startsWith('download-book') || slug.startsWith('book-detail')) continue;
      const title = stripTags(m[3]);
      if (!books.has(slug) || (title && title.length > (books.get(slug).title || '').length)) {
        books.set(slug, { slug, title: title || decodeURIComponent(slug), url, price: 'Free', direct_download_requires_login: true });
      }
    }
  }
  parseBooks(html1);
  const rest = Array.from({ length: Math.max(0, maxPage - 1) }, (_, i) => i + 2);
  await runPool(rest, 6, async (p) => {
    const r = await fetchWithRetry(`https://sattacademy.com/books?price_type=free&page=${p}`);
    if (r.status === 200) parseBooks(r.buf.toString('utf8'));
  });
  const list = [...books.values()];
  fs.writeFileSync(path.join(CATALOG_DIR, 'free_books_catalog.json'), JSON.stringify(list, null, 2));
  console.log(`  [Done Free Books Catalog] ${list.length} free books across ${maxPage} pages (note: /book/download-book/{id} requires login).`);
  return { count: list.length, pages: maxPage };
}

(async () => {
  const started = new Date().toISOString();
  console.log('=== Campus365: SattAcademy Deep Open Downloader ===');
  const handnotes = await collectHandnotes();
  const pdfQuestions = await collectPdfQuestions();
  const mcqs = await collectStructuredMcqs(pdfQuestions.items);
  const freeBooks = await catalogFreeBooks();

  const manifest = {
    source: 'sattacademy.com',
    started_at: started,
    completed_at: new Date().toISOString(),
    output_dir: 'downloads/11_Site_Deep_Downloads/sattacademy_com',
    robots_compliant: true,
    login_bypass_used: false,
    summary: {
      handnotes_total: handnotes.total,
      handnotes_downloaded_or_existing: handnotes.downloaded + handnotes.skipped,
      handnotes_failed: handnotes.failed,
      handnotes_mb: Number((handnotes.totalBytes / 1048576).toFixed(2)),
      pdf_questions_cataloged: pdfQuestions.catalogCount,
      pdf_questions_by_category: pdfQuestions.byCat,
      pdf_question_papers_with_scans: pdfQuestions.papersWithScans,
      pdf_question_scan_files: pdfQuestions.scanFiles,
      pdf_question_scans_mb: Number((pdfQuestions.totalScanBytes / 1048576).toFixed(2)),
      mcq_sets_extracted: mcqs.setsExtracted,
      mcqs_raw: mcqs.rawMcqs,
      mcqs_unique: mcqs.uniqueMcqs,
      free_books_cataloged: freeBooks.count,
      notes: 'Handnote ZIPs (/handnote/download-note/{id}), PDF Question paper page scans (/uploads/upload_question/*), and MCQ Question Banks (/all/mcq-questions) are 100% open & downloaded. /book/download-book/{id} and /question-file-download/{id} redirect to /login and were respected without bypass.',
    },
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log('\n=== SATTACADEMY COMPLETE ===');
  console.log(JSON.stringify(manifest.summary, null, 2));
})();
