const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'data', 'download_manifest.json');

function loadManifest() {
  if (fs.existsSync(MANIFEST_PATH)) return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  return { updatedAt: null, nuFiles: {}, githubRepos: {}, officialPdfs: {}, wave2BooksAndLaws: {}, wave3Portals: {} };
}
function saveManifest(m) {
  m.updatedAt = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2));
}

function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function fetchWithTimeout(url, ms = 30000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, {
      redirect: 'follow',
      signal: c.signal,
      headers: { 'User-Agent': 'Campus365CollectionBot/1.0 (Educational Archive; +https://github.com/skabirgithub/campus365-collection)' },
    });
    clearTimeout(t);
    return r;
  } catch (e) {
    clearTimeout(t);
    throw e;
  }
}

// 1. Copy & organize structured 10th-50th BCS MCQ JSON files from cloned bcs-console
function organizeBcsJson(manifest) {
  console.log('\n=== 1. ORGANIZING 10th-50th BCS STRUCTURED MCQ JSON ===');
  const srcDir = path.join(ROOT, 'downloads/01_BCS/03_OpenSource_Datasets/bcs-console/dataset');
  const dstDir = path.join(ROOT, 'downloads/01_BCS/01_Preliminary_MCQ/10th_to_50th_BCS_JSON');
  fs.mkdirSync(dstDir, { recursive: true });
  let count = 0, bytes = 0;

  const masterJson = path.join(srcDir, 'bcs_preliminary_question_bank.json');
  if (fs.existsSync(masterJson)) {
    const dst = path.join(dstDir, 'bcs_preliminary_question_bank_ALL.json');
    fs.copyFileSync(masterJson, dst);
    const sz = fs.statSync(dst).size;
    count++; bytes += sz;
  }
  const procDir = path.join(srcDir, 'data/processed/json');
  if (fs.existsSync(procDir)) {
    for (const f of fs.readdirSync(procDir)) {
      if (f.endsWith('.json')) {
        const dst = path.join(dstDir, f);
        fs.copyFileSync(path.join(procDir, f), dst);
        count++; bytes += fs.statSync(dst).size;
      }
    }
  }
  manifest.wave2BooksAndLaws.bcsStructuredJson = {
    status: count > 0 ? 'Completed' : 'Blocked',
    files: count,
    bytes,
    dir: 'downloads/01_BCS/01_Preliminary_MCQ/10th_to_50th_BCS_JSON',
  };
  console.log(`  [OK] Organized ${count} BCS JSON files (${(bytes / 1048576).toFixed(2)} MB)`);
}

