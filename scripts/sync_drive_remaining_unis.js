#!/usr/bin/env node
/**
 * Syncs remaining Drive university structured JSON/CSV sources from
 * `BD_University_Admission_Question_Bank` into:
 *   `downloads/14_All_Universities_Exact_Outputs/00_drive_extra_sources/`
 *
 * Targets (via env JSON `C365_DRIVE_EXTRA_TARGETS`):
 *   IUT (json_mcq), MIST (json_written), BUTEX (json_mcq + json_written),
 *   NU (real_mcq_exams + by_subject), Other_Public_Universities (real_mcq_exams + by_subject),
 *   Medical_MBBS (MBBS_csv).
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'downloads', '14_All_Universities_Exact_Outputs', '00_drive_extra_sources');
const TARGETS_JSON = process.env.C365_DRIVE_EXTRA_TARGETS;

if (!TARGETS_JSON) {
  console.error('Set C365_DRIVE_EXTRA_TARGETS env var with JSON array of { name, id }.');
  process.exit(1);
}

const targets = JSON.parse(TARGETS_JSON);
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

const downloaded = [];

function walk(folderId, localDir, relPath) {
  fs.mkdirSync(localDir, { recursive: true });
  const res = runGdrive(['readonly', 'ls', folderId, '--max', '200', '--json'], true);
  const items = res.files || res.items || (Array.isArray(res) ? res : []);
  for (const item of items) {
    if (item.mimeType === 'application/vnd.google-apps.folder') {
      if (/^pdfs$|^text_and_images$/i.test(item.name)) {
        console.log(`  [skip] ${relPath}/${item.name}`);
        continue;
      }
      walk(item.id, path.join(localDir, safeName(item.name)), `${relPath}/${item.name}`);
    } else if (/\.(json|csv|md)$/i.test(item.name)) {
      const outPath = path.join(localDir, safeName(item.name));
      const size = Number(item.size || 0);
      if (fs.existsSync(outPath) && fs.statSync(outPath).size === size && size > 0) {
        downloaded.push({ rel: `${relPath}/${item.name}`, status: 'cached', size });
        continue;
      }
      console.log(`  [download] ${relPath}/${item.name} (${(size / 1024).toFixed(1)} KB)`);
      runGdrive(['readonly', 'download', item.id, '--out', `"${outPath}"`]);
      downloaded.push({ rel: `${relPath}/${item.name}`, status: 'downloaded', size: fs.statSync(outPath).size });
    }
  }
}

for (const t of targets) {
  console.log(`\nSyncing ${t.name}...`);
  walk(t.id, path.join(OUT_DIR, safeName(t.name)), t.name);
}

fs.writeFileSync(path.join(OUT_DIR, 'sync_manifest.json'), JSON.stringify({ syncedAt: new Date().toISOString(), count: downloaded.length, files: downloaded }, null, 2), 'utf8');
console.log(`\nDONE! Synced ${downloaded.length} files into ${OUT_DIR}`);
