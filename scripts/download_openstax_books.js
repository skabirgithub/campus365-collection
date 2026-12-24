const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'data', 'download_manifest.json');

const OPENSTAX_TARGETS = [
  { slug: 'principles-economics-3e', dept: 'Economics' },
  { slug: 'principles-financial-accounting', dept: 'Accounting' },
  { slug: 'principles-managerial-accounting', dept: 'Accounting' },
  { slug: 'principles-finance', dept: 'Finance_and_Banking' },
  { slug: 'principles-management', dept: 'Management' },
  { slug: 'principles-marketing', dept: 'Marketing' },
  { slug: 'university-physics-volume-1', dept: 'Physics' },
  { slug: 'chemistry-2e', dept: 'Chemistry' },
  { slug: 'calculus-volume-1', dept: 'Mathematics' },
  { slug: 'introductory-statistics-2e', dept: 'Statistics' },
  { slug: 'biology-2e', dept: 'Botany_Zoology' },
  { slug: 'introduction-sociology-3e', dept: 'Sociology' },
  { slug: 'psychology-2e', dept: 'Psychology' },
  { slug: 'introduction-political-science', dept: 'Political_Science' },
  { slug: 'introduction-philosophy', dept: 'Philosophy' },
  { slug: 'introduction-business', dept: 'BBA_Professional' },
  { slug: 'introduction-python-programming', dept: 'CSE_Professional' },
];

async function getPdfUrlFromBookPage(slug) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(`https://openstax.org/apps/cms/api/v2/pages/?type=books.Book&slug=${encodeURIComponent(slug)}&fields=*`, {
      signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    clearTimeout(t);
    if (!r.ok) return null;
    const d = await r.json();
    const item = d.items?.[0];
    return item?.low_resolution_pdf_url || item?.high_resolution_pdf_url || null;
  } catch { clearTimeout(t); return null; }
}

(async () => {
  const absDir = path.join(ROOT, 'downloads/09_Core_Books_And_Libraries/05_Open_Academic_Books/OpenStax_NU_Textbooks');
  fs.mkdirSync(absDir, { recursive: true });
  let ok = 0, bytes = 0;

  console.log(`Fetching OpenStax CC-BY PDF URLs for ${OPENSTAX_TARGETS.length} core NU subjects...`);
  for (let i = 0; i < OPENSTAX_TARGETS.length; i += 3) {
    const batch = OPENSTAX_TARGETS.slice(i, i + 3);
    await Promise.all(batch.map(async tgt => {
      const subDir = path.join(absDir, tgt.dept);
      fs.mkdirSync(subDir, { recursive: true });
      const outPath = path.join(subDir, `${tgt.slug}.pdf`);
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 50000) {
        ok++; bytes += fs.statSync(outPath).size;
        console.log(`  [CACHED] ${tgt.dept}/${tgt.slug}.pdf`);
        return;
      }
      const pdfUrl = await getPdfUrlFromBookPage(tgt.slug);
      if (!pdfUrl) { console.log(`  [SKIP] ${tgt.slug} (no PDF URL)`); return; }
      const c = new AbortController(); const t = setTimeout(() => c.abort(), 90000);
      try {
        const r = await fetch(pdfUrl, { redirect: 'follow', signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0' } });
        clearTimeout(t);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const buf = Buffer.from(await r.arrayBuffer());
        fs.writeFileSync(outPath, buf);
        ok++; bytes += buf.length;
        console.log(`  [OK] ${tgt.dept}/${tgt.slug}.pdf (${(buf.length / 1048576).toFixed(1)} MB)`);
      } catch (e) { clearTimeout(t); console.log(`  [FAIL] ${tgt.slug}: ${e.message}`); }
    }));
  }

  const m = fs.existsSync(MANIFEST_PATH) ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) : {};
  m.wave2BooksAndLaws = m.wave2BooksAndLaws || {};
  m.wave2BooksAndLaws.openStax = {
    status: ok >= 10 ? 'Completed' : (ok > 0 ? 'Partial' : 'Blocked'),
    files: ok,
    bytes,
    dir: 'downloads/09_Core_Books_And_Libraries/05_Open_Academic_Books/OpenStax_NU_Textbooks',
  };
  m.updatedAt = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2));
  console.log(`\nDONE OpenStax -> ${ok}/${OPENSTAX_TARGETS.length} textbooks (${(bytes / 1048576).toFixed(1)} MB)`);
})();
