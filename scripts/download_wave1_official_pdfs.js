const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT_DIR, 'data', 'download_manifest.json');
const CATALOG_PATH = path.join(ROOT_DIR, 'data', 'official_pdfs_catalog.json');

function loadManifest() {
  if (fs.existsSync(MANIFEST_PATH)) {
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  }
  return { updatedAt: null, nuFiles: {}, githubRepos: {}, officialPdfs: {} };
}

function saveManifest(m) {
  m.updatedAt = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2));
}

function sanitizeFilename(name) {
  try { name = decodeURIComponent(name); } catch {}
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 135);
}

async function extractPdfsFromPage(url, maxLinks = 40) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(url, {
      redirect: 'follow',
      signal: c.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    });
    clearTimeout(t);
    if (!r.ok) return { ok: false, status: r.status, pdfs: [] };
    const html = await r.text();
    const re = /<a[^>]+href=["']([^"']+\.(?:pdf|zip|docx?)(?:\?[^"']*)?)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    const map = new Map();
    while ((m = re.exec(html)) !== null) {
      let href = m[1].trim();
      const text = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      try {
        const full = new URL(href, r.url).toString();
        if (!map.has(full)) map.set(full, text || full.split('/').pop());
      } catch {}
    }
    return {
      ok: true,
      status: r.status,
      pdfs: [...map.entries()].slice(0, maxLinks).map(([href, text]) => ({ href, text })),
    };
  } catch (e) {
    clearTimeout(t);
    return { ok: false, status: 'ERR', error: e.cause?.code || e.name, pdfs: [] };
  }
}

