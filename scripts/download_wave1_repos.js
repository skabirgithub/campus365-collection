const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT_DIR, 'data', 'download_manifest.json');

const REPOS = [
  { id: 'REPO-01', sourceId: 'SRC-016', name: 'bcs-console', url: 'https://github.com/SangbitDas/bcs-console.git', dir: 'downloads/01_BCS/03_OpenSource_Datasets/bcs-console' },
  { id: 'REPO-02', sourceId: 'SRC-017', name: 'Bangla-MCQ', url: 'https://github.com/Software-Machine-Intelligence-Lab/Bangla-MCQ.git', dir: 'downloads/01_BCS/03_OpenSource_Datasets/Bangla-MCQ' },
  { id: 'REPO-03', sourceId: 'SRC-018', name: 'BCS-Question-Bank-And-Online-exam', url: 'https://github.com/shahriarabiddut/BCS-Question-Bank-And-Online-exam.git', dir: 'downloads/01_BCS/03_OpenSource_Datasets/BCS-Question-Bank-And-Online-exam' },
  { id: 'REPO-04', sourceId: 'SRC-018', name: 'Quiz', url: 'https://github.com/Musayahea/Quiz.git', dir: 'downloads/01_BCS/03_OpenSource_Datasets/Musayahea-Quiz' },
  { id: 'REPO-05', sourceId: 'SRC-018', name: 'curriculum-based-qa-system', url: 'https://github.com/Munfa/curriculum-based-qa-system.git', dir: 'downloads/01_BCS/03_OpenSource_Datasets/curriculum-based-qa-system' },
  { id: 'REPO-06', sourceId: 'SRC-075', name: 'LastMinuteNotes', url: 'https://github.com/anxkhn/LastMinuteNotes.git', dir: 'downloads/07_Other_Govt_Jobs/04_Power_Energy_Technical/LastMinuteNotes' },
];

function countDir(dirPath) {
  let files = 0, bytes = 0;
  function walk(p) {
    for (const entry of fs.readdirSync(p, { withFileTypes: true })) {
      if (entry.name === '.git') continue;
      const full = path.join(p, entry.name);
      if (entry.isDirectory()) walk(full);
      else { files++; bytes += fs.statSync(full).size; }
    }
  }
  if (fs.existsSync(dirPath)) walk(dirPath);
  return { files, bytes };
}

const manifest = fs.existsSync(MANIFEST_PATH)
  ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
  : { updatedAt: null, nuFiles: {}, githubRepos: {}, officialPdfs: {} };

manifest.githubRepos = manifest.githubRepos || {};

for (const repo of REPOS) {
  const abs = path.join(ROOT_DIR, repo.dir);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  try {
    if (fs.existsSync(path.join(abs, '.git'))) {
      console.log(`[CACHED] ${repo.name} already exists`);
    } else {
      console.log(`[CLONE] ${repo.url} -> ${repo.dir}`);
      execFileSync('git', ['clone', '--depth=1', repo.url, abs], { stdio: 'pipe', timeout: 60000 });
    }
    const stats = countDir(abs);
    manifest.githubRepos[repo.id] = {
      ...repo,
      status: 'Completed',
      files: stats.files,
      bytes: stats.bytes,
      downloadedAt: new Date().toISOString(),
    };
    console.log(`  [OK] ${repo.name}: ${stats.files} files (${(stats.bytes / 1048576).toFixed(2)} MB)`);
  } catch (e) {
    manifest.githubRepos[repo.id] = {
      ...repo,
      status: 'Blocked',
      files: 0,
      bytes: 0,
      error: e.message.slice(0, 200),
      downloadedAt: new Date().toISOString(),
    };
    console.log(`  [ERR] ${repo.name}: ${e.message.slice(0, 120)}`);
  }
}

manifest.updatedAt = new Date().toISOString();
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
console.log('Saved GitHub repo results to data/download_manifest.json');
