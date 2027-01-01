// W-586: a licensed cover shows its credit; Ops's working notes never show under the tips; a sitemap read that fails is
// tried again, and a short list is kept one minute. `node w586.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tipsBlock, tipBy, placeBody } from './api/_placepage.js';
import { creditFor } from './api/_preview.js';
import sitemap from './api/sitemap.js';
let bad = 0; const t = async (n, f) => { try { await f(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
await t('no note ever prints; only the credit Wikivoyage asks for', () => {
  assert.equal(tipBy('Ops web research 26 Dec 2026 [topic: food] https://www.timeout.com/x'), '');
  assert.equal(tipBy('Ops from Wikivoyage (CC BY-SA) 23 Dec 2026 [topic: history]'), 'Wikivoyage, CC BY-SA');
  for (const n of ["Suna's Advice", 'Aina Tan [topic: food]', 'https://a.test', 'en.wikipedia.org/wiki/X', null, '']) assert.equal(tipBy(n), '');
  assert.equal(tipBy('Ops web research 23 Dec 2026 [topic: x] en.wikivoyage.org/wiki/Ipoh'), 'Wikivoyage, CC BY-SA');
  const h = tipsBlock([{ body: 'Go early.', attribution: 'Ops web research 25 Dec 2026 [topic: x] https://a.test ; https://b.test' }, { body: 'Bring cash.', attribution: 'Ops from Wikivoyage (CC BY-SA) 23 Dec 2026 [topic: y]' }]);
  assert.match(h, /<small>Wikivoyage, CC BY-SA<\/small>/); assert.doesNotMatch(h, /Ops|topic|https/);
  assert.doesNotMatch(tipsBlock([{ body: 'Go early.', attribution: 'Ops web research 25 Dec 2026' }]), /<small>/);
});
await t('the credit: name and licence, only with one of our own photos', () => {
  const p = { name: 'Kopi', category: 'Bar', description: 'x', photographer_name: '*angys*', cover_source: 'commons', cover_source_ref: 'https://commons.wikimedia.org/wiki/File:A.jpg · CC BY-SA 4.0' };
  assert.equal(creditFor(p), 'Photo: *angys*, CC BY-SA 4.0');
  const d = { place: p, cityName: 'Klang', tz: 'Asia/Kuala_Lumpur', cover: 'https://x.test/a.jpg', hours: null, events: [], walks: [], tips: [], store: '#', scheme: '#', soloCredit: '*angys* <b>, CC BY-SA 4.0' };
  assert.match(placeBody(d), /<span class="cr1">\*angys\* &lt;b&gt;, CC BY-SA 4\.0<\/span>/);
  assert.doesNotMatch(placeBody({ ...d, stock: true }), /cr1/); assert.doesNotMatch(placeBody({ ...d, soloCredit: '' }), /cr1/); assert.doesNotMatch(placeBody({ ...d, cover: null }), /cr1/);
  const src = readFileSync(new URL('./api/place.js', import.meta.url), 'utf8'); assert.match(src, /cover_source,cover_source_ref,city_id/); assert.match(src, /\['commons', 'other', 'pexels', 'unsplash', 'user'\]/);
});
const real = globalThis.fetch;
const run = async (answer) => { globalThis.fetch = async (u, o) => answer(String(u), o); let cc = '', xml = ''; const res = { status() { return this; }, setHeader(k, v) { if (k === 'Cache-Control') cc = v; return this; }, send(x) { xml = x; } }; await sitemap({}, res); globalThis.fetch = real; return [cc, (xml.match(/<loc>/g) || []).length]; };
const ok = (b) => ({ ok: true, status: 200, json: async () => b });
const place = (i) => ({ id: 'p' + i, name: 'P' + i, description: 'x'.repeat(120), category: 'Bar' });
const pages = (fail) => { let n = 0; return (u, o) => { if (!u.includes('description=not.is.null')) return ok([]); const from = Number(o.headers.Range.split('-')[0]); if (from === 1000 && n++ < fail) return { ok: false, status: 500, json: async () => ({}) }; return ok(Array.from({ length: from === 0 ? 1000 : 5 }, (_, i) => place(from + i))); }; };
await t('all fine: the whole list, kept six hours', async () => { const [cc, n] = await run(pages(0)); assert.equal(n, 1006); assert.match(cc, /s-maxage=21600/); });
await t('one read fails once: tried again, the whole list', async () => { const [cc, n] = await run(pages(1)); assert.equal(n, 1006); assert.match(cc, /s-maxage=21600/); });
await t('it fails twice: what we have, kept one minute', async () => { const [cc, n] = await run(pages(2)); assert.equal(n, 1001); assert.match(cc, /s-maxage=60$/); });
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