const TARGET_PORTALS = [
  // Official Govt & Tax/VAT/Customs/Exam Portals
  { key: 'BPSC', sourceId: 'SRC-001', webId: 'WEB-12', url: 'https://bpsc.gov.bd/', dir: 'downloads/01_BCS/00_Official_BPSC', max: 25 },
  { key: 'MoF_EconomicReview', sourceId: 'SRC-002', webId: 'WEB-08', url: 'https://mof.gov.bd/', dir: 'downloads/01_BCS/00_Official_BPSC/Economic_Review', max: 25 },
  { key: 'BB_Official', sourceId: 'SRC-020', webId: 'WEB-13', url: 'https://www.bb.org.bd/en/index.php/publication/publictn/0/10', dir: 'downloads/02_Govt_Banks/00_Official_BB_BSC', max: 20 },
  { key: 'BIBM', sourceId: 'SRC-021', webId: 'WEB-14', url: 'https://www.bibm.org.bd/', dir: 'downloads/02_Govt_Banks/00_Official_BB_BSC/BIBM', max: 20 },
  { key: 'NBR_Main', sourceId: 'SRC-049', webId: 'WEB-02', url: 'https://nbr.gov.bd/', dir: 'downloads/06_Tax_VAT_Customs_CNF/00_Official_NBR_Acts', max: 35 },
  { key: 'NBR_IncomeTax', sourceId: 'SRC-049', webId: 'WEB-02', url: 'https://nbr.gov.bd/regulations/acts/income-tax-acts/eng', dir: 'downloads/06_Tax_VAT_Customs_CNF/00_Official_NBR_Acts/Income_Tax', max: 25 },
  { key: 'NBR_VAT', sourceId: 'SRC-049', webId: 'WEB-02', url: 'https://nbr.gov.bd/regulations/acts/vat-acts/eng', dir: 'downloads/06_Tax_VAT_Customs_CNF/00_Official_NBR_Acts/VAT', max: 25 },
  { key: 'NBR_Customs', sourceId: 'SRC-049', webId: 'WEB-02', url: 'https://nbr.gov.bd/regulations/acts/customs-acts/eng', dir: 'downloads/06_Tax_VAT_Customs_CNF/00_Official_NBR_Acts/Customs', max: 25 },
  { key: 'NBR_Rules_VAT', sourceId: 'SRC-049', webId: 'WEB-02', url: 'https://nbr.gov.bd/regulations/rules/vat-rules/eng', dir: 'downloads/06_Tax_VAT_Customs_CNF/00_Official_NBR_Acts/VAT_Rules', max: 20 },
  { key: 'NBR_Rules_Customs', sourceId: 'SRC-049', webId: 'WEB-02', url: 'https://nbr.gov.bd/regulations/rules/customs-rules/eng', dir: 'downloads/06_Tax_VAT_Customs_CNF/00_Official_NBR_Acts/Customs_Rules', max: 20 },
  { key: 'BD_Customs', sourceId: 'SRC-050', webId: 'WEB-03', url: 'https://bangladeshcustoms.gov.bd/', dir: 'downloads/06_Tax_VAT_Customs_CNF/04_CNF_Agent_Prep/Bangladesh_Customs', max: 25 },
  { key: 'CEVTA', sourceId: 'SRC-051', webId: 'WEB-04', url: 'https://cevta.gov.bd/', dir: 'downloads/06_Tax_VAT_Customs_CNF/04_CNF_Agent_Prep/CEVTA', max: 20 },
  { key: 'MinCom', sourceId: 'SRC-052', webId: 'WEB-07', url: 'https://mincom.gov.bd/', dir: 'downloads/06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws/MinCom_Trade', max: 20 },
  { key: 'BJSC', sourceId: 'SRC-061', webId: 'WEB-18', url: 'https://bjsc.gov.bd/', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary', max: 25 },

  // Bangladesh Open University (BOU) Official Free University Textbooks & Guides
  { key: 'BOU_Home_Guides', sourceId: 'SRC-094', webId: 'WEB-23', url: 'https://ebookbou.edu.bd/', dir: 'downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/00_Program_Guides', max: 40 },
  { key: 'BOU_BA_BSS', sourceId: 'SRC-094', webId: 'WEB-23', url: 'https://ebookbou.edu.bd/ba_bss.php', dir: 'downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/BA_BSS', max: 35 },
  { key: 'BOU_BBS', sourceId: 'SRC-094', webId: 'WEB-23', url: 'https://ebookbou.edu.bd/bbs.php', dir: 'downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/BBS', max: 25 },
  { key: 'BOU_BBA_EN', sourceId: 'SRC-094', webId: 'WEB-23', url: 'https://ebookbou.edu.bd/bba.php', dir: 'downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/BBA_English', max: 25 },
  { key: 'BOU_BBA_BN', sourceId: 'SRC-094', webId: 'WEB-23', url: 'https://ebookbou.edu.bd/osbba.php', dir: 'downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/BBA_Bangla', max: 25 },
  { key: 'BOU_MBA', sourceId: 'SRC-094', webId: 'WEB-23', url: 'https://ebookbou.edu.bd/mba.php', dir: 'downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/MBA', max: 20 },
  { key: 'BOU_BEd', sourceId: 'SRC-094', webId: 'WEB-23', url: 'https://ebookbou.edu.bd/b_ed.php', dir: 'downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/BEd', max: 20 },
  { key: 'BOU_DCSA', sourceId: 'SRC-094', webId: 'WEB-23', url: 'https://ebookbou.edu.bd/dcsa.php', dir: 'downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/DCSA_ComputerScience', max: 20 },
  { key: 'BOU_SSC', sourceId: 'SRC-094', webId: 'WEB-23', url: 'https://ebookbou.edu.bd/ssc.php', dir: 'downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/SSC', max: 20 },
  { key: 'BOU_HSC', sourceId: 'SRC-094', webId: 'WEB-23', url: 'https://ebookbou.edu.bd/hsc.php', dir: 'downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/HSC', max: 20 },
];

async function downloadFile(item, retries = 1) {
  const cleanUrlNoQuery = item.href.split('?')[0];
  const rawName = cleanUrlNoQuery.split('/').pop() || 'document.pdf';
  const safeName = sanitizeFilename(rawName);
  const relPath = `${item.dir}/${safeName}`;
  const absPath = path.join(ROOT_DIR, relPath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });

  if (fs.existsSync(absPath)) {
    const st = fs.statSync(absPath);
    if (st.size > 512) return { status: 'Completed', bytes: st.size, localPath: relPath, cached: true };
  }

  let lastErr = '';
  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    const c = new AbortController();
    const timer = setTimeout(() => c.abort(), 45000);
    try {
      const r = await fetch(new URL(item.href).toString(), {
        redirect: 'follow',
        signal: c.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      });
      clearTimeout(timer);
      if (!r.ok) { lastErr = `HTTP ${r.status}`; continue; }
      const buf = Buffer.from(await r.arrayBuffer());
      const head = buf.slice(0, 64).toString('utf8').trim();
      if (buf.length < 256 || /^<!DOCTYPE html|^<html/i.test(head)) {
        lastErr = `Non-binary response (${buf.length} bytes)`;
        continue;
      }
      fs.writeFileSync(absPath, buf);
      return { status: 'Completed', bytes: buf.length, localPath: relPath, cached: false };
    } catch (e) {
      clearTimeout(timer);
      lastErr = e.cause?.code || e.name || e.message;
    }
  }
  return { status: 'Blocked', bytes: 0, localPath: '', error: lastErr };
}

