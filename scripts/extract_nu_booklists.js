const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');

const ROOT = path.resolve(__dirname, '..');
const SYL_DIR = path.join(ROOT, 'downloads/08_National_University/00_Official_Syllabi');
const OUT_JSON = path.join(ROOT, 'data/nu_prescribed_booklists.json');
const OUT_MD = path.join(ROOT, 'downloads/08_National_University/03_Book_Lists_And_Guides/NU_MASTER_PRESCRIBED_BOOKLIST_ALL_DEPTS.md');

function walkPdfs(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkPdfs(full, out);
    else if (e.name.toLowerCase().endsWith('.pdf')) out.push(full);
  }
  return out;
}

function extractBookSections(text) {
  const books = [];
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let capturing = false;
  let currentCourse = '';
  let capturedForCourse = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Detect course code + title (NU codes are usually 6 digits like 211501, 221103, 510101, etc.)
    const courseMatch = line.match(/(?:Course\s*Code\s*[:\-]?\s*)?(\b\d{6}\b)\s*[:\-–]?\s*(.*)/i);
    if (courseMatch) {
      currentCourse = `${courseMatch[1]} ${courseMatch[2]}`.trim().slice(0, 110);
      capturing = false;
      capturedForCourse = 0;
    }

    // Detect start of Recommended Books section
    if (/^(Books?\s+Recommended|Recommended\s+(?:Books?|Readings?|Texts?)|Text\s*Books?|Reference\s+Books?|Suggested\s+Readings?|সহায়ক\s+গ্রন্থ|পাঠ্য\s*পুস্তক|নির্বাচিত\s+গ্রন্থ)/i.test(line)) {
      capturing = true;
      capturedForCourse = 0;
      continue;
    }

    // Stop capturing when next section / course starts
    if (capturing) {
      if (/^(Course\s+Code|Paper\s+Code|Course\s+Title|Marks|Credits?|Unit\s+\d|Chapter\s+\d|Module\s+\d|Objective|Learning\s+Outcome|Evaluation|First\s+Year|Second\s+Year|Third\s+Year|Fourth\s+Year|Semester)/i.test(line)) {
        capturing = false;
        continue;
      }
      if (line.length > 10 && line.length < 280 && !/^\d+$/.test(line) && !/^Page\s+\d+/i.test(line)) {
        books.push({ course: currentCourse || 'General', entry: line });
        capturedForCourse++;
        if (capturedForCourse >= 18) capturing = false;
      }
    }
  }
  return books;
}

(async () => {
  const pdfs = walkPdfs(SYL_DIR).sort();
  console.log(`Parsing ${pdfs.length} official NU syllabus PDFs to extract prescribed Writers & Book Lists...`);

  const catalog = [];
  let totalEntries = 0, parsedOk = 0, failed = 0;

  for (let i = 0; i < pdfs.length; i++) {
    const abs = pdfs[i];
    const rel = path.relative(ROOT, abs).replace(/\\/g, '/');
    const folder = path.basename(path.dirname(abs));
    const file = path.basename(abs);
    try {
      const buf = fs.readFileSync(abs);
      const parser = new PDFParse({ data: buf });
      const data = await parser.getText();
      await parser.destroy();
      const books = extractBookSections(data.text || '');
      parsedOk++;
      totalEntries += books.length;
      if (books.length > 0) {
        catalog.push({ folder, file, relPath: rel, pages: data.total || 0, bookCount: books.length, books });
      }
    } catch {
      failed++;
    }
    if ((i + 1) % 40 === 0 || i + 1 === pdfs.length) {
      console.log(`  Parsed ${i + 1}/${pdfs.length} | With book lists: ${catalog.length} | Entries extracted: ${totalEntries} | Failed/Scanned: ${failed}`);
    }
  }

  fs.mkdirSync(path.dirname(OUT_MD), { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify({
    extractedAt: new Date().toISOString(),
    syllabiScanned: pdfs.length,
    syllabiParsedOk: parsedOk,
    syllabiWithBookLists: catalog.length,
    totalBookEntries: totalEntries,
    catalog,
  }, null, 2));

  const md = [
    '# National University Bangladesh — Master Prescribed Writers & Book List (Extracted from Official Syllabi)',
    '',
    `> **Official Syllabi Scanned:** ${pdfs.length} | **Syllabi with Extracted Book Lists:** ${catalog.length} | **Total Recommended Book/Writer Entries:** ${totalEntries}`,
    '',
  ];
  for (const c of catalog) {
    md.push(`## ${c.folder} — ${c.file} (${c.bookCount} entries)`);
    md.push(`*Source:* \`${c.relPath}\``);
    md.push('');
    let lastCourse = '';
    for (const b of c.books) {
      if (b.course !== lastCourse) {
        md.push(`### ${b.course}`);
        lastCourse = b.course;
      }
      md.push(`- ${b.entry}`);
    }
    md.push('');
  }
  fs.writeFileSync(OUT_MD, md.join('\n'), 'utf8');
  console.log(`\nDONE! Extracted ${totalEntries} prescribed writer/book entries across ${catalog.length} official NU syllabi.`);
})();
