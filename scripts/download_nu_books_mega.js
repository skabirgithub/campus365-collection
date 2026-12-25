const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BASE_NU_BOOKS = path.join(ROOT, 'downloads/08_National_University/05_Books_By_Department');
const MANIFEST_PATH = path.join(ROOT, 'data/nu_books_collection_manifest.json');

function sanitize(s) {
  return String(s || 'book').replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').replace(/\s+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, 110);
}

async function fetchTimeout(url, ms = 30000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { redirect: 'follow', signal: c.signal, headers: { 'User-Agent': 'Campus365Collection/1.0 (Academic Open-Access Collector)' } });
    clearTimeout(t);
    return r;
  } catch (e) { clearTimeout(t); throw e; }
}

async function downloadBinary(url, outPath, timeoutMs = 60000) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 5000) {
    return { ok: true, bytes: fs.statSync(outPath).size, cached: true };
  }
  try {
    const r = await fetchTimeout(url, timeoutMs);
    if (!r.ok) return { ok: false, err: `HTTP ${r.status}` };
    const buf = Buffer.from(await r.arrayBuffer());
    const head = buf.slice(0, 48).toString('utf8').trim();
    if (buf.length < 4000 || (/^<!DOCTYPE|^<html/i.test(head) && /\.pdf$/i.test(outPath))) {
      return { ok: false, err: 'Not a valid PDF/book binary' };
    }
    fs.writeFileSync(outPath, buf);
    return { ok: true, bytes: buf.length, cached: false };
  } catch (e) {
    return { ok: false, err: e.cause?.code || e.name || e.message };
  }
}

