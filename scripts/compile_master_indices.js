const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'data', 'download_manifest.json');

function sanitizeFilename(name) {
  try { name = decodeURIComponent(name); } catch {}
  return name.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').replace(/\s+/g, '_').replace(/_+/g, '_').slice(0, 120);
}

async function downloadPdfsForPortal(portalKey, dirRel, pdfUrls, maxPdfs = 35) {
  const unique = [...new Set(pdfUrls)].slice(0, maxPdfs);
  if (unique.length === 0) return { downloaded: 0, bytes: 0 };
  const pdfDir = path.join(ROOT, dirRel, 'direct_pdfs');
  fs.mkdirSync(pdfDir, { recursive: true });
  let downloaded = 0, bytes = 0;

  for (let i = 0; i < unique.length; i += 5) {
    const batch = unique.slice(i, i + 5);
    await Promise.all(batch.map(async u => {
      const rawName = (u.split('?')[0].split('/').pop() || 'doc.pdf');
      const outPath = path.join(pdfDir, sanitizeFilename(rawName));
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 1000) {
        downloaded++; bytes += fs.statSync(outPath).size; return;
      }
      const c = new AbortController(); const t = setTimeout(() => c.abort(), 20000);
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
  console.log(`  [PDFs] ${portalKey.padEnd(22)} -> ${downloaded}/${unique.length} downloaded (${(bytes / 1048576).toFixed(2)} MB)`);
  return { downloaded, bytes };
}

(async () => {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const portals = manifest.wave3Portals || {};

  // 1. Download direct PDFs discovered in Wave 3B sitemap portals
  console.log('=== 1. DOWNLOADING DIRECT PDFs FROM WAVE 3B PORTALS ===');
  for (const key of ['masterclass_com_bd', 'eea_bd', 'nubd24_com', 'biddabari_com', 'vattaxbd_net']) {
    const p = portals[key];
    if (!p) continue;
    const jsonPath = path.join(ROOT, p.dir, 'pages_collected.json');
    if (!fs.existsSync(jsonPath)) continue;
    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    const res = await downloadPdfsForPortal(key, p.dir, data.pdfLinks || [], 35);
    p.pdfsDownloaded = (p.pdfsDownloaded || 0) + res.downloaded;
    p.bytes = (p.bytes || 0) + res.bytes;
  }

  // 2. Compile Master Deduplicated Google Drive Links Index across ALL collected portals
  console.log('\n=== 2. COMPILING MASTER GOOGLE DRIVE LINKS INDEX ===');
  const driveByPortal = {};
  const globalSeen = new Set();
  for (const [key, p] of Object.entries(portals)) {
    const f1 = path.join(ROOT, p.dir, 'posts_full.json');
    const f2 = path.join(ROOT, p.dir, 'pages_collected.json');
    const srcFile = fs.existsSync(f1) ? f1 : (fs.existsSync(f2) ? f2 : null);
    if (!srcFile) continue;
    const data = JSON.parse(fs.readFileSync(srcFile, 'utf8'));
    const entries = [];
    if (Array.isArray(data.posts)) {
      for (const post of data.posts) {
        for (const d of (post.drives || [])) {
          if (!globalSeen.has(d)) {
            globalSeen.add(d);
            entries.push({ title: post.title || 'Untitled', postUrl: post.url, driveUrl: d });
          }
        }
      }
    } else if (Array.isArray(data.driveLinks)) {
      for (const d of data.driveLinks) {
        if (!globalSeen.has(d)) {
          globalSeen.add(d);
          entries.push({ title: key, postUrl: p.base, driveUrl: d });
        }
      }
    }
    if (entries.length > 0) driveByPortal[key] = entries;
  }

  const mdLines = [
    '# Master Google Drive Links Index (Extracted from Collected Bangladesh Exam & NU Portals)',
    '',
    `> **Total Unique Public Google Drive Links Discovered:** ${globalSeen.size}`,
    `> **Generated:** ${new Date().toISOString()}`,
    '',
  ];
  for (const [key, items] of Object.entries(driveByPortal)) {
    mdLines.push(`## ${key} (${items.length} unique Drive links)`);
    items.forEach((it, idx) => {
      mdLines.push(`${idx + 1}. **${it.title}** — [Drive Link](${it.driveUrl}) *(via [source](${it.postUrl}))*`);
    });
    mdLines.push('');
  }
  const mdOut = path.join(ROOT, 'downloads', 'MASTER_GOOGLE_DRIVE_LINKS_INDEX.md');
  fs.writeFileSync(mdOut, mdLines.join('\n'), 'utf8');

  // Save compact summary counts in data/ (no private links, just counts!)
  const summary = {
    generatedAt: new Date().toISOString(),
    totalUniqueDriveLinks: globalSeen.size,
    byPortal: Object.fromEntries(Object.entries(driveByPortal).map(([k, v]) => [k, v.length])),
  };
  fs.writeFileSync(path.join(ROOT, 'data', 'extracted_drive_links_summary.json'), JSON.stringify(summary, null, 2));

  manifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log(`  [OK] Indexed ${globalSeen.size} unique public Google Drive links -> downloads/MASTER_GOOGLE_DRIVE_LINKS_INDEX.md`);
})();
