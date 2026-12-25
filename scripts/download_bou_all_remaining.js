const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CATALOG = require(path.join(ROOT, 'data', 'bou_deep_catalog.json'));
const OUT_MANIFEST = path.join(ROOT, 'data', 'bou_full_download_manifest.json');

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
  const t = setTimeout(() => c.abort(), 40000);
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
  const targets = [];
  const seen = new Set();
  for (const it of CATALOG.items) {
    if (seen.has(it.href)) continue;
    seen.add(it.href);
    const m = it.href.match(/Books\/Text\/([^/]+\/[^/]+)\/(.+)$/i);
    if (!m) continue;
    const progKey = m[1].replace('/', '_');
    const relAfterProg = m[2];
    if (/\/(Inner|Cover|Front|Content|Title|Preliminary)[^/]*\.pdf$/i.test(relAfterProg)) continue;
    const parts = relAfterProg.split('/').map(sanitize);
    const localRel = path.posix.join('downloads/09_Core_Books_And_Libraries/02_BOU_Open_Textbooks/University_Full_Catalog', progKey, ...parts);
    targets.push({ progKey, title: it.title, href: it.href, localRel });
  }

  console.log(`Downloading ALL ${targets.length} unique BOU PDFs (caching already-saved files, concurrency x10)...`);
  let ok = 0, cached = 0, newly = 0, fail = 0, totalBytes = 0;
  const byProg = {};

  for (let i = 0; i < targets.length; i += 10) {
    const batch = targets.slice(i, i + 10);
    await Promise.all(batch.map(async t => {
      const r = await downloadOne(t, path.join(ROOT, t.localRel));
      if (r.ok) {
        ok++; totalBytes += r.bytes;
        if (r.cached) cached++; else newly++;
        byProg[t.progKey] = (byProg[t.progKey] || 0) + 1;
      } else {
        fail++;
      }
    }));
    if ((i + 10) % 200 === 0 || i + 10 >= targets.length) {
      console.log(`  BOU All Progress: ${Math.min(i + 10, targets.length)}/${targets.length} | OK: ${ok} (new: ${newly}, cached: ${cached}) | Fail: ${fail} | Size: ${(totalBytes / 1048576).toFixed(1)} MB`);
    }
  }

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify({
    updatedAt: new Date().toISOString(),
    totalAttempted: targets.length,
    downloadedTotal: ok,
    newlyDownloaded: newly,
    cached,
    failed: fail,
    bytes: totalBytes,
    byProgram: byProg,
  }, null, 2));
  console.log(`\nDONE ALL BOU PDFs -> ${ok}/${targets.length} PDFs (${(totalBytes / 1048576).toFixed(1)} MB)`);
})();
