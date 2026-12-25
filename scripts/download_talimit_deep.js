#!/usr/bin/env node
/**
 * Campus365 Collection — Deep Full-Archive Downloader for Talimit.net
 *
 * Crawls ALL 1,444 posts from https://www.talimit.net/sitemap.xml?page=1..2
 * Extracts every post's title, date, labels, clean summary, direct .pdf links,
 * and public Google Drive file & folder IDs.
 *
 * Downloads:
 *   1. All direct .pdf / document links found across all 1,444 posts
 *   2. Public Google Drive PDFs via authenticated `gdrive readonly info` + `gdrive readonly download`
 *      (organized cleanly into category folders; skips dead/private/non-document/oversized >50MB files)
 *   3. Full structured catalog (posts_all_1444.json + TALIMIT_ALL_LINKS_INDEX.md)
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { execFile } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'downloads', '11_Site_Deep_Downloads', 'talimit_net');
const PDFS_DIR = path.join(OUT_DIR, 'pdfs_by_category');
const DIRECT_DIR = path.join(OUT_DIR, 'direct_pdfs');
const MANIFEST_PATH = path.join(ROOT, 'data', 'talimit_deep_manifest.json');

for (const d of [OUT_DIR, PDFS_DIR, DIRECT_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const MAX_DRIVE_FILE_BYTES = 50 * 1024 * 1024; // 50 MB safety cap per Drive PDF

function fetchBuffer(url, maxRedirects = 5, timeoutMs = 20000) {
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
      let total = 0;
      const MAX_BYTES = 40 * 1024 * 1024;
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
        headers: res.headers,
        buf: Buffer.concat(chunks),
      }));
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

function execGdrive(args, timeoutMs = 45000) {
  return new Promise((resolve, reject) => {
    execFile('gdrive', args, { shell: true, timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(new Error((stderr || err.message || '').trim().slice(0, 300)));
      resolve(stdout);
    });
  });
}

function decodeHtml(s) {
  return String(s || '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'").replace(/&#039;/g, "'").replace(/&nbsp;/g, ' ');
}

function safeFilename(str, maxLen = 85) {
  let clean = String(str || 'file')
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!clean) clean = 'file';
  return clean.slice(0, maxLen);
}

function classifyPost(title, labels, url) {
  let pathname = '';
  try { pathname = new URL(url).pathname; } catch {}
  const hay = `${decodeHtml(title)} ${(labels || []).map(decodeHtml).join(' ')} ${pathname}`.toLowerCase();
  if (/\bbcs\b|বিসিএস/i.test(hay)) return '01_BCS';
  if (/bank\s*(?:job|exam|prep|solution|written|mcq|circular)|bangladesh bank|sonali|rupali|janata|agrani|pubali|islami bank|private bank|govt bank|ব্যাংক\s*(?:চাকরি|নিয়োগ|নিয়োগ|প্রস্তুতি|পরীক্ষা|জব)/i.test(hay)) return '02_Bank_Jobs';
  if (/ntrca|নিবন্ধন|primary\s*(?:teacher|job|assistant|school)|প্রাথমিক\s*(?:সহকারী|শিক্ষক|নিয়োগ|নিয়োগ)/i.test(hay)) return '03_NTRCA_and_Primary';
  if (/\bjob\b|চাকরি|নিয়োগ|নিয়োগ|\bgovt\b|railway|রেলওয়ে|police|পুলিশ|ministry|মন্ত্রণালয়|\btax\b|\bvat\b|customs|\bbjs\b|চাকরী/i.test(hay)) return '04_Other_Govt_Jobs';
  if (/national university|জাতীয় বিশ্ববিদ্যালয়|জাতীয় বিশ্ববিদ্যালয়|\bdegree\b|ডিগ্রি|\bhonors\b|\bhonours\b|\bhons\b|অনার্স|masters|মাস্টার্স|\bnu\b/i.test(hay)) return '05_National_University';
  if (/admission|ভর্তি|মেডিকেল|\bmedical\b|\bbuet\b|\bgst\b|গুচ্ছ|বিশ্ববিদ্যালয়|বিশ্ববিদ্যালয়/i.test(hay)) return '06_University_Admission';
  if (/\bhsc\b|এইচএসসি|\balim\b|আলিম|একাদশ|দ্বাদশ|class[\s-]*1[12]/i.test(hay)) return '07_HSC_Alim';
  if (/\bssc\b|এসএসসি|dakhil|দাখিল|নবম|দশম|class[\s-]*(?:9|10|8|7|6)|\bjsc\b|\bjdc\b/i.test(hay)) return '08_SSC_Dakhil_School';
  if (/fazil|ফাজিল|kamil|কামিল|madrasah|মাদ্রাসা/i.test(hay)) return '09_Fazil_Kamil_Madrasah';
  return '10_General_Books_and_Notes';
}

function extractDriveLinks(html) {
  const fileIds = new Set();
  const folderIds = new Set();
  // /file/d/<ID> or /open?id=<ID> or /uc?...id=<ID> or docs.google.com/.../d/<ID>
  for (const m of html.matchAll(/https?:\/\/(?:drive|docs)\.google\.com\/(?:file\/d\/|document\/d\/|spreadsheets\/d\/|presentation\/d\/)([a-zA-Z0-9_-]{18,60})/gi)) {
    fileIds.add(m[1]);
  }
  for (const m of html.matchAll(/https?:\/\/drive\.google\.com\/(?:open|uc)\?[^"'\s<>]*?id=([a-zA-Z0-9_-]{18,60})/gi)) {
    fileIds.add(m[1]);
  }
  for (const m of html.matchAll(/https?:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]{18,60})/gi)) {
    folderIds.add(m[1]);
  }
  return { fileIds: [...fileIds], folderIds: [...folderIds] };
}

function extractDirectPdfs(html) {
  const urls = new Set();
  for (const m of html.matchAll(/https?:\/\/[^"'\s<>\\]+\.pdf(?:\?[^"'\s<>\\]*)?/gi)) {
    const u = m[0].replace(/&amp;/g, '&');
    if (!u.includes('google.com')) urls.add(u);
  }
  return [...urls];
}

(async () => {
  const started = new Date().toISOString();
  console.log('=== Campus365: Talimit.net Full 1,444-Post Archive Downloader ===');

  // 1. Fetch all sitemap pages
  const allUrls = [];
  for (let p = 1; p <= 5; p++) {
    try {
      const r = await fetchWithRetry(`https://www.talimit.net/sitemap.xml?page=${p}`);
      if (r.status !== 200) break;
      const body = r.buf.toString('utf8');
      const locs = [...body.matchAll(/<loc>([^<]+)<\/loc>/gi)].map(m => m[1].trim());
      if (locs.length === 0) break;
      console.log(`  sitemap.xml?page=${p}: ${locs.length} URLs`);
      allUrls.push(...locs);
    } catch { break; }
  }
  const uniqueUrls = [...new Set(allUrls)];
  console.log(`Total unique Talimit post URLs: ${uniqueUrls.length}`);

  // 2. Crawl all posts (with local cache support if posts_all_catalog.json already exists & matches)
  const catalogPath = path.join(OUT_DIR, 'posts_all_catalog.json');
  let posts = [];
  if (fs.existsSync(catalogPath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
      if (Array.isArray(cached) && cached.length >= uniqueUrls.length - 10) {
        posts = cached.map(p => ({
          ...p,
          title: decodeHtml(p.title),
          labels: (p.labels || []).map(decodeHtml),
          category: classifyPost(p.title, p.labels, p.url),
        }));
        fs.writeFileSync(catalogPath, JSON.stringify(posts, null, 2));
        console.log(`Loaded & re-classified ${posts.length} cached posts from posts_all_catalog.json`);
      }
    } catch {}
  }

  if (posts.length === 0) {
    console.log(`Crawling all ${uniqueUrls.length} Talimit posts (concurrency=10)...`);
    let crawled = 0;
    posts = await runPool(uniqueUrls, 10, async (url) => {
      try {
        const r = await fetchWithRetry(url);
        crawled++;
        if (crawled % 150 === 0) console.log(`  Crawled ${crawled}/${uniqueUrls.length} posts...`);
        if (r.status !== 200) return { url, status: r.status, error: 'http_' + r.status };
        const html = r.buf.toString('utf8');

        const titleM = html.match(/<title>([\s\S]*?)<\/title>/i);
        const title = decodeHtml(titleM ? titleM[1] : '').replace(/\s*[-|–]\s*Talimit.*$/i, '').trim() || path.basename(url);
        const pubM = html.match(/datePublished["']?\s*[:=]\s*["']([^"']+)/i) || html.match(/datetime=["']([^"']+)["']/i);
        const published = pubM ? pubM[1] : '';
        const labels = [...new Set([...html.matchAll(/rel=["']tag["'][^>]*>([^<]+)<\/a>/gi)].map(m => decodeHtml(m[1]).trim()))];

        // Extract main post body (avoid sidebar noise if possible)
        let bodyHtml = html;
        const postBodyIdx = html.indexOf("class='post-body") !== -1 ? html.indexOf("class='post-body") : html.indexOf('class="post-body');
        if (postBodyIdx !== -1) {
          const endIdx = html.indexOf("class='post-footer", postBodyIdx);
          bodyHtml = html.slice(postBodyIdx, endIdx !== -1 ? endIdx : postBodyIdx + 40000);
        }

        const drive = extractDriveLinks(bodyHtml);
        const directPdfs = extractDirectPdfs(bodyHtml);
        const category = classifyPost(title, labels, url);

        return {
          url,
          title,
          published,
          labels,
          category,
          drive_file_ids: drive.fileIds,
          drive_folder_ids: drive.folderIds,
          direct_pdfs: directPdfs,
        };
      } catch (e) {
        return { url, error: e.message };
      }
    });
    posts = posts.filter(p => p && !p.error);
    fs.writeFileSync(catalogPath, JSON.stringify(posts, null, 2));
    console.log(`Saved ${posts.length} crawled Talimit posts to posts_all_catalog.json`);
  }

  // Aggregate all unique direct PDFs, Drive file IDs, and Drive folder IDs with best category & post title
  const directPdfMap = new Map();
  const driveFileMap = new Map();
  const driveFolderMap = new Map();
  const byCategoryCounts = {};

  for (const p of posts) {
    byCategoryCounts[p.category] = (byCategoryCounts[p.category] || 0) + 1;
    for (const u of (p.direct_pdfs || [])) {
      if (!directPdfMap.has(u)) directPdfMap.set(u, { url: u, category: p.category, post_title: p.title, post_url: p.url });
    }
    for (const id of (p.drive_file_ids || [])) {
      if (/^[a-zA-Z0-9_-]{18,60}$/.test(id) && !driveFileMap.has(id)) {
        driveFileMap.set(id, { id, category: p.category, post_title: p.title, post_url: p.url });
      }
    }
    for (const fid of (p.drive_folder_ids || [])) {
      if (/^[a-zA-Z0-9_-]{18,60}$/.test(fid) && !driveFolderMap.has(fid)) {
        driveFolderMap.set(fid, { id: fid, category: p.category, post_title: p.title, post_url: p.url });
      }
    }
  }

  console.log('\nTalimit Link Inventory:');
  console.log('  Posts by category:', byCategoryCounts);
  console.log(`  Unique direct .pdf links: ${directPdfMap.size}`);
  console.log(`  Unique Google Drive file IDs: ${driveFileMap.size}`);
  console.log(`  Unique Google Drive folder IDs: ${driveFolderMap.size}`);

  // 3. Expand public Google Drive folders (top 40 folders, up to 25 PDFs per folder)
  let folderFilesDiscovered = 0;
  const folderList = [...driveFolderMap.values()];
  if (folderList.length > 0) {
    console.log(`\nExpanding ${folderList.length} Google Drive folders via gdrive readonly ls...`);
    await runPool(folderList, 3, async (folder) => {
      try {
        const out = await execGdrive(['readonly', 'ls', folder.id, '--max', '25', '--json'], 25000);
        const parsed = JSON.parse(out);
        const items = Array.isArray(parsed) ? parsed : (parsed.files || parsed.items || []);
        for (const it of items) {
          if (it && it.id && /^[a-zA-Z0-9_-]{18,60}$/.test(it.id) && !(it.mimeType || '').includes('folder')) {
            if (!driveFileMap.has(it.id)) {
              driveFileMap.set(it.id, {
                id: it.id,
                category: folder.category,
                post_title: it.name || folder.post_title,
                post_url: folder.post_url,
                from_folder: folder.id,
              });
              folderFilesDiscovered++;
            }
          }
        }
      } catch {}
    });
    console.log(`  Expanded folders -> +${folderFilesDiscovered} additional Drive file IDs (total: ${driveFileMap.size})`);
  }

  // 4. Download ALL direct PDFs
  let directDownloaded = 0, directFailed = 0, directBytes = 0;
  const directList = [...directPdfMap.values()];
  if (directList.length > 0) {
    console.log(`\nDownloading ${directList.length} direct PDFs...`);
    await runPool(directList, 6, async (item, i) => {
      const catDir = path.join(DIRECT_DIR, item.category);
      fs.mkdirSync(catDir, { recursive: true });
      const fname = `${String(i + 1).padStart(3, '0')}_${safeFilename(item.post_title, 70)}.pdf`;
      const outP = path.join(catDir, fname);
      if (fs.existsSync(outP) && fs.statSync(outP).size > 500) {
        item.local_file = path.relative(ROOT, outP).replace(/\\/g, '/');
        item.status = 'existing';
        directDownloaded++;
        directBytes += fs.statSync(outP).size;
        return;
      }
      try {
        const r = await fetchBuffer(item.url, 4, 15000);
        if (r.status === 200 && r.buf.length > 500 && r.buf.slice(0, 4).toString('utf8') === '%PDF') {
          fs.writeFileSync(outP, r.buf);
          item.local_file = path.relative(ROOT, outP).replace(/\\/g, '/');
          item.bytes = r.buf.length;
          item.status = 'downloaded';
          directDownloaded++;
          directBytes += r.buf.length;
        } else {
          item.status = `skipped_http_${r.status}`;
          directFailed++;
        }
      } catch (e) {
        item.status = 'error:' + e.message;
        directFailed++;
      }
    });
    console.log(`  Direct PDFs done: ${directDownloaded}/${directList.length} (${(directBytes / 1048576).toFixed(2)} MB)`);
  }

  // 5. Check existing Drive downloads in downloads/10_Public_Drive_Collections to avoid duplicate downloads
  const alreadyHaveDriveIds = new Set();
  const prevDriveManifest = path.join(ROOT, 'data', 'public_drive_downloads_manifest.json');
  if (fs.existsSync(prevDriveManifest)) {
    try {
      const pm = JSON.parse(fs.readFileSync(prevDriveManifest, 'utf8'));
      const arr = pm.downloaded || pm.files || pm.items || [];
      for (const x of arr) {
        if (x && x.id && (x.status === 'downloaded' || x.local_file || x.localPath)) {
          alreadyHaveDriveIds.add(x.id);
        }
      }
    } catch {}
  }

  // Sort Drive files by priority: BCS -> Bank -> NTRCA/Primary -> Other Govt Jobs -> NU -> Admission -> Fazil -> General -> HSC -> SSC
  const driveFilesAll = [...driveFileMap.values()].sort((a, b) => a.category.localeCompare(b.category));
  const downloadAllFlag = process.argv.includes('--all');
  // Core Campus365 categories (01_BCS through 06_University_Admission) + up to 200 General/HSC/SSC/Fazil unless --all is passed
  const coreDriveFiles = driveFilesAll.filter(x => /^0[1-6]_/.test(x.category));
  const extraDriveFiles = driveFilesAll.filter(x => !/^0[1-6]_/.test(x.category));
  const driveTargets = downloadAllFlag ? driveFilesAll : [...coreDriveFiles, ...extraDriveFiles.slice(0, 200)];
  console.log(`\nDownloading verified public Google Drive files (${driveTargets.length} targeted out of ${driveFilesAll.length} total unique IDs: ${coreDriveFiles.length} Core Job/NU/Admission + ${driveTargets.length - coreDriveFiles.length} HSC/SSC/General; ${alreadyHaveDriveIds.size} already in 10_Public_Drive_Collections)...`);

  let driveDownloaded = 0, driveExisting = 0, driveAlreadyIn10 = 0, driveSkippedDeadOrPrivate = 0, driveSkippedTooBig = 0;
  let driveBytes = 0;
  let processed = 0;

  await runPool(driveTargets, 6, async (item) => {
    processed++;
    const catDir = path.join(PDFS_DIR, item.category);
    fs.mkdirSync(catDir, { recursive: true });

    // Check if already downloaded in talimit_net
    const existingFile = fs.readdirSync(catDir).find(f => f.startsWith(`${item.id.slice(0, 12)}_`));
    if (existingFile) {
      const st = fs.statSync(path.join(catDir, existingFile));
      if (st.size > 500) {
        item.local_file = path.relative(ROOT, path.join(catDir, existingFile)).replace(/\\/g, '/');
        item.bytes = st.size;
        item.status = 'existing';
        driveExisting++;
        driveBytes += st.size;
        return;
      }
    }

    if (alreadyHaveDriveIds.has(item.id)) {
      item.status = 'already_in_10_Public_Drive_Collections';
      driveAlreadyIn10++;
      return;
    }

    // Query Drive metadata first via gdrive readonly info
    let info;
    try {
      const out = await execGdrive(['readonly', 'info', item.id, '--json'], 20000);
      info = JSON.parse(out);
    } catch (e) {
      item.status = 'inaccessible_or_deleted';
      driveSkippedDeadOrPrivate++;
      return;
    }

    const mime = (info.mimeType || '').toLowerCase();
    const sizeNum = Number(info.size || 0);
    const origName = info.name || item.post_title || item.id;
    item.drive_name = origName;
    item.mime_type = mime;
    item.drive_size = sizeNum;

    if (mime.includes('folder')) {
      item.status = 'skipped_folder';
      return;
    }
    if (sizeNum > MAX_DRIVE_FILE_BYTES) {
      item.status = `skipped_over_50mb_${(sizeNum / 1048576).toFixed(1)}mb`;
      driveSkippedTooBig++;
      return;
    }

    const isGoogleWorkspace = mime.startsWith('application/vnd.google-apps.');
    let ext = path.extname(origName);
    if (!ext || ext.length > 6) {
      if (mime.includes('pdf') || isGoogleWorkspace) ext = '.pdf';
      else if (mime.includes('zip')) ext = '.zip';
      else if (mime.includes('word') || mime.includes('document')) ext = '.docx';
      else if (mime.includes('image/jpeg')) ext = '.jpg';
      else if (mime.includes('image/png')) ext = '.png';
      else ext = '.pdf';
    }
    const baseName = safeFilename(path.basename(origName, path.extname(origName)) || item.post_title, 70);
    const outPath = path.join(catDir, `${item.id.slice(0, 12)}_${baseName}${ext}`);

    try {
      if (isGoogleWorkspace) {
        await execGdrive(['readonly', 'export', item.id, outPath, '--format', 'pdf'], 45000);
      } else {
        await execGdrive(['readonly', 'download', item.id, '--out', outPath], 60000);
      }
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 200) {
        const st = fs.statSync(outPath);
        item.local_file = path.relative(ROOT, outPath).replace(/\\/g, '/');
        item.bytes = st.size;
        item.status = 'downloaded';
        driveDownloaded++;
        driveBytes += st.size;
      } else {
        if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
        item.status = 'download_empty';
        driveSkippedDeadOrPrivate++;
      }
    } catch (e) {
      if (fs.existsSync(outPath)) { try { fs.unlinkSync(outPath); } catch {} }
      item.status = 'download_failed:' + e.message.slice(0, 100);
      driveSkippedDeadOrPrivate++;
    }

    if (processed % 30 === 0) {
      console.log(`  Drive progress: ${processed}/${driveTargets.length} | dl=${driveDownloaded}, exist=${driveExisting}, in10=${driveAlreadyIn10}, dead/priv=${driveSkippedDeadOrPrivate} (${(driveBytes / 1048576).toFixed(1)} MB)`);
    }
  });

  // 6. Write Markdown index & JSON manifest
  const mdLines = [
    '# Talimit.net Full Archive Index (All 1,444 Posts)',
    '',
    `- **Generated:** ${new Date().toISOString()}`,
    `- **Total Posts Crawled:** ${posts.length}`,
    `- **Unique Direct PDFs:** ${directList.length} (Downloaded: ${directDownloaded})`,
    `- **Unique Google Drive Files:** ${driveFilesAll.length} (New Downloads: ${driveDownloaded}, Existing: ${driveExisting}, Already in \`10_Public_Drive_Collections\`: ${driveAlreadyIn10}, Dead/Private: ${driveSkippedDeadOrPrivate}, Over 50MB: ${driveSkippedTooBig})`,
    `- **Total Downloaded Size (Talimit folder):** ${((directBytes + driveBytes) / 1048576).toFixed(2)} MB`,
    '',
    '## Category Breakdown',
    '| Category | Posts |',
    '|---|---:|',
    ...Object.entries(byCategoryCounts).sort().map(([k, v]) => `| ${k} | ${v} |`),
    '',
    '## Downloaded Files (Sample / All)',
    '| Category | File Name | Size (KB) | Source Post |',
    '|---|---|---:|---|',
    ...driveFilesAll.filter(x => x.status === 'downloaded' || x.status === 'existing')
      .map(x => `| ${x.category} | ${(x.drive_name || x.post_title).replace(/\|/g, '-')} | ${((x.bytes || 0) / 1024).toFixed(0)} | [Post](${x.post_url}) |`),
  ];
  fs.writeFileSync(path.join(OUT_DIR, 'TALIMIT_ALL_LINKS_INDEX.md'), mdLines.join('\n'));
  fs.writeFileSync(path.join(OUT_DIR, 'talimit_drive_files_status.json'), JSON.stringify(driveFilesAll, null, 2));

  const manifest = {
    source: 'talimit.net',
    started_at: started,
    completed_at: new Date().toISOString(),
    output_dir: 'downloads/11_Site_Deep_Downloads/talimit_net',
    summary: {
      total_sitemap_urls: uniqueUrls.length,
      posts_crawled: posts.length,
      posts_by_category: byCategoryCounts,
      direct_pdfs_found: directList.length,
      direct_pdfs_downloaded: directDownloaded,
      drive_folders_expanded: folderList.length,
      drive_files_from_folders: folderFilesDiscovered,
      drive_files_unique_total: driveFilesAll.length,
      drive_files_downloaded_new: driveDownloaded,
      drive_files_existing: driveExisting,
      drive_files_already_in_10_Public_Drive: driveAlreadyIn10,
      drive_files_inaccessible_or_dead: driveSkippedDeadOrPrivate,
      drive_files_over_50mb: driveSkippedTooBig,
      total_downloaded_mb: Number(((directBytes + driveBytes) / 1048576).toFixed(2)),
    },
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log('\n=== TALIMIT.NET COMPLETE ===');
  console.log(JSON.stringify(manifest.summary, null, 2));
})();
