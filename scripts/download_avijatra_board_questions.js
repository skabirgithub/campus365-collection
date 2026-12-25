#!/usr/bin/env node
/**
 * Campus365 Collection — Avijatra.com Full Board Questions (HSC / SSC / JSC) Deep Crawler
 *
 * Follows the 2-level hierarchy:
 *   Level 1 (Hub):  /board-questions/<level>/<board-year>  (435 hubs from sitemap.xml)
 *   Level 2 (Leaf): /board-questions/<level>/<board-year>/<mcq|cq>-<subject-slug>?subject=...
 *
 * Extracts from public SSR HTML DOM + Schema.org QAPage JSON-LD:
 *   - Every MCQ question (with LaTeX formulas, all 4 options, exact green-highlighted correct answer
 *     from DOM + JSON-LD fallback, and attached Cloudinary diagram image URLs)
 *   - Every CQ (Creative Written / সৃজনশীল) question (stem + ক/খ/গ/ঘ sub-questions + diagram image URLs)
 *
 * Saves into a clean folder hierarchy:
 *   downloads/11_Site_Deep_Downloads/avijatra_com/03_board_questions/<LEVEL>/<BOARD_YEAR>/<MCQ|CQ>/<Subject>.json
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const AVI_DIR = path.join(ROOT, 'downloads', '11_Site_Deep_Downloads', 'avijatra_com');
const BOARD_ROOT = path.join(AVI_DIR, '03_board_questions');
const MANIFEST_PATH = path.join(ROOT, 'data', 'avijatra_board_manifest.json');

fs.mkdirSync(BOARD_ROOT, { recursive: true });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function fetchBuffer(url, maxRedirects = 4, timeoutMs = 25000) {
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
      headers: { 'User-Agent': UA },
      timeout: Math.min(timeoutMs, 15000),
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        const nextUrl = new URL(res.headers.location, url).toString();
        res.resume();
        clearTimeout(hardTimer);
        settled = true;
        return resolve(fetchBuffer(nextUrl, maxRedirects - 1, timeoutMs));
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => finish(null, { url, status: res.statusCode, headers: res.headers, buf: Buffer.concat(chunks) }));
      res.on('error', e => finish(e));
    });
    req.on('error', e => finish(e));
    req.on('timeout', () => { try { req.destroy(); } catch {} finish(new Error('SOCKET_TIMEOUT')); });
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
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripTagsKeepNewlines(html) {
  return decodeHtml(
    String(html || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|div|li|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function safeFilename(str, maxLen = 80) {
  let clean = String(str || 'subject')
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!clean) clean = 'subject';
  return clean.slice(0, maxLen);
}

const BOARD_NAMES = {
  db: 'Dhaka Board',
  rb: 'Rajshahi Board',
  cb: 'Cumilla Board',
  chb: 'Chattogram Board',
  ctg: 'Chattogram Board',
  jb: 'Jashore Board',
  bb: 'Barishal Board',
  sb: 'Sylhet Board',
  dinb: 'Dinajpur Board',
  mb: 'Mymensingh Board',
  ab: 'All Board',
  madb: 'Madrasah Board',
  tecb: 'Technical Board',
};

function parseBoardCode(boardYearSlug) {
  const m = String(boardYearSlug || '').toLowerCase().match(/^([a-z]+)-(.+)$/);
  if (!m) return { boardCode: boardYearSlug, boardName: boardYearSlug, year: '' };
  const code = m[1];
  const yr = m[2];
  return {
    boardCode: code.toUpperCase(),
    boardName: BOARD_NAMES[code] || code.toUpperCase() + ' Board',
    year: yr,
  };
}

function extractSubjectLinksFromHub(html, level, boardYear) {
  const prefix = `/board-questions/${level}/${boardYear}/`;
  const links = new Set();

  // From rendered HTML href="..."
  for (const m of html.matchAll(/href="(\/board-questions\/[^"]+)"/g)) {
    const h = decodeHtml(m[1]);
    if (h.toLowerCase().startsWith(prefix.toLowerCase())) links.add(h);
  }
  // From Next.js RSC __next_f payload
  for (const p of html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)) {
    try {
      const dec = JSON.parse('"' + p[1] + '"');
      for (const m of dec.matchAll(/"href":"(\/board-questions\/[^"]+)"/g)) {
        const h = m[1];
        if (h.toLowerCase().startsWith(prefix.toLowerCase())) links.add(h);
      }
    } catch {}
  }

  return [...links].map(rel => {
    const fullUrl = new URL(encodeURI(rel).replace(/%25/g, '%'), 'https://www.avijatra.com').toString();
    // Wait: rel may already contain %20/%E0%A6 in query string while path has UTF-8 Bengali!
    // Build URL safely without double-encoding query string
    const qIdx = rel.indexOf('?');
    const pathPart = qIdx !== -1 ? rel.slice(0, qIdx) : rel;
    const queryPart = qIdx !== -1 ? rel.slice(qIdx) : '';
    const safePath = pathPart.split('/').map(seg => {
      try { return encodeURIComponent(decodeURIComponent(seg)); } catch { return encodeURIComponent(seg); }
    }).join('/');
    const cleanUrl = `https://www.avijatra.com${safePath}${queryPart}`;
    const uObj = new URL(cleanUrl);
    const leafSeg = decodeURIComponent(path.basename(uObj.pathname));
    const qType = leafSeg.toLowerCase().startsWith('cq-') ? 'CQ' : 'MCQ';
    const subjectParam = uObj.searchParams.get('subject') || leafSeg.replace(/^(?:mcq|cq)-/i, '').replace(/---/g, ' - ').replace(/-/g, ' ');
    return {
      url: cleanUrl,
      level: level.toUpperCase(),
      board_year: boardYear,
      question_type: qType,
      subject: subjectParam.trim(),
      leaf_slug: leafSeg,
    };
  });
}

function parseBoardLeafHtml(html, meta) {
  // 1. Extract Schema.org QAPage JSON-LD answers as cross-check / fallback
  const ldAnswers = new Map();
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const obj = JSON.parse(m[1]);
      if (Array.isArray(obj.mainEntity)) {
        for (const e of obj.mainEntity) {
          if (e && e['@type'] === 'Question' && e.name) {
            const qNorm = decodeHtml(String(e.name)).replace(/\s+/g, ' ').trim();
            const ans = e.acceptedAnswer && e.acceptedAnswer.text ? decodeHtml(String(e.acceptedAnswer.text)).replace(/\s+/g, ' ').trim() : null;
            if (ans && !ans.includes('লগইন করুন') && !ans.includes('সঠিক উত্তর দেখতে')) {
              ldAnswers.set(qNorm.slice(0, 80).toLowerCase(), ans);
            }
          }
        }
      }
    } catch {}
  }

  // 2. Strip <script> and <style> so we ONLY parse the real rendered SSR DOM cards (no __next_f duplicates!)
  const bodyDom = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');

  const cards = bodyDom.split('Board Exam Question');
  const questions = [];

  for (let i = 1; i < cards.length; i++) {
    // Cut card off before the locked-explanation footer or next major section
    let cardHtml = cards[i];
    const lockIdx = cardHtml.indexOf('সঠিক উত্তর এবং ব্যাখ্যা');
    if (lockIdx !== -1) cardHtml = cardHtml.slice(0, lockIdx);
    const faqIdx = cardHtml.indexOf('সচরাচর জিজ্ঞাসিত');
    if (faqIdx !== -1) cardHtml = cardHtml.slice(0, faqIdx);

    // Extract question number
    const numM = cardHtml.match(/<span[^>]*class="[^"]*text-blue-600[^"]*"[^>]*>(\d+)(?:<!--\s*-->)?\./);
    const qNum = numM ? Number(numM[1]) : i;

    // Extract all diagram/question images inside this card
    const images = [...new Set([...cardHtml.matchAll(/<img[^>]+src="(https?:\/\/[^"]+)"/gi)].map(m => decodeHtml(m[1])))]
      .filter(src => !src.includes('facebook.com') && !src.includes('Avijatra logo'));

    // Split question stem vs options grid (MCQ has <div class="grid grid-cols-1 sm:grid-cols-2)
    let gridIdx = cardHtml.indexOf('<div class="grid grid-cols-1');
    if (gridIdx === -1) {
      const g2 = cardHtml.indexOf('grid-cols-1 sm:grid-cols-2');
      if (g2 !== -1) gridIdx = cardHtml.lastIndexOf('<div', g2);
    }
    const stemHtml = gridIdx !== -1 ? cardHtml.slice(0, gridIdx) : cardHtml;
    const optsHtml = gridIdx !== -1 ? cardHtml.slice(gridIdx) : '';

    // Clean stem text (remove leading number like "2." and strip tags)
    let stemText = stripTagsKeepNewlines(
      stemHtml.replace(/<span[^>]*class="[^"]*text-blue-600[^"]*"[^>]*>[\s\S]*?<\/span>/i, '')
    ).replace(/<[^>]*$/g, '').replace(/^\d+\s*\.\s*/, '').trim();

    if (!stemText && images.length === 0) continue;

    if (meta.question_type === 'MCQ' && optsHtml) {
      // Parse each option card inside optsHtml
      // Each option has: <div class="p-4 rounded-xl ... (bg-emerald-50 if correct!) ..."><div class="w-6 h-6 ...">a</div><span ...>OPTION TEXT</span></div>
      const optBlocks = optsHtml.split(/<div class="p-4 rounded-xl /);
      const options = [];
      let correctIndex = null;
      let correctAnswer = null;

      for (let oi = 1; oi < optBlocks.length; oi++) {
        const ob = optBlocks[oi];
        const isCorrect = ob.includes('bg-emerald-50') || ob.includes('bg-emerald-500') || ob.includes('text-emerald-800');
        // Extract option text after the badge <div class="w-6 h-6 ...">a</div>
        const afterBadge = ob.replace(/^[\s\S]*?<div[^>]*class="[^"]*w-6 h-6[^"]*"[^>]*>[^<]*<\/div>/i, '');
        const optImgs = [...afterBadge.matchAll(/<img[^>]+src="(https?:\/\/[^"]+)"/gi)].map(m => decodeHtml(m[1]));
        let optText = stripTagsKeepNewlines(afterBadge).replace(/\s+/g, ' ').trim();
        if (!optText && optImgs.length > 0) optText = `[Image: ${optImgs[0]}]`;
        if (optText) {
          const idx = options.length;
          options.push(optText);
          if (isCorrect) {
            correctIndex = idx;
            correctAnswer = optText;
          }
        }
      }

      // Fallback to JSON-LD answer if DOM didn't highlight emerald
      if (!correctAnswer) {
        const key80 = stemText.replace(/\s+/g, ' ').slice(0, 80).toLowerCase();
        const ldAns = ldAnswers.get(key80);
        if (ldAns) {
          correctAnswer = ldAns;
          const idx = options.findIndex(o => o.trim().toLowerCase() === ldAns.trim().toLowerCase());
          if (idx !== -1) correctIndex = idx;
        }
      }

      questions.push({
        number: qNum,
        question_type: 'MCQ',
        question: stemText,
        images,
        options,
        correct_index: correctIndex,
        correct_answer: correctAnswer,
        level: meta.level,
        board_code: meta.boardCode,
        board_name: meta.boardName,
        year: meta.year,
        subject: meta.subject,
        exam_title: `${meta.level} ${meta.boardName} ${meta.year} - ${meta.subject} (MCQ)`,
        category: `Board:${meta.level}:${meta.board_year}`,
        source: 'avijatra.com',
        source_url: meta.url,
      });
    } else {
      // CQ (Creative / Written Question)
      questions.push({
        number: qNum,
        question_type: 'CQ',
        question: stemText,
        images,
        level: meta.level,
        board_code: meta.boardCode,
        board_name: meta.boardName,
        year: meta.year,
        subject: meta.subject,
        exam_title: `${meta.level} ${meta.boardName} ${meta.year} - ${meta.subject} (CQ)`,
        category: `Board:${meta.level}:${meta.board_year}`,
        source: 'avijatra.com',
        source_url: meta.url,
      });
    }
  }

  return questions;
}

