const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'data', 'download_manifest.json');

function loadManifest() {
  if (fs.existsSync(MANIFEST_PATH)) return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  return { updatedAt: null, nuFiles: {}, githubRepos: {}, officialPdfs: {}, wave2BooksAndLaws: {}, wave3Portals: {} };
}
function saveManifest(m) {
  m.updatedAt = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2));
}

function stripHtml(html) {
  return (html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#8217;/g, "'")
    .replace(/&#8211;|&#8212;/g, '-')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractResourceLinks(html) {
  const pdfs = new Set();
  const drives = new Set();
  const re = /https?:\/\/[^\s"'<>)]+/gi;
  let m;
  while ((m = re.exec(html || '')) !== null) {
    const u = m[0].replace(/[.,;]+$/, '');
    if (/\.pdf(\?|$)/i.test(u)) pdfs.add(u);
    else if (/drive\.google\.com|docs\.google\.com\/(?:document|spreadsheets|file)/i.test(u)) drives.add(u);
  }
  return { pdfs: [...pdfs], drives: [...drives] };
}

function sanitizeFilename(name) {
  try { name = decodeURIComponent(name); } catch {}
  return name.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').replace(/\s+/g, '_').replace(/_+/g, '_').slice(0, 120);
}

async function fetchJson(url, ms = 20000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { redirect: 'follow', signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } });
    clearTimeout(t);
    if (!r.ok) return { ok: false, status: r.status, data: null };
    const data = await r.json();
    return { ok: true, status: r.status, data, totalPages: Number(r.headers.get('x-wp-totalpages') || 1) };
  } catch (e) {
    clearTimeout(t);
    return { ok: false, status: 'ERR', error: e.cause?.code || e.name, data: null };
  }
}

async function pullWpSite(cfg) {
  const posts = [];
  const perPage = 50;
  const maxPages = Math.ceil((cfg.maxPosts || 400) / perPage);
  for (let page = 1; page <= maxPages; page++) {
    const searchParam = cfg.search ? `&search=${encodeURIComponent(cfg.search)}` : '';
    const url = `${cfg.base}/wp-json/wp/v2/posts?per_page=${perPage}&page=${page}&_fields=id,date,link,title,content,excerpt${searchParam}`;
    const res = await fetchJson(url);
    if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) break;
    for (const p of res.data) {
      const html = p.content?.rendered || '';
      const links = extractResourceLinks(html);
      posts.push({
        id: p.id,
        date: p.date,
        url: p.link,
        title: stripHtml(p.title?.rendered || ''),
        text: stripHtml(html),
        pdfs: links.pdfs,
        drives: links.drives,
      });
    }
    if (page >= res.totalPages || posts.length >= (cfg.maxPosts || 400)) break;
  }
  return posts;
}

async function pullBloggerSite(cfg) {
  const posts = [];
  const pageSize = 150;
  const maxPosts = cfg.maxPosts || 500;
  for (let start = 1; start <= maxPosts; start += pageSize) {
    const url = `${cfg.base}/feeds/posts/default?alt=json&max-results=${pageSize}&start-index=${start}`;
    const res = await fetchJson(url);
    const entries = res.data?.feed?.entry;
    if (!res.ok || !Array.isArray(entries) || entries.length === 0) break;
    for (const e of entries) {
      const html = e.content?.$t || e.summary?.$t || '';
      const altLink = (e.link || []).find(l => l.rel === 'alternate')?.href || '';
      const labels = (e.category || []).map(c => c.term).filter(Boolean);
      const links = extractResourceLinks(html);
      posts.push({
        date: e.published?.$t || '',
        url: altLink,
        title: e.title?.$t || '',
        labels,
        text: stripHtml(html),
        pdfs: links.pdfs,
        drives: links.drives,
      });
    }
    if (entries.length < pageSize) break;
  }
  return posts;
}

async function downloadDirectPdfs(pdfUrls, dirPath, maxPdfs = 25) {
  const unique = [...new Set(pdfUrls)].slice(0, maxPdfs);
  if (unique.length === 0) return { downloaded: 0, bytes: 0 };
  const pdfDir = path.join(dirPath, 'direct_pdfs');
  fs.mkdirSync(pdfDir, { recursive: true });
  let downloaded = 0, bytes = 0;

  for (let i = 0; i < unique.length; i += 4) {
    const batch = unique.slice(i, i + 4);
    await Promise.all(batch.map(async u => {
      const rawName = (u.split('?')[0].split('/').pop() || 'file.pdf');
      const outPath = path.join(pdfDir, sanitizeFilename(rawName));
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 1000) {
        downloaded++; bytes += fs.statSync(outPath).size; return;
      }
      const c = new AbortController(); const t = setTimeout(() => c.abort(), 25000);
      try {
        const r = await fetch(u, { redirect: 'follow', signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0' } });
        clearTimeout(t);
        if (!r.ok) return;
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length < 1000 || /^<!DOCTYPE|^<html/i.test(buf.slice(0, 32).toString('utf8').trim())) return;
        fs.writeFileSync(outPath, buf);
        downloaded++; bytes += buf.length;
      } catch { clearTimeout(t); }
    }));
  }
  return { downloaded, bytes };
}