// 2. Download Core Bangladesh Statutory Acts from bdlaws.minlaw.gov.bd
const BDL_ACTS = [
  // Tax, VAT, Customs & C&F Allied Laws
  { id: 1327, name: 'VAT_and_Supplementary_Duty_Act_2012', dir: 'downloads/06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws' },
  { id: 354, name: 'Customs_Act_1969_Reference', dir: 'downloads/06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws' },
  { id: 218, name: 'Foreign_Exchange_Regulation_Act_1947', dir: 'downloads/06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws' },
  { id: 236, name: 'Imports_and_Exports_Control_Act_1950', dir: 'downloads/06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws' },
  { id: 1088, name: 'Money_Laundering_Prevention_Act_2012', dir: 'downloads/06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws' },
  { id: 98, name: 'Public_Demands_Recovery_Act_1913', dir: 'downloads/06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws' },
  { id: 917, name: 'Anti_Corruption_Commission_Act_2004', dir: 'downloads/06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws' },
  { id: 846, name: 'Copyright_Act_2000', dir: 'downloads/06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws' },
  { id: 788, name: 'Companies_Act_1994', dir: 'downloads/06_Tax_VAT_Customs_CNF/01_Allied_Laws_BDLaws' },
  { id: 751, name: 'Bank_Company_Act_1991', dir: 'downloads/02_Govt_Banks/00_Official_BB_BSC' },
  // BJS Judiciary, Bar Council & NU LLB Core Acts
  { id: 367, name: 'Constitution_of_Bangladesh', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary/Core_Acts' },
  { id: 11, name: 'Penal_Code_1860', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary/Core_Acts' },
  { id: 75, name: 'Code_of_Criminal_Procedure_1898', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary/Core_Acts' },
  { id: 86, name: 'Code_of_Civil_Procedure_1908', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary/Core_Acts' },
  { id: 24, name: 'Evidence_Act_1872', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary/Core_Acts' },
  { id: 36, name: 'Specific_Relief_Act_1877', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary/Core_Acts' },
  { id: 88, name: 'Limitation_Act_1908', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary/Core_Acts' },
  { id: 26, name: 'Contract_Act_1872', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary/Core_Acts' },
  { id: 48, name: 'Transfer_of_Property_Act_1882', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary/Core_Acts' },
  { id: 46, name: 'Negotiable_Instruments_Act_1881', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary/Core_Acts' },
  { id: 393, name: 'Bangladesh_Legal_Practitioners_Bar_Council_Order_1972', dir: 'downloads/07_Other_Govt_Jobs/01_BJS_Judiciary/Core_Acts' },
];

async function downloadBdLaws(manifest) {
  console.log('\n=== 2. DOWNLOADING CORE BANGLADESH STATUTORY ACTS (bdlaws.minlaw.gov.bd) ===');
  let ok = 0, bytes = 0;
  for (let i = 0; i < BDL_ACTS.length; i += 4) {
    const batch = BDL_ACTS.slice(i, i + 4);
    await Promise.all(batch.map(async act => {
      const url = `http://bdlaws.minlaw.gov.bd/act-print-${act.id}.html`;
      const absDir = path.join(ROOT, act.dir);
      fs.mkdirSync(absDir, { recursive: true });
      const htmlPath = path.join(absDir, `${act.name}.html`);
      const txtPath = path.join(absDir, `${act.name}.txt`);
      try {
        const r = await fetchWithTimeout(url, 25000);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const html = await r.text();
        if (html.length < 1000) throw new Error('Too short');
        fs.writeFileSync(htmlPath, html, 'utf8');
        const txt = stripHtml(html);
        fs.writeFileSync(txtPath, `Source: ${url}\n\n${txt}`, 'utf8');
        ok++;
        bytes += Buffer.byteLength(html) + Buffer.byteLength(txt);
        console.log(`  [OK] ${act.name} (${Math.round(txt.length / 1024)} KB text)`);
      } catch (e) {
        console.log(`  [FAIL] ${act.name}: ${e.message}`);
      }
    }));
  }
  manifest.wave2BooksAndLaws.bdLaws = { status: ok >= 15 ? 'Completed' : 'Partial', files: ok * 2, actsDownloaded: ok, bytes };
}

// 3. Download 25 Classic English Literature Texts for NU Honours/Masters English (Project Gutenberg)
const GUTENBERG_BOOKS = [
  { id: 1524, title: 'Shakespeare_Hamlet' },
  { id: 1533, title: 'Shakespeare_Macbeth' },
  { id: 1531, title: 'Shakespeare_Othello' },
  { id: 1532, title: 'Shakespeare_King_Lear' },
  { id: 23042, title: 'Shakespeare_The_Tempest' },
  { id: 1526, title: 'Shakespeare_Twelfth_Night' },
  { id: 1522, title: 'Shakespeare_Julius_Caesar' },
  { id: 1515, title: 'Shakespeare_Merchant_of_Venice' },
  { id: 2383, title: 'Chaucer_The_Canterbury_Tales' },
  { id: 26, title: 'Milton_Paradise_Lost' },
  { id: 779, title: 'Marlowe_Doctor_Faustus' },
  { id: 1342, title: 'Austen_Pride_and_Prejudice' },
  { id: 1400, title: 'Dickens_Great_Expectations' },
  { id: 110, title: 'Hardy_Tess_of_the_dUrbervilles' },
  { id: 219, title: 'Conrad_Heart_of_Darkness' },
  { id: 768, title: 'Bronte_Wuthering_Heights' },
  { id: 1260, title: 'Bronte_Jane_Eyre' },
  { id: 84, title: 'Shelley_Frankenstein' },
  { id: 829, title: 'Swift_Gullivers_Travels' },
  { id: 521, title: 'Defoe_Robinson_Crusoe' },
  { id: 844, title: 'Wilde_Importance_of_Being_Earnest' },
  { id: 3618, title: 'Shaw_Arms_and_the_Man' },
  { id: 1661, title: 'Doyle_Adventures_of_Sherlock_Holmes' },
  { id: 25344, title: 'Hawthorne_The_Scarlet_Letter' },
  { id: 76, title: 'Twain_Adventures_of_Huckleberry_Finn' },
];

async function downloadGutenberg(manifest) {
  console.log('\n=== 3. DOWNLOADING 25 NU ENGLISH LITERATURE CLASSICS (Project Gutenberg) ===');
  const absDir = path.join(ROOT, 'downloads/08_National_University/04_Reference_PDFs/English_Literature_Gutenberg');
  fs.mkdirSync(absDir, { recursive: true });
  let ok = 0, bytes = 0;

  for (let i = 0; i < GUTENBERG_BOOKS.length; i += 5) {
    const batch = GUTENBERG_BOOKS.slice(i, i + 5);
    await Promise.all(batch.map(async b => {
      const epubUrl = `https://www.gutenberg.org/ebooks/${b.id}.epub.noimages`;
      const txtUrl = `https://www.gutenberg.org/cache/epub/${b.id}/pg${b.id}.txt`;
      const epubPath = path.join(absDir, `${b.title}.epub`);
      const txtPath = path.join(absDir, `${b.title}.txt`);
      try {
        if (!fs.existsSync(txtPath)) {
          const r = await fetchWithTimeout(txtUrl, 25000);
          if (r.ok) {
            const buf = Buffer.from(await r.arrayBuffer());
            if (buf.length > 5000) { fs.writeFileSync(txtPath, buf); bytes += buf.length; }
          }
        } else { bytes += fs.statSync(txtPath).size; }
        if (!fs.existsSync(epubPath)) {
          const r2 = await fetchWithTimeout(epubUrl, 25000);
          if (r2.ok) {
            const buf2 = Buffer.from(await r2.arrayBuffer());
            if (buf2.length > 5000) { fs.writeFileSync(epubPath, buf2); bytes += buf2.length; }
          }
        } else { bytes += fs.statSync(epubPath).size; }
        ok++;
      } catch (e) {
        console.log(`  [FAIL] ${b.title}: ${e.message}`);
      }
    }));
  }
  manifest.wave2BooksAndLaws.gutenberg = { status: ok >= 20 ? 'Completed' : 'Partial', books: ok, files: ok * 2, bytes, dir: 'downloads/08_National_University/04_Reference_PDFs/English_Literature_Gutenberg' };
  console.log(`  [OK] Downloaded ${ok}/${GUTENBERG_BOOKS.length} classic English books (TXT + EPUB, ${(bytes / 1048576).toFixed(2)} MB)`);
}

// 4. Download Classic Bengali Literature Texts via Bangla Wikisource MediaWiki API
const WIKISOURCE_PAGES = [
  'গীতাঞ্জলি',
  'সোনার_তরী',
  'সঞ্চয়িতা',
  'শেষের_কবিতা',
  'গোরা',
  'চোখের_বালি',
  'কপালকুণ্ডলা',
  'দুর্গেশনন্দিনী',
  'বিষবৃক্ষ',
  'দেবদাস',
  'শ্রীকান্ত',
  'মেঘনাদবধ_কাব্য',
  'বিষাদ-সিন্ধু',
  'অগ্নি-বীণা',
  'সুলতানার_স্বপ্ন',
  'বেতালপঞ্চবিংশতি',
];

async function downloadBanglaWikisource(manifest) {
  console.log('\n=== 4. DOWNLOADING BANGLA LITERATURE CLASSICS (bn.wikisource.org API) ===');
  const absDir = path.join(ROOT, 'downloads/09_Core_Books_And_Libraries/04_Bangla_Literature/Bangla_Wikisource_Classics');
  fs.mkdirSync(absDir, { recursive: true });
  let ok = 0, bytes = 0;

  for (const title of WIKISOURCE_PAGES) {
    try {
      const apiUrl = `https://bn.wikisource.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&prop=text|links&format=json`;
      const r = await fetchWithTimeout(apiUrl, 15000);
      if (!r.ok) continue;
      const data = await r.json();
      if (data.error || !data.parse) continue;
      const text = stripHtml(data.parse.text['*'] || '');
      const outPath = path.join(absDir, `${title}.md`);
      const md = `# ${data.parse.title}\n\nSource: https://bn.wikisource.org/wiki/${encodeURIComponent(title)}\n\n${text}\n`;
      fs.writeFileSync(outPath, md, 'utf8');
      ok++; bytes += Buffer.byteLength(md);
    } catch {}
  }
  manifest.wave2BooksAndLaws.banglaWikisource = { status: ok >= 10 ? 'Completed' : 'Partial', files: ok, bytes, dir: 'downloads/09_Core_Books_And_Libraries/04_Bangla_Literature/Bangla_Wikisource_Classics' };
  console.log(`  [OK] Downloaded ${ok}/${WIKISOURCE_PAGES.length} Bangla Wikisource texts (${(bytes / 1024).toFixed(1)} KB)`);
}

// 5. Fetch & Download Free CC-BY OpenStax University Textbooks (Mapped to NU Science, Econ, Business, Soc, Psych)
const OPENSTAX_SLUGS = [
  { slug: 'principles-economics-3e', dept: 'Economics' },
  { slug: 'principles-financial-accounting', dept: 'Accounting' },
  { slug: 'principles-managerial-accounting', dept: 'Accounting' },
  { slug: 'principles-finance', dept: 'Finance_and_Banking' },
  { slug: 'principles-management', dept: 'Management' },
  { slug: 'principles-marketing', dept: 'Marketing' },
  { slug: 'university-physics-volume-1', dept: 'Physics' },
  { slug: 'chemistry-2e', dept: 'Chemistry' },
  { slug: 'calculus-volume-1', dept: 'Mathematics' },
  { slug: 'introductory-statistics-2e', dept: 'Statistics' },
  { slug: 'biology-2e', dept: 'Botany_Zoology' },
  { slug: 'introduction-sociology-3e', dept: 'Sociology' },
  { slug: 'psychology-2e', dept: 'Psychology' },
  { slug: 'introduction-anthropology', dept: 'Anthropology' },
  { slug: 'introduction-political-science', dept: 'Political_Science' },
  { slug: 'introduction-philosophy', dept: 'Philosophy' },
  { slug: 'introduction-business', dept: 'BBA_Professional' },
  { slug: 'introduction-python-programming', dept: 'CSE_Professional' },
];

async function downloadOpenStax(manifest) {
  console.log('\n=== 5. FETCHING & DOWNLOADING OPENSTAX CC-BY NU TEXTBOOKS (openstax.org) ===');
  const absDir = path.join(ROOT, 'downloads/09_Core_Books_And_Libraries/05_Open_Academic_Books/OpenStax_NU_Textbooks');
  fs.mkdirSync(absDir, { recursive: true });
  let ok = 0, bytes = 0;

  try {
    const r = await fetchWithTimeout('https://openstax.org/apps/cms/api/v2/pages/?type=books.Book&fields=title,slug,high_resolution_pdf_url,low_resolution_pdf_url&limit=100', 25000);
    if (!r.ok) throw new Error(`API HTTP ${r.status}`);
    const data = await r.json();
    const bySlug = new Map((data.items || []).map(b => [b.slug, b]));

    const targets = OPENSTAX_SLUGS.map(s => ({ ...s, book: bySlug.get(s.slug) })).filter(x => x.book && (x.book.low_resolution_pdf_url || x.book.high_resolution_pdf_url));
    console.log(`  Found ${targets.length} matching OpenStax direct PDF books! Downloading...`);

    for (let i = 0; i < targets.length; i += 3) {
      const batch = targets.slice(i, i + 3);
      await Promise.all(batch.map(async t => {
        const pdfUrl = t.book.low_resolution_pdf_url || t.book.high_resolution_pdf_url;
        const subDir = path.join(absDir, t.dept);
        fs.mkdirSync(subDir, { recursive: true });
        const outPath = path.join(subDir, `${t.slug}.pdf`);
        try {
          if (fs.existsSync(outPath) && fs.statSync(outPath).size > 50000) {
            ok++; bytes += fs.statSync(outPath).size;
            console.log(`  [CACHED] ${t.dept}/${t.slug}.pdf`);
            return;
          }
          const resp = await fetchWithTimeout(pdfUrl, 90000);
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const buf = Buffer.from(await resp.arrayBuffer());
          fs.writeFileSync(outPath, buf);
          ok++; bytes += buf.length;
          console.log(`  [OK] ${t.dept}/${t.slug}.pdf (${(buf.length / 1048576).toFixed(1)} MB)`);
        } catch (e) {
          console.log(`  [FAIL] ${t.slug}: ${e.message}`);
        }
      }));
    }
  } catch (e) {
    console.log(`  [ERR] OpenStax API: ${e.message}`);
  }
  manifest.wave2BooksAndLaws.openStax = { status: ok >= 12 ? 'Completed' : 'Partial', files: ok, bytes, dir: 'downloads/09_Core_Books_And_Libraries/05_Open_Academic_Books/OpenStax_NU_Textbooks' };
  console.log(`  [DONE] OpenStax: ${ok} textbooks downloaded (${(bytes / 1048576).toFixed(1)} MB)`);
}

(async () => {
  const manifest = loadManifest();
  manifest.wave2BooksAndLaws = manifest.wave2BooksAndLaws || {};
  organizeBcsJson(manifest);
  await downloadBdLaws(manifest);
  await downloadGutenberg(manifest);
  await downloadBanglaWikisource(manifest);
  await downloadOpenStax(manifest);
  saveManifest(manifest);
  console.log('\n=== WAVE 2A COMPLETE! Manifest updated. ===');
})();
