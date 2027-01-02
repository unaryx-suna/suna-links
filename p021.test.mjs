// P-021 (Dex 24 Dec 11:33): a place saved without a photo goes on Suna once it has one; a hidden place says why and what it needs, has 'Show on Suna',
// and adding a photo asks whose it is. Nothing is hidden without saying so.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { deflateSync, crc32 } from 'node:zlib';
/** A plain PNG of any size: a place's image under 600 px wide is refused. */
const bigPng = (w, h) => { const ch = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b) >>> 0); return Buffer.concat([n, b, c]); }, hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', deflateSync(Buffer.alloc((w + 1) * h, 120))), ch('IEND', Buffer.alloc(0))]); };
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p021');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8'), cut = (k) => html.split('/* ' + k + '-LOGIC-START */')[1].split('/* ' + k + '-LOGIC-END */')[0];
const L = new Function(cut('SE') + cut('P016') + '; return { pzWhy, pzMiss, pzCredBad, pzCred, pzDays, pzHours, pzText, pzBad, pzEnds, pzChange, pzCheck, pzDiff };')();
const T = (a, b) => [{ starts: a, ends: b }], every = (w) => Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, w]));
await t('why it is hidden: by us, deleted, never finished, held, or older; an undone hide does not count', () => {
  const h = (after, o) => ({ field: 'place_hidden', after, ...o }), w = (p, row) => L.pzWhy(p, row);
  assert.equal(w({ changes: [h('hidden')] }, null), 'us'); assert.equal(w({ changes: [h('deleted')] }, { missing: [] }), 'deleted'); assert.equal(w({ changes: [h('hidden', { undone: true })] }, { missing: [] }), 'new'); assert.equal(w({ changes: [{ field: 'place_shown' }, h('hidden')] }, { missing: [] }), 'new'); assert.equal(w({ can_back: false }, null), 'held'); assert.equal(w({ can_back: false, changes: [h('hidden')] }, null), 'held', 'held first, whatever the log says'); assert.equal(w({ can_back: true }, null), 'old'); assert.equal(w({ can_back: true, closed: true }, null), 'shut'); assert.equal(w({ closed: true }, { missing: [] }), 'shut'); assert.equal(w({ can_back: true, closed: true, changes: [h('hidden')] }, null), 'us', 'our own Hide can be undone');
});
await t('what is missing, in the page order', () => { assert.deepEqual(L.pzMiss({}, { missing: ['location'] }), ['name', 'kind', 'area', 'pin', 'photo']); assert.deepEqual(L.pzMiss({ name: 'A', category: 'B', city_id: 'c', photos: ['x'] }, null), []); });
await t('whose photo: asked every time, someone else’s needs a name and a link; what a cover keeps', () => {
  const c = (who, name = '', link = '') => ({ who, name, link }); assert.equal(L.pzCredBad(c('')), 'Say whose image it is.'); assert.equal(L.pzCredBad(c('us')), null); assert.equal(L.pzCredBad(c('biz')), null); assert.equal(L.pzCredBad(c('other')), 'Add who took it.'); assert.equal(L.pzCredBad(c('other', 'Mei')), 'Add the link it came from.'); assert.equal(L.pzCredBad(c('other', 'Mei', 'not a link')), 'That link doesn’t look right.'); assert.equal(L.pzCredBad(c('other', 'Mei', 'example.com/p/1')), null);
  assert.deepEqual(L.pzCred(c('us'), 'Kopi'), { cover_source: 'user', cover_source_ref: null, photographer_name: 'Suna' }); assert.deepEqual(L.pzCred(c('biz'), 'Kopi', 'b'), { cover_source: 'business', cover_source_ref: '', photographer_name: 'Kopi' }); assert.deepEqual(L.pzCred(c('other', ' Mei ', 'example.com/p/1'), 'K', 'b'), { cover_source: 'other', cover_source_ref: 'https://example.com/p/1', photographer_name: 'Mei' });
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
  const panel = async (theme, w, path = '/panel/campaigns', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#cm-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#cm-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('#cm-main :is(button, a, input), #pz-main :is(button, a, input, select)')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.height + (e.matches('.sc-sw') ? 18 : 0) < 44 ? (e.innerText || e.id) + ' ' + Math.round(r.height) : null; }).filter(Boolean));
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };



  const P = '/panel/places', pz = async (p) => (await p.innerText('#pz-main')).replace(/\s+/g, ' ').trim(), find = async (p, q) => { await p.fill('#pz-q', q); await p.click('#pz-find [type="submit"]'); await p.waitForTimeout(700); }, r1 = (p, n) => p.locator('#pz-main .hm-r', { hasText: n }).first(), calls = (p, n) => p.evaluate((n) => (window.__pz || []).filter((x) => x[0] === n).map((x) => x[1]), n), opn = async (p, n) => { await r1(p, n).locator('[data-pz-go]').last().click(); await p.waitForTimeout(800); }, toast = async (p) => { await p.getByText('Undo', { exact: true }).last().click(); await p.waitForTimeout(700); };

  const PNG = { name: 'a.png', mimeType: 'image/png', buffer: bigPng(700, 700) }, id = (n) => 'f1f1f1f1-0000-4000-8000-00000000' + n, off = async (p) => ((await p.locator('#pz-off').count()) ? (await p.innerText('#pz-off')).replace(/\s+/g, ' ').trim() : ''), last = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]).pop(), n);
  const open = async (th, w, n) => { const x = await panel(th, w, P + '/p-' + id(n)); await x.p.waitForTimeout(500); await x.p.evaluate(() => { const f = db.from.bind(db); window.__up = []; db.storage.from = () => ({ upload: async () => ({ data: {}, error: null }), getPublicUrl: (k) => ({ data: { publicUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' } }) }); db.from = (t) => { const q = f(t); if (t !== 'landmarks') return q; const u = q.update && q.update.bind(q); q.update = (v) => { window.__up.push(v); return { eq: () => ({ select: async () => ({ data: [{ id: 1 }], error: null }) }) }; }; return q; }; }); return x; };
  const said = async (p) => { await p.waitForTimeout(900); return (await p.innerText('body')).replace(/\s+/g, ' '); };
  for (const th of ['light', 'dark']) for (const w of [1440, 390]) await t(th + ' ' + w + ': no photo, says so; add one, say whose, Save: it is on Suna', async () => {
    const { ctx, p } = await open(th, w, 2507), fine = async (n) => { if (w < 600) assert.deepEqual(await small(p), [], n); assert.deepEqual(await p.evaluate(low, '#pz-main'), [], n); assert.equal(await wide(p), true, n); };
    assert.equal(await off(p), 'Not on Suna yet Add what’s missing first Cover image'); assert.equal(await p.locator('[data-pz-show]').count(), 0); await fine('missing'); await shot(p, 'missing-' + th + '-' + w, 1);
    const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-pz-need="photo"]')]); await ch.setFiles(PNG); await p.waitForTimeout(500);
    assert.match(await p.innerText('#pz-cr'), /Whose image is this\?/); await p.click('[data-pz-save]'); assert.match(await p.innerText('#pz-cr'), /Say whose image it is\./); assert.equal(await last(p, 'panel_place_update'), undefined, 'nothing saved without it');
    await p.click('[data-pz-who="other"]'); await p.click('[data-pz-save]'); assert.match(await p.innerText('#pz-cr'), /Add who took it\./); await p.fill('#pz-cn', 'Mei Tan'); await p.fill('#pz-cl', 'example.com/p/1'); await fine('credit'); await shot(p, 'credit-' + th + '-' + w, 1);
    await p.click('[data-pz-save]'); assert.match(await said(p), /Saved\. It’s on Suna now/); assert.equal(await off(p), ''); assert.match(await pz(p), /Kopi Lorong Live Hide Delete/); await shot(p, 'live-' + th + '-' + w, 1);
    assert.deepEqual(await last(p, 'panel_finish_hidden_place'), { p_id: id(2507), p_patch: { cover_source: 'other', cover_source_ref: 'https://example.com/p/1', photographer_name: 'Mei Tan' } }); await ctx.close();
  });
  await t('a finished place that got stuck: Show on Suna puts it on; Hide and Show again; a check that says no says so', async () => {
    const { ctx, p } = await open('light', 1440, 2508); assert.equal(await off(p), 'Not on Suna yet It has everything it needs Show on Suna'); await shot(p, 'ready-light-1440', 1); await p.evaluate(() => { window.__pzKeep = 1; }); await p.click('[data-pz-show]'); assert.match(await said(p), /A check keeps it off Suna/); assert.match(await off(p), /Not on Suna yet/);
    await p.evaluate(() => { window.__pzKeep = 0; }); await p.click('[data-pz-show]'); assert.match(await said(p), /It’s on Suna now/); assert.equal(await off(p), ''); await p.click('[data-pz-hide]'); await p.waitForTimeout(800); assert.equal(await off(p), 'Hidden by our team Show it when you’re ready Show on Suna'); await shot(p, 'hidden-by-us-light-1440', 1); await p.click('[data-pz-show]'); await said(p); assert.equal(await off(p), ''); await ctx.close();
  });
  await t('hidden long ago without a photo: says what is missing, a Save never shows it, the button does', async () => {
    const { ctx, p } = await open('dark', 390, 2503); assert.equal(await off(p), 'Not on Suna Add what’s missing first Cover image'); await p.setInputFiles('#pz-file', PNG); await p.waitForTimeout(400); await p.click('[data-pz-who="biz"]'); await p.click('[data-pz-save]'); assert.match(await said(p), /Saved without the image credit/); assert.equal(await last(p, 'panel_place_hide'), undefined); assert.equal(await off(p), 'Not on Suna It has everything it needs Show on Suna'); await p.click('[data-pz-show]'); assert.match(await said(p), /It’s on Suna now/); assert.equal(await off(p), ''); await ctx.close();
  });
  await t('held back by a check: says so and has no button; a live place asks whose photo too; a pin opens the older form', async () => {
    const { ctx, p } = await open('light', 390, 2507); await p.evaluate(() => { pzCur.row = null; pzPage(); }); await shot(p, 'held-light-390', 1); assert.equal(await off(p), 'Held back by a check It can’t be shown from here'); await p.evaluate(() => { pzCur.can_back = true; pzCur.closed = true; pzPage(); }); assert.equal(await off(p), 'Closed for good It stays off Suna'); assert.equal(await p.locator('#pz-off button').count(), 0); await shot(p, 'closed-light-390', 1); await p.evaluate(() => { pzCur.closed = false; pzCur.can_back = false; }); await p.evaluate(() => { window.__oe = []; openExisting = (x) => window.__oe.push(x); pzCur.row = { missing: ['location', 'cover'] }; pzPage(); }); assert.match(await off(p), /Pin Cover image/); await p.click('[data-pz-need="pin"]'); assert.deepEqual(await p.evaluate(() => window.__oe), [id(2507)]); await ctx.close();
    const y = await open('light', 1440, 2505); await y.p.setInputFiles('#pz-file', PNG); await y.p.waitForTimeout(400); await y.p.click('[data-pz-who="us"]'); await y.p.click('[data-pz-save]'); assert.match(await said(y.p), /Saved/); assert.equal(await last(y.p, 'panel_finish_hidden_place'), undefined); await y.ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed'); process.exit(bad ? 1 : 0);