(async () => {
  const started = new Date().toISOString();
  console.log('=== Campus365: Avijatra Full Board Questions (HSC/SSC/JSC MCQ & CQ) Crawler ===');

  // Clean old flat hub-FAQ stub JSON files at root of 03_board_questions/
  let stubsRemoved = 0;
  for (const f of fs.readdirSync(BOARD_ROOT)) {
    const fp = path.join(BOARD_ROOT, f);
    if (fs.statSync(fp).isFile() && /^(?:hsc|ssc|jsc)_.*\.json$/i.test(f)) {
      fs.unlinkSync(fp);
      stubsRemoved++;
    }
  }
  console.log(`Cleaned ${stubsRemoved} old flat hub-FAQ stub JSON files from 03_board_questions/`);

  // 1. Fetch sitemap & collect all 435 /board-questions/<level>/<board-year> hub URLs
  const sm = await fetchWithRetry('https://www.avijatra.com/sitemap.xml');
  const locs = [...new Set([...sm.buf.toString('utf8').matchAll(/<loc>([^<]+)<\/loc>/gi)].map(m => m[1].trim()))];
  const boardHubs = locs.filter(u => /\/board-questions\/(?:hsc|ssc|jsc)\/[^/?#]+$/i.test(u));
  console.log(`Found ${boardHubs.length} Board-Year hub pages in sitemap.xml`);

  // 2. Crawl ALL 435 hubs to discover every subject's MCQ & CQ leaf URL
  const leafMap = new Map();
  let hubsWithSubjects = 0;
  let hubsChecked = 0;

  await runPool(boardHubs, 12, async (hubUrl) => {
    hubsChecked++;
    try {
      const r = await fetchWithRetry(hubUrl);
      if (r.status !== 200) return;
      const parts = new URL(hubUrl).pathname.split('/').filter(Boolean); // ['board-questions', 'hsc', 'chb-2024']
      const level = parts[1];
      const boardYear = parts[2];
      const subjects = extractSubjectLinksFromHub(r.buf.toString('utf8'), level, boardYear);
      if (subjects.length > 0) {
        hubsWithSubjects++;
        for (const s of subjects) {
          if (!leafMap.has(s.url)) leafMap.set(s.url, s);
        }
      }
      if (hubsChecked % 80 === 0) {
        console.log(`  Hubs scanned: ${hubsChecked}/${boardHubs.length} -> ${hubsWithSubjects} active hubs, ${leafMap.size} subject MCQ/CQ leaves discovered`);
      }
    } catch {}
  });

  const leaves = [...leafMap.values()];
  const mcqLeavesCount = leaves.filter(l => l.question_type === 'MCQ').length;
  const cqLeavesCount = leaves.filter(l => l.question_type === 'CQ').length;
  console.log(`\nDiscovery complete: ${hubsWithSubjects}/${boardHubs.length} hubs had subjects -> ${leaves.length} total leaf papers (${mcqLeavesCount} MCQ + ${cqLeavesCount} CQ)!`);

  // 3. Crawl ALL discovered MCQ & CQ subject leaf pages and save into organized folders!
  const resumeMode = process.argv.includes('--resume');
  const allMcqs = [];
  const allCqs = [];
  const indexRows = [];
  let leavesCrawled = 0, mcqPapersSaved = 0, cqPapersSaved = 0, totalImages = 0;

  console.log(`\nCrawling all ${leaves.length} subject MCQ & CQ leaf pages (concurrency=8, resume=${resumeMode})...`);
  await runPool(leaves, 8, async (leaf) => {
    leavesCrawled++;
    try {
      const bInfo = parseBoardCode(leaf.board_year);
      const folder = path.join(BOARD_ROOT, leaf.level, leaf.board_year, leaf.question_type);
      const fname = `${safeFilename(leaf.subject, 75)}.json`;
      const outPath = path.join(folder, fname);
      if (resumeMode && fs.existsSync(outPath)) {
        const existing = JSON.parse(fs.readFileSync(outPath, 'utf8'));
        const qs = existing.questions || [];
        if (leaf.question_type === 'MCQ') { mcqPapersSaved++; allMcqs.push(...qs); }
        else { cqPapersSaved++; allCqs.push(...qs); }
        return;
      }
      const r = await fetchWithRetry(leaf.url, 3);
      if (r.status !== 200) return;
      const meta = { ...leaf, ...bInfo };
      const qs = parseBoardLeafHtml(r.buf.toString('utf8'), meta);
      if (qs.length === 0) return;

      fs.mkdirSync(folder, { recursive: true });
      const imgCount = qs.reduce((acc, q) => acc + (q.images ? q.images.length : 0), 0);
      totalImages += imgCount;

      const payload = {
        title: `${leaf.level} ${bInfo.boardName} ${bInfo.year} — ${leaf.subject} (${leaf.question_type})`,
        level: leaf.level,
        board_code: bInfo.boardCode,
        board_name: bInfo.boardName,
        board_year_slug: leaf.board_year,
        year: bInfo.year,
        subject: leaf.subject,
        question_type: leaf.question_type,
        source_url: leaf.url,
        question_count: qs.length,
        with_answer_count: qs.filter(q => q.correct_answer).length,
        diagram_images_count: imgCount,
        questions: qs,
      };
      fs.writeFileSync(outPath, JSON.stringify(payload, null, 2));

      if (leaf.question_type === 'MCQ') {
        mcqPapersSaved++;
        allMcqs.push(...qs);
      } else {
        cqPapersSaved++;
        allCqs.push(...qs);
      }
      indexRows.push({
        level: leaf.level,
        board_year: leaf.board_year,
        board_name: bInfo.boardName,
        year: bInfo.year,
        type: leaf.question_type,
        subject: leaf.subject,
        count: qs.length,
        with_ans: payload.with_answer_count,
        images: imgCount,
        rel_path: path.relative(BOARD_ROOT, outPath).replace(/\\/g, '/'),
      });

      if (leavesCrawled % 150 === 0) {
        console.log(`  Leaves crawled: ${leavesCrawled}/${leaves.length} -> ${mcqPapersSaved} MCQ papers (${allMcqs.length} MCQs) + ${cqPapersSaved} CQ papers (${allCqs.length} CQs)`);
      }
    } catch {}
  });

  // Deduplicate combined Board MCQs & CQs
  const dedup = (arr) => {
    const seen = new Set();
    const out = [];
    for (const q of arr) {
      const k = `${q.level}|${q.subject}|${q.question.replace(/\s+/g, ' ').trim().toLowerCase()}`;
      if (!seen.has(k)) {
        seen.add(k);
        out.push(q);
      }
    }
    return out;
  };
  const uniqueMcqs = dedup(allMcqs);
  const uniqueCqs = dedup(allCqs);

  fs.writeFileSync(path.join(BOARD_ROOT, 'avijatra_board_mcqs_all.json'), JSON.stringify(uniqueMcqs, null, 2));
  fs.writeFileSync(path.join(BOARD_ROOT, 'avijatra_board_cqs_all.json'), JSON.stringify(uniqueCqs, null, 2));

  // Build clean Markdown Index
  indexRows.sort((a, b) => a.level.localeCompare(b.level) || a.board_year.localeCompare(b.board_year) || a.type.localeCompare(b.type) || a.subject.localeCompare(b.subject));
  const byLevel = {};
  for (const row of indexRows) {
    if (!byLevel[row.level]) byLevel[row.level] = { mcqPapers: 0, cqPapers: 0, mcqs: 0, cqs: 0 };
    if (row.type === 'MCQ') { byLevel[row.level].mcqPapers++; byLevel[row.level].mcqs += row.count; }
    else { byLevel[row.level].cqPapers++; byLevel[row.level].cqs += row.count; }
  }

  const md = [
    '# Avijatra.com Complete Board Questions Index (HSC / SSC / JSC)',
    '',
    `- **Generated:** ${new Date().toISOString()}`,
    `- **Board-Year Hubs Scanned:** ${boardHubs.length} (${hubsWithSubjects} with subjects)`,
    `- **Total Papers Saved:** ${mcqPapersSaved + cqPapersSaved} (**${mcqPapersSaved} MCQ papers** + **${cqPapersSaved} CQ papers**)`,
    `- **Total MCQs Extracted:** ${allMcqs.length.toLocaleString()} raw / **${uniqueMcqs.length.toLocaleString()} unique** (${uniqueMcqs.filter(q => q.correct_answer).length.toLocaleString()} with verified answers!)`,
    `- **Total CQs Extracted:** ${allCqs.length.toLocaleString()} raw / **${uniqueCqs.length.toLocaleString()} unique**`,
    `- **Attached Diagram Image Links:** ${totalImages.toLocaleString()}`,
    '',
    '## Summary by Education Level',
    '| Level | MCQ Papers | Total MCQs | CQ Papers | Total CQs |',
    '|---|---:|---:|---:|---:|',
    ...Object.entries(byLevel).map(([lvl, s]) => `| **${lvl}** | ${s.mcqPapers} | ${s.mcqs.toLocaleString()} | ${s.cqPapers} | ${s.cqs.toLocaleString()} |`),
    '',
    '## Saved Subject Papers (Organized as `<LEVEL>/<BOARD_YEAR>/<MCQ|CQ>/<Subject>.json`)',
    '| Level | Board-Year | Type | Subject | Qs | With Ans | Diagrams | File |',
    '|---|---|---|---|---:|---:|---:|---|',
    ...indexRows.slice(0, 500).map(r => `| ${r.level} | ${r.board_year} | ${r.type} | ${r.subject.replace(/\|/g, '-')} | ${r.count} | ${r.with_ans} | ${r.images} | \`${r.rel_path}\` |`),
  ];
  if (indexRows.length > 500) md.push('', `_...and ${indexRows.length - 500} more papers saved across HSC/, SSC/, and JSC/ folders (see data/avijatra_board_manifest.json)._`);
  fs.writeFileSync(path.join(BOARD_ROOT, 'BOARD_QUESTIONS_INDEX.md'), md.join('\n'));

  const manifest = {
    source: 'avijatra.com/board-questions',
    started_at: started,
    completed_at: new Date().toISOString(),
    output_dir: 'downloads/11_Site_Deep_Downloads/avijatra_com/03_board_questions',
    summary: {
      board_hubs_total: boardHubs.length,
      board_hubs_with_subjects: hubsWithSubjects,
      subject_leaves_discovered: leaves.length,
      mcq_papers_saved: mcqPapersSaved,
      cq_papers_saved: cqPapersSaved,
      total_papers_saved: mcqPapersSaved + cqPapersSaved,
      mcqs_raw: allMcqs.length,
      mcqs_unique: uniqueMcqs.length,
      mcqs_with_answer: uniqueMcqs.filter(q => q.correct_answer).length,
      cqs_raw: allCqs.length,
      cqs_unique: uniqueCqs.length,
      diagram_images_linked: totalImages,
      by_level: byLevel,
    },
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

  console.log('\n=== AVIJATRA BOARD QUESTIONS COMPLETE ===');
  console.log(JSON.stringify(manifest.summary, null, 2));
})();
