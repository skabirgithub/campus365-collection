#!/usr/bin/env node
/**
 * Campus365 72-Hour Pipeline — Step 1A: Sync Gold Drive Publications + 8 Lead PDFs
 *
 * Uses `AGY_ACCOUNT=campus365.info@gmail.com gdrive readonly` to:
 *   1. Recursively mirror all structured files (.json, .zip, .html, .csv, .md) from
 *      Drive Publication folders (DU, JU, RU, GST) — skipping heavy printable PDFs
 *      unless a folder has no HTML/JSON/ZIP.
 *   2. Inspect & download the 8 public Drive `Lead` PDFs from Overview_v2.xlsx
 *      (CU, SUST, BUP, KUET/Engg, Medical, GST, RU, DU Tech).
 */

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PIPE_DIR = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline');
const GOLD_DIR = path.join(PIPE_DIR, '01_gold_drive_publications');
const LEADS_DIR = path.join(PIPE_DIR, '04_drive_lead_pdfs');
const MANIFEST_PATH = path.join(PIPE_DIR, 'drive_gold_sync_manifest.json');

for (const d of [PIPE_DIR, GOLD_DIR, LEADS_DIR]) fs.mkdirSync(d, { recursive: true });

const PUB_FOLDERS = [
  { name: 'DU', id: process.env.C365_DRIVE_DU_ID || '' },
  { name: 'JU', id: process.env.C365_DRIVE_JU_ID || '' },
  { name: 'RU', id: process.env.C365_DRIVE_RU_ID || '' },
  { name: 'GST', id: process.env.C365_DRIVE_GST_ID || '' },
].filter(f => f.id);

const LEAD_FILES = (process.env.C365_DRIVE_LEADS_JSON ? JSON.parse(process.env.C365_DRIVE_LEADS_JSON) : []);

function execGdrive(args, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    execFile('gdrive', args, {
      shell: true,
      timeout: timeoutMs,
      maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, AGY_ACCOUNT: process.env.C365_DRIVE_ACCOUNT || '' },
    }, (err, stdout, stderr) => {
      if (err) return reject(new Error((stderr || err.message || '').trim().slice(0, 300)));
      resolve(stdout);
    });
  });
}

async function execGdriveRetry(args, retries = 3, timeoutMs = 60000) {
  for (let i = 0; i <= retries; i++) {
    try {
      return await execGdrive(args, timeoutMs);
    } catch (e) {
      if (i === retries) throw e;
      const delay = e.message.includes('RATE_LIMIT') ? 2500 * (i + 1) : 1000 * (i + 1);
      await new Promise(r => setTimeout(r, delay));
    }
  }
}

function safeName(s) {
  return String(s || 'item').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
}

function isWantedStructuredFile(name, mime) {
  const n = (name || '').toLowerCase();
  if (n.endsWith('.html') || n.endsWith('.json') || n.endsWith('.zip') || n.endsWith('.csv') || n.endsWith('.md')) return true;
  if ((mime || '').includes('text/html') || (mime || '').includes('application/json') || (mime || '').includes('zip')) return true;
  return false;
}

const stats = {
  foldersScanned: 0,
  filesDiscovered: 0,
  structuredDownloaded: 0,
  structuredSkippedExisting: 0,
  pdfsSkippedToSaveBandwidth: 0,
  failed: 0,
  totalBytes: 0,
  downloadedList: [],
  leadResults: [],
};

