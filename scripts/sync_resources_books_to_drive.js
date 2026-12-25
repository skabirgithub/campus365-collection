#!/usr/bin/env node
/**
 * Campus365 Local <-> Google Drive ("Resources and Books") Synchronizer
 *
 * Syncs all new & updated local deliverables into Google Drive's "Resources and Books"
 * folder using the authenticated `gdrive` CLI (idempotent: creates missing folders,
 * skips unchanged files by exact byte size, updates changed files in-place, and retries
 * cleanly on transient API rate limits).
 *
 * Environment Variables:
 *   AGY_ACCOUNT                     - Google Drive account (e.g. campus365.info@gmail.com)
 *   C365_DRIVE_RESOURCES_BOOKS_ID   - Target Google Drive folder ID for "Resources and Books"
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DL_DIR = path.join(ROOT, 'downloads');
const PIPE_DIR = path.join(DL_DIR, '12_Admission_Database_Pipeline');
const RESOURCES_FOLDER_ID = process.env.C365_DRIVE_RESOURCES_BOOKS_ID;

if (!RESOURCES_FOLDER_ID) {
  console.error('ERROR: Please set C365_DRIVE_RESOURCES_BOOKS_ID environment variable.');
  process.exit(1);
}

const SLEEP = ms => new Promise(r => setTimeout(r, ms));

function runGdrive(args, expectJson = false) {
  const maxRetries = 6;
  let delay = 2000;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const out = execFileSync('gdrive', args, {
        encoding: 'utf8',
        shell: true,
        maxBuffer: 25 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      if (expectJson) {
        const trimmed = out.trim();
        return trimmed ? JSON.parse(trimmed) : {};
      }
      return out.trim();
    } catch (err) {
      const msg = String(err.stderr || err.stdout || err.message || '');
      const isRateLimit = /403|429|rateLimitExceeded|RATE_LIMIT_EXCEEDED|timeout|ECONNRESET|ETIMEDOUT/i.test(msg);
      if (isRateLimit && attempt < maxRetries) {
        console.warn(`  [retry ${attempt}/${maxRetries}] transient error, waiting ${delay}ms...`);
        const end = Date.now() + delay;
        while (Date.now() < end) {}
        delay = Math.min(delay * 2, 30000);
        continue;
      }
      throw new Error(`gdrive ${args.join(' ')} failed: ${msg}`);
    }
  }
}

function listDriveFolder(folderId) {
  const res = runGdrive(['readonly', 'ls', folderId, '--max', '500', '--json'], true);
  const files = res.files || res.items || (Array.isArray(res) ? res : []);
  const byName = new Map();
  for (const f of files) {
    byName.set(f.name, f);
  }
  return byName;
}

function ensureDriveFolder(parentId, folderName, parentCache) {
  const existing = parentCache.get(folderName);
  if (existing && existing.mimeType === 'application/vnd.google-apps.folder') {
    return existing.id;
  }
  const out = runGdrive(['mutate', 'mkdir', `"${folderName}"`, '--parent', parentId]);
  const m = out.match(/ID:\s*([A-Za-z0-9_-]+)/);
  if (!m) {
    // Fallback re-list
    const fresh = listDriveFolder(parentId);
    const f = fresh.get(folderName);
    if (!f) throw new Error(`Created folder ${folderName} but could not parse ID from: ${out}`);
    parentCache.set(folderName, f);
    return f.id;
  }
  const id = m[1];
  parentCache.set(folderName, { id, name: folderName, mimeType: 'application/vnd.google-apps.folder' });
  console.log(`  [mkdir] ${folderName} -> ${id}`);
  return id;
}

function syncFile(localPath, parentId, parentCache, stats, manifestEntries, relLabel) {
  if (!fs.existsSync(localPath)) {
    console.warn(`  [skip missing] ${localPath}`);
    return null;
  }
  const st = fs.statSync(localPath);
  const name = path.basename(localPath);
  const existing = parentCache.get(name);
  const localSize = st.size;

  if (existing && Number(existing.size) === localSize) {
    stats.skipped++;
    manifestEntries.push({
      relPath: relLabel,
      name,
      id: existing.id,
      size: localSize,
      status: 'unchanged',
      url: `https://drive.google.com/file/d/${existing.id}/view`,
    });
    return existing.id;
  }

  let fileId = null;
  if (existing && existing.id) {
    console.log(`  [update] ${relLabel} (${(localSize / 1024 / 1024).toFixed(2)} MB)...`);
    runGdrive(['mutate', 'update', existing.id, `"${localPath}"`]);
    fileId = existing.id;
    stats.updated++;
  } else {
    console.log(`  [upload] ${relLabel} (${(localSize / 1024 / 1024).toFixed(2)} MB)...`);
    const out = runGdrive(['mutate', 'upload', `"${localPath}"`, '--parent', parentId]);
    const m = out.match(/ID:\s*([A-Za-z0-9_-]+)/);
    if (m) {
      fileId = m[1];
    } else {
      const fresh = listDriveFolder(parentId);
      const found = fresh.get(name);
      fileId = found ? found.id : null;
    }
    stats.uploaded++;
  }

  if (fileId) {
    parentCache.set(name, { id: fileId, name, size: String(localSize) });
    manifestEntries.push({
      relPath: relLabel,
      name,
      id: fileId,
      size: localSize,
      status: existing ? 'updated' : 'uploaded',
      url: `https://drive.google.com/file/d/${fileId}/view`,
    });
  }
  stats.bytesSynced += localSize;
  return fileId;
}

function syncDirectory(localDir, driveFolderId, relPrefix, stats, manifestEntries, folderRegistry, filterFn = null) {
  const cache = listDriveFolder(driveFolderId);
  const entries = fs.readdirSync(localDir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (filterFn && !filterFn(entry, localDir)) continue;
    const full = path.join(localDir, entry.name);
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      const subId = ensureDriveFolder(driveFolderId, entry.name, cache);
      folderRegistry[rel] = {
        id: subId,
        url: `https://drive.google.com/drive/folders/${subId}`,
      };
      syncDirectory(full, subId, rel, stats, manifestEntries, folderRegistry, filterFn);
    } else {
      syncFile(full, driveFolderId, cache, stats, manifestEntries, rel);
    }
  }
}

async function main() {
  const stats = { uploaded: 0, updated: 0, skipped: 0, bytesSynced: 0 };
  const manifestEntries = [];
  const folderRegistry = {
    'Resources and Books': {
      id: RESOURCES_FOLDER_ID,
      url: `https://drive.google.com/drive/folders/${RESOURCES_FOLDER_ID}`,
    },
  };

  console.log('1. Checking top-level "Resources and Books" folder...');
  const rootCache = listDriveFolder(RESOURCES_FOLDER_ID);

  // Sync updated root project trackers directly into Resources and Books
  const rootTrackerFiles = [
    path.join(ROOT, 'Collection_Master_Tracker.xlsx'),
    path.join(ROOT, 'PROGRESS_TRACKER.md'),
    path.join(ROOT, 'PROJECT_CONTEXT.md'),
    path.join(DL_DIR, 'MASTER_GOOGLE_DRIVE_LINKS_INDEX.md'),
  ];
  for (const f of rootTrackerFiles) {
    syncFile(f, RESOURCES_FOLDER_ID, rootCache, stats, manifestEntries, path.basename(f));
  }

  // Ensure 12_Admission_Database_Pipeline
  console.log('2. Syncing 12_Admission_Database_Pipeline...');
  const pipeId = ensureDriveFolder(RESOURCES_FOLDER_ID, '12_Admission_Database_Pipeline', rootCache);
  folderRegistry['12_Admission_Database_Pipeline'] = {
    id: pipeId,
    url: `https://drive.google.com/drive/folders/${pipeId}`,
  };
  const pipeCache = listDriveFolder(pipeId);

  // Sync manifest JSON at 12_Admission_Database_Pipeline root
  syncFile(
    path.join(PIPE_DIR, 'drive_gold_sync_manifest.json'),
    pipeId,
    pipeCache,
    stats,
    manifestEntries,
    '12_Admission_Database_Pipeline/drive_gold_sync_manifest.json'
  );

  // 2A. 05_release_db (SQLite + SQL + SQL.gz + SQL.zip + JSONs — skip -wal/-shm temp files)
  console.log('3. Syncing 05_release_db (SQLite, SQL dumps, Schema, JSONs)...');
  const dbFolderId = ensureDriveFolder(pipeId, '05_release_db', pipeCache);
  folderRegistry['12_Admission_Database_Pipeline/05_release_db'] = {
    id: dbFolderId,
    url: `https://drive.google.com/drive/folders/${dbFolderId}`,
  };
  syncDirectory(
    path.join(PIPE_DIR, '05_release_db'),
    dbFolderId,
    '12_Admission_Database_Pipeline/05_release_db',
    stats,
    manifestEntries,
    folderRegistry,
    entry => !/-wal$|-shm$/i.test(entry.name)
  );

  // 2B. 06_open_source_release_v1 (Master Excel, SQL, CSV, 28 University Excel, 27 HTML sheets)
  console.log('4. Syncing 06_open_source_release_v1 (Excel, CSV, SQL, Interactive HTML)...');
  const relFolderId = ensureDriveFolder(pipeId, '06_open_source_release_v1', pipeCache);
  folderRegistry['12_Admission_Database_Pipeline/06_open_source_release_v1'] = {
    id: relFolderId,
    url: `https://drive.google.com/drive/folders/${relFolderId}`,
  };
  syncDirectory(
    path.join(PIPE_DIR, '06_open_source_release_v1'),
    relFolderId,
    '12_Admission_Database_Pipeline/06_open_source_release_v1',
    stats,
    manifestEntries,
    folderRegistry
  );

  // 2C. 03_sattacademy_admission (23 JSON files)
  console.log('5. Syncing 03_sattacademy_admission (23 JSONs)...');
  const sattFolderId = ensureDriveFolder(pipeId, '03_sattacademy_admission', pipeCache);
  folderRegistry['12_Admission_Database_Pipeline/03_sattacademy_admission'] = {
    id: sattFolderId,
    url: `https://drive.google.com/drive/folders/${sattFolderId}`,
  };
  syncDirectory(
    path.join(PIPE_DIR, '03_sattacademy_admission'),
    sattFolderId,
    '12_Admission_Database_Pipeline/03_sattacademy_admission',
    stats,
    manifestEntries,
    folderRegistry
  );

  // 2D. 02_avijatra_admission (combined JSONs + zipped 3,711 per-subject JSON archive)
  console.log('6. Syncing 02_avijatra_admission (combined JSONs + zipped raw papers)...');
  const aviFolderId = ensureDriveFolder(pipeId, '02_avijatra_admission', pipeCache);
  folderRegistry['12_Admission_Database_Pipeline/02_avijatra_admission'] = {
    id: aviFolderId,
    url: `https://drive.google.com/drive/folders/${aviFolderId}`,
  };
  const aviCache = listDriveFolder(aviFolderId);
  for (const fname of [
    'avijatra_admission_mcqs_all_appearances.json',
    'avijatra_admission_index.json',
    'avijatra_admission_raw_papers.zip',
  ]) {
    syncFile(
      path.join(PIPE_DIR, '02_avijatra_admission', fname),
      aviFolderId,
      aviCache,
      stats,
      manifestEntries,
      `12_Admission_Database_Pipeline/02_avijatra_admission/${fname}`
    );
  }

  // 2E. 01_gold_drive_publications (zipped snapshot of extracted Gold publications)
  console.log('7. Syncing 01_gold_drive_publications (extracted Gold snapshot ZIP)...');
  const goldFolderId = ensureDriveFolder(pipeId, '01_gold_drive_publications', pipeCache);
  folderRegistry['12_Admission_Database_Pipeline/01_gold_drive_publications'] = {
    id: goldFolderId,
    url: `https://drive.google.com/drive/folders/${goldFolderId}`,
  };
  const goldCache = listDriveFolder(goldFolderId);
  syncFile(
    path.join(PIPE_DIR, '01_gold_drive_publications', 'gold_drive_publications_extracted_snapshot.zip'),
    goldFolderId,
    goldCache,
    stats,
    manifestEntries,
    '12_Admission_Database_Pipeline/01_gold_drive_publications/gold_drive_publications_extracted_snapshot.zip'
  );

  // 2F. 04_drive_lead_pdfs (Lead PDFs & JSON)
  console.log('8. Syncing 04_drive_lead_pdfs (5 lead source files)...');
  const leadFolderId = ensureDriveFolder(pipeId, '04_drive_lead_pdfs', pipeCache);
  folderRegistry['12_Admission_Database_Pipeline/04_drive_lead_pdfs'] = {
    id: leadFolderId,
    url: `https://drive.google.com/drive/folders/${leadFolderId}`,
  };
  syncDirectory(
    path.join(PIPE_DIR, '04_drive_lead_pdfs'),
    leadFolderId,
    '12_Admission_Database_Pipeline/04_drive_lead_pdfs',
    stats,
    manifestEntries,
    folderRegistry
  );

  const manifestOut = {
    syncedAt: new Date().toISOString(),
    stats,
    folders: folderRegistry,
    files: manifestEntries,
  };
  const manifestPath = path.join(PIPE_DIR, 'drive_resources_books_sync_manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifestOut, null, 2), 'utf8');

  // Upload sync manifest itself into 12_Admission_Database_Pipeline
  syncFile(
    manifestPath,
    pipeId,
    pipeCache,
    stats,
    manifestEntries,
    '12_Admission_Database_Pipeline/drive_resources_books_sync_manifest.json'
  );

  console.log('\n=== DRIVE SYNC COMPLETE ===');
  console.log(`Uploaded : ${stats.uploaded}`);
  console.log(`Updated  : ${stats.updated}`);
  console.log(`Unchanged: ${stats.skipped}`);
  console.log(`Synced MB: ${(stats.bytesSynced / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Manifest : ${manifestPath}`);
}

main().catch(err => {
  console.error('SYNC FAILED:', err);
  process.exit(1);
});