// ============================================================================
// 1. EXPANDED NU HONOURS & MASTERS ENGLISH LITERATURE (PROJECT GUTENBERG)
// ============================================================================
const GUTENBERG_NU_ENGLISH = [
  // 1st Year
  { yr: '01_1st_Year', id: 1934, name: 'Blake_Songs_of_Innocence_and_Experience' },
  { yr: '01_1st_Year', id: 8905, name: 'Wordsworth_Lyrical_Ballads' },
  { yr: '01_1st_Year', id: 4800, name: 'Shelley_Complete_Poetical_Works' },
  { yr: '01_1st_Year', id: 23684, name: 'Keats_Poems' },
  { yr: '01_1st_Year', id: 8601, name: 'Tennyson_Poems' },
  { yr: '01_1st_Year', id: 12242, name: 'Dickinson_Poems' },
  { yr: '01_1st_Year', id: 575, name: 'Bacon_Essays' },
  { yr: '01_1st_Year', id: 31, name: 'Sophocles_Oedipus_Trilogy' },
  // 2nd Year
  { yr: '02_2nd_Year', id: 151, name: 'Coleridge_Rime_of_the_Ancient_Mariner' },
  { yr: '02_2nd_Year', id: 21700, name: 'Byron_Don_Juan' },
  { yr: '02_2nd_Year', id: 1523, name: 'Shakespeare_As_You_Like_It' },
  { yr: '02_2nd_Year', id: 1513, name: 'Shakespeare_Romeo_and_Juliet' },
  { yr: '02_2nd_Year', id: 1514, name: 'Shakespeare_Midsummer_Nights_Dream' },
  // 3rd Year
  { yr: '03_3rd_Year', id: 15272, name: 'Spenser_The_Faerie_Queene' },
  { yr: '03_3rd_Year', id: 9800, name: 'Pope_The_Rape_of_the_Lock' },
  { yr: '03_3rd_Year', id: 1292, name: 'Congreve_The_Way_of_the_World' },
  { yr: '03_3rd_Year', id: 1929, name: 'Sheridan_The_School_for_Scandal' },
  { yr: '03_3rd_Year', id: 6593, name: 'Fielding_Tom_Jones' },
  { yr: '03_3rd_Year', id: 730, name: 'Dickens_Oliver_Twist' },
  { yr: '03_3rd_Year', id: 766, name: 'Dickens_David_Copperfield' },
  { yr: '03_3rd_Year', id: 122, name: 'Hardy_Return_of_the_Native' },
  { yr: '03_3rd_Year', id: 550, name: 'Eliot_Silas_Marner' },
  { yr: '03_3rd_Year', id: 145, name: 'Eliot_Middlemarch' },
  // 4th Year
  { yr: '04_4th_Year', id: 5658, name: 'Conrad_Lord_Jim' },
  { yr: '04_4th_Year', id: 2814, name: 'Joyce_Dubliners' },
  { yr: '04_4th_Year', id: 4217, name: 'Joyce_Portrait_of_the_Artist' },
  { yr: '04_4th_Year', id: 144, name: 'Woolf_Voyage_Out' },
  { yr: '04_4th_Year', id: 1322, name: 'Whitman_Leaves_of_Grass' },
  { yr: '04_4th_Year', id: 2701, name: 'Melville_Moby_Dick' },
  { yr: '04_4th_Year', id: 2147, name: 'Poe_Works_Volume_1' },
  { yr: '04_4th_Year', id: 64317, name: 'Fitzgerald_The_Great_Gatsby' },
  { yr: '04_4th_Year', id: 209, name: 'James_The_Turn_of_the_Screw' },
  { yr: '04_4th_Year', id: 1974, name: 'Aristotle_Poetics' },
  { yr: '04_4th_Year', id: 2162, name: 'Sidney_Defence_of_Poesie' },
  // Masters & Classics in Translation
  { yr: '05_Masters_Classics', id: 6130, name: 'Homer_The_Iliad' },
  { yr: '05_Masters_Classics', id: 1727, name: 'Homer_The_Odyssey' },
  { yr: '05_Masters_Classics', id: 14417, name: 'Aeschylus_Agamemnon' },
  { yr: '05_Masters_Classics', id: 35451, name: 'Euripides_Medea' },
  { yr: '05_Masters_Classics', id: 228, name: 'Virgil_The_Aeneid' },
  { yr: '05_Masters_Classics', id: 2542, name: 'Ibsen_A_Dolls_House' },
  { yr: '05_Masters_Classics', id: 4093, name: 'Ibsen_Hedda_Gabler' },
  { yr: '05_Masters_Classics', id: 2486, name: 'Chekhov_The_Cherry_Orchard' },
  { yr: '05_Masters_Classics', id: 1399, name: 'Tolstoy_Anna_Karenina' },
  { yr: '05_Masters_Classics', id: 2554, name: 'Dostoevsky_Crime_and_Punishment' },
  { yr: '05_Masters_Classics', id: 14591, name: 'Goethe_Faust' },
  { yr: '05_Masters_Classics', id: 8800, name: 'Dante_Divine_Comedy' },
];

// ============================================================================
// 2. REMAINING OPENSTAX UNIVERSITY TEXTBOOKS (BY NU DEPARTMENT)
// ============================================================================
const OPENSTAX_EXTRA = [
  { slug: 'university-physics-volume-2', dir: 'Faculty_of_Science/Physics' },
  { slug: 'university-physics-volume-3', dir: 'Faculty_of_Science/Physics' },
  { slug: 'calculus-volume-2', dir: 'Faculty_of_Science/Mathematics' },
  { slug: 'calculus-volume-3', dir: 'Faculty_of_Science/Mathematics' },
  { slug: 'precalculus-2e', dir: 'Faculty_of_Science/Mathematics' },
  { slug: 'college-algebra-2e', dir: 'Faculty_of_Science/Mathematics' },
  { slug: 'organic-chemistry', dir: 'Faculty_of_Science/Chemistry' },
  { slug: 'microbiology', dir: 'Faculty_of_Life_Earth_Science/Botany_Zoology' },
  { slug: 'anatomy-and-physiology-2e', dir: 'Faculty_of_Life_Earth_Science/Zoology' },
  { slug: 'principles-macroeconomics-3e', dir: 'Faculty_of_Social_Science/Economics' },
  { slug: 'principles-microeconomics-3e', dir: 'Faculty_of_Social_Science/Economics' },
  { slug: 'world-history-volume-1', dir: 'Faculty_of_Arts/History' },
  { slug: 'world-history-volume-2', dir: 'Faculty_of_Arts/History' },
  { slug: 'business-law-i-essentials', dir: 'Faculty_of_Business_Studies/BBA_And_Law' },
  { slug: 'business-ethics', dir: 'Faculty_of_Business_Studies/Management' },
  { slug: 'organizational-behavior', dir: 'Faculty_of_Business_Studies/Management' },
  { slug: 'entrepreneurship', dir: 'Faculty_of_Business_Studies/BBA_And_PGD' },
  { slug: 'introduction-intellectual-property', dir: 'Professionals/LLB_Law' },
];

