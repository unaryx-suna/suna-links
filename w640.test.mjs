// W-640: the pages behind the campus codes. node w640.test.mjs (PLAYWRIGHT_PATH for the pictures and the browser checks)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import handler, { readShop, playFor, openFor } from './api/campus.js';
let bad = 0; const t = async (n, f) => { try { await f(); console.log('  ok  ', n); } catch (e) { bad++; console.log('  FAIL', n, '\n      ', String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
const ID = 'a1000000-0000-4000-8000-000000000001', HID = 'a1000000-0000-4000-8000-000000000002', LONG = 'a1000000-0000-4000-8000-000000000003', NOOFF = 'a1000000-0000-4000-8000-000000000004';
const names = { [ID]: 'Kopi Corner', [LONG]: 'Restoran Nasi Kandar Pelita Cawangan Subang Jaya', [NOOFF]: 'Print Lab <b>' };
let down = false, asked = [];
const fake = async (u, o = {}) => { u = String(u); asked.push([u, o.body]); const j = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
  if (u.includes('/landmarks?')) { assert(u.includes('is_hidden=eq.false')); const id = u.match(/id=eq\.([0-9a-f-]+)/)[1]; return j(names[id] ? [{ id, name: names[id], latitude: 3.06, longitude: 101.6 }] : []); }
  if (down) return j({ message: 'no function' }, 404);
  if (JSON.stringify(JSON.parse(o.body)) !== '{"p_lat":3.06,"p_lng":101.6}') return j({ message: 'no function with these names' }, 404);   // as live: other names find no function
  return j([{ landmark_id: ID, big: '10% off', small: 'your bill', students_only: false, on_now: true }, { landmark_id: LONG, big: '1 free drink', small: 'with any nasi lemak set', students_only: true }]); };
globalThis.fetch = fake;
const get = async (path, ua = 'iPhone') => { let out = {}, h = {}; await handler({ url: path, headers: { 'user-agent': ua } }, { setHeader: (k, v) => { h[k] = v; }, status(s) { out.s = s; return this; }, end(b) { out.b = b; } }); return { ...out, h }; };

await t('the route is there, and the page is never kept for another phone or listed', async () => {
  const r = JSON.parse(fs.readFileSync('vercel.json', 'utf8')).rewrites; assert(r.some((x) => x.source === '/campus/:path*' && x.destination === '/api/campus?path=:path*'));
  const p = await get('/campus/sunway-1'); assert.equal(p.s, 200); assert.match(p.h['Cache-Control'], /private/); assert.match(p.b, /noindex/); assert.match(p.b, /UNARYX SDN\. BHD\./);
});
await t('the table: its code goes into the app on both phones', async () => {
  const a = await get('/campus/sunway-1', 'Android 15'); assert.match(a.b, /Offers near your campus/);
  const ref = new URLSearchParams(new URL(playFor('sunway-1')).searchParams.get('referrer')); assert.equal(ref.get('campus'), 'sunway-1'); assert.equal(ref.get('utm_source'), 'campus');
  assert(a.b.includes(playFor('sunway-1').replace(/&/g, '&amp;'))); assert(!a.b.includes('apps.apple.com')); assert(a.b.includes('href="suna://campus/sunway-1"'));
  const i = await get('/campus/sunway-1'); assert(i.b.includes('apps.apple.com')); assert(!i.b.includes('play.google.com'));
});
await t('a shop\'s sticker: its offer, and the code with the shop goes along', async () => {
  const p = await get(`/campus/sunway-1/${ID}`, 'Android'); for (const w of ['<p>Kopi Corner</p>', '<h1>10% off</h1>', 'your bill']) assert(p.b.includes(w), w); assert(!p.b.includes('student card'));
  const ref = new URLSearchParams(new URL(playFor('sunway-1', ID)).searchParams.get('referrer')); assert.equal(ref.get('suna_target'), `/place/${ID}`); assert.equal(openFor('sunway-1', ID), `suna://campus/sunway-1/${ID}`);
  assert.match((await get(`/campus/sunway-1/${LONG}`)).b, /Show your student card/);
});
await t('no offer today, or the server isn\'t there yet: the shop\'s name, no promise', async () => {
  const p = await get(`/campus/sunway-1/${NOOFF}`); assert(p.b.includes('Print Lab &lt;b&gt;')); assert(p.b.includes('<p class="s">No offer today</p>')); assert(!/% off|free/i.test(p.b.replace(/<style>[\s\S]*?<\/style>/, '')));
  down = true; const q = await get(`/campus/sunway-1/${ID}`); down = false; assert(q.b.includes('<h1 class="n">Kopi Corner</h1>')); assert(!q.b.includes('10% off')); assert(!q.b.includes('No offer today'), 'no answer: we don\'t say there is none');
  assert.equal(await readShop(ID, async () => { throw new Error('off'); }), null);
});
await t('a hidden place, a wrong code, nonsense: still a page that works, nothing of it on the page', async () => {
  const p = await get(`/campus/sunway-1/${HID}`); assert(p.b.includes('Offers near your campus')); assert(p.b.includes('suna://campus/sunway-1"'));
  for (const x of ['/campus/', '/campus/a', '/campus/%22%3E%3Cscript%3Ex', '/campus/' + 'x'.repeat(40)]) { const q = await get(x, 'Android'); assert.equal(q.s, 200); assert(!q.b.includes('<script>x')); assert(!q.b.includes('campus%3D'), x); assert(q.b.includes('href="suna://"')); }
});
const PW = process.env.PLAYWRIGHT_PATH;
if (!PW) console.log('  skip  the browser checks: no PLAYWRIGHT_PATH');
else {
  const { chromium } = (await import(`${PW}/index.js`)).default, out = process.env.SHOTS || '';
  const srv = http.createServer(async (q, s) => { const f = 'public' + q.url.split('?')[0]; if (!q.url.startsWith('/campus') && fs.existsSync(f)) { s.setHeader('Content-Type', f.endsWith('.svg') ? 'image/svg+xml' : 'font/woff2'); return s.end(fs.readFileSync(f)); }
    s.status = (c) => { s.statusCode = c; return s; }; await handler(q, s); }).listen(0); const base = `http://127.0.0.1:${srv.address().port}`, br = await chromium.launch();
  for (const [n, path] of [['table', '/campus/sunway-1'], ['shop', `/campus/sunway-1/${ID}`], ['long', `/campus/sunway-1/${LONG}`], ['no-offer', `/campus/sunway-1/${NOOFF}`]])
    for (const [w, h, dark] of [[390, 844, 0], [390, 844, 1], [320, 568, 0], [1440, 900, 0]]) await t(`${n} at ${w}${dark ? ' dark' : ''}: nothing cut or off the side`, async () => {
      const c = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', userAgent: 'iPhone' }), p = await c.newPage();
      await p.route(/unaryx\.com\/api\/qr/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M1 1h7v7H1z"/></svg>' })); await p.goto(base + path, { waitUntil: 'networkidle' });
      if (out) await p.screenshot({ path: `${out}/${n}-${w}${dark ? '-dark' : ''}.png` });
      const m = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, logo: document.querySelector('.logo').naturalWidth, get: document.getElementById('get').getBoundingClientRect().bottom, card: [...document.querySelectorAll('.card p,.card h1')].every((e) => e.scrollWidth <= e.clientWidth + 1) }));
      assert(m.over <= 0); assert(m.logo > 0); assert(m.card); if (w === 390) assert(m.get <= h, 'Get Suna is on the first screen'); await c.close();
    });
  await br.close(); srv.close();
}
console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
