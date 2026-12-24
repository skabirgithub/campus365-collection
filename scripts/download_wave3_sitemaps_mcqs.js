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
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function fetchText(url, ms = 12000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { redirect: 'follow', signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } });
    clearTimeout(t);
    if (!r.ok) return null;
    return await r.text();
  } catch { clearTimeout(t); return null; }
}

async function discoverUrlsFromSitemap(base, filterRe, limit = 80) {
  const urls = new Set();
  for (const sm of [`${base}/sitemap_index.xml`, `${base}/sitemap.xml`]) {
    const xml = await fetchText(sm, 10000);
    if (!xml) continue;
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/gi)].map(m => m[1].trim());
    const childSitemaps = locs.filter(u => /\.xml(\.gz)?$/i.test(u) && !/image|tag|author|category/i.test(u)).slice(0, 6);
    if (childSitemaps.length > 0) {
      for (const csm of childSitemaps) {
        const cxml = await fetchText(csm, 10000);
        if (!cxml) continue;
        for (const m of cxml.matchAll(/<loc>([^<]+)<\/loc>/gi)) {
          const u = m[1].trim();
          if (!filterRe || filterRe.test(u)) urls.add(u);
          if (urls.size >= limit * 2) break;
        }
        if (urls.size >= limit * 2) break;
      }
    } else {
      for (const u of locs) {
        if (!filterRe || filterRe.test(u)) urls.add(u);
        if (urls.size >= limit * 2) break;
      }
    }
    if (urls.size > 0) break;
  }

  // Fallback to homepage link discovery if sitemap empty or no filter hits
  if (urls.size < 5) {
    const html = await fetchText(base, 12000);
    if (html) {
      for (const m of html.matchAll(/<a[^>]+href=["']([^"']+)["']/gi)) {
        try {
          const full = new URL(m[1], base).toString();
          if (full.startsWith(base) && !/\.(jpg|png|css|js|svg|webp|ico)(\?|$)/i.test(full)) {
            if (!filterRe || filterRe.test(full)) urls.add(full);
          }
        } catch {}
      }
    }
  }

  return [...urls].slice(0, limit);
}

const SITEMAP_PORTALS = [
  { key: 'porikkhabd_com', sourceId: 'SRC-004', webId: 'WEB-45', base: 'https://porikkhabd.com', dir: 'downloads/01_BCS/01_Preliminary_MCQ/porikkhabd_com', filter: /bcs|primary|bank|ntrca|question|mcq|exam|solution/i, limit: 80 },
  { key: 'bcsjobsolution_com', sourceId: 'SRC-005', webId: 'WEB-46', base: 'https://bcsjobsolution.com', dir: 'downloads/01_BCS/01_Preliminary_MCQ/bcsjobsolution_com', filter: /bcs|question|solution|mcq|bank|primary/i, limit: 80 },
  { key: 'avijatra_com', sourceId: 'SRC-112', webId: 'WEB-80', base: 'https://avijatra.com', dir: 'downloads/01_BCS/02_Subject_Wise_MCQ/avijatra_com', filter: null, limit: 70 },
  { key: 'biddabari_com', sourceId: 'SRC-013', webId: 'WEB-51', base: 'https://biddabari.com', dir: 'downloads/01_BCS/02_Written_And_Notes/biddabari_com', filter: /bcs|bank|primary|ntrca|question|solution|blog/i, limit: 60 },
  { key: 'questionarchive_com', sourceId: 'SRC-023', webId: 'WEB-52', base: 'https://www.questionarchive.com', dir: 'downloads/02_Govt_Banks/01_Previous_Year_MCQ/questionarchive_com', filter: /bank|bcs|question|exam|officer|sonali|janata|agrani|rupali|dbbl|brac/i, limit: 100 },
  { key: 'masterclass_com_bd', sourceId: 'SRC-032', webId: 'WEB-53', base: 'https://www.masterclass.com.bd', dir: 'downloads/03_Private_Banks/01_MTO_PO_TAO_Papers/masterclass_bd', filter: null, limit: 70 },
  { key: 'shikkhangon_com', sourceId: 'SRC-033', webId: 'WEB-54', base: 'https://shikkhangon.com', dir: 'downloads/03_Private_Banks/01_MTO_PO_TAO_Papers/shikkhangon_com', filter: /bank|bcs|question|solution|pdf|mcq|exam/i, limit: 80 },
  { key: 'vattaxbd_net', sourceId: 'SRC-059', webId: 'WEB-59', base: 'https://www.vattaxbd.net', dir: 'downloads/06_Tax_VAT_Customs_CNF/02_VAT_Consultant_Prep/vattaxbd_net', filter: null, limit: 70 },
  { key: 'mcqstudybd_com', sourceId: 'SRC-066', webId: 'WEB-61', base: 'https://www.mcqstudybd.com', dir: 'downloads/07_Other_Govt_Jobs/02_Ministry_Railway_Misc/mcqstudybd_com', filter: /bjs|bcs|bank|question|mcq|solution|exam/i, limit: 80 },
  { key: 'engineeringclassroom_com', sourceId: 'SRC-072', webId: 'WEB-63', base: 'https://engineeringclassroom.com', dir: 'downloads/07_Other_Govt_Jobs/04_Power_Energy_Technical/engineeringclassroom', filter: null, limit: 70 },
  { key: 'eea_bd', sourceId: 'SRC-070', webId: 'WEB-49', base: 'https://eea.bd', dir: 'downloads/07_Other_Govt_Jobs/06_Health_Agriculture_Misc/eea_bd', filter: null, limit: 60 },
  { key: 'nubd24_com', sourceId: 'SRC-087', webId: 'WEB-71', base: 'https://nubd24.com', dir: 'downloads/08_National_University/03_Book_Lists_And_Guides/nubd24_com', filter: /book|syllabus|honours|degree|masters|question|suggestion|bba|cse/i, limit: 100 },
  { key: 'nustudyhub_com', sourceId: 'SRC-084', webId: 'WEB-68', base: 'https://nustudyhub.com', dir: 'downloads/08_National_University/02_Notes_And_Suggestions/nustudyhub_com', filter: null, limit: 80 },
  { key: 'sattacademy_com', sourceId: 'SRC-008', webId: 'WEB-40', base: 'https://sattacademy.com', dir: 'downloads/01_BCS/02_Subject_Wise_MCQ/sattacademy_com', filter: /job-solution|bcs|bank|primary|ntrca|bjs|question/i, limit: 60 },
];

