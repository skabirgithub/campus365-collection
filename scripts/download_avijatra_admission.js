#!/usr/bin/env node
/**
 * Campus365 72-Hour Pipeline — Step 1B: Avijatra.com Full University Admission Crawler
 *
 * Crawls https://www.avijatra.com/admission (2,006 university-unit-year hubs) ->
 * follows every subject MCQ & CQ leaf page -> extracts clean structured questions
 * with LaTeX math, all 4 options, exact green-highlighted correct answer (DOM + JSON-LD),
 * and attached Cloudinary diagram image URLs.
 *
 * Saves cleanly into:
 *   downloads/12_Admission_Database_Pipeline/02_avijatra_admission/<UNIVERSITY>/<UNIT>/<SESSION>/<MCQ|CQ>/<Subject>.json
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const OUT_ROOT = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline', '02_avijatra_admission');
const MANIFEST_PATH = path.join(ROOT, 'data', 'avijatra_admission_manifest.json');
fs.mkdirSync(OUT_ROOT, { recursive: true });

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function fetchBuffer(url, maxRedirects = 4, timeoutMs = 28000) {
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
      timeout: Math.min(timeoutMs, 18000),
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

async function fetchWithRetry(url, retries = 3) {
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
  ).replace(/[ \t]+/g, ' ').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function safeFilename(str, maxLen = 75) {
  let clean = String(str || 'item')
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!clean) clean = 'item';
  return clean.slice(0, maxLen);
}

function normalizeSession(raw) {
  const s = String(raw || '').trim();
  // Match 23-24 -> 2023-24, 99-00 -> 1999-00, 2023-24 -> 2023-24, 2024 -> 2024
  let m = s.match(/(19\d{2}|20\d{2})[-–](\d{2,4})/);
  if (m) return `${m[1]}-${m[2].slice(-2)}`;
  m = s.match(/\b(\d{2})[-–](\d{2})\b/);
  if (m) {
    const y1 = Number(m[1]);
    const prefix = y1 >= 80 ? '19' : '20';
    return `${prefix}${m[1]}-${m[2]}`;
  }
  m = s.match(/\b(19\d{2}|20\d{2})\b/);
  if (m) return m[1];
  return s || 'Unknown';
}

function parseAdmissionSlug(slug) {
  const decoded = decodeURIComponent(slug).trim();
  const lower = decoded.toLowerCase();

  // Extract session from tail
  const sessMatch = decoded.match(/((?:19|20)?\d{2}[-–]\d{2,4}|(?:19|20)\d{2})$/);
  const rawSess = sessMatch ? sessMatch[1] : '';
  const session = normalizeSession(rawSess);
  const base = sessMatch ? decoded.slice(0, decoded.length - rawSess.length).replace(/[-_\s]+$/, '') : decoded;
  const bLow = base.toLowerCase();

  // Known university patterns
  const uniMap = [
    [/^(du|dhaka[- ]?university)[- ]?7[- ]?colleges?(.*)$/i, 'DU_7_Colleges'],
    [/^(dcu)(.*)$/i, 'DCU'],
    [/^(du|dhaka[- ]?university)(.*)$/i, 'DU'],
    [/^(ju|jahangirnagar)(.*)$/i, 'JU'],
    [/^(ruet)(.*)$/i, 'RUET'],
    [/^(ru|rajshahi)(.*)$/i, 'RU'],
    [/^(cuet)(.*)$/i, 'CUET'],
    [/^(cu|chittagong|chattogram)(.*)$/i, 'CU'],
    [/^(kuet)(.*)$/i, 'KUET'],
    [/^(ku|khulna)(.*)$/i, 'KU'],
    [/^(ckruet)(.*)$/i, 'CKRUET'],
    [/^(buet)(.*)$/i, 'BUET'],
    [/^(butex)(.*)$/i, 'BUTEX'],
    [/^(gst|guccho)(.*)$/i, 'GST'],
    [/^(jnu|jagannath)(.*)$/i, 'JnU'],
    [/^(sust)(.*)$/i, 'SUST'],
    [/^(cou|comilla|cumilla)(.*)$/i, 'CoU'],
    [/^(iu|islamic)(.*)$/i, 'IU'],
    [/^(hstu)(.*)$/i, 'HSTU'],
    [/^(bru|brur)(.*)$/i, 'BRUR'],
    [/^(pstu)(.*)$/i, 'PSTU'],
    [/^(nstu)(.*)$/i, 'NSTU'],
    [/^(mbstu)(.*)$/i, 'MBSTU'],
    [/^(just)(.*)$/i, 'JUST'],
    [/^(pust)(.*)$/i, 'PUST'],
    [/^(bsmrstu)(.*)$/i, 'BSMRSTU'],
    [/^(bup)(.*)$/i, 'BUP'],
    [/^(bau|agri|agriculture|guccho[- ]?agri|sau|cvasu)(.*)$/i, 'Agri_Cluster'],
    [/^(medical|mbbs|mat)(.*)$/i, 'Medical_MBBS'],
    [/^(dental|bds|dat)(.*)$/i, 'Dental_BDS'],
    [/^(afmc|amc)(.*)$/i, 'AFMC'],
    [/^(bsc[- ]?nursing)(.*)$/i, 'BSc_Nursing'],
    [/^(diploma[- ]?nursing)(.*)$/i, 'Diploma_Nursing'],
    [/^(nu|national[- ]?university)(.*)$/i, 'NU'],
  ];

  for (const [re, uniName] of uniMap) {
    const m = bLow.match(re);
    if (m) {
      let unit = (m[2] || '').replace(/^[-_\s]+/, '').trim();
      unit = unit ? unit.toUpperCase().replace(/[^A-Z0-9\u0980-\u09FF]+/g, '-') : 'General';
      return { university: uniName, unit, session, rawSlug: decoded };
    }
  }

  const parts = base.split(/[-_\s]+/).filter(Boolean);
  const university = safeFilename(parts[0] || 'Other', 30).toUpperCase();
  const unit = parts.length > 1 ? safeFilename(parts.slice(1).join('-'), 30).toUpperCase() : 'General';
  return { university, unit, session, rawSlug: decoded };
}

function buildCleanAvijatraUrl(relHref) {
  const dec = decodeHtml(relHref);
  const qIdx = dec.indexOf('?');
  const pPart = qIdx !== -1 ? dec.slice(0, qIdx) : dec;
  const qPart = qIdx !== -1 ? dec.slice(qIdx) : '';
  const safePath = pPart.split('/').map(seg => {
    try { return encodeURIComponent(decodeURIComponent(seg)); } catch { return encodeURIComponent(seg); }
  }).join('/');
  return `https://www.avijatra.com${safePath}${qPart}`;
}

function parseAdmissionLeafHtml(html, meta) {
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

  const bodyDom = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');

  const cards = bodyDom.split(/(?:Admission|Board|University|Job) Exam Question/i);
  const questions = [];

  for (let i = 1; i < cards.length; i++) {
    let cardHtml = cards[i];
    const lockIdx = cardHtml.indexOf('সঠিক উত্তর এবং ব্যাখ্যা');
    if (lockIdx !== -1) cardHtml = cardHtml.slice(0, lockIdx);
    const faqIdx = cardHtml.indexOf('সচরাচর জিজ্ঞাসিত');
    if (faqIdx !== -1) cardHtml = cardHtml.slice(0, faqIdx);

    const numM = cardHtml.match(/<span[^>]*class="[^"]*text-blue-600[^"]*"[^>]*>(\d+)(?:<!--\s*-->)?\./);
    const qNum = numM ? Number(numM[1]) : i;

    const images = [...new Set([...cardHtml.matchAll(/<img[^>]+src="(https?:\/\/[^"]+)"/gi)].map(m => decodeHtml(m[1])))]
      .filter(src => !src.includes('facebook.com') && !src.includes('Avijatra logo'));

    let gridIdx = cardHtml.indexOf('<div class="grid grid-cols-1');
    if (gridIdx === -1) {
      const g2 = cardHtml.indexOf('grid-cols-1 sm:grid-cols-2');
      if (g2 !== -1) gridIdx = cardHtml.lastIndexOf('<div', g2);
    }
    const stemHtml = gridIdx !== -1 ? cardHtml.slice(0, gridIdx) : cardHtml;
    const optsHtml = gridIdx !== -1 ? cardHtml.slice(gridIdx) : '';

    const stemText = stripTagsKeepNewlines(
      stemHtml.replace(/<span[^>]*class="[^"]*text-blue-600[^"]*"[^>]*>[\s\S]*?<\/span>/i, '')
    ).replace(/<[^>]*$/g, '').replace(/^\d+\s*\.\s*/, '').trim();

    if (!stemText && images.length === 0) continue;

    if (meta.question_type === 'MCQ' && optsHtml) {
      const optBlocks = optsHtml.split(/<div class="p-4 rounded-xl /);
      const options = [];
      let correctIndex = null;
      let correctAnswer = null;

      for (let oi = 1; oi < optBlocks.length; oi++) {
        const ob = optBlocks[oi];
        const isCorrect = ob.includes('bg-emerald-50') || ob.includes('bg-emerald-500') || ob.includes('text-emerald-800');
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

      if (!correctAnswer) {
        const ldAns = ldAnswers.get(stemText.replace(/\s+/g, ' ').slice(0, 80).toLowerCase());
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
        university: meta.university,
        unit: meta.unit,
        session: meta.session,
        subject: meta.subject,
        raw_slug: meta.rawSlug,
        exam_title: `${meta.university} Unit-${meta.unit} ${meta.session} — ${meta.subject} (MCQ)`,
        source: 'avijatra.com/admission',
        source_url: meta.url,
      });
    } else {
      questions.push({
        number: qNum,
        question_type: 'CQ',
        question: stemText,
        images,
        university: meta.university,
        unit: meta.unit,
        session: meta.session,
        subject: meta.subject,
        raw_slug: meta.rawSlug,
        exam_title: `${meta.university} Unit-${meta.unit} ${meta.session} — ${meta.subject} (CQ)`,
        source: 'avijatra.com/admission',
        source_url: meta.url,
      });
    }
  }
  return questions;
}