// ============================================================================
// 3. ALL NU DEPARTMENTS -> DOAB / INTERNET ARCHIVE OPEN-ACCESS QUERIES
// ============================================================================
const NU_DEPT_QUERIES = [
  // Faculty of Arts
  { dept: 'Faculty_of_Arts/Bangla', iaQ: '(bengali literature OR bangla grammar OR bangla sahitya)', doabQ: 'Bengali literature' },
  { dept: 'Faculty_of_Arts/History', iaQ: '(history of bengal OR history of bangladesh OR south asian history)', doabQ: 'South Asian history' },
  { dept: 'Faculty_of_Arts/Islamic_History_and_Culture', iaQ: '(islamic history OR history of the arabs OR umayyad abbasid)', doabQ: 'Islamic history' },
  { dept: 'Faculty_of_Arts/Islamic_Studies', iaQ: '(islamic jurisprudence OR quranic studies OR hadith studies)', doabQ: 'Islamic studies' },
  { dept: 'Faculty_of_Arts/Philosophy', iaQ: '(history of philosophy OR introduction to logic OR ethics textbook)', doabQ: 'philosophy ethics logic' },
  { dept: 'Faculty_of_Arts/Arabic_Sanskrit_Pali', iaQ: '(arabic grammar textbook OR sanskrit grammar)', doabQ: 'Arabic linguistics' },
  // Faculty of Social Science
  { dept: 'Faculty_of_Social_Science/Economics', iaQ: '(microeconomics textbook OR macroeconomics OR development economics)', doabQ: 'macroeconomics development economics' },
  { dept: 'Faculty_of_Social_Science/Political_Science', iaQ: '(political theory OR comparative politics OR international relations)', doabQ: 'political science theory' },
  { dept: 'Faculty_of_Social_Science/Sociology', iaQ: '(principles of sociology OR sociological theory OR social research methods)', doabQ: 'sociology social theory' },
  { dept: 'Faculty_of_Social_Science/Social_Work', iaQ: '(introduction to social work OR social welfare)', doabQ: 'social work' },
  { dept: 'Faculty_of_Social_Science/Public_Administration', iaQ: '(public administration textbook OR public policy governance)', doabQ: 'public administration' },
  { dept: 'Faculty_of_Social_Science/Anthropology', iaQ: '(cultural anthropology OR social anthropology textbook)', doabQ: 'cultural anthropology' },
  { dept: 'Faculty_of_Social_Science/Library_and_Information_Science', iaQ: '(library and information science OR cataloging classification)', doabQ: 'library information science' },
  // Faculty of Business Studies
  { dept: 'Faculty_of_Business_Studies/Accounting', iaQ: '(financial accounting textbook OR cost accounting OR auditing)', doabQ: 'financial accounting auditing' },
  { dept: 'Faculty_of_Business_Studies/Management', iaQ: '(principles of management OR human resource management)', doabQ: 'management human resource' },
  { dept: 'Faculty_of_Business_Studies/Marketing', iaQ: '(principles of marketing OR consumer behavior textbook)', doabQ: 'marketing strategy' },
  { dept: 'Faculty_of_Business_Studies/Finance_and_Banking', iaQ: '(corporate finance OR money and banking OR investment analysis)', doabQ: 'corporate finance banking' },
  // Faculty of Science
  { dept: 'Faculty_of_Science/Physics', iaQ: '(classical mechanics OR quantum mechanics OR electrodynamics textbook)', doabQ: 'quantum mechanics physics' },
  { dept: 'Faculty_of_Science/Chemistry', iaQ: '(inorganic chemistry OR physical chemistry OR analytical chemistry)', doabQ: 'organic inorganic chemistry' },
  { dept: 'Faculty_of_Science/Mathematics', iaQ: '(linear algebra OR real analysis OR differential equations textbook)', doabQ: 'linear algebra differential equations' },
  { dept: 'Faculty_of_Science/Statistics', iaQ: '(mathematical statistics OR probability theory OR regression analysis)', doabQ: 'statistics probability' },
  { dept: 'Faculty_of_Science/Biochemistry_and_Molecular_Biology', iaQ: '(biochemistry textbook OR molecular biology)', doabQ: 'biochemistry molecular biology' },
  { dept: 'Faculty_of_Science/Home_Economics', iaQ: '(human nutrition textbook OR food science family resource)', doabQ: 'human nutrition food science' },
  // Faculty of Life & Earth Science
  { dept: 'Faculty_of_Life_Earth_Science/Botany', iaQ: '(plant physiology OR textbook of botany OR plant taxonomy)', doabQ: 'botany plant biology' },
  { dept: 'Faculty_of_Life_Earth_Science/Zoology', iaQ: '(invertebrate zoology OR vertebrate zoology OR animal physiology)', doabQ: 'zoology animal biology' },
  { dept: 'Faculty_of_Life_Earth_Science/Psychology', iaQ: '(general psychology OR abnormal psychology OR developmental psychology)', doabQ: 'cognitive developmental psychology' },
  { dept: 'Faculty_of_Life_Earth_Science/Geography_and_Environment', iaQ: '(physical geography OR geomorphology OR human geography)', doabQ: 'physical human geography' },
  { dept: 'Faculty_of_Life_Earth_Science/Environmental_Science', iaQ: '(environmental science OR ecology climate change textbook)', doabQ: 'environmental science ecology' },
  { dept: 'Faculty_of_Life_Earth_Science/Soil_Science', iaQ: '(soil science textbook OR soil fertility pedology)', doabQ: 'soil science agriculture' },
  // Professionals
  { dept: 'Professionals/CSE_Computer_Science', iaQ: '(data structures algorithms OR operating systems OR database systems)', doabQ: 'computer science algorithms database' },
  { dept: 'Professionals/ECE_Electronics', iaQ: '(digital electronics OR communication systems OR signal processing)', doabQ: 'electronics signal processing' },
  { dept: 'Professionals/LLB_Law', iaQ: '(jurisprudence OR constitutional law OR international law OR law of contract)', doabQ: 'constitutional international law' },
  { dept: 'Professionals/BEd_MEd_Education', iaQ: '(educational psychology OR curriculum development OR pedagogy)', doabQ: 'education pedagogy curriculum' },
  { dept: 'Professionals/Textile_AMT_FDT_KMT_TST', iaQ: '(textile technology OR fashion design OR apparel manufacturing)', doabQ: 'textile fashion design' },
  { dept: 'Professionals/Tourism_Hospitality_Aviation', iaQ: '(tourism management OR hospitality management OR aviation management)', doabQ: 'tourism hospitality management' },
];

