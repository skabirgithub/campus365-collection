const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT_CATALOG = path.join(ROOT, 'data', 'bou_deep_catalog.json');

const SEED_PAGES = [
  { prog: 'BA_BSS', url: 'https://ebookbou.edu.bd/ba_bss.php' },
  { prog: 'BBS', url: 'https://ebookbou.edu.bd/bbs.php' },
  { prog: 'BBA_English', url: 'https://ebookbou.edu.bd/bba.php' },
  { prog: 'BBA_Bangla', url: 'https://ebookbou.edu.bd/osbba.php' },
  { prog: 'MBA_English', url: 'https://ebookbou.edu.bd/mba.php' },
  { prog: 'MBA_Bangla', url: 'https://ebookbou.edu.bd/osmba.php' },
  { prog: 'CEMBA_CEMPA', url: 'https://ebookbou.edu.bd/cemba_cempa.php' },
  { prog: 'PGDM', url: 'https://ebookbou.edu.bd/pgdm.php' },
  { prog: 'BEd', url: 'https://ebookbou.edu.bd/b_ed.php' },
  { prog: 'MEd', url: 'https://ebookbou.edu.bd/m_ed.php' },
  { prog: 'BMEd', url: 'https://ebookbou.edu.bd/bmed.php' },
  { prog: 'CEd', url: 'https://ebookbou.edu.bd/c_ed.php' },
  { prog: 'DCSA_CSE', url: 'https://ebookbou.edu.bd/dcsa.php' },
  { prog: 'B_Ag_Ed', url: 'https://ebookbou.edu.bd/B_Ag_Ed.php' },
  { prog: 'BSN_Nursing', url: 'https://ebookbou.edu.bd/bsn.php' },
  { prog: 'SSC', url: 'https://ebookbou.edu.bd/ssc.php' },
  { prog: 'HSC', url: 'https://ebookbou.edu.bd/hsc.php' },
];

async function getLinks(url) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(url, { redirect: 'follow', signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0' } });
    clearTimeout(t);
    if (!r.ok) return [];
    const html = await r.text();
    const out = [];
    const re = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = re.exec(html)) !== null) {
      const raw = m[1].trim();
      const text = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!raw || raw.startsWith('#') || raw.startsWith('javascript:') || raw.startsWith('mailto:')) continue;
      try {
        const full = new URL(raw, r.url).toString();
        if (full.includes('ebookbou.edu.bd')) out.push({ href: full, text });
      } catch {}
    }
    return out;
  } catch { clearTimeout(t); return []; }
}

(async () => {
  const allPdfs = new Map();
  const visitedPages = new Set();

  for (const seed of SEED_PAGES) {
    const links = await getLinks(seed.url);
    visitedPages.add(seed.url);
    const subPages = new Set();

    for (const l of links) {
      if (/\.pdf(\?|$)/i.test(l.href)) {
        if (!allPdfs.has(l.href)) allPdfs.set(l.href, { prog: seed.prog, title: l.text || l.href.split('/').pop(), href: l.href });
      } else if (/\.php/i.test(l.href) && !/index|faq|comment|contact|about|more_lessons/i.test(l.href) && !visitedPages.has(l.href)) {
        // Only follow subpages belonging to semester/subject/book folders
        if (/Books\/|sem|year|part|unit|ba_|bss|bbs|bba|mba|bed|med|bmed|dcsa|hsc|ssc|ag|bsn|law|bangla|english|econ|hist|soc|pol|phil|isl|acct|mgmt|mkt|fin/i.test(l.href)) {
          subPages.add(l.href);
        }
      }
    }

    // Crawl level-2 nested pages
    const spArr = [...subPages].slice(0, 40);
    for (let i = 0; i < spArr.length; i += 6) {
      const batch = spArr.slice(i, i + 6);
      await Promise.all(batch.map(async sp => {
        visitedPages.add(sp);
        const sl = await getLinks(sp);
        for (const l of sl) {
          if (/\.pdf(\?|$)/i.test(l.href) && !allPdfs.has(l.href)) {
            allPdfs.set(l.href, { prog: seed.prog, title: l.text || l.href.split('/').pop(), href: l.href, fromPage: sp });
          }
        }
      }));
    }
    const progCount = [...allPdfs.values()].filter(x => x.prog === seed.prog).length;
    console.log(`  [${seed.prog.padEnd(14)}] -> ${progCount} unique PDFs (checked ${spArr.length} subpages)`);
  }

  const items = [...allPdfs.values()];
  fs.writeFileSync(OUT_CATALOG, JSON.stringify({ crawledAt: new Date().toISOString(), totalPdfs: items.length, items }, null, 2));
  console.log(`\nTOTAL BOU DEEP CATALOG: ${items.length} unique university textbook/unit PDFs -> data/bou_deep_catalog.json`);
})();
