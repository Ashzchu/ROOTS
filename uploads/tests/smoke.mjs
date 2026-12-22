/**
 * Minimal backend smoke test (reconstructed — the original tests/smoke.mjs
 * was not in the uploaded bundle).
 * Usage: node tests/smoke.mjs [baseUrl]   (default http://127.0.0.1:8000)
 */
const base = (process.argv[2] || 'http://127.0.0.1:8000').replace(/\/$/, '');
let failures = 0;
async function check(label, path, expect) {
  try {
    const res = await fetch(base + path);
    const data = await res.json().catch(() => null);
    const ok = expect(data, res);
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  (${path})`);
    if (!ok) failures++;
  } catch (e) {
    console.log(`FAIL  ${label}  (${path}) — ${e.message}`);
    failures++;
  }
}
await check('health', '/api/health', (d) => d && typeof d.database === 'string' && 'demo' in d);
await check('places', '/api/places', (d) => Array.isArray(d) && d.length > 0 && 'count' in d[0]);
await check('categories', '/api/categories', (d) => Array.isArray(d) && d.length > 0);
await check('languages', '/api/languages', (d) => Array.isArray(d) && d.length > 0);
await check('items', '/api/items?limit=3', (d) => d && Array.isArray(d.items) && typeof d.total === 'number');
await check('items search', '/api/items?q=forest&limit=3', (d) => d && Array.isArray(d.items));
await check('me signed out is 401-shaped', '/api/me', (d, res) => res.status === 401 || (d && d.email));
console.log(failures ? `\n${failures} failure(s).` : '\nAll smoke checks passed.');
process.exit(failures ? 1 : 0);
