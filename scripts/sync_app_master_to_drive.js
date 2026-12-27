#!/usr/bin/env node
/**
 * Campus365 App Master Release — Google Drive Sync Script
 *
 * Uploads downloads/15_App_Master_Release/ deliverables + updated root trackers
 * into Google Drive under:
 *   <Resources and Books>/15_App_Master_Release/
 *
 * Required environment variables:
 *   AGY_ACCOUNT             - Google Drive account configured for gdrive CLI
 *   C365_DRIVE_RESOURCES_ID - Target "Resources and Books" Google Drive folder ID
 *
 * Runs strictly sequentially with exponential backoff retry on transient rate limits.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const REL_DIR = path.join(ROOT, 'downloads', '15_App_Master_Release');
const RESOURCES_ID = process.env.C365_DRIVE_RESOURCES_ID;
const ACCOUNT = process.env.AGY_ACCOUNT;

if (!RESOURCES_ID || !ACCOUNT) {
  console.error('ERROR: Please set AGY_ACCOUNT and C365_DRIVE_RESOURCES_ID environment variables before running.');
  process.exit(1);
}

function sleepMs(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function gdrive(args, maxRetries = 6) {
  let delay = 2000;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const out = execFileSync('gdrive', args, {
        encoding: 'utf8',
        env: { ...process.env, AGY_ACCOUNT: ACCOUNT },
        stdio: ['ignore', 'pipe', 'pipe']
      });
      return out.trim();
    } catch (err) {
      const msg = (err.stderr || err.stdout || err.message || '').toString();
      if (/403|429|rateLimitExceeded|RATE_LIMIT|quota|timeout|ECONNRESET/i.test(msg) && attempt < maxRetries) {
        console.warn(`   [retry ${attempt}/${maxRetries}] Transient Drive error, waiting ${delay / 1000}s...`);
        sleepMs(delay);
        delay = Math.min(delay * 2, 30000);
        continue;
      }
      throw new Error(`gdrive ${args.join(' ')} failed:\n${msg}`);
    }
  }
}

function listFolder(folderId) {
  const out = gdrive(['readonly', 'ls', folderId]);
  const map = new Map();
  for (const line of out.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z0-9_-]{15,})\s+(.+?)\s+(application\/[^\s]+|text\/[^\s]+|image\/[^\s]+|\d+(?:\.\d+)?\s*[KMGT]?B)/i);
    if (m) {
      map.set(m[2].trim(), m[1].trim());
      continue;
    }
    // Fallback whitespace-delimited parsing (gdrive table: ID  NAME  TYPE/SIZE  MODIFIED)
    const cols = line.trim().split(/\s{2,}/);
    if (cols.length >= 2 && /^[A-Za-z0-9_-]{15,}$/.test(cols[0]) && cols[0] !== 'ID') {
      map.set(cols[1].trim(), cols[0].trim());
    }
  }
  return map;
}

function ensureFolder(parentId, folderName) {
  const existing = listFolder(parentId);
  if (existing.has(folderName)) {
    console.log(`   Found folder "${folderName}" -> ${existing.get(folderName)}`);
    return existing.get(folderName);
  }
  const out = gdrive(['mutate', 'mkdir', folderName, '--parent', parentId]);
  const m = out.match(/([A-Za-z0-9_-]{20,})/);
  if (!m) {
    const after = listFolder(parentId);
    if (after.has(folderName)) return after.get(folderName);
    throw new Error(`Could not parse folder ID from mkdir output: ${out}`);
  }
  console.log(`   Created folder "${folderName}" -> ${m[1]}`);
  return m[1];
}

function uploadOrUpdate(localPath, parentId, existingMap) {
  const name = path.basename(localPath);
  if (!fs.existsSync(localPath)) {
    console.warn(`   [skip missing] ${localPath}`);
    return null;
  }
  const mb = (fs.statSync(localPath).size / 1048576).toFixed(2);
  if (existingMap.has(name)) {
    const id = existingMap.get(name);
    console.log(`   [update] ${name} (${mb} MB) -> ${id}`);
    gdrive(['mutate', 'update', id, localPath]);
    return { name, id, action: 'updated', sizeMB: Number(mb) };
  } else {
    console.log(`   [upload] ${name} (${mb} MB)...`);
    const out = gdrive(['mutate', 'upload', localPath, '--parent', parentId]);
    const m = out.match(/([A-Za-z0-9_-]{20,})/);
    const id = m ? m[1] : null;
    if (id) existingMap.set(name, id);
    return { name, id, action: 'uploaded', sizeMB: Number(mb) };
  }
}

console.log('1. Ensuring 15_App_Master_Release folder under Resources and Books...');
const appFolderId = ensureFolder(RESOURCES_ID, '15_App_Master_Release');
const existingAppFiles = listFolder(appFolderId);

const releaseFiles = [
  path.join(REL_DIR, 'campus365_app_master.sqlite'),
  path.join(REL_DIR, 'campus365_app_master.sql'),
  path.join(REL_DIR, 'campus365_app_master.sql.gz'),
  path.join(REL_DIR, 'campus365_app_master_sql.zip'),
  path.join(REL_DIR, 'campus365_app_master_schema.sql'),
  path.join(REL_DIR, 'campus365_local_media_images.zip'),
  path.join(REL_DIR, 'media', 'media_manifest.json'),
  path.join(REL_DIR, 'APP_SCHEMA_AND_API_GUIDE.md'),
  path.join(REL_DIR, 'app_master_summary.json')
];

const results = [];
console.log('2. Uploading App Master Release files sequentially...');
for (const f of releaseFiles) {
  const r = uploadOrUpdate(f, appFolderId, existingAppFiles);
  if (r) results.push(r);
}

console.log('3. Updating root trackers in Resources and Books...');
const existingRoot = listFolder(RESOURCES_ID);
for (const f of [
  path.join(ROOT, 'Collection_Master_Tracker.xlsx'),
  path.join(ROOT, 'PROGRESS_TRACKER.md')
]) {
  const r = uploadOrUpdate(f, RESOURCES_ID, existingRoot);
  if (r) results.push(r);
}

const manifestPath = path.join(REL_DIR, 'drive_app_master_sync_manifest.json');
fs.writeFileSync(manifestPath, JSON.stringify({
  syncedAt: new Date().toISOString(),
  appFolderId,
  files: results
}, null, 2));

console.log('\n=== GOOGLE DRIVE SYNC COMPLETE ===');
console.log(JSON.stringify({ appFolderId, syncedCount: results.length, files: results }, null, 2));
