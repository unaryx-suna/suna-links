// P-036 (Ops - Design 24 Dec 17:30, Brian approved 17:05; claude/design/panel-venue-pin-2412/panel-venue-pin.jpg): a Scan and Earn
// venue's pin beside its place's, on our own map. Server: panel-2412-venue-pin.sql. The map picture here is a drawn stand-in.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p036');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8'), a0 = html.indexOf('const pvFar ='), S = new Function(html.slice(a0, html.indexOf('const pvMoved =')) + '; return { pvFar, pvM, pvXY, pvLL, pvView };')();
await t('distances in words', () => { assert.equal(S.pvFar(38.2), '38 m'); assert.equal(S.pvFar(999.4), '999 m'); assert.equal(S.pvFar(999.7), '1 km'); assert.equal(S.pvFar(1206), '1.2 km'); assert.equal(S.pvFar(0), '0 m'); });
await t('metres, and a point on the map goes there and back', () => {
  assert.ok(Math.abs(S.pvM({ lat: 3.1277608, lng: 101.6784637 }, { lat: 3.1172927, lng: 101.6736472 }) - 1281) < 3);
  for (const z of [10, 15, 17]) { const p = { lat: 3.13, lng: 101.67 }, q = S.pvXY(p, z), r = S.pvLL(q[0], q[1], z); assert.ok(S.pvM(p, r) < 0.01); }
});
await t('the map holds both pins at the closest zoom that fits', () => {
  const a = { lat: 3.13, lng: 101.67 }, near = S.pvView([a, { lat: 3.1303, lng: 101.6702 }], 600, 300), far = S.pvView([a, { lat: 3.14, lng: 101.68 }], 600, 300); assert.equal(near.z, 17); assert.ok(far.z < 17 && far.z >= 13);
  for (const p of [a, { lat: 3.14, lng: 101.68 }]) { const x = S.pvXY(p, far.z), m = S.pvXY(far, far.z); assert.ok(Math.abs(x[0] - m[0]) < 300 && Math.abs(x[1] - m[1]) < 150); } assert.equal(S.pvView([a], 340, 300).z, 17);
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
  const road = (l) => '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="300"><rect width="640" height="300" fill="' + (l ? '#E9EFE6' : '#1E2A23') + '"/><g stroke="' + (l ? '#fff' : '#35443B') + '" stroke-width="12"><path d="M0 40 640 90M0 200 640 120M220 0 150 300M470 0 560 300"/></g></svg>', maps = [];
  const open = async (theme, w, n, h) => { const ctx = await browser.newContext({ viewport: { width: w, height: h || (w < 600 ? 844 : 900) }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); await ctx.route('**/api/map?*', (r) => { maps.push(new URL(r.request().url()).searchParams); return r.fulfill({ contentType: 'image/svg+xml', body: road(/scheme=light/.test(r.request().url())) }); }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + '/panel/earn/venues?fixture=1'); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); if (n) { await p.locator('#er-main .hm-r', { hasText: n }).first().locator('[data-se-v="open"]').last().click(); await p.waitForTimeout(900); await p.click('[data-sv="edit"]'); await p.waitForTimeout(900); } return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const sets = (p) => p.evaluate(() => window.__rpc.filter((x) => x[0] === 'panel_venue_pin_set').map((x) => x[1])), er = async (p) => (await p.innerText('#er-main')).replace(/\s+/g, ' ').trim(), pin = async (p) => (await p.innerText('#se-pin')).replace(/\s+/g, ' ').trim();
  const drag = async (p, x, y) => { const b = await p.locator('#pv-me').boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2; await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + x / 2, cy + y / 2); await p.mouse.move(cx + x, cy + y); await p.mouse.up(); await p.waitForTimeout(150); };
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  await t('close to its place: both pins, the rows, the real limit, nothing red', async () => {
    const { ctx, p } = await open('light', 1440, 'Kopi Kaki'); assert.equal(await pin(p), 'Pin Its place on Suna Venue pin Where it is Linked place Kopi Kaki Collective Distance 38 m Scans count within 200 m Cancel Save the pin'); assert.equal(await p.isVisible('#pv-far'), false);
    const m = maps.pop(); assert.equal(m.get('pin'), '0'); assert.equal(m.get('z'), '17'); assert.equal(m.get('scheme'), 'light'); await p.click('[data-sv="psave"]'); assert.equal((await sets(p)).length, 0); assert.match(await p.innerText('body'), /Saved/); await ctx.close();
  });
  await t('too far: the red card, one button moves it to the place, and Undo moves it back', async () => {
    const { ctx, p } = await open('dark', 1440, 'Tong Shin'); assert.match(await pin(p), /^The pin is 1\.2 km from its place Move it to the place Pin/); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#pv-me svg')).fill), 'rgb(200, 50, 43)'); assert.equal(maps.pop().get('scheme'), null);
    await p.click('[data-sv="pmove"]'); await p.waitForTimeout(400); assert.deepEqual((await sets(p)).map((x) => [x.p_lat, x.p_lng]), [[3.1337, 101.7011]]); assert.match(await pin(p), /Distance 0 m/); assert.equal(await p.isVisible('#pv-far'), false); await p.getByText('Undo', { exact: true }).click(); await p.waitForTimeout(400); assert.equal((await sets(p)).pop().p_lat, 3.14); assert.match(await pin(p), /The pin is 1\.2 km/); await ctx.close();
  });
  await t('drag: the distance follows, Cancel puts it back, Save sends where it was dropped', async () => {
    const { ctx, p } = await open('light', 1440, 'Kopi Kaki'); await drag(p, 60, -30); const d = await p.innerText('#pv-d'); assert.notEqual(d, '38 m'); assert.equal((await sets(p)).length, 0); await p.click('[data-sv="list"]'); assert.match(await p.innerText('#se-ft'), /Leave without saving\?/); await p.click('[data-sv="no"]'); await p.click('[data-sv="pcancel"]'); assert.equal(await p.innerText('#pv-d'), '38 m');
    await drag(p, 60, -30); const want = await p.evaluate(() => ({ ...seEd.pv.at })); await p.click('[data-sv="psave"]'); await p.waitForTimeout(400); const s = (await sets(p)).pop(); assert.equal(s.p_lat, want.lat); assert.equal(s.p_lng, want.lng); assert.ok(want.lat > 3.13 && want.lng > 101.67); const mm = S.pvM({ lat: 3.13, lng: 101.67 }, want), px = 67.08 * 156543.03 * Math.cos(3.13 * Math.PI / 180) / 2 ** 17; assert.ok(Math.abs(mm - px) < 3, mm + ' vs ' + px); assert.match(await p.innerText('body'), /Pin moved/); await ctx.close();
  });
  await t('arrow keys move it; past the limit it turns red; a failed save says so and keeps it', async () => {
    const { ctx, p } = await open('light', 1440, 'Kopi Kaki'); await p.focus('#pv-me'); for (let i = 0; i < 14; i++) await p.keyboard.press('Shift+ArrowRight'); assert.match(await pin(p), /^The pin is \d+ m from its place/); await p.evaluate(() => { window.__pinFail = 1; }); await p.click('[data-sv="psave"]'); await p.waitForTimeout(400); assert.match(await p.innerText('body'), /Didn’t save\. Try again\./); assert.equal(await p.isDisabled('[data-sv="psave"]'), false); await ctx.close();
  });
  await t('the page’s own Save keeps a pin that was moved', async () => { const { ctx, p } = await open('light', 1440, 'Kopi Kaki'); await drag(p, 40, 0); await p.locator('#se-ft [data-sv="save"]').click(); await p.waitForTimeout(900); assert.equal((await sets(p)).length, 1); assert.equal(await p.evaluate(() => window.__rpc.filter((x) => x[0] === 'panel_venue_save').length), 1); await ctx.close(); });
  await t('a new linked place: the pin cards leave, a drag not saved is dropped, and Saved says where the pin is', async () => {
    const { ctx, p } = await open('light', 1440, 'Kopi Kaki'); await drag(p, 40, 0); await p.fill('#se-place', 'Ho Kow'); await p.waitForTimeout(600); await p.click('[data-sp="0"]'); assert.equal(await p.isVisible('#se-pin'), false); await p.locator('#se-ft [data-sv="save"]').click(); await p.waitForTimeout(700); assert.equal((await sets(p)).length, 0); assert.match(await p.innerText('#pl-toast'), /^Pin moved to the new place$/); await ctx.close();
  });
  await t('no linked place: no distance and no card; no map picture: the rows stay; no server yet: nothing shows', async () => {
    let { ctx, p } = await open('light', 1440, 'Merchant'); assert.equal(await pin(p), 'Pin Venue pin Where it is Scans count within 200 m Cancel Save the pin'); await ctx.close();
    ({ ctx, p } = await open('light', 1440)); await p.route('**/api/map?*', (r) => r.fulfill({ status: 404 })); await p.locator('#er-main .hm-r', { hasText: 'Kopi Kaki' }).first().locator('[data-se-v="open"]').last().click(); await p.waitForTimeout(900); await p.click('[data-sv="edit"]'); await p.waitForTimeout(900); assert.equal(await p.isVisible('#pv-map'), false); assert.match(await pin(p), /Distance 38 m/); await p.click('[data-sv="list"]'); await p.waitForTimeout(900); await p.click('[data-sv="list"]'); await p.waitForTimeout(700);
    await p.evaluate(() => { window.__pinFail = 1; }); await p.locator('#er-main .hm-r', { hasText: 'Kopi Kaki' }).first().locator('[data-se-v="open"]').last().click(); await p.waitForTimeout(900); await p.click('[data-sv="edit"]'); await p.waitForTimeout(900); assert.equal(await p.locator('#se-pin').count(), 0); assert.match(await er(p), /Details/); await ctx.close();
  });
  await t('390 and 1440, light and dark: fits, 44 tall, readable, labels inside the map and apart', async () => {
    for (const th of ['light', 'dark']) for (const w of [390, 1440]) for (const [n, k] of [['Kopi Kaki', 'close'], ['Tong Shin', 'far']]) { const { ctx, p } = await open(th, w, n); assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1), th + w + k); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#se-pin button')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.innerText)), [], th + w + k); assert.deepEqual(await p.evaluate('(' + low + ')("#se-pin")'), [], th + w + k);
      const o = await p.evaluate(() => { const m = document.getElementById('pv-map').getBoundingClientRect(), s = [...document.querySelectorAll('.pv-p span')].map((e) => e.getBoundingClientRect()), hit = !(s[0].right < s[1].left || s[1].right < s[0].left || s[0].bottom <= s[1].top || s[1].bottom <= s[0].top); return { hit, out: s.some((r) => r.left < m.left || r.right > m.right || r.top < m.top || r.bottom > m.bottom) }; }); assert.deepEqual(o, { hit: false, out: false }, th + w + k); await shot(p, 'pin-' + k + '-' + th + '-' + w, 1); await ctx.close(); }
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
