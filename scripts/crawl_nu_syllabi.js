const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');

async function getLinks(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const html = await r.text();
  const links = [];
  const re = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const href = m[1].trim();
    const text = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (text && href && !href.startsWith('#') && !href.startsWith('javascript:')) {
      const full = href.startsWith('http') ? href : new URL(href, url).toString();
      links.push({ text, href: full });
    }
  }
  return links;
}

(async () => {
  fs.mkdirSync(DATA_DIR, { recursive: true });

  // 1. Crawl main NU syllabus portal and subpages
  const mainUrl = 'https://www.nu.ac.bd/syllabus.php';
  const mainLinks = await getLinks(mainUrl);
  const seen = new Set();
  for (const l of mainLinks) {
    if (/syllabus/i.test(l.href) || /syllabus/i.test(l.text)) seen.add(l.href);
  }
  const subPages = [...seen].filter(u => u.includes('nu.ac.bd') && u !== mainUrl && !u.endsWith('.pdf'));
  const syllabusData = { crawledAt: new Date().toISOString(), main: [...seen], subpages: {} };

  for (const sp of subPages) {
    try {
      const sl = await getLinks(sp);
      syllabusData.subpages[sp] = sl.filter(x => /\.(pdf|zip|rar|docx?)$/i.test(x.href) || /syllabus/i.test(x.href));
      console.log(`[OK] ${sp} (${syllabusData.subpages[sp].length} links)`);
    } catch (e) {
      console.log(`[ERR] ${sp}: ${e.message}`);
    }
  }
  fs.writeFileSync(path.join(DATA_DIR, 'nu_syllabus_raw.json'), JSON.stringify(syllabusData, null, 2));

  // 2. Crawl NU official book publications & diary pages
  const extraOut = {};
  for (const url of [
    'https://www.nu.ac.bd/national-university-book-publications.php',
    'https://www.nu.ac.bd/text-book-diary.php',
  ]) {
    try {
      const sl = await getLinks(url);
      const map = new Map();
      for (const l of sl) {
        if (/\.(pdf|zip|rar|docx?)$/i.test(l.href) && !/CV_|CV%|profile_pdf|About_National/i.test(l.href)) {
          map.set(l.href, l.text || l.href.split('/').pop());
        }
      }
      extraOut[url] = [...map.entries()].map(([href, text]) => ({ text, href }));
      console.log(`[OK] ${url} (${extraOut[url].length} direct files)`);
    } catch (e) {
      console.log(`[ERR] ${url}: ${e.message}`);
    }
  }
  fs.writeFileSync(path.join(DATA_DIR, 'extra_direct_files.json'), JSON.stringify(extraOut, null, 2));
  console.log('Done updating data/nu_syllabus_raw.json and data/extra_direct_files.json');
})();
