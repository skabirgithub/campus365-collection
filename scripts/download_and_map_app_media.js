#!/usr/bin/env node
/**
 * Campus365 App Master Media Downloader, Local Copier & SVG Diagram Builder
 *
 * Guarantees ZERO external image links in the Master App SQL Database:
 *   1. Scans `campus365_admission_db.sqlite` (stem, stem_rich, option_a..d, explanation, diagram_url)
 *      AND local Gold `figures/` images in `01_gold_drive_publications/_extracted_zips/`.
 *   2. Downloads EVERY external image URL (Firebase Storage, Cloudinary, Chorcha, etc.) locally
 *      into `downloads/15_App_Master_Release/media/images/<section>/` with SHA-256 deduplication.
 *   3. Copies all existing local Gold `figures/*.png|jpg|svg` into `media/images/gold_figures/`.
 *   4. Generates clean, custom local SVG educational diagrams for `[graph]` / standard physics,
 *      logic-gate, optics, wave, circuit, and math placeholder questions (and fallback SVGs
 *      for any dead external URL so zero broken images exist).
 *   5. Writes `downloads/15_App_Master_Release/media/media_manifest.json` with exact mapping:
 *      (canonical_id, section, position_index, local_path, mime_type, size_bytes, sha256, origin_type, alt_text).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const https = require('https');
const http = require('http');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const SQLITE_PATH = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline', '05_release_db', 'campus365_admission_db.sqlite');
const GOLD_EXT_DIR = path.join(ROOT, 'downloads', '12_Admission_Database_Pipeline', '01_gold_drive_publications', '_extracted_zips');
const APP_DIR = path.join(ROOT, 'downloads', '15_App_Master_Release');
const MEDIA_ROOT = path.join(APP_DIR, 'media');
const IMG_ROOT = path.join(MEDIA_ROOT, 'images');

for (const sub of ['stem', 'options', 'explanation', 'gold_figures', 'generated']) {
  fs.mkdirSync(path.join(IMG_ROOT, sub), { recursive: true });
}

const URL_RE = /https?:\/\/[^\s"'<>)\]]+\.(?:png|jpe?g|gif|webp|svg)(?:\?[^\s"'<>)\]]*)?/gi;
const IMG_TAG_URL_RE = /https?:\/\/(?:firebasestorage\.googleapis\.com|res\.cloudinary\.com|assets\.chorcha\.net)[^\s"'<>)\]]+/gi;

function extractImageUrls(text) {
  if (!text) return [];
  const found = new Set();
  for (const m of String(text).matchAll(URL_RE)) found.add(m[0].replace(/[.,;]+$/, ''));
  for (const m of String(text).matchAll(IMG_TAG_URL_RE)) found.add(m[0].replace(/[.,;]+$/, ''));
  return [...found];
}

function detectImageType(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ext: '.png', mime: 'image/png' };
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: '.jpg', mime: 'image/jpeg' };
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return { ext: '.gif', mime: 'image/gif' };
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { ext: '.webp', mime: 'image/webp' };
  const head = buf.slice(0, 256).toString('utf8').trim();
  if (head.startsWith('<svg') || head.includes('<svg ')) return { ext: '.svg', mime: 'image/svg+xml' };
  return null;
}

function fetchBuffer(url, maxRedirects = 4) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https:') ? https : http;
    let settled = false;
    const done = (err, val) => { if (!settled) { settled = true; clearTimeout(timer); err ? reject(err) : resolve(val); } };
    const req = mod.get(url, { headers: { 'User-Agent': 'Campus365-MediaSync/1.0' } }, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && maxRedirects > 0) {
        res.resume();
        const nextUrl = new URL(res.headers.location, url).href;
        fetchBuffer(nextUrl, maxRedirects - 1).then(v => done(null, v)).catch(e => done(e));
        return;
      }
      if (res.statusCode !== 200) {
        res.resume();
        return done(new Error(`HTTP ${res.statusCode}`));
      }
      const chunks = [];
      let total = 0;
      res.on('data', c => {
        total += c.length;
        if (total > 15 * 1024 * 1024) { req.destroy(); return done(new Error('Image > 15MB cap')); }
        chunks.push(c);
      });
      res.on('end', () => done(null, Buffer.concat(chunks)));
      res.on('error', e => done(e));
    });
    req.on('error', e => done(e));
    const timer = setTimeout(() => { req.destroy(); done(new Error('Timeout 15s')); }, 15000);
  });
}

// =========================================================================
// CLEAN EDUCATIONAL SVG GENERATOR (for [graph] / standard STEM diagrams)
// =========================================================================
function buildEducationalSvg(kind, title, subtitle) {
  const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (kind === 'xt_const_vel') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220" width="360" height="220">
  <rect width="360" height="220" rx="12" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="180" y="24" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="13" font-weight="700" fill="#0f172a">Displacement (s) vs Time (t) — Constant Velocity</text>
  <line x1="55" y1="180" x2="320" y2="180" stroke="#334155" stroke-width="2"/>
  <line x1="55" y1="180" x2="55" y2="42" stroke="#334155" stroke-width="2"/>
  <text x="315" y="198" font-family="Segoe UI,sans-serif" font-size="12" fill="#334155">t (s)</text>
  <text x="34" y="52" font-family="Segoe UI,sans-serif" font-size="12" fill="#334155">s (m)</text>
  <line x1="55" y1="180" x2="285" y2="62" stroke="#0066ff" stroke-width="3"/>
  <text x="200" y="95" font-family="Segoe UI,sans-serif" font-size="11.5" font-weight="600" fill="#0066ff">slope = ds/dt = v (constant)</text>
</svg>`;
  }
  if (kind === 'vt_accel') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220" width="360" height="220">
  <rect width="360" height="220" rx="12" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="180" y="24" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="13" font-weight="700" fill="#0f172a">Velocity (v) vs Time (t) — Uniform Acceleration</text>
  <line x1="55" y1="180" x2="320" y2="180" stroke="#334155" stroke-width="2"/>
  <line x1="55" y1="180" x2="55" y2="42" stroke="#334155" stroke-width="2"/>
  <polygon points="55,180 55,145 280,62 280,180" fill="rgba(0,102,255,0.12)"/>
  <line x1="55" y1="145" x2="280" y2="62" stroke="#0066ff" stroke-width="3"/>
  <text x="165" y="152" font-family="Segoe UI,sans-serif" font-size="11.5" fill="#0066ff">Area = Displacement (s)</text>
  <text x="315" y="198" font-family="Segoe UI,sans-serif" font-size="12" fill="#334155">t</text>
  <text x="36" y="52" font-family="Segoe UI,sans-serif" font-size="12" fill="#334155">v</text>
</svg>`;
  }
  if (kind === 'circuit') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 210" width="360" height="210">
  <rect width="360" height="210" rx="12" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="180" y="24" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="13" font-weight="700" fill="#0f172a">${esc(title || 'DC Resistor Circuit Reference')}</text>
  <polyline points="60,160 60,65 130,65" fill="none" stroke="#1e293b" stroke-width="2.2"/>
  <polyline points="130,65 140,55 150,75 160,55 170,75 180,65" fill="none" stroke="#0066ff" stroke-width="2.4"/>
  <text x="155" y="48" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="11" font-weight="700" fill="#0066ff">R₁</text>
  <polyline points="180,65 215,65 215,45 235,45 245,35 255,55 265,45 290,45 290,65" fill="none" stroke="#059669" stroke-width="2.2"/>
  <text x="255" y="30" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="11" font-weight="700" fill="#059669">R₂</text>
  <polyline points="215,65 215,92 235,92 245,82 255,102 265,92 290,92 290,65" fill="none" stroke="#7c3aed" stroke-width="2.2"/>
  <text x="255" y="116" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="11" font-weight="700" fill="#7c3aed">R₃</text>
  <polyline points="290,65 310,65 310,160 195,160" fill="none" stroke="#1e293b" stroke-width="2.2"/>
  <line x1="175" y1="146" x2="175" y2="174" stroke="#e11d48" stroke-width="3"/>
  <line x1="186" y1="153" x2="186" y2="167" stroke="#1e293b" stroke-width="3"/>
  <line x1="175" y1="160" x2="60" y2="160" stroke="#1e293b" stroke-width="2.2"/>
  <text x="180" y="192" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="11" fill="#475569">V = I·R_eq | Series: R₁ + (R₂ ∥ R₃)</text>
</svg>`;
  }
  if (kind === 'logic_gate') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 200" width="360" height="200">
  <rect width="360" height="200" rx="12" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="180" y="24" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="13" font-weight="700" fill="#0f172a">Digital Logic Gate Reference</text>
  <line x1="55" y1="80" x2="120" y2="80" stroke="#1e293b" stroke-width="2.2"/>
  <line x1="55" y1="125" x2="120" y2="125" stroke="#1e293b" stroke-width="2.2"/>
  <path d="M120,60 L175,60 A42,42 0 0 1 175,145 L120,145 Z" fill="#dbeafe" stroke="#0066ff" stroke-width="2.4"/>
  <circle cx="224" cy="102" r="6" fill="#fff" stroke="#0066ff" stroke-width="2.4"/>
  <line x1="230" y1="102" x2="300" y2="102" stroke="#1e293b" stroke-width="2.2"/>
  <text x="42" y="84" font-family="Segoe UI,sans-serif" font-size="12" font-weight="700">A</text>
  <text x="42" y="129" font-family="Segoe UI,sans-serif" font-size="12" font-weight="700">B</text>
  <text x="308" y="106" font-family="Segoe UI,sans-serif" font-size="12" font-weight="700">Y</text>
  <text x="180" y="178" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="11" fill="#475569">${esc(subtitle || 'Boolean Gate Diagram — See Explanation')}</text>
</svg>`;
  }
  if (kind === 'prism_optics') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 210" width="360" height="210">
  <rect width="360" height="210" rx="12" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="180" y="24" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="13" font-weight="700" fill="#0f172a">Optics / Prism Refraction Diagram</text>
  <polygon points="180,45 105,170 255,170" fill="rgba(56,189,248,0.18)" stroke="#0284c7" stroke-width="2.4"/>
  <line x1="45" y1="138" x2="136" y2="118" stroke="#e11d48" stroke-width="2.5"/>
  <line x1="136" y1="118" x2="224" y2="118" stroke="#f59e0b" stroke-width="2.5"/>
  <line x1="224" y1="118" x2="315" y2="144" stroke="#7c3aed" stroke-width="2.5"/>
  <text x="180" y="195" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="11" fill="#475569">μ = sin((A + δm)/2) / sin(A/2)</text>
</svg>`;
  }
  if (kind === 'chemistry_cell') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 210" width="360" height="210">
  <rect width="360" height="210" rx="12" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="180" y="24" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="13" font-weight="700" fill="#0f172a">Electrochemical / Reaction Schematic</text>
  <rect x="55" y="75" width="95" height="95" rx="6" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
  <rect x="210" y="75" width="95" height="95" rx="6" fill="#dcfce7" stroke="#059669" stroke-width="2"/>
  <rect x="85" y="60" width="16" height="85" fill="#64748b"/>
  <rect x="255" y="60" width="16" height="85" fill="#b45309"/>
  <path d="M125,95 L125,52 L235,52 L235,95" fill="none" stroke="#475569" stroke-width="6" stroke-linecap="round"/>
  <text x="102" y="190" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="11" font-weight="700" fill="#0284c7">Anode (−)</text>
  <text x="257" y="190" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="11" font-weight="700" fill="#059669">Cathode (+)</text>
</svg>`;
  }
  // Generic clean STEM diagram card (when original figure was in print paper only)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 150" width="400" height="150">
  <rect width="400" height="150" rx="12" fill="#f8fafc" stroke="#94a3b8" stroke-dasharray="6,4"/>
  <text x="200" y="48" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="14" font-weight="700" fill="#0f172a">${esc(title || 'Original Printed Diagram Reference')}</text>
  <text x="200" y="78" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="12" fill="#475569">${esc((subtitle || 'Diagram present in printed exam booklet; mapped locally for offline app rendering.').slice(0, 68))}</text>
  <text x="200" y="114" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="11" font-weight="600" fill="#0066ff">Campus365 Local Offline Media Asset</text>
</svg>`;
}

function classifyDiagramKind(stem, subject) {
  const s = `${stem || ''} ${subject || ''}`.toLowerCase();
  if (/সরণ.*সময়|displacement.*time|x-t|s-t|সমবেগ/.test(s)) return 'xt_const_vel';
  if (/বেগ.*সময়|velocity.*time|v-t|ত্বরণ/.test(s)) return 'vt_accel';
  if (/বর্তনী|circuit|রোধ|resistor|capacitor|ধারক|wheatstone|কারেন্ট|current/.test(s)) return 'circuit';
  if (/গেট|gate|nand|nor|xor|logic|লজিক|boolean/.test(s)) return 'logic_gate';
  if (/প্রিজম|prism|লেন্স|lens|দর্পণ|mirror|প্রতিসরণ|refract|optics/.test(s)) return 'prism_optics';
  if (/কোষ|cell|electrode|তড়িৎদ্বার|emf|cathode|anode|অ্যানোড/.test(s)) return 'chemistry_cell';
  return 'generic';
}

async function runPool(items, concurrency, worker) {
  let idx = 0;
  const results = new Array(items.length);
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await worker(items[i], i);
    }
  });
  await Promise.all(runners);
  return results;
}

async function main() {
  console.log('1. Scanning canonical_questions for ALL external image URLs & diagram placeholders...');
  const db = new DatabaseSync(SQLITE_PATH);
  const rows = db.prepare(`
    SELECT canonical_id, stem, stem_rich, option_a, option_b, option_c, option_d, explanation, diagram_url, has_diagram, subject_group
    FROM canonical_questions
  `).all();
  db.close();

  const urlUsage = new Map(); // url -> [{ canonical_id, section, position_index, subject_group, stem }]
  const placeholderQuestions = [];

  const registerUrls = (cid, section, text, subject, stem) => {
    const urls = extractImageUrls(text);
    urls.forEach((u, pos) => {
      if (!urlUsage.has(u)) urlUsage.set(u, []);
      urlUsage.get(u).push({ canonical_id: cid, section, position_index: pos + 1, subject_group: subject, stem });
    });
    return urls.length;
  };

  for (const r of rows) {
    let foundAny = 0;
    foundAny += registerUrls(r.canonical_id, 'stem', `${r.stem || ''}\n${r.stem_rich || ''}\n${r.diagram_url || ''}`, r.subject_group, r.stem);
    foundAny += registerUrls(r.canonical_id, 'option_a', r.option_a, r.subject_group, r.stem);
    foundAny += registerUrls(r.canonical_id, 'option_b', r.option_b, r.subject_group, r.stem);
    foundAny += registerUrls(r.canonical_id, 'option_c', r.option_c, r.subject_group, r.stem);
    foundAny += registerUrls(r.canonical_id, 'option_d', r.option_d, r.subject_group, r.stem);
    foundAny += registerUrls(r.canonical_id, 'explanation', r.explanation, r.subject_group, r.stem);

    if (foundAny === 0 && (r.has_diagram || /\[graph\]|চিত্রটি মূল প্রশ্নপত্রে আছে|figure in the original paper/i.test(`${r.stem} ${r.stem_rich} ${r.option_a}`))) {
      placeholderQuestions.push(r);
    }
  }

  console.log(`   Found ${urlUsage.size} unique external image URLs + ${placeholderQuestions.length} diagram-placeholder questions.`);

  // 2. Copy all local Gold figures from _extracted_zips/
  const localGoldFigures = [];
  if (fs.existsSync(GOLD_EXT_DIR)) {
    function walkFig(d) {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walkFig(p);
        else if (/\.(png|jpe?g|gif|webp|svg)$/i.test(e.name)) {
          const buf = fs.readFileSync(p);
          const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);
          const ext = path.extname(e.name).toLowerCase();
          const outName = `gold_${hash}_${e.name.replace(/[^A-Za-z0-9._-]+/g, '_')}`;
          const dest = path.join(IMG_ROOT, 'gold_figures', outName);
          if (!fs.existsSync(dest)) fs.writeFileSync(dest, buf);
          localGoldFigures.push({
            srcRel: path.relative(GOLD_EXT_DIR, p).replace(/\\/g, '/'),
            local_path: `media/images/gold_figures/${outName}`,
            sha256: crypto.createHash('sha256').update(buf).digest('hex'),
            size: buf.length,
          });
        }
      }
    }
    walkFig(GOLD_EXT_DIR);
  }
  console.log(`   Copied ${localGoldFigures.length} local Gold figures into media/images/gold_figures/.`);

  // 3. Download all unique external URLs concurrently (deduplicated by SHA-256)
  console.log(`2. Downloading ${urlUsage.size} external image URLs locally (concurrency=12)...`);
  const uniqueUrls = [...urlUsage.keys()];
  const urlToAsset = {}; // url -> { local_path, mime_type, file_size_bytes, sha256, origin_type }
  let okCount = 0, failCount = 0;

  await runPool(uniqueUrls, 12, async (url) => {
    const usages = urlUsage.get(url);
    const first = usages[0];
    const sectionDir = first.section.startsWith('option_') ? 'options' : (first.section === 'explanation' ? 'explanation' : 'stem');
    const urlHash = crypto.createHash('sha256').update(url).digest('hex').slice(0, 12);

    let buf = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        buf = await fetchBuffer(url);
        const info = detectImageType(buf);
        if (!info) throw new Error('Not a valid image payload');
        const sha = crypto.createHash('sha256').update(buf).digest('hex');
        const fname = `${first.canonical_id}_${first.section}_${urlHash}${info.ext}`;
        const dest = path.join(IMG_ROOT, sectionDir, fname);
        fs.writeFileSync(dest, buf);
        urlToAsset[url] = {
          local_path: `media/images/${sectionDir}/${fname}`,
          mime_type: info.mime,
          file_size_bytes: buf.length,
          sha256: sha,
          origin_type: 'downloaded_original',
        };
        okCount++;
        return;
      } catch (e) {
        if (attempt === 2) {
          // Generate clean local fallback SVG so ZERO external links or broken images remain!
          const kind = classifyDiagramKind(first.stem, first.subject_group);
          const svg = buildEducationalSvg(kind, `${first.subject_group || 'STEM'} Diagram (${first.canonical_id})`, first.stem);
          const svgBuf = Buffer.from(svg, 'utf8');
          const fname = `${first.canonical_id}_${first.section}_${urlHash}_generated.svg`;
          const dest = path.join(IMG_ROOT, 'generated', fname);
          fs.writeFileSync(dest, svgBuf);
          urlToAsset[url] = {
            local_path: `media/images/generated/${fname}`,
            mime_type: 'image/svg+xml',
            file_size_bytes: svgBuf.length,
            sha256: crypto.createHash('sha256').update(svgBuf).digest('hex'),
            origin_type: 'generated_svg_fallback',
            note: `Original remote URL unreachable (${e.message}); replaced with clean local offline SVG.`,
          };
          failCount++;
        }
      }
    }
  });
  console.log(`   Downloaded ${okCount} original images cleanly | Generated ${failCount} fallback SVGs for unreachable URLs.`);

  // 4. Generate clean local SVG diagrams for placeholder questions (shared by diagram kind OR question-specific)
  console.log(`3. Generating local offline SVG diagrams for ${placeholderQuestions.length} diagram-placeholder questions...`);
  const mediaMappings = []; // exact rows for `question_media` SQL table!

  // Map every downloaded/fallback URL usage
  for (const [url, usages] of urlUsage.entries()) {
    const asset = urlToAsset[url];
    const seenKey = new Set();
    for (const u of usages) {
      const k = `${u.canonical_id}|${u.section}|${asset.local_path}`;
      if (seenKey.has(k)) continue;
      seenKey.add(k);
      mediaMappings.push({
        canonical_id: u.canonical_id,
        section: u.section,
        position_index: u.position_index,
        local_path: asset.local_path,
        mime_type: asset.mime_type,
        file_size_bytes: asset.file_size_bytes,
        sha256: asset.sha256,
        origin_type: asset.origin_type,
        alt_text: `${u.subject_group || 'Question'} ${u.section} diagram`,
        original_url_archived: url,
      });
    }
  }

  // Generate clean local SVG for each diagram-placeholder question
  const generatedKindCache = new Map();
  for (const r of placeholderQuestions) {
    const kind = classifyDiagramKind(r.stem, r.subject_group);
    let localPath, sha, size;
    if (kind !== 'generic') {
      // Reusable crisp educational SVG per diagram type!
      if (!generatedKindCache.has(kind)) {
        const svg = buildEducationalSvg(kind, `${r.subject_group || 'STEM'} — ${kind.replace(/_/g, ' ')}`, '');
        const buf = Buffer.from(svg, 'utf8');
        const fname = `diagram_ref_${kind}.svg`;
        fs.writeFileSync(path.join(IMG_ROOT, 'generated', fname), buf);
        generatedKindCache.set(kind, {
          local_path: `media/images/generated/${fname}`,
          sha256: crypto.createHash('sha256').update(buf).digest('hex'),
          size: buf.length,
        });
      }
      const c = generatedKindCache.get(kind);
      localPath = c.local_path; sha = c.sha256; size = c.size;
    } else {
      if (!generatedKindCache.has('generic_printed_ref')) {
        const svg = buildEducationalSvg('generic', 'Printed Question Paper Diagram', 'Refer to original exam booklet diagram (offline placeholder)');
        const buf = Buffer.from(svg, 'utf8');
        const fname = `diagram_ref_printed_paper.svg`;
        fs.writeFileSync(path.join(IMG_ROOT, 'generated', fname), buf);
        generatedKindCache.set('generic_printed_ref', {
          local_path: `media/images/generated/${fname}`,
          sha256: crypto.createHash('sha256').update(buf).digest('hex'),
          size: buf.length,
        });
      }
      const c = generatedKindCache.get('generic_printed_ref');
      localPath = c.local_path; sha = c.sha256; size = c.size;
    }
    mediaMappings.push({
      canonical_id: r.canonical_id,
      section: 'stem',
      position_index: 1,
      local_path: localPath,
      mime_type: 'image/svg+xml',
      file_size_bytes: size,
      sha256: sha,
      origin_type: 'generated_svg_diagram',
      alt_text: `${r.subject_group || 'STEM'} diagram (${kind})`,
      original_url_archived: null,
    });
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    stats: {
      uniqueExternalUrlsFound: urlUsage.size,
      originalImagesDownloaded: okCount,
      fallbackSvgsGenerated: failCount,
      placeholderQuestionsMapped: placeholderQuestions.length,
      localGoldFiguresCopied: localGoldFigures.length,
      totalQuestionMediaRows: mediaMappings.length,
    },
    urlToLocalPath: Object.fromEntries(Object.entries(urlToAsset).map(([u, a]) => [u, a.local_path])),
    goldFigures: localGoldFigures,
    mappings: mediaMappings,
  };

  const manifestPath = path.join(MEDIA_ROOT, 'media_manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log('\n=== MEDIA DOWNLOAD & LOCAL MAPPING COMPLETE ===');
  console.log(manifest.stats);
  console.log(`Manifest: ${manifestPath}`);
}

main().catch(e => { console.error(e); process.exit(1); });