(async () => {
  const manifest = loadManifest();
  manifest.wave3Portals = manifest.wave3Portals || {};
  console.log(`Starting Wave 3B Sitemap/HTML Collection across ${SITEMAP_PORTALS.length} Bank, Job, Tax, Engg & NU portals...\n`);

  let totalPages = 0, totalBytes = 0;

  for (const cfg of SITEMAP_PORTALS) {
    const absDir = path.join(ROOT, cfg.dir);
    fs.mkdirSync(absDir, { recursive: true });
    try {
      const urls = await discoverUrlsFromSitemap(cfg.base, cfg.filter, cfg.limit);
      const pages = [];
      const pdfLinks = new Set();
      const driveLinks = new Set();

      for (let i = 0; i < urls.length; i += 6) {
        const batch = urls.slice(i, i + 6);
        await Promise.all(batch.map(async u => {
          const html = await fetchText(u, 12000);
          if (!html || html.length < 400) return;
          const title = stripHtml(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
          const text = stripHtml(html);
          for (const m of html.matchAll(/https?:\/\/[^\s"'<>)]+/gi)) {
            const lk = m[0].replace(/[.,;]+$/, '');
            if (/\.pdf(\?|$)/i.test(lk)) pdfLinks.add(lk);
            else if (/drive\.google\.com/i.test(lk)) driveLinks.add(lk);
          }
          pages.push({ url: u, title, textLength: text.length, text: text.slice(0, 25000) });
        }));
      }

      const jsonPath = path.join(absDir, 'pages_collected.json');
      fs.writeFileSync(jsonPath, JSON.stringify({ site: cfg.base, scrapedAt: new Date().toISOString(), pageCount: pages.length, pdfLinks: [...pdfLinks], driveLinks: [...driveLinks], pages }, null, 2));
      let sz = fs.statSync(jsonPath).size;

      const mdPath = path.join(absDir, 'ARCHIVE_INDEX.md');
      const md = [
        `# ${cfg.key} — Collected Pages & Extracted Links`,
        `- **Source:** ${cfg.base}`,
        `- **Pages Collected:** ${pages.length}`,
        `- **PDF Links:** ${pdfLinks.size} | **Drive Links:** ${driveLinks.size}`,
        '',
        '## Extracted PDF Links',
        ...[...pdfLinks].map(u => `- ${u}`),
        '',
        '## Extracted Google Drive Links',
        ...[...driveLinks].map(u => `- ${u}`),
        '',
        '## Collected Pages',
        ...pages.map((p, idx) => `${idx + 1}. [${p.title || p.url}](${p.url})`),
      ].join('\n');
      fs.writeFileSync(mdPath, md, 'utf8');
      sz += fs.statSync(mdPath).size;

      manifest.wave3Portals[cfg.key] = {
        sourceId: cfg.sourceId,
        webId: cfg.webId,
        base: cfg.base,
        dir: cfg.dir,
        status: pages.length >= 10 ? 'Completed' : (pages.length > 0 ? 'Partial' : 'Blocked'),
        posts: pages.length,
        pdfLinksFound: pdfLinks.size,
        driveLinksFound: driveLinks.size,
        pdfsDownloaded: 0,
        bytes: sz,
        scrapedAt: new Date().toISOString(),
      };
      totalPages += pages.length;
      totalBytes += sz;
      console.log(`  [OK] ${cfg.key.padEnd(24)} -> ${String(pages.length).padStart(3)} pages | ${String(pdfLinks.size).padStart(3)} PDF links | ${String(driveLinks.size).padStart(3)} Drive links | ${(sz / 1048576).toFixed(2)} MB`);
      saveManifest(manifest);
    } catch (e) {
      console.log(`  [ERR] ${cfg.key}: ${e.message}`);
    }
  }

  saveManifest(manifest);
  console.log(`\n=== WAVE 3B COMPLETE -> ${totalPages} pages collected | ${(totalBytes / 1048576).toFixed(2)} MB ===`);
})();