(async () => {
  console.log(`Crawling ${TARGET_PORTALS.length} official portals for direct PDFs...`);
  const discovered = [];
  const seen = new Set();

  for (const p of TARGET_PORTALS) {
    const res = await extractPdfsFromPage(p.url, p.max);
    console.log(`  [${res.ok ? 'OK' : 'SKIP'}] ${p.key.padEnd(20)} -> ${res.pdfs.length} PDFs (${res.status}${res.error ? ' ' + res.error : ''})`);
    for (const f of res.pdfs) {
      if (!seen.has(f.href)) {
        seen.add(f.href);
        discovered.push({
          key: p.key,
          sourceId: p.sourceId,
          webId: p.webId,
          dir: p.dir,
          title: f.text,
          href: f.href,
        });
      }
    }
  }

  fs.writeFileSync(CATALOG_PATH, JSON.stringify({ crawledAt: new Date().toISOString(), count: discovered.length, items: discovered }, null, 2));
  console.log(`\nDiscovered ${discovered.length} unique direct official PDFs. Downloading...`);

  const manifest = loadManifest();
  manifest.officialPdfs = manifest.officialPdfs || {};

  const concurrency = 6;
  let ok = 0, fail = 0, totalBytes = 0;

  for (let i = 0; i < discovered.length; i += concurrency) {
    const batch = discovered.slice(i, i + concurrency);
    await Promise.all(batch.map(async item => {
      const r = await downloadFile(item);
      manifest.officialPdfs[item.href] = {
        key: item.key,
        sourceId: item.sourceId,
        webId: item.webId,
        title: item.title,
        status: r.status,
        bytes: r.bytes,
        localPath: r.localPath,
        error: r.error || null,
        downloadedAt: new Date().toISOString(),
      };
      if (r.status === 'Completed') { ok++; totalBytes += r.bytes; }
      else { fail++; }
    }));
    if ((i + concurrency) % 30 === 0 || i + concurrency >= discovered.length) {
      saveManifest(manifest);
      console.log(`Progress: ${Math.min(i + concurrency, discovered.length)}/${discovered.length} | OK: ${ok} | Failed: ${fail} | Size: ${(totalBytes / 1048576).toFixed(2)} MB`);
    }
  }

  saveManifest(manifest);
  console.log(`\nDONE Official PDFs -> Completed: ${ok}/${discovered.length} | Failed: ${fail} | Total: ${(totalBytes / 1048576).toFixed(2)} MB`);
})();