(async () => {
  const started = new Date().toISOString();
  const resumeMode = process.argv.includes('--resume');
  console.log(`=== Campus365 72-Hour Pipeline: Avijatra University Admission Deep Crawler (resume=${resumeMode}) ===`);

  // 1. Fetch main /admission hub and extract all /admission/university/<slug> links
  const mainRes = await fetchWithRetry('https://www.avijatra.com/admission');
  const mainHtml = mainRes.buf.toString('utf8');
  const hubHrefSet = new Set();
  for (const m of mainHtml.matchAll(/href="(\/admission\/university\/[^"]+)"/g)) hubHrefSet.add(decodeHtml(m[1]));
  for (const p of mainHtml.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)) {
    try {
      const dec = JSON.parse('"' + p[1] + '"');
      for (const m of dec.matchAll(/"href":"(\/admission\/university\/[^"]+)"/g)) hubHrefSet.add(m[1]);
    } catch {}
  }

  // Filter to admission university hubs (skip BCS prelim duplicates)
  const hubList = [...hubHrefSet]
    .filter(h => !decodeURIComponent(h).includes('বিসিএস-প্রিলি'))
    .map(rel => {
      const cleanUrl = buildCleanAvijatraUrl(rel);
      const slug = decodeURIComponent(rel.replace(/^\/admission\/university\//, '').split('?')[0]);
      return { rel, url: cleanUrl, ...parseAdmissionSlug(slug) };
    });

  console.log(`Discovered ${hubList.length} university-unit-year admission hubs (excluding BCS duplicates).`);

  // 2. Crawl all hubs (or load cached hub_leaves_index.json if resuming)
  const leavesCachePath = path.join(OUT_ROOT, '_hub_leaves_cache.json');
  let leaves = [];
  let hubsWithSubjects = 0;

  if (resumeMode && fs.existsSync(leavesCachePath)) {
    leaves = JSON.parse(fs.readFileSync(leavesCachePath, 'utf8'));
    console.log(`Loaded ${leaves.length} cached subject leaves from _hub_leaves_cache.json`);
  } else {
    const leafMap = new Map();
    let hubsChecked = 0;
    console.log(`[1/2] Scanning all ${hubList.length} admission hubs for subject MCQ/CQ leaves (concurrency=12)...`);
    await runPool(hubList, 12, async (hub) => {
      hubsChecked++;
      try {
        const r = await fetchWithRetry(hub.url, 2);
        if (r.status !== 200) return;
        const html = r.buf.toString('utf8');
        const subHrefs = new Set();
        for (const m of html.matchAll(/href="(\/admission\/university\/[^"]+\/(?:mcq|cq)-[^"]+)"/gi)) subHrefs.add(decodeHtml(m[1]));
        for (const p of html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)) {
          try {
            const dec = JSON.parse('"' + p[1] + '"');
            for (const m of dec.matchAll(/"href":"(\/admission\/university\/[^"]+\/(?:mcq|cq)-[^"]+)"/gi)) subHrefs.add(m[1]);
          } catch {}
        }
        if (subHrefs.size > 0) {
          hubsWithSubjects++;
          for (const rel of subHrefs) {
            const leafUrl = buildCleanAvijatraUrl(rel);
            if (!leafMap.has(leafUrl)) {
              const uObj = new URL(leafUrl);
              const leafSeg = decodeURIComponent(path.basename(uObj.pathname));
              const qType = leafSeg.toLowerCase().startsWith('cq-') ? 'CQ' : 'MCQ';
              const subj = (uObj.searchParams.get('subject') || leafSeg.replace(/^(?:mcq|cq)-/i, '').replace(/---/g, ' - ').replace(/-/g, ' ')).trim();
              leafMap.set(leafUrl, {
                url: leafUrl,
                university: hub.university,
                unit: hub.unit,
                session: hub.session,
                rawSlug: hub.rawSlug,
                question_type: qType,
                subject: subj,
              });
            }
          }
        }
        if (hubsChecked % 200 === 0) {
          console.log(`  Hubs scanned: ${hubsChecked}/${hubList.length} -> ${hubsWithSubjects} active hubs, ${leafMap.size} subject leaves discovered`);
        }
      } catch {}
    });
    leaves = [...leafMap.values()];
    fs.writeFileSync(leavesCachePath, JSON.stringify(leaves, null, 2));
    console.log(`Discovery complete: ${hubsWithSubjects}/${hubList.length} hubs had subjects -> ${leaves.length} total leaves (${leaves.filter(x => x.question_type === 'MCQ').length} MCQ + ${leaves.filter(x => x.question_type === 'CQ').length} CQ)!`);
  }

  // 3. Crawl ALL discovered MCQ & CQ subject leaves!
  const allMcqs = [];
  const allCqs = [];
  const byUni = {};
  let leavesCrawled = 0, mcqPapersSaved = 0, cqPapersSaved = 0, totalDiagrams = 0, skippedExisting = 0, errors = 0;

  console.log(`\n[2/2] Crawling all ${leaves.length} admission subject leaves (concurrency=10)...`);
  await runPool(leaves, 10, async (leaf) => {
    leavesCrawled++;
    const folder = path.join(OUT_ROOT, safeFilename(leaf.university, 35), safeFilename(leaf.unit, 30), safeFilename(leaf.session, 20), leaf.question_type);
    const outPath = path.join(folder, `${safeFilename(leaf.subject, 75)}.json`);

    if (fs.existsSync(outPath)) {
      try {
        const ex = JSON.parse(fs.readFileSync(outPath, 'utf8'));
        const qs = ex.questions || [];
        if (qs.length > 0) {
          skippedExisting++;
          if (leaf.question_type === 'MCQ') { mcqPapersSaved++; allMcqs.push(...qs); }
          else { cqPapersSaved++; allCqs.push(...qs); }
          return;
        }
      } catch {}
    }

    try {
      const r = await fetchWithRetry(leaf.url, 3);
      if (r.status !== 200) return;
      const qs = parseAdmissionLeafHtml(r.buf.toString('utf8'), leaf);
      if (qs.length === 0) return;

      fs.mkdirSync(folder, { recursive: true });
      const imgCount = qs.reduce((a, q) => a + (q.images ? q.images.length : 0), 0);
      totalDiagrams += imgCount;
      const payload = {
        title: `${leaf.university} Unit-${leaf.unit} ${leaf.session} — ${leaf.subject} (${leaf.question_type})`,
        university: leaf.university,
        unit: leaf.unit,
        session: leaf.session,
        raw_slug: leaf.rawSlug,
        subject: leaf.subject,
        question_type: leaf.question_type,
        source_url: leaf.url,
        question_count: qs.length,
        with_answer_count: qs.filter(q => q.correct_answer).length,
        diagram_images_count: imgCount,
        questions: qs,
      };
      fs.writeFileSync(outPath, JSON.stringify(payload, null, 2));

      if (!byUni[leaf.university]) byUni[leaf.university] = { mcqPapers: 0, cqPapers: 0, mcqs: 0, cqs: 0 };
      if (leaf.question_type === 'MCQ') {
        mcqPapersSaved++;
        allMcqs.push(...qs);
        byUni[leaf.university].mcqPapers++;
        byUni[leaf.university].mcqs += qs.length;
      } else {
        cqPapersSaved++;
        allCqs.push(...qs);
        byUni[leaf.university].cqPapers++;
        byUni[leaf.university].cqs += qs.length;
      }
    } catch {
      errors++;
    }

    if (leavesCrawled % 250 === 0) {
      console.log(`  Leaves crawled: ${leavesCrawled}/${leaves.length} -> ${mcqPapersSaved} MCQ papers (${allMcqs.length} MCQs) + ${cqPapersSaved} CQ papers (${allCqs.length} CQs) | err=${errors}`);
    }
  });

  // Save combined master arrays (preserving ALL appearances for repetition analysis!)
  fs.writeFileSync(path.join(OUT_ROOT, 'avijatra_admission_mcqs_all_appearances.json'), JSON.stringify(allMcqs, null, 2));
  fs.writeFileSync(path.join(OUT_ROOT, 'avijatra_admission_cqs_all_appearances.json'), JSON.stringify(allCqs, null, 2));

  const uniqueSet = new Set(allMcqs.map(q => `${q.subject}|${q.question.replace(/\s+/g, ' ').trim().toLowerCase()}`));
  const manifest = {
    source: 'avijatra.com/admission',
    started_at: started,
    completed_at: new Date().toISOString(),
    output_dir: 'downloads/12_Admission_Database_Pipeline/02_avijatra_admission',
    summary: {
      admission_hubs_total: hubList.length,
      hubs_with_subjects: hubsWithSubjects,
      subject_leaves_total: leaves.length,
      mcq_papers_saved: mcqPapersSaved,
      cq_papers_saved: cqPapersSaved,
      skipped_existing: skippedExisting,
      errors,
      mcqs_total_appearances: allMcqs.length,
      mcqs_unique_approx: uniqueSet.size,
      mcqs_with_answer: allMcqs.filter(q => q.correct_answer).length,
      cqs_total_appearances: allCqs.length,
      diagram_images_linked: totalDiagrams,
      universities_count: Object.keys(byUni).length,
      by_university: byUni,
    },
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log('\n=== AVIJATRA ADMISSION DEEP CRAWL COMPLETE ===');
  console.log(JSON.stringify(manifest.summary, null, 2));
})();
