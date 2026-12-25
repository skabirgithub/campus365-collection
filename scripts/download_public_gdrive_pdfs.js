const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(__dirname, '..');
const INDEX_MD = path.join(ROOT, 'downloads/MASTER_GOOGLE_DRIVE_LINKS_INDEX.md');
const OUT_BASE = path.join(ROOT, 'downloads/10_Public_Drive_Collections');
const OUT_MANIFEST = path.join(ROOT, 'data/gdrive_public_downloads_manifest.json');

function sanitize(s) {
  return String(s || 'file').replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').replace(/\s+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, 100);
}

function extractDriveId(url) {
  let m = url.match(/\/file\/d\/([a-zA-Z0-9_-]{20,})/);
  if (m) return { type: 'file', id: m[1] };
  m = url.match(/\/folders\/([a-zA-Z0-9_-]{20,})/);
  if (m) return { type: 'folder', id: m[1] };
  m = url.match(/[?&]id=([a-zA-Z0-9_-]{20,})/);
  if (m) return { type: 'file', id: m[1] };
  return null;
}

async function runGdrive(args, timeoutMs = 45000) {
  try {
    const { stdout } = await execFileAsync('gdrive', args, { timeout: timeoutMs, maxBuffer: 5 * 1024 * 1024, shell: true });
    return { ok: true, stdout };
  } catch (e) {
    return { ok: false, err: (e.stderr || e.message || '').slice(0, 200) };
  }
}

(async () => {
  if (!fs.existsSync(INDEX_MD)) {
    console.log('Missing MASTER_GOOGLE_DRIVE_LINKS_INDEX.md');
    process.exit(1);
  }
  const lines = fs.readFileSync(INDEX_MD, 'utf8').split(/\r?\n/);
  let currentPortal = 'misc';
  const byPortal = {};
  const seenIds = new Set();

  for (const line of lines) {
    const h = line.match(/^##\s+([^\s(]+)/);
    if (h) { currentPortal = h[1]; continue; }
    const lm = line.match(/^\d+\.\s+\*\*(.*?)\*\*\s+—\s+\[Drive Link\]\((https?:\/\/[^)]+)\)/);
    if (!lm) continue;
    const title = lm[1];
    const url = lm[2];
    const parsed = extractDriveId(url);
    if (!parsed || parsed.type !== 'file' || seenIds.has(parsed.id)) continue;
    seenIds.add(parsed.id);
    byPortal[currentPortal] = byPortal[currentPortal] || [];
    byPortal[currentPortal].push({ portal: currentPortal, title, url, id: parsed.id });
  }

  // Balanced high-value selection across portals (prioritize talimit, exambd, admissionwar, courstika, mmritbd, eea, zanobd, masterclass, engineeringclassroom, wikijana, educationsinbd)
  const priorityOrder = ['talimit_net', 'mmritbd_com', 'courstika_com', 'eea_bd', 'zanobd_com', 'masterclass_com_bd', 'engineeringclassroom_com', 'educationsinbd_com', 'wikijana_com', 'exambd_net', 'admissionwar_com', 'nubd24_com', 'porikha_com'];
  const caps = { talimit_net: 40, mmritbd_com: 30, courstika_com: 30, eea_bd: 20, zanobd_com: 10, masterclass_com_bd: 10, engineeringclassroom_com: 10, educationsinbd_com: 15, wikijana_com: 20, exambd_net: 35, admissionwar_com: 35, nubd24_com: 10, porikha_com: 10 };

  const queue = [];
  for (const pk of priorityOrder) {
    const arr = byPortal[pk] || [];
    const pick = arr.slice(0, caps[pk] || 15);
    queue.push(...pick);
    if (pick.length > 0) console.log(`  Queued [${pk.padEnd(24)}] -> ${pick.length}/${arr.length} public Drive files`);
  }

  console.log(`\nChecking & downloading up to ${queue.length} public Google Drive PDFs/docs via gdrive readonly (concurrency x4)...`);
  let ok = 0, skipped = 0, totalBytes = 0;
  const downloaded = [];

  for (let i = 0; i < queue.length; i += 4) {
    const batch = queue.slice(i, i + 4);
    await Promise.all(batch.map(async item => {
      // 1. Check metadata via gdrive readonly info --json
      const infoRes = await runGdrive(['readonly', 'info', item.id, '--json'], 20000);
      if (!infoRes.ok) { skipped++; return; }
      let meta;
      try { meta = JSON.parse(infoRes.stdout); } catch { skipped++; return; }
      const size = Number(meta.size || 0);
      const mime = String(meta.mimeType || '');
      const name = meta.name || `${sanitize(item.title)}.pdf`;
      // Only download reasonable-sized PDF/EPUB/DOCX/ZIP files (< 45 MB)
      if (!/(pdf|epub|zip|wordprocessing|msword)/i.test(mime) && !/\.(pdf|epub|docx?|zip)$/i.test(name)) {
        skipped++; return;
      }
      if (size > 45 * 1024 * 1024) { skipped++; return; }

      const portalDir = path.join(OUT_BASE, item.portal);
      fs.mkdirSync(portalDir, { recursive: true });
      const safeName = sanitize(name.replace(/\.[^.]+$/, '')) + (path.extname(name) || '.pdf');
      const outPath = path.join(portalDir, safeName);

      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 1000) {
        const sz = fs.statSync(outPath).size;
        ok++; totalBytes += sz;
        downloaded.push({ portal: item.portal, id: item.id, title: item.title, fileName: name, bytes: sz, localPath: path.relative(ROOT, outPath).replace(/\\/g, '/') });
        return;
      }

      const dlRes = await runGdrive(['readonly', 'download', item.id, '--out', outPath], 60000);
      if (dlRes.ok && fs.existsSync(outPath) && fs.statSync(outPath).size > 1000) {
        const sz = fs.statSync(outPath).size;
        ok++; totalBytes += sz;
        downloaded.push({ portal: item.portal, id: item.id, title: item.title, fileName: name, bytes: sz, localPath: path.relative(ROOT, outPath).replace(/\\/g, '/') });
      } else {
        skipped++;
        if (fs.existsSync(outPath) && fs.statSync(outPath).size < 1000) fs.unlinkSync(outPath);
      }
    }));
    if ((i + 4) % 24 === 0 || i + 4 >= queue.length) {
      console.log(`  GDrive Progress: ${Math.min(i + 4, queue.length)}/${queue.length} | Downloaded: ${ok} | Skipped/Dead: ${skipped} | Size: ${(totalBytes / 1048576).toFixed(1)} MB`);
    }
  }

  const byPortalStats = {};
  for (const d of downloaded) byPortalStats[d.portal] = (byPortalStats[d.portal] || 0) + 1;
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify({
    updatedAt: new Date().toISOString(),
    queued: queue.length,
    downloaded: ok,
    skipped,
    bytes: totalBytes,
    byPortal: byPortalStats,
    files: downloaded,
  }, null, 2));
  console.log(`\nDONE PUBLIC GDRIVE -> ${ok}/${queue.length} files downloaded (${(totalBytes / 1048576).toFixed(1)} MB)`);
  console.log('By portal:', byPortalStats);
})();