async function walkFolder(folderId, localDir, depth = 0) {
  fs.mkdirSync(localDir, { recursive: true });
  stats.foldersScanned++;
  let items = [];
  try {
    const out = await execGdriveRetry(['readonly', 'ls', folderId, '--max', '100', '--json']);
    const parsed = JSON.parse(out);
    items = Array.isArray(parsed) ? parsed : (parsed.files || []);
  } catch (e) {
    console.log(`  [WARN] ls failed for ${localDir} (${folderId}): ${e.message}`);
    stats.failed++;
    return;
  }

  const subfolders = [];
  const structuredFiles = [];
  const pdfFiles = [];

  for (const it of items) {
    if (!it || !it.id) continue;
    stats.filesDiscovered++;
    if (it.mimeType === 'application/vnd.google-apps.folder') {
      subfolders.push(it);
    } else if (isWantedStructuredFile(it.name, it.mimeType)) {
      structuredFiles.push(it);
    } else if ((it.name || '').toLowerCase().endsWith('.pdf')) {
      pdfFiles.push(it);
    }
  }

  // Download all structured files (.html, .json, .zip, .csv, .md)
  for (const f of structuredFiles) {
    const outPath = path.join(localDir, safeName(f.name));
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 50) {
      stats.structuredSkippedExisting++;
      stats.totalBytes += fs.statSync(outPath).size;
      stats.downloadedList.push({ id: f.id, name: f.name, relPath: path.relative(ROOT, outPath).replace(/\\/g, '/'), status: 'existing' });
      continue;
    }
    try {
      await execGdriveRetry(['readonly', 'download', f.id, '--out', outPath], 2, 90000);
      const sz = fs.existsSync(outPath) ? fs.statSync(outPath).size : 0;
      stats.structuredDownloaded++;
      stats.totalBytes += sz;
      stats.downloadedList.push({ id: f.id, name: f.name, relPath: path.relative(ROOT, outPath).replace(/\\/g, '/'), bytes: sz, status: 'downloaded' });
      if ((stats.structuredDownloaded + stats.structuredSkippedExisting) % 25 === 0) {
        console.log(`  Progress: ${stats.structuredDownloaded} downloaded, ${stats.structuredSkippedExisting} existing (${(stats.totalBytes / 1048576).toFixed(2)} MB)`);
      }
    } catch (e) {
      console.log(`  [WARN] download failed ${f.name}: ${e.message}`);
      stats.failed++;
    }
  }

  stats.pdfsSkippedToSaveBandwidth += pdfFiles.length;

  // Recurse sequentially into subfolders (polite to Drive API quota)
  for (const sf of subfolders) {
    await walkFolder(sf.id, path.join(localDir, safeName(sf.name)), depth + 1);
  }
}

async function syncLeads() {
  console.log('\n[2/2] Inspecting & downloading 8 Overview_v2 Lead PDFs...');
  for (const lead of LEAD_FILES) {
    try {
      const infoRaw = await execGdriveRetry(['readonly', 'info', lead.id, '--json'], 2, 30000);
      const info = JSON.parse(infoRaw);
      const sz = Number(info.size || 0);
      const origName = info.name || `${lead.key}.pdf`;
      const outPath = path.join(LEADS_DIR, `${lead.key}_${safeName(origName)}`);
      const rec = { ...lead, driveName: origName, mimeType: info.mimeType, sizeBytes: sz, status: 'info_only' };
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 1000) {
        rec.status = 'existing';
        rec.localPath = path.relative(ROOT, outPath).replace(/\\/g, '/');
      } else if (sz > 0 && sz <= 120 * 1024 * 1024) {
        console.log(`  Downloading lead ${lead.key} (${(sz / 1048576).toFixed(1)} MB): ${origName}`);
        await execGdriveRetry(['readonly', 'download', lead.id, '--out', outPath], 2, 180000);
        rec.status = 'downloaded';
        rec.localPath = path.relative(ROOT, outPath).replace(/\\/g, '/');
      } else {
        rec.status = sz > 120 * 1024 * 1024 ? `skipped_large_${(sz / 1048576).toFixed(1)}mb` : 'non_binary_or_empty';
      }
      stats.leadResults.push(rec);
    } catch (e) {
      stats.leadResults.push({ ...lead, status: 'error:' + e.message.slice(0, 120) });
    }
  }
}

(async () => {
  const started = new Date().toISOString();
  console.log('=== Campus365 72-Hour Pipeline: Syncing Gold Drive Publications (DU, JU, RU, GST) ===');
  for (const pf of PUB_FOLDERS) {
    console.log(`\n[1/2] Walking Drive Publication/${pf.name} (${pf.id})...`);
    await walkFolder(pf.id, path.join(GOLD_DIR, pf.name));
  }
  await syncLeads();

  const manifest = {
    started_at: started,
    completed_at: new Date().toISOString(),
    account: 'campus365.info@gmail.com',
    summary: {
      foldersScanned: stats.foldersScanned,
      filesDiscovered: stats.filesDiscovered,
      structuredDownloaded: stats.structuredDownloaded,
      structuredSkippedExisting: stats.structuredSkippedExisting,
      pdfsSkippedToSaveBandwidth: stats.pdfsSkippedToSaveBandwidth,
      failed: stats.failed,
      totalStructuredMB: Number((stats.totalBytes / 1048576).toFixed(2)),
      leadsChecked: stats.leadResults.length,
      leadsDownloadedOrExisting: stats.leadResults.filter(l => l.status === 'downloaded' || l.status === 'existing').length,
    },
    leads: stats.leadResults,
    files: stats.downloadedList,
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log('\n=== DRIVE GOLD SYNC COMPLETE ===');
  console.log(JSON.stringify(manifest.summary, null, 2));
  console.log('Leads:', JSON.stringify(stats.leadResults.map(l => ({ key: l.key, name: l.driveName, mb: l.sizeBytes ? Number((l.sizeBytes / 1048576).toFixed(1)) : 0, status: l.status })), null, 2));
})();