async function runGutenberg(manifest) {
  console.log('\n=== 1. EXPANDED NU ENGLISH HONOURS & MASTERS CLASSICS (46 BOOKS) ===');
  let ok = 0, bytes = 0;
  for (let i = 0; i < GUTENBERG_NU_ENGLISH.length; i += 6) {
    const batch = GUTENBERG_NU_ENGLISH.slice(i, i + 6);
    await Promise.all(batch.map(async b => {
      const dir = path.join(BASE_NU_BOOKS, 'Faculty_of_Arts/English', b.yr);
      const r1 = await downloadBinary(`https://www.gutenberg.org/ebooks/${b.id}.epub.noimages`, path.join(dir, `${b.name}.epub`), 25000);
      const r2 = await downloadBinary(`https://www.gutenberg.org/cache/epub/${b.id}/pg${b.id}.txt`, path.join(dir, `${b.name}.txt`), 25000);
      if (r1.ok || r2.ok) {
        ok++;
        bytes += (r1.bytes || 0) + (r2.bytes || 0);
        manifest.books.push({ dept: `Faculty_of_Arts/English/${b.yr}`, source: 'Project Gutenberg', title: b.name, bytes: (r1.bytes || 0) + (r2.bytes || 0) });
      }
    }));
  }
  console.log(`  [OK] Gutenberg NU English Expanded: ${ok}/${GUTENBERG_NU_ENGLISH.length} books (${(bytes / 1048576).toFixed(2)} MB)`);
}

