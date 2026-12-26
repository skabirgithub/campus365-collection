#!/usr/bin/env node
/**
 * Syncs Campus365 Exact Gold Publications to Google Drive:
 *   1. Engineering (`BUET`, `KUET`, `RUET`, `CUET`, `CKRUET`) ->
 *        - Drive `Publication/<UNI>/` (HTMLs, Set ZIPs, TRACKER.md, index.html)
 *        - Drive `Resources and Books/13_Engineering_Exact_Outputs/` (Complete archive ZIP + portals + summaries)
 *   2. All Remaining 32 Universities (`Medical_MBBS`, `Dental_BDS`, `Agri_Cluster`, `SUST`, `CU`, `JnU`, `BUTEX`, ...) ->
 *        - Drive `Resources and Books/14_All_Universities_Exact_Outputs/` (Per-university Gold ZIPs + Master Portal + summary)
 *
 * Environment Variables:
 *   AGY_ACCOUNT                     - Google Drive account
 *   C365_DRIVE_PUBLICATION_ID       - Drive folder ID for `Publication`
 *   C365_DRIVE_RESOURCES_BOOKS_ID   - Drive folder ID for `Resources and Books`
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const ENG_ROOT = path.join(ROOT, 'downloads', '13_Engineering_Exact_Outputs');
const ENG_PUB = path.join(ENG_ROOT, 'Publication');
const ALL_ROOT = path.join(ROOT, 'downloads', '14_All_Universities_Exact_Outputs');
const ALL_PUB = path.join(ALL_ROOT, 'Publication');

const PUB_DRIVE_ID = process.env.C365_DRIVE_PUBLICATION_ID;
const RES_DRIVE_ID = process.env.C365_DRIVE_RESOURCES_BOOKS_ID;

if (!PUB_DRIVE_ID || !RES_DRIVE_ID) {
  console.error('Set C365_DRIVE_PUBLICATION_ID and C365_DRIVE_RESOURCES_BOOKS_ID environment variables.');
  process.exit(1);
}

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

function listFolder(id) {
  const res = runGdrive(['readonly', 'ls', id, '--max', '500', '--json'], true);
  const items = res.files || res.items || (Array.isArray(res) ? res : []);
  const m = new Map();
  for (const f of items) m.set(f.name, f);
  return m;
}

function ensureFolder(parentId, name, cache) {
  const ex = cache.get(name);
  if (ex && ex.mimeType === 'application/vnd.google-apps.folder') return ex.id;
  const out = runGdrive(['mutate', 'mkdir', `"${name}"`, '--parent', parentId]);
  const match = out.match(/ID:\s*([A-Za-z0-9_-]+)/);
  let id = match ? match[1] : null;
  if (!id) {
    const fresh = listFolder(parentId);
    id = fresh.get(name)?.id;
  }
  if (!id) throw new Error(`Failed to resolve folder ID for ${name}`);
  cache.set(name, { id, name, mimeType: 'application/vnd.google-apps.folder' });
  console.log(`  [mkdir] ${name} -> ${id}`);
  return id;
}

function syncFile(localPath, parentId, cache, stats, label) {
  if (!fs.existsSync(localPath)) return null;
  const name = path.basename(localPath);
  const size = fs.statSync(localPath).size;
  const ex = cache.get(name);
  if (ex && Number(ex.size) === size) {
    stats.skipped++;
    return ex.id;
  }
  let id = null;
  if (ex && ex.id) {
    console.log(`  [update] ${label} (${(size / 1024 / 1024).toFixed(2)} MB)`);
    runGdrive(['mutate', 'update', ex.id, `"${localPath}"`]);
    id = ex.id;
    stats.updated++;
  } else {
    console.log(`  [upload] ${label} (${(size / 1024 / 1024).toFixed(2)} MB)`);
    const out = runGdrive(['mutate', 'upload', `"${localPath}"`, '--parent', parentId]);
    id = out.match(/ID:\s*([A-Za-z0-9_-]+)/)?.[1] || listFolder(parentId).get(name)?.id || null;
    stats.uploaded++;
  }
  if (id) cache.set(name, { id, name, size: String(size) });
  stats.bytes += size;
  return id;
}

function createUniZipArchives(pubDir, outZipDir, uniList) {
  fs.mkdirSync(outZipDir, { recursive: true });
  const jobs = [];
  for (const uni of uniList) {
    const uDir = path.join(pubDir, uni);
    if (!fs.existsSync(uDir)) continue;
    jobs.push({ uni, srcDir: uDir, zipPath: path.join(outZipDir, `Campus365_${uni}_Exact_Gold_Publication.zip`) });
  }
  const jobsPath = path.join(outZipDir, '_uni_zip_jobs.json');
  const psPath = path.join(outZipDir, '_uni_zip.ps1');
  fs.writeFileSync(jobsPath, JSON.stringify(jobs), 'utf8');
  fs.writeFileSync(psPath, `
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$jobs = Get-Content -Raw -Encoding UTF8 '${jobsPath.replace(/'/g, "''")}' | ConvertFrom-Json
foreach ($j in $jobs) {
  if (Test-Path $j.zipPath) { Remove-Item $j.zipPath -Force }
  [System.IO.Compression.ZipFile]::CreateFromDirectory($j.srcDir, $j.zipPath, [System.IO.Compression.CompressionLevel]::Optimal, $false)
}
Write-Output "Packaged $($jobs.Count) per-university publication ZIPs."
`, 'utf8');
  console.log(execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', psPath], { encoding: 'utf8' }).trim());
  fs.unlinkSync(psPath);
  fs.unlinkSync(jobsPath);
  return jobs;
}

function syncEngineeringToPublication(stats, manifest) {
  console.log('\n=== 1. Syncing BUET, KUET, RUET, CUET, CKRUET to Drive Publication/<UNI> ===');
  const pubRootCache = listFolder(PUB_DRIVE_ID);
  const engUnis = ['BUET', 'KUET', 'RUET', 'CUET', 'CKRUET'];

  for (const uni of engUnis) {
    const localUni = path.join(ENG_PUB, uni);
    if (!fs.existsSync(localUni)) continue;
    const uniFolderId = ensureFolder(PUB_DRIVE_ID, uni, pubRootCache);
    manifest.publicationFolders[uni] = `https://drive.google.com/drive/folders/${uniFolderId}`;
    const uniCache = listFolder(uniFolderId);

    // Upload TRACKER.md & index.html
    syncFile(path.join(localUni, 'TRACKER.md'), uniFolderId, uniCache, stats, `Publication/${uni}/TRACKER.md`);
    syncFile(path.join(localUni, 'index.html'), uniFolderId, uniCache, stats, `Publication/${uni}/index.html`);

    // Upload Unit_<Unit>/<session>/ (HTMLs + Set ZIPs — matches DU/RU/JU/GST Publication layout!)
    for (const entry of fs.readdirSync(localUni, { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith('Unit_')) continue;
      const unitId = ensureFolder(uniFolderId, entry.name, uniCache);
      const unitCache = listFolder(unitId);
      const localUnitDir = path.join(localUni, entry.name);
      for (const sess of fs.readdirSync(localUnitDir, { withFileTypes: true }).sort((a, b) => b.name.localeCompare(a.name))) {
        if (!sess.isDirectory()) continue;
        const sessId = ensureFolder(unitId, sess.name, unitCache);
        const sessCache = listFolder(sessId);
        const localSessDir = path.join(localUnitDir, sess.name);
        for (const f of fs.readdirSync(localSessDir)) {
          syncFile(path.join(localSessDir, f), sessId, sessCache, stats, `Publication/${uni}/${entry.name}/${sess.name}/${f}`);
        }
      }
    }
  }
}

function syncToResourcesAndBooks(stats, manifest, mode = '') {
  console.log('\n=== 2. Syncing Exact Gold Outputs to Resources and Books ===');
  const resCache = listFolder(RES_DRIVE_ID);

  // 2A. 13_Engineering_Exact_Outputs
  if (!mode || mode === 'engineering') {
    const engFolderId = ensureFolder(RES_DRIVE_ID, '13_Engineering_Exact_Outputs', resCache);
    manifest.resourcesFolders['13_Engineering_Exact_Outputs'] = `https://drive.google.com/drive/folders/${engFolderId}`;
    const engCache = listFolder(engFolderId);
    syncFile(path.join(ENG_ROOT, 'engineering_build_summary.json'), engFolderId, engCache, stats, '13_Engineering_Exact_Outputs/engineering_build_summary.json');
    syncFile(path.join(ENG_PUB, 'index.html'), engFolderId, engCache, stats, '13_Engineering_Exact_Outputs/index.html');

    const engZipDir = path.join(ENG_ROOT, '_drive_uni_zips');
    const engJobs = createUniZipArchives(ENG_PUB, engZipDir, ['BUET', 'KUET', 'RUET', 'CUET', 'CKRUET']);
    for (const j of engJobs) {
      syncFile(j.zipPath, engFolderId, engCache, stats, `13_Engineering_Exact_Outputs/${path.basename(j.zipPath)}`);
    }
  }

  // 2B. 14_All_Universities_Exact_Outputs (32 universities as clean per-university Gold ZIPs + Master Portal + summary)
  if ((!mode || mode === 'all-unis') && fs.existsSync(ALL_PUB)) {
    const allFolderId = ensureFolder(RES_DRIVE_ID, '14_All_Universities_Exact_Outputs', resCache);
    manifest.resourcesFolders['14_All_Universities_Exact_Outputs'] = `https://drive.google.com/drive/folders/${allFolderId}`;
    const allCache = listFolder(allFolderId);
    syncFile(path.join(ALL_ROOT, 'all_universities_build_summary.json'), allFolderId, allCache, stats, '14_All_Universities_Exact_Outputs/all_universities_build_summary.json');
    syncFile(path.join(ALL_PUB, 'index.html'), allFolderId, allCache, stats, '14_All_Universities_Exact_Outputs/index.html');

    const uniDirs = fs.readdirSync(ALL_PUB, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort();
    const allZipDir = path.join(ALL_ROOT, '_drive_uni_zips');
    const allJobs = createUniZipArchives(ALL_PUB, allZipDir, uniDirs);
    for (const j of allJobs) {
      syncFile(j.zipPath, allFolderId, allCache, stats, `14_All_Universities_Exact_Outputs/${path.basename(j.zipPath)}`);
    }
  }
}

function syncAllRemainingToPublication(stats, manifest, customUnpackList = null) {
  console.log('\n=== 1B. Syncing Universities to Drive Publication/<UNI> ===');
  const pubRootCache = listFolder(PUB_DRIVE_ID);
  const allUniDirs = fs.readdirSync(ALL_PUB, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort();
  const uniDirs = customUnpackList ? allUniDirs.filter(u => customUnpackList.has(u)) : allUniDirs;
  const fullUnpackUnis = customUnpackList || new Set(['IUT', 'MIST', 'BUTEX', 'NU', 'JUST', 'BUP']);
  const allZipDir = path.join(ALL_ROOT, '_drive_uni_zips');
  const allJobs = createUniZipArchives(ALL_PUB, allZipDir, uniDirs);
  const zipByUni = new Map(allJobs.map(j => [j.uni, j.zipPath]));

  for (const uni of uniDirs) {
    const localUni = path.join(ALL_PUB, uni);
    const uniFolderId = ensureFolder(PUB_DRIVE_ID, uni, pubRootCache);
    manifest.publicationFolders[uni] = `https://drive.google.com/drive/folders/${uniFolderId}`;
    const uniCache = listFolder(uniFolderId);

    // Every university in Publication/ gets TRACKER.md + index.html + complete All-Sets Gold ZIP!
    syncFile(path.join(localUni, 'TRACKER.md'), uniFolderId, uniCache, stats, `Publication/${uni}/TRACKER.md`);
    syncFile(path.join(localUni, 'index.html'), uniFolderId, uniCache, stats, `Publication/${uni}/index.html`);
    if (zipByUni.has(uni)) {
      syncFile(zipByUni.get(uni), uniFolderId, uniCache, stats, `Publication/${uni}/${path.basename(zipByUni.get(uni))}`);
    }

    // Unpack every Unit_<Unit>/<session>/ HTML & Set ZIP for flagship universities
    if (fullUnpackUnis.has(uni)) {
      for (const entry of fs.readdirSync(localUni, { withFileTypes: true })) {
        if (!entry.isDirectory() || !entry.name.startsWith('Unit_')) continue;
        const unitId = ensureFolder(uniFolderId, entry.name, uniCache);
        const unitCache = listFolder(unitId);
        const localUnitDir = path.join(localUni, entry.name);
        for (const sess of fs.readdirSync(localUnitDir, { withFileTypes: true }).sort((a, b) => b.name.localeCompare(a.name))) {
          if (!sess.isDirectory()) continue;
          const sessId = ensureFolder(unitId, sess.name, unitCache);
          const sessCache = listFolder(sessId);
          const localSessDir = path.join(localUnitDir, sess.name);
          for (const f of fs.readdirSync(localSessDir)) {
            syncFile(path.join(localSessDir, f), sessId, sessCache, stats, `Publication/${uni}/${entry.name}/${sess.name}/${f}`);
          }
        }
      }
    }
  }
}

function main() {
  const mode = (process.argv.find(a => a.startsWith('--only=')) || '').replace('--only=', '');
  const unpackArg = (process.argv.find(a => a.startsWith('--unpack-unis=')) || '').replace('--unpack-unis=', '');
  const customUnpackList = unpackArg ? new Set(unpackArg.split(',').map(s => s.trim()).filter(Boolean)) : null;
  const stats = { uploaded: 0, updated: 0, skipped: 0, bytes: 0 };
  const manifest = { syncedAt: new Date().toISOString(), publicationFolders: {}, resourcesFolders: {} };

  if (customUnpackList) {
    syncAllRemainingToPublication(stats, manifest, customUnpackList);
  } else {
    if (!mode || mode === 'engineering') {
      syncEngineeringToPublication(stats, manifest);
    }
    if (!mode || mode === 'all-unis-pub') {
      syncAllRemainingToPublication(stats, manifest);
    }
    if (mode !== 'all-unis-pub') {
      syncToResourcesAndBooks(stats, manifest, mode);
    } else {
      syncToResourcesAndBooks(stats, manifest, 'all-unis');
    }
  }

  const outPath = path.join(ENG_ROOT, mode ? `drive_sync_manifest_${mode}.json` : 'drive_publication_sync_manifest.json');
  fs.writeFileSync(outPath, JSON.stringify({ ...manifest, stats }, null, 2), 'utf8');
  console.log('\n=== GOLD PUBLICATIONS DRIVE SYNC COMPLETE ===');
  console.log(`Uploaded: ${stats.uploaded} | Updated: ${stats.updated} | Unchanged: ${stats.skipped} | Synced MB: ${(stats.bytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Manifest: ${outPath}`);
}

main();
