// P-009 (Brian 23 Dec): a pasted Google Maps link, short or full, sets the PLACE's pin on a listing and on a place in Waiting on you.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p009');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const fn = (n) => html.match(new RegExp('(?:async )?function ' + n + '\\([^]*?\\n\\}'))[0];
const FULL = 'https://www.google.com/maps/place/Canopy+Changi+Village/@1.3913305,103.9836885,17z/data=!3m1!4b1!4m6!3m5!1s0x31da3dfffb2421e3:0xd8359ac2b88ae414!8m2!3d1.3913305!4d103.9862634!16s%2Fg%2F11ks3jhssd!18m1!1e1?entry=tts', SHORT = 'https://maps.app.goo.gl/EsVEE7NEihFRc9pq8';
const ANSWERS = { [SHORT]: FULL, 'https://maps.app.goo.gl/dead': 'https://maps.app.goo.gl/dead', 'https://www.google.com/maps': 'https://www.google.com/maps' };
const mk = new Function('resolve', fn('parseCoordsFromText') + fn('wtPinFrom') + 'const withTimeout = (p) => p; const resolveShortLink = resolve;' + fn('pinFromPaste') + '; return { parseCoordsFromText, wtPinFrom, pinFromPaste };');
const L = mk(async (u) => { if (!(u in ANSWERS)) throw new Error('400'); return ANSWERS[u]; });
await t('every kind of link: the place, not the middle of the map; dead and placeless links are told apart', async () => {
  const at = { lat: 1.3913305, lon: 103.9862634 };
  assert.deepEqual(await L.pinFromPaste(SHORT), at); assert.deepEqual(await L.pinFromPaste(FULL), at); assert.deepEqual(await L.pinFromPaste('Canopy Changi Village\n' + SHORT), at, 'the words Maps shares with the link');
  assert.deepEqual(L.wtPinFrom(FULL), { latitude: 1.3913305, longitude: 103.9862634 }, 'Add an event and the CSV read it too');
  assert.deepEqual(await L.pinFromPaste('3.15, 101.71'), { lat: 3.15, lon: 101.71 }); assert.deepEqual(await L.pinFromPaste('https://maps.apple.com/?ll=3.15,101.71&q=Cafe'), { lat: 3.15, lon: 101.71 }); assert.deepEqual(await L.pinFromPaste('https://maps.apple.com/place?coordinate=3.15,101.71&name=Cafe'), { lat: 3.15, lon: 101.71 });
  for (const u of ['https://www.google.com/maps/search/3.15,+101.71?entry=tts', 'https://www.google.com/maps/search/?api=1&query=3.15%2C101.71', 'https://www.google.com/maps/place/3.15,101.71/@3.2,101.9,17z']) assert.deepEqual(await L.pinFromPaste(u), { lat: 3.15, lon: 101.71 }, u);
  assert.equal(await L.pinFromPaste('https://www.google.com/maps'), null); await assert.rejects(L.pinFromPaste('https://maps.app.goo.gl/dead')); await assert.rejects(L.pinFromPaste('https://example.com/x'));
  assert.equal(L.wtPinFrom('The Arch Galeries'), null); assert.deepEqual(L.wtPinFrom('Hall, 3.15, 101.71'), { latitude: 3.15, longitude: 101.71 });
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1600); return { ctx, p }; };
  const shot = async (p, n) => { if (SHOTS) { await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png' }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);

  const open = async (theme, w) => { const x = await panel(theme, w, '/panel', '&p001=1&w413=1'), p = x.p;
    await p.evaluate((A) => { window.__saves = []; window.__asks = []; window.__slow = 0; const f = window.fetch; window.fetch = async function (i, init) { const u = String((i && i.url) || i), m = String((init && init.method) || (i && i.method) || 'GET');
      if (/\/api\/resolve-link/.test(u)) { const q = new URL(u, location.href).searchParams.get('url'); window.__asks.push(q); if (window.__slow) await new Promise((r) => setTimeout(r, window.__slow)); return A[q] ? new Response(JSON.stringify({ url: A[q] }), { headers: { 'Content-Type': 'application/json' } }) : new Response('{}', { status: 400 }); }
      if (m === 'PATCH' && /rest\/v1\/(world_events|landmarks)/.test(u)) window.__saves.push([/world_events|landmarks/.exec(u)[0], decodeURIComponent(u), JSON.parse(init.body)]); return f.apply(this, arguments); }; }, ANSWERS);
    await p.evaluate(() => { wtFilter = 'all'; renderWait(); }); return x; };
  const pick = async (p, kind) => { const key = await p.evaluate((k) => { const it = wtItems.find((x) => (k === 'event' ? x.e && x.e.latitude == null : ['place', 'flag'].includes(x.kind) && !x.test && (x.kind !== 'place' || x.r.landmark_id))); if (!it) return null; wtSel = it.key; wtDetail(); return it.key; }, kind); assert.ok(key, 'a ' + kind + ' to open'); await p.waitForTimeout(700); await p.evaluate(() => { document.getElementById('wt-fixme').open = true; }); return key; };
  const paste = (p, id, text) => p.evaluate(([i, v]) => { const e = document.getElementById(i); e.focus(); e.value = v; e.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' })); }, [id, text]);
  const saves = (p) => p.evaluate(() => window.__saves), PIN = { latitude: 1.3913305, longitude: 103.9862634 };
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) for (const [kind, id, table] of [['event', 'wt-pin', 'world_events'], ['place', 'wt-pl-pin', 'landmarks']]) await t(theme + ' ' + w + ' ' + kind + ': the short link saves the place’s pin once, and the pin shows straight away', async () => {
    const { ctx, p } = await open(theme, w); await pick(p, kind); await p.evaluate(() => { window.__slow = 500; }); await paste(p, id, SHORT); await p.waitForTimeout(150); assert.equal(await p.innerText('#wt-saved'), 'Reading the link…'); if (kind === 'event') await shot(p, 'reading-' + theme + '-' + w);
    await p.waitForTimeout(1200); await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.waitForTimeout(900);
    const s = await saves(p); assert.equal(s.length, 1, 'saved once'); assert.equal(s[0][0], table); assert.deepEqual(s[0][2], PIN); assert.equal(await p.locator('#' + id).isVisible(), true, 'the form stays open');
    assert.match(await p.innerText('.wt-pinbox'), /Pin set\./); assert.equal(await p.locator('.wt-xy input').inputValue(), '1.39133, 103.98626'); assert.equal(await p.locator('#wt-detail .wt-pinbox').locator('.wt-livemap, .wt-map').count(), 1); assert.equal(await p.inputValue('#' + id), ''); assert.ok(await wide(p)); await p.locator('.wt-pinbox').scrollIntoViewIfNeeded(); await shot(p, kind + '-set-' + theme + '-' + w); await ctx.close();
  });
  for (const [kind, id] of [['event', 'wt-pin'], ['place', 'wt-pl-pin']]) await t(kind + ': dead link, no place, not a link: the right words and nothing saved; the full link, Apple and numbers save', async () => {
    const { ctx, p } = await open('dark', 1440); await pick(p, kind); const say = async (x) => { await paste(p, id, x); await p.waitForTimeout(400); return p.innerText('#wt-saved'); };
    assert.equal(await say('https://maps.app.goo.gl/dead'), 'Couldn’t read that link. Try copying it again.'); await shot(p, kind + '-dead-link'); assert.equal(await say('https://example.com/x'), 'Couldn’t read that link. Try copying it again.'); assert.equal(await say('https://www.google.com/maps'), 'That link has no pin in it. Open the place in Maps, tap Share and copy the link.'); assert.match(await say('somewhere'), /That isn’t a pin/); assert.equal((await saves(p)).length, 0);
    for (const [x, a, b] of [[FULL, 1.3913305, 103.9862634], ['https://maps.apple.com/?ll=3.15,101.71', 3.15, 101.71], ['3.16, 101.72', 3.16, 101.72]]) { await say(x); await p.waitForTimeout(500); assert.deepEqual((await saves(p)).pop()[2], { latitude: a, longitude: b }); } assert.equal((await saves(p)).length, 3); await ctx.close();
  });
  await t('a slow answer stays with its own listing: another one open says and gets nothing; a newer paste wins; clearing the box stops it', async () => {
    const { ctx, p } = await open('dark', 1440); const a = await pick(p, 'event'); await p.evaluate(() => { window.__slow = 800; }); await paste(p, 'wt-pin', SHORT); await p.waitForTimeout(150);
    const other = await p.evaluate((k) => { const it = wtItems.find((x) => x.e && x.key !== k && !x.test); wtSel = it.key; wtDetail(); document.getElementById('wt-fixme').open = true; return { key: it.key, lat: it.e.latitude, lng: it.e.longitude }; }, a); await p.locator('#wt-ven').fill('Typing here'); await p.waitForTimeout(1500);
    const pins = (await saves(p)).filter((s) => 'latitude' in s[2]); assert.equal(pins.length, 1); assert.ok(pins[0][1].includes(a.slice(3)), 'saved on the listing it was pasted on'); assert.equal(await p.inputValue('#wt-ven'), 'Typing here', 'what is being typed stays'); assert.equal(await p.evaluate(() => wtSel), other.key); assert.deepEqual(await p.evaluate((k) => { const e = wtItems.find((x) => x.key === k).e; return [e.latitude, e.longitude]; }, other.key), [other.lat, other.lng]);
    await p.evaluate(() => { window.__saves = []; }); await paste(p, 'wt-pin', SHORT); await p.waitForTimeout(150); await paste(p, 'wt-pin', '3.15, 101.71'); await p.waitForTimeout(1500); assert.deepEqual((await saves(p)).filter((s) => 'latitude' in s[2]).map((s) => s[2]), [{ latitude: 3.15, longitude: 101.71 }]);
    await paste(p, 'wt-pin', SHORT); await p.waitForTimeout(150); await paste(p, 'wt-pin', ''); await p.waitForTimeout(1300); assert.equal((await saves(p)).filter((s) => 'latitude' in s[2]).length, 1); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n✗ ' + bad + ' failed\n' : '\n✓ p009 checks pass\n');
process.exit(bad ? 1 : 0);