async function runOpenStaxExtra(manifest) {
  console.log('\n=== 2. REMAINING 18 OPENSTAX CC-BY NU TEXTBOOKS ===');
  let ok = 0, bytes = 0;
  for (let i = 0; i < OPENSTAX_EXTRA.length; i += 3) {
    const batch = OPENSTAX_EXTRA.slice(i, i + 3);
    await Promise.all(batch.map(async item => {
      const outPath = path.join(BASE_NU_BOOKS, item.dir, `OpenStax_${item.slug}.pdf`);
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 50000) {
        const sz = fs.statSync(outPath).size; ok++; bytes += sz;
        manifest.books.push({ dept: item.dir, source: 'OpenStax', title: item.slug, bytes: sz, localPath: path.relative(ROOT, outPath).replace(/\\/g, '/') });
        return;
      }
      try {
        const meta = await fetchTimeout(`https://openstax.org/apps/cms/api/v2/pages/?type=books.Book&slug=${encodeURIComponent(item.slug)}&fields=*`, 15000);
        if (!meta.ok) return;
        const d = await meta.json();
        const pdfUrl = d.items?.[0]?.low_resolution_pdf_url || d.items?.[0]?.high_resolution_pdf_url;
        if (!pdfUrl) return;
        const res = await downloadBinary(pdfUrl, outPath, 120000);
        if (res.ok) {
          ok++; bytes += res.bytes;
          console.log(`  [OK] ${item.dir}/${item.slug}.pdf (${(res.bytes / 1048576).toFixed(1)} MB)`);
          manifest.books.push({ dept: item.dir, source: 'OpenStax', title: item.slug, bytes: res.bytes, localPath: path.relative(ROOT, outPath).replace(/\\/g, '/') });
        }
      } catch {}
    }));
  }
  console.log(`  [OK] OpenStax Extra: ${ok}/${OPENSTAX_EXTRA.length} books (${(bytes / 1048576).toFixed(1)} MB)`);
}

