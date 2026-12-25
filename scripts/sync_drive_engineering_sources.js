#!/usr/bin/env node
/**
 * Syncs all structured JSON sources for BUET, KUET, RUET, CUET, and CKRUET
 * from the owner's Google Drive (`BD_University_Admission_Question_Bank`)
 * into `downloads/13_Engineering_Exact_Outputs/00_drive_raw_json/`.
 *
 * Environment Variables:
 *   AGY_ACCOUNT            - Google Drive account
 *   C365_DRIVE_BUET_ID     - Drive folder ID for BUET
 *   C365_DRIVE_CKRUET_ID   - Drive folder ID for Engineering_Cluster_CKRUET
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'downloads', '13_Engineering_Exact_Outputs', '00_drive_raw_json');
const BUET_ID = process.env.C365_DRIVE_BUET_ID;
const CKRUET_ID = process.env.C365_DRIVE_CKRUET_ID;

if (!BUET_ID || !CKRUET_ID) {
  console.error('Set C365_DRIVE_BUET_ID and C365_DRIVE_CKRUET_ID environment variables.');
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

function runGdrive(args, expectJson = false) {
  let delay = 2000;
  for (let attempt = 1; attempt <= 6; attempt++) {
    try {
      const out = execFileSync('gdrive', args, {
        encoding: 'utf8',
        shell: true,
        maxBuffer: 25 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      return expectJson ? (out.trim() ? JSON.parse(out.trim()) : {}) : out.trim();
    } catch (err) {
      const msg = String(err.stderr || err.stdout || err.message || '');
      if (/403|429|rateLimit|timeout|ECONNRESET/i.test(msg) && attempt < 6) {
        console.warn(`  [retry ${attempt}/6] waiting ${delay}ms...`);
        const end = Date.now() + delay;
        while (Date.now() < end) {}
        delay = Math.min(delay * 2, 30000);
        continue;
      }
      throw new Error(`gdrive ${args.join(' ')} failed: ${msg}`);
    }
  }
}

function safeName(s) {
  return String(s).replace(/[<>:"/\\|?*]+/g, '_').replace(/\s+/g, '_');
}

const manifest = { syncedAt: new Date().toISOString(), files: [] };

function walkAndDownloadJson(folderId, localDir, relPath) {
  fs.mkdirSync(localDir, { recursive: true });
  const res = runGdrive(['readonly', 'ls', folderId, '--max', '200', '--json'], true);
  const items = res.files || res.items || (Array.isArray(res) ? res : []);
  for (const item of items) {
    if (item.mimeType === 'application/vnd.google-apps.folder') {
      // Skip large PDF folders for now; focus on structured JSONs
      if (/^pdfs$|^Archive_Engineering|^msc_cse$/i.test(item.name)) {
        console.log(`  [skip folder] ${relPath}/${item.name}`);
        continue;
      }
      walkAndDownloadJson(item.id, path.join(localDir, safeName(item.name)), `${relPath}/${item.name}`);
    } else if (/\.json$/i.test(item.name)) {
      const outPath = path.join(localDir, safeName(item.name));
      const size = Number(item.size || 0);
      if (fs.existsSync(outPath) && fs.statSync(outPath).size === size && size > 0) {
        manifest.files.push({ relPath: `${relPath}/${item.name}`, localPath: path.relative(OUT_DIR, outPath), size, status: 'cached' });
        continue;
      }
      console.log(`  [download] ${relPath}/${item.name} (${(size / 1024).toFixed(1)} KB)`);
      runGdrive(['readonly', 'download', item.id, '--out', `"${outPath}"`]);
      manifest.files.push({ relPath: `${relPath}/${item.name}`, localPath: path.relative(OUT_DIR, outPath), size: fs.statSync(outPath).size, status: 'downloaded' });
    }
  }
}

console.log('Syncing BUET JSONs from Drive...');
walkAndDownloadJson(BUET_ID, path.join(OUT_DIR, 'BUET'), 'BUET');

console.log('Syncing Engineering_Cluster_CKRUET (CKRUET/CUET/KUET/RUET) JSONs from Drive...');
walkAndDownloadJson(CKRUET_ID, path.join(OUT_DIR, 'Engineering_Cluster_CKRUET'), 'Engineering_Cluster_CKRUET');

fs.writeFileSync(path.join(OUT_DIR, 'sync_manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
console.log(`\nDONE! Synced ${manifest.files.length} JSON files into ${OUT_DIR}`);
