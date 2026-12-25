const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CATALOG = require(path.join(ROOT, 'data', 'bou_deep_catalog.json'));
const OUT_MANIFEST = path.join(ROOT, 'data', 'bou_university_manifest.json');

// University-level BOU programs directly aligned with National University Arts, Social Science, Business, BEd/MEd & CSE
const UNI_PROGRAMS = new Set(['SSHL/BABSS', 'OS/BBS', 'OS/OSBBA', 'SOB/BBA', 'SOB/MBA', 'OS/OSMBA', 'SOB/CEMBA-CEMPA', 'SOE/BEd', 'SOE/MEd', 'SOE/bmed', 'SST/DCSA']);

function sanitize(s) {
  try { s = decodeURIComponent(s); } catch {}
  return s.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').replace(/\s+/g, '_').replace(/_+/g, '_').slice(0, 110);
}

async function downloadOne(item, outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 2000) {
    return { ok: true, bytes: fs.statSync(outPath).size, cached: true };
  }
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 35000);
  try {
    const r = await fetch(item.href, { redirect: 'follow', signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0' } });
    clearTimeout(t);
    if (!r.ok) return { ok: false, err: `HTTP ${r.status}` };
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 2000 || /^<!DOCTYPE|^<html/i.test(buf.slice(0, 32).toString('utf8').trim())) {
      return { ok: false, err: 'Not PDF' };
    }
    fs.writeFileSync(outPath, buf);
    return { ok: true, bytes: buf.length, cached: false };
  } catch (e) { clearTimeout(t); return { ok: false, err: e.cause?.code || e.name }; }
}

(async () => {
  // Filter to university-level BOU textbooks, preserving course subfolder structure (skip tiny Inner/Cover/Preliminary stubs)
  const targets = [];
  const seen = new Set();
  for (const it of CATALOG.items) {
    const m = it.href.match(/Books\/Text\/([^/]+\/[^/]+)\/(.+)$/i);
    if (!m) continue;
    const progKey = m[1];
    if (!UNI_PROGRAMS.has(progKey)) continue;
    const relAfterProg = m[2];
    if (/\/(Inner|Cover|Front|Content|Title|Preliminary)[^/]*\.pdf$/i.test(relAfterProg)) continue;
    if (seen.has(it.href)) continue;
    seen.add(it.href);

    const safeProg = progKey.replace('/', '_');
    const parts = relAfterProg.split('/').map(sanitize);
    const localRel = path.posix.join('downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/University_Full_Catalog', safeProg, ...parts);
    targets.push({ progKey: safeProg, title: it.title, href: it.href, localRel });
  }

  // Cap cleanly at up to 450 university-level PDFs across all 11 programs (balanced per program!)
  const byProg = {};
  for (const t of targets) {
    byProg[t.progKey] = byProg[t.progKey] || [];
    byProg[t.progKey].push(t);
  }
  const selected = [];
  for (const [pk, arr] of Object.entries(byProg)) {
    // Prefer whole-book PDFs first, then unit PDFs (up to 60 per program)
    const whole = arr.filter(x => !/unit[-_ ]?\d/i.test(x.href));
    const units = arr.filter(x => /unit[-_ ]?\d/i.test(x.href));
    const pick = [...whole, ...units].slice(0, 55);
    selected.push(...pick);
    console.log(`  Queued [${pk.padEnd(18)}] -> ${pick.length}/${arr.length} PDFs (${whole.length} whole-book, ${Math.max(0, pick.length - whole.length)} units)`);
  }

  console.log(`\nDownloading ${selected.length} BOU University Textbook PDFs (parallel x8)...`);
  let ok = 0, fail = 0, totalBytes = 0;
  const results = [];

  for (let i = 0; i < selected.length; i += 8) {
    const batch = selected.slice(i, i + 8);
    await Promise.all(batch.map(async t => {
      const r = await downloadOne(t, path.join(ROOT, t.localRel));
      if (r.ok) {
        ok++; totalBytes += r.bytes;
        results.push({ ...t, status: 'Completed', bytes: r.bytes });
      } else {
        fail++;
      }
    }));
    if ((i + 8) % 64 === 0 || i + 8 >= selected.length) {
      console.log(`  BOU Progress: ${Math.min(i + 8, selected.length)}/${selected.length} | OK: ${ok} | Fail: ${fail} | Size: ${(totalBytes / 1048576).toFixed(1)} MB`);
    }
  }

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify({
    updatedAt: new Date().toISOString(),
    totalCatalogUniversityPdfs: targets.length,
    downloaded: ok,
    failed: fail,
    bytes: totalBytes,
    files: results,
  }, null, 2));
  console.log(`\nDONE BOU University Books -> ${ok}/${selected.length} PDFs downloaded (${(totalBytes / 1048576).toFixed(1)} MB)`);
})();
