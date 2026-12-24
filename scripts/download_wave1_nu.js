const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const NU_RAW = require(path.join(ROOT_DIR, 'data', 'nu_syllabus_raw.json'));
const EXTRA_DIRECT = require(path.join(ROOT_DIR, 'data', 'extra_direct_files.json'));
const MANIFEST_PATH = path.join(ROOT_DIR, 'data', 'download_manifest.json');

function loadManifest() {
  if (fs.existsSync(MANIFEST_PATH)) {
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  }
  return { updatedAt: null, nuFiles: {}, githubRepos: {}, officialPdfs: {} };
}

function saveManifest(m) {
  m.updatedAt = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2));
}

function sanitizeFilename(name) {
  return decodeURIComponent(name)
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 140);
}

function buildNuFileList() {
  const nuFiles = [];
  const seenUrls = new Set();

  const folderMap = {
    'https://www.nu.ac.bd/syllabus-honours.php': 'downloads/08_National_University/00_Official_Syllabi/01_Honours_2024_25_Latest',
    'https://www.nu.ac.bd/syllabus-degree-pass.php': 'downloads/08_National_University/00_Official_Syllabi/05_Degree_Pass',
    'https://www.nu.ac.bd/syllabus-masters.php': 'downloads/08_National_University/00_Official_Syllabi/06_Masters_And_Preliminary',
    'https://www.nu.ac.bd/syllabus-professionals.php': 'downloads/08_National_University/00_Official_Syllabi/07_Professionals',
    'https://www.nu.ac.bd/syllabus-Bachelor-of-Arts-Honours.php': 'downloads/08_National_University/00_Official_Syllabi/04_Honours_2013_14_By_Faculty/Arts',
    'https://www.nu.ac.bd/syllabus-Bachelor-of-Social-Science-Honours.php': 'downloads/08_National_University/00_Official_Syllabi/04_Honours_2013_14_By_Faculty/Social_Science',
    'https://www.nu.ac.bd/syllabus-Bachelor-of-Science-Honours.php': 'downloads/08_National_University/00_Official_Syllabi/04_Honours_2013_14_By_Faculty/Science',
    'https://www.nu.ac.bd/syllabus-Bachelor-of-Business-Studies-Honours.php': 'downloads/08_National_University/00_Official_Syllabi/04_Honours_2013_14_By_Faculty/Business_Studies',
    'https://www.nu.ac.bd/syllabus-Bachelor-of-Life-Earth-science-Honours.php': 'downloads/08_National_University/00_Official_Syllabi/04_Honours_2013_14_By_Faculty/Life_Earth_Science',
    'https://www.nu.ac.bd/post-graduate-diploma-(pgd).php': 'downloads/08_National_University/00_Official_Syllabi/08_PGD_14_Programs',
  };

  const extraItems = [
    { dir: 'downloads/08_National_University/00_Official_Syllabi/03_Honours_2013_14_Full_ZIPs', title: '1st Year Honours Syllabus 2013-14 (Full ZIP)', href: 'https://www.nu.ac.bd/uploads/2017/09/3_1st-Year-Honours-Syllabus-2013-14.zip' },
    { dir: 'downloads/08_National_University/00_Official_Syllabi/03_Honours_2013_14_Full_ZIPs', title: '3rd Year Honours Syllabus 2013-14 (Full ZIP)', href: 'https://www.nu.ac.bd/uploads/2018/3rd%20Year%20Honours%20Syllabus%202013-14.zip' },
    { dir: 'downloads/08_National_University/00_Official_Syllabi/03_Honours_2013_14_Full_ZIPs', title: '4th Year Honours Syllabus 2013-14 (Full ZIP)', href: 'https://www.nu.ac.bd/uploads/2018/4th%20Year%20Honours%20Syllabus%202013-14.zip' },
    { dir: 'downloads/08_National_University/00_Official_Syllabi/06_Masters_And_Preliminary', title: 'Preliminary to Masters Complete Revised Syllabus 2016-17 (Full RAR)', href: 'https://www.nu.ac.bd/uploads/2018/Masters%20Syllabus%20(Preliminary)%202016-17%2023.032021.rar' },
    { dir: 'downloads/08_National_University/00_Official_Syllabi/09_Regulations_And_Diary', title: 'NU Honours Revised Academic Regulation 2025 (PDF)', href: 'https://www.nu.ac.bd/uploads/notices/CC-NU_Hons_revised_regulation_pub_date_10112025.pdf' },
  ];
  for (const x of extraItems) {
    seenUrls.add(x.href);
    nuFiles.push(x);
  }

  for (const [srcPage, items] of Object.entries(EXTRA_DIRECT || {})) {
    if (!srcPage.includes('nu.ac.bd')) continue;
    const dir = srcPage.includes('book-publications')
      ? 'downloads/08_National_University/04_Reference_PDFs/Official_NU_Textbooks'
      : 'downloads/08_National_University/00_Official_Syllabi/09_Regulations_And_Diary';
    for (const item of items) {
      if (!seenUrls.has(item.href)) {
        seenUrls.add(item.href);
        nuFiles.push({ dir, title: item.text, href: item.href });
      }
    }
  }

  for (const [page, links] of Object.entries(NU_RAW.subpages || {})) {
    let baseDir = folderMap[page] || 'downloads/08_National_University/00_Official_Syllabi/Misc';
    for (const l of links) {
      if (/\.(pdf|zip|docx?)$/i.test(l.href) && !/CV|About_National|profile_pdf/i.test(l.href) && !seenUrls.has(l.href)) {
        seenUrls.add(l.href);
        let dir = baseDir;
        if (/Sample_Questions/i.test(l.href)) {
          dir = 'downloads/08_National_University/00_Official_Syllabi/02_Honours_Sample_Questions';
        } else if (/Compulsory_for_All/i.test(l.href)) {
          dir = 'downloads/08_National_University/00_Official_Syllabi/01_Honours_2024_25_Latest/Compulsory_All_Depts';
        }
        nuFiles.push({ dir, title: l.text, href: l.href });
      }
    }
  }

  return nuFiles.map((f, i) => ({
    id: `NUF-${String(i + 1).padStart(3, '0')}`,
    ...f,
  }));
}