async function runArchiveAndDoab(manifest) {
  console.log('\n=== 3. DOWNLOADING OPEN-ACCESS TEXTBOOKS ACROSS ALL 35 NU DEPARTMENTS (DOAB + ARCHIVE.ORG) ===');
  let totalOk = 0, totalBytes = 0;

  for (const dq of NU_DEPT_QUERIES) {
    const deptDir = path.join(BASE_NU_BOOKS, dq.dept);
    fs.mkdirSync(deptDir, { recursive: true });
    let deptCount = 0;

    // A) DOAB / OAPEN Open-Access REST API (up to 3 peer-reviewed legal PDFs per dept)
    try {
      const doabUrl = `https://directory.doabooks.org/rest/search?query=${encodeURIComponent(dq.doabQ)}&expand=bitstreams&limit=6`;
      const r = await fetchTimeout(doabUrl, 15000);
      if (r.ok) {
        const items = await r.json();
        for (const it of (Array.isArray(items) ? items : [])) {
          if (deptCount >= 3) break;
          const title = it.name || 'OpenAccess_Book';
          const bits = (it.bitstreams || []).filter(b => b.mimeType === 'application/pdf' && b.retrieveLink && b.sizeBytes > 100000 && b.sizeBytes < 35000000);
          if (bits.length === 0) continue;
          const pdfUrl = `https://directory.doabooks.org${bits[0].retrieveLink}`;
          const outPath = path.join(deptDir, `DOAB_${sanitize(title)}.pdf`);
          const dl = await downloadBinary(pdfUrl, outPath, 45000);
          if (dl.ok) {
            deptCount++; totalOk++; totalBytes += dl.bytes;
            manifest.books.push({ dept: dq.dept, source: 'DOAB/OAPEN', title, url: pdfUrl, bytes: dl.bytes, localPath: path.relative(ROOT, outPath).replace(/\\/g, '/') });
          }
        }
      }
    } catch {}

    // B) Internet Archive Open-Access Public-Domain PDFs (up to 3 freely downloadable PDFs per dept)
    try {
      const q = `${dq.iaQ} AND mediatype:texts AND format:"Text PDF" AND -collection:inlibrary AND -collection:printdisabled`;
      const iaUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier&fl[]=title&fl[]=creator&sort[]=downloads+desc&rows=8&page=1&output=json`;
      const r = await fetchTimeout(iaUrl, 18000);
      if (r.ok) {
        const data = await r.json();
        const docs = data?.response?.docs || [];
        let iaDept = 0;
        for (const doc of docs) {
          if (iaDept >= 3) break;
          const id = doc.identifier;
          const metaR = await fetchTimeout(`https://archive.org/metadata/${encodeURIComponent(id)}/files`, 12000);
          if (!metaR.ok) continue;
          const metaD = await metaR.json();
          const pdfFile = (metaD.result || []).find(f => /\.pdf$/i.test(f.name) && Number(f.size || 0) > 150000 && Number(f.size || 0) < 40000000 && f.private !== 'true');
          if (!pdfFile) continue;
          const pdfUrl = `https://archive.org/download/${encodeURIComponent(id)}/${encodeURIComponent(pdfFile.name)}`;
          const label = `${doc.creator ? sanitize(Array.isArray(doc.creator) ? doc.creator[0] : doc.creator).slice(0, 35) + '__' : ''}${sanitize(doc.title || id)}`;
          const outPath = path.join(deptDir, `IA_${label.slice(0, 100)}.pdf`);
          const dl = await downloadBinary(pdfUrl, outPath, 45000);
          if (dl.ok) {
            iaDept++; deptCount++; totalOk++; totalBytes += dl.bytes;
            manifest.books.push({ dept: dq.dept, source: 'Internet Archive', title: doc.title || id, author: doc.creator || '', url: pdfUrl, bytes: dl.bytes, localPath: path.relative(ROOT, outPath).replace(/\\/g, '/') });
          }
        }
      }
    } catch {}

    console.log(`  [${dq.dept.padEnd(55)}] -> ${deptCount} open-access textbooks downloaded`);
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  }
  console.log(`\n  [DONE] DOAB + Archive.org across 35 NU Departments: ${totalOk} textbooks (${(totalBytes / 1048576).toFixed(1)} MB)`);
}

(async () => {
  const manifest = { updatedAt: new Date().toISOString(), books: [] };
  await runGutenberg(manifest);
  await runOpenStaxExtra(manifest);
  await runArchiveAndDoab(manifest);
  manifest.updatedAt = new Date().toISOString();
  manifest.totalBooks = manifest.books.length;
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log(`\n=== MEGA NU BOOK COLLECTION COMPLETE: ${manifest.books.length} books saved into downloads/08_National_University/05_Books_By_Department/ ===`);
})();
