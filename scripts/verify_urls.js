const fs = require('fs');
const path = require('path');

// Extracts unique https?/http URLs from scripts/generate_tracker_xlsx.js and verifies live HTTP status.
const genFile = path.resolve(__dirname, 'generate_tracker_xlsx.js');
const content = fs.readFileSync(genFile, 'utf8');
const rawUrls = [...new Set(content.match(/https?:\/\/[^\s'"`)\],]+/g) || [])]
  .filter(u => !u.includes('search_query') && !u.includes('play.google.com/store/search') && !u.includes('facebook.com/search') && !u.includes('google.com/search'));

(async () => {
  console.log(`Verifying ${rawUrls.length} unique URLs from generate_tracker_xlsx.js...\n`);
  const concurrency = 12;
  const results = [];

  for (let i = 0; i < rawUrls.length; i += concurrency) {
    const batch = rawUrls.slice(i, i + concurrency);
    const out = await Promise.all(batch.map(async u => {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), 9000);
      try {
        const r = await fetch(u, {
          method: 'GET',
          redirect: 'follow',
          signal: c.signal,
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        });
        clearTimeout(t);
        return { url: u, status: r.status, finalUrl: r.url };
      } catch (e) {
        clearTimeout(t);
        return { url: u, status: 'ERR', err: e.cause?.code || e.name || e.message };
      }
    }));
    results.push(...out);
  }

  let ok = 0, warn = 0, fail = 0;
  for (const x of results) {
    if (x.status >= 200 && x.status < 400) ok++;
    else if (x.status === 403 || (x.err && /UNABLE_TO_VERIFY_LEAF_SIGNATURE|AbortError/.test(x.err))) warn++;
    else fail++;
    console.log(`${String(x.status).padEnd(4)} ${x.url} ${x.err ? '[' + x.err + ']' : ''}`);
  }
  console.log(`\nSummary -> OK (2xx/3xx): ${ok} | Known Gov-TLS/403/Slow: ${warn} | Other Errors: ${fail}`);
})();