async function downloadOne(item, retries = 2) {
  const rawName = item.href.split('/').pop() || `${item.id}.pdf`;
  const safeName = sanitizeFilename(rawName);
  const relPath = `${item.dir}/${safeName}`;
  const absPath = path.join(ROOT_DIR, relPath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });

  // Skip if already downloaded and non-empty
  if (fs.existsSync(absPath)) {
    const st = fs.statSync(absPath);
    if (st.size > 512) {
      return { status: 'Completed', bytes: st.size, localPath: relPath, cached: true };
    }
  }

  let lastErr = '';
  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    const c = new AbortController();
    const timer = setTimeout(() => c.abort(), 45000);
    try {
      // Properly encode spaces/unicode in URL without double-encoding existing %XX
      const urlObj = new URL(item.href);
      const r = await fetch(urlObj.toString(), {
        redirect: 'follow',
        signal: c.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      });
      clearTimeout(timer);
      if (!r.ok) {
        lastErr = `HTTP ${r.status}`;
        continue;
      }
      const buf = Buffer.from(await r.arrayBuffer());
      // Guard against HTML 404 soft error pages saved as .pdf
      const head = buf.slice(0, 64).toString('utf8').trim();
      if (buf.length < 256 || (/^<!DOCTYPE html|^<html/i.test(head) && /\.(pdf|zip|rar|docx?)$/i.test(safeName))) {
        lastErr = `Invalid binary response (${buf.length} bytes)`;
        continue;
      }
      fs.writeFileSync(absPath, buf);
      return { status: 'Completed', bytes: buf.length, localPath: relPath, cached: false };
    } catch (e) {
      clearTimeout(timer);
      lastErr = e.cause?.code || e.name || e.message;
    }
  }
  return { status: 'Blocked', bytes: 0, localPath: '', error: lastErr };
}

(async () => {
  const files = buildNuFileList();
  const manifest = loadManifest();
  console.log(`Starting Wave 1 NU Official Download: ${files.length} files...`);

  const concurrency = 8;
  let ok = 0, fail = 0, totalBytes = 0;

  for (let i = 0; i < files.length; i += concurrency) {
    const batch = files.slice(i, i + concurrency);
    const res = await Promise.all(batch.map(async item => {
      const r = await downloadOne(item);
      manifest.nuFiles[item.href] = {
        id: item.id,
        title: item.title,
        status: r.status,
        bytes: r.bytes,
        localPath: r.localPath,
        error: r.error || null,
        downloadedAt: new Date().toISOString(),
      };
      if (r.status === 'Completed') { ok++; totalBytes += r.bytes; }
      else { fail++; console.log(`  [FAIL] ${item.id} ${item.href} -> ${r.error}`); }
      return r;
    }));
    if ((i + concurrency) % 40 === 0 || i + concurrency >= files.length) {
      saveManifest(manifest);
      console.log(`Progress: ${Math.min(i + concurrency, files.length)}/${files.length} | OK: ${ok} | Failed: ${fail} | Size: ${(totalBytes / 1048576).toFixed(2)} MB`);
    }
  }

  saveManifest(manifest);
  console.log(`\nDONE NU Download -> Completed: ${ok}/${files.length} | Failed: ${fail} | Total: ${(totalBytes / 1048576).toFixed(2)} MB`);
})();