const PORTALS = [
  // BCS, Non-Cadre, General Govt Jobs & PDFs
  { key: 'porikha_com', type: 'wp', sourceId: 'SRC-006', webId: 'WEB-47', base: 'https://porikha.com', dir: 'downloads/01_BCS/01_Preliminary_MCQ/porikha_com', maxPosts: 500 },
  { key: 'exambd_net', type: 'wp', sourceId: 'SRC-015', webId: 'WEB-48', base: 'https://exambd.net', dir: 'downloads/01_BCS/04_Reference_PDFs/exambd_net', maxPosts: 400 },
  { key: 'talimit_net', type: 'blogger', sourceId: 'SRC-111', webId: 'WEB-79', base: 'https://www.talimit.net', dir: 'downloads/01_BCS/04_Reference_PDFs/talimit_net', maxPosts: 500 },
  { key: 'wikijana_com', type: 'blogger', sourceId: 'SRC-116', webId: 'WEB-84', base: 'https://www.wikijana.com', dir: 'downloads/01_BCS/04_Reference_PDFs/wikijana_com', maxPosts: 300 },
  { key: 'bcsstudy_com', type: 'wp', sourceId: 'SRC-114', webId: 'WEB-82', base: 'https://www.bcsstudy.com', dir: 'downloads/01_BCS/02_Subject_Wise_MCQ/bcsstudy_com', maxPosts: 100 },

  // NTRCA & Primary
  { key: 'mcqwizard_com', type: 'wp', sourceId: 'SRC-039', webId: 'WEB-55', base: 'https://mcqwizard.com', dir: 'downloads/04_NTRCA/01_Preliminary_MCQ/mcqwizard_com', maxPosts: 100 },
  { key: 'admissionwar_com', type: 'wp', sourceId: 'SRC-042', webId: 'WEB-56', base: 'https://www.admissionwar.com', dir: 'downloads/04_NTRCA/01_Preliminary_MCQ/admissionwar_com', maxPosts: 400 },

  // Tax, VAT, ITP & C&F
  { key: 'vatax_bd', type: 'wp', sourceId: 'SRC-057', webId: 'WEB-57', base: 'https://vatax.bd', dir: 'downloads/06_Tax_VAT_Customs_CNF/02_VAT_Consultant_Prep/vatax_bd', maxPosts: 500 },
  { key: 'vatconsbd_com', type: 'wp', sourceId: 'SRC-058', webId: 'WEB-58', base: 'https://vatconsbd.com', dir: 'downloads/06_Tax_VAT_Customs_CNF/03_ITP_Tax_Prep/vatconsbd_com', maxPosts: 100 },

  // BJS Judiciary, Bar Council & Railway/Ministries
  { key: 'bdlawpost_com', type: 'blogger', sourceId: 'SRC-063', webId: 'WEB-60', base: 'https://www.bdlawpost.com', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary/bdlawpost_com', maxPosts: 500 },
  { key: 'chakrirkhobor_com_bd', type: 'wp', sourceId: 'SRC-069', webId: 'WEB-62', base: 'https://chakrirkhobor.com.bd', dir: 'downloads/07_Other_Govt_Jobs/03_Railway_And_Grade11_20/chakrirkhobor', maxPosts: 350 },

  // National University (Board Questions, Notes, Suggestions & Book Lists)
  { key: 'zanobd_com', type: 'wp', sourceId: 'SRC-080', webId: 'WEB-64', base: 'https://www.zanobd.com', dir: 'downloads/08_National_University/01_Previous_Year_Questions/zanobd_com', maxPosts: 300 },
  { key: 'nuquestionbank_com', type: 'wp', sourceId: 'SRC-081', webId: 'WEB-65', base: 'https://nuquestionbank.com', dir: 'downloads/08_National_University/01_Previous_Year_Questions/nuquestionbank_com', maxPosts: 100 },
  { key: 'nuquestionbank_blogspot', type: 'blogger', sourceId: 'SRC-082', webId: 'WEB-66', base: 'https://nuquestionbank.blogspot.com', dir: 'downloads/08_National_University/01_Previous_Year_Questions/nuquestionbank_blogspot', maxPosts: 500 },
  { key: 'mmritbd_com', type: 'blogger', sourceId: 'SRC-086', webId: 'WEB-70', base: 'https://www.mmritbd.com', dir: 'downloads/08_National_University/02_Notes_And_Suggestions/mmritbd_com', maxPosts: 400 },
  { key: 'educationsinbd_com', type: 'wp', sourceId: 'SRC-083', webId: 'WEB-67', base: 'https://educationsinbd.com', dir: 'downloads/08_National_University/01_Previous_Year_Questions/educationsinbd_com', maxPosts: 300 },
  { key: 'courstika_com', type: 'wp', sourceId: 'SRC-085', webId: 'WEB-69', base: 'https://courstika.com', dir: 'downloads/08_National_University/02_Notes_And_Suggestions/courstika_com', maxPosts: 300 },
];

(async () => {
  const manifest = loadManifest();
  manifest.wave3Portals = manifest.wave3Portals || {};
  console.log(`Starting Wave 3A Structured JSON/Feed Collection across ${PORTALS.length} BD portals...\n`);

  let grandPosts = 0, grandPdfs = 0, grandDrives = 0, grandBytes = 0;

  for (const cfg of PORTALS) {
    const absDir = path.join(ROOT, cfg.dir);
    fs.mkdirSync(absDir, { recursive: true });
    try {
      const posts = cfg.type === 'wp' ? await pullWpSite(cfg) : await pullBloggerSite(cfg);
      const allPdfs = [];
      const allDrives = [];
      for (const p of posts) {
        allPdfs.push(...p.pdfs);
        allDrives.push(...p.drives);
      }
      const uniqPdfs = [...new Set(allPdfs)];
      const uniqDrives = [...new Set(allDrives)];

      const jsonPath = path.join(absDir, 'posts_full.json');
      fs.writeFileSync(jsonPath, JSON.stringify({ site: cfg.base, scrapedAt: new Date().toISOString(), postCount: posts.length, pdfLinks: uniqPdfs.length, driveLinks: uniqDrives.length, posts }, null, 2));
      let siteBytes = fs.statSync(jsonPath).size;

      // Write clean searchable index markdown
      const mdLines = [
        `# ${cfg.key} — Collected Archive`,
        `- **Source:** ${cfg.base}`,
        `- **Posts Collected:** ${posts.length}`,
        `- **Direct PDF Links Found:** ${uniqPdfs.length}`,
        `- **Google Drive Links Found:** ${uniqDrives.length}`,
        '',
        '## Extracted Direct PDF Links',
        ...uniqPdfs.map(u => `- ${u}`),
        '',
        '## Extracted Google Drive Links',
        ...uniqDrives.map(u => `- ${u}`),
        '',
        '## Post Index (Title & URL)',
        ...posts.map((p, idx) => `${idx + 1}. [${p.title || 'Untitled'}](${p.url})`),
      ];
      const mdPath = path.join(absDir, 'ARCHIVE_INDEX.md');
      fs.writeFileSync(mdPath, mdLines.join('\n'), 'utf8');
      siteBytes += fs.statSync(mdPath).size;

      // Download up to 25 direct hosted PDFs per portal
      const dl = await downloadDirectPdfs(uniqPdfs, absDir, 25);
      siteBytes += dl.bytes;

      manifest.wave3Portals[cfg.key] = {
        sourceId: cfg.sourceId,
        webId: cfg.webId,
        base: cfg.base,
        dir: cfg.dir,
        status: posts.length > 0 ? 'Completed' : 'Partial',
        posts: posts.length,
        pdfLinksFound: uniqPdfs.length,
        driveLinksFound: uniqDrives.length,
        pdfsDownloaded: dl.downloaded,
        bytes: siteBytes,
        scrapedAt: new Date().toISOString(),
      };
      grandPosts += posts.length;
      grandPdfs += dl.downloaded;
      grandDrives += uniqDrives.length;
      grandBytes += siteBytes;

      console.log(`  [OK] ${cfg.key.padEnd(24)} -> ${String(posts.length).padStart(4)} posts | ${String(uniqPdfs.length).padStart(3)} PDF links (${dl.downloaded} DL) | ${String(uniqDrives.length).padStart(3)} Drive links | ${(siteBytes / 1048576).toFixed(2)} MB`);
      saveManifest(manifest);
    } catch (e) {
      console.log(`  [ERR] ${cfg.key}: ${e.message}`);
    }
  }

  saveManifest(manifest);
  console.log(`\n=== WAVE 3A COMPLETE -> ${grandPosts} posts | ${grandPdfs} direct PDFs downloaded | ${grandDrives} Google Drive links indexed | ${(grandBytes / 1048576).toFixed(2)} MB ===`);
})();
