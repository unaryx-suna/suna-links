// P-051 (Brian 29 Dec 11:38): the venue's profile, and a sticker for a place that isn't a venue yet.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('venue-profile');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p.startsWith('/panel')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const errs = [];
  const open = async (w, path = '/panel/campaigns/stickers', more = '', scheme = 'light', cam = true) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 900 ? 844 : 900 }, colorScheme: scheme, permissions: cam ? ['camera'] : [] }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), scheme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    if (!cam) await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('no')); });
    await p.goto('http://localhost:' + srv.address().port + path + '?fixture=1' + more); await p.waitForTimeout(1800); return p;
  };
  const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + n + '.png' }); };
  const calls = (p, n) => p.evaluate((x) => (window.__stk || []).filter((c) => c[0] === x).map((c) => c[1]), n);
  const see = (p, raw) => p.evaluate((x) => { drReader = async () => x; }, raw);   // what the camera sees

  const id = (n) => 'f1f1f1f1-0000-4000-8000-' + String(n).padStart(12, '0');
  const txt = async (p, s) => (await p.locator(s).first().innerText()).replace(/\s+/g, ' ').trim();
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><path d="M1 1h3v3H1zM6 1h3v3H6zM1 6h3v3H1zM6 6h1v1H6zM8 8h1v1H8z"/></svg>';
  const venue = async (w, scheme, name = 'Kopi Kaki', qr = true, more = '') => { const p = await open(w, '/panel/earn/venues', more, scheme); await p.route('**/api/qr?*', (r) => (qr ? r.fulfill({ status: 200, contentType: 'image/svg+xml', body: svg }) : r.fulfill({ status: 400 }))); await p.locator('#er-main .hm-r', { hasText: name }).first().locator('[data-se-v="open"]').last().click(); await p.waitForTimeout(1000); return p; };
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  for (const [w, s] of [[1440, 'light'], [1440, 'dark'], [390, 'light'], [390, 'dark']]) await t('the profile ' + w + ' ' + s, async () => {
    const p = await venue(w, s); await p.route('**/api/map?*', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 150" preserveAspectRatio="xMidYMid slice"><rect width="560" height="150" fill="#E9EBEA"/><path d="M0 110L560 50M180 0l40 150M400 0l-30 150" stroke="#fff" stroke-width="16"/></svg>' })); await p.evaluate(async (x) => { await db.rpc('panel_sticker_set', { p_code: 'QDCEZB', p_venue: x, p_was: null }); await erVenuePage(x); }, id(2304)); await p.waitForTimeout(900); const m = await txt(p, '#er-main'); assert.match(m, /Owner Mei Tan Contact Mei Phone/); assert.doesNotMatch(m, /None yet/); assert.match(m, /QDCEZB Change Add another sticker/); assert.deepEqual(await p.locator('.vp-r.t').last().locator('b i').allInnerTexts(), ['3 PM to 6 PM', '9 PM to 11 PM']); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.vp-map svg')).fill), s === 'dark' ? 'rgb(255, 255, 255)' : 'rgb(90, 68, 200)'); assert.equal(await p.locator('#stk-ven img').getAttribute('src'), 'https://unaryx.com/api/qr?sticker=QDCEZB');
    for (const x of [/Kopi Kaki Collective/, /Business Edit/, /Owner Mei Tan/, /Phone \+60 /, /Email mei@example\.test/, /Membership 12 months/, /QR sticker/, /Add (another|a) sticker/, /Down times Change/, /Pin Move/, /Scans See all/]) assert.match(m, x);
    assert.doesNotMatch(m, /Print the code|Make a new code|Draft/); assert.equal(await wide(p), true); assert.equal(await p.locator('[data-sv="del"]:visible').count(), 1);
    if (SHOTS) await p.screenshot({ path: SHOTS + '/profile-' + s + '-' + w + '.png', fullPage: true }); await p.context().close();
  });
  await t('Edit, Change and Move open the form, and Back is the profile', async () => {
    const p = await venue(1440, 'light'); for (const k of ['edit', 'times', 'pin2']) { await p.click('[data-sv="' + k + '"]'); await p.waitForTimeout(900); assert.equal(await p.locator('#se-times').count(), 1, k); assert.equal(await p.locator('#stk-ven').count(), 0); await p.click('[data-sv="list"]'); await p.waitForTimeout(900); assert.equal(await p.locator('#stk-ven').count(), 1, k); }
    await p.click('[data-sv="list"]'); await p.waitForTimeout(700); assert.equal(await p.locator('[data-er-addv]').count(), 1); await p.context().close();
  });
  await t('no picture from the QR maker: the number still shows', async () => {
    const p = await open(1440, '/panel/earn/venues'); await p.route('**/api/qr?*', (r) => r.fulfill({ status: 400 })); await p.evaluate(async (x) => { switchTab('evenues'); await erVenues(); await db.rpc('panel_sticker_set', { p_code: 'QDCEZB', p_venue: x, p_was: null }); await erVenuePage(x); }, id(2304)); await p.waitForTimeout(900);
    assert.match(await txt(p, '#stk-ven'), /^QDCEZB Change Add another sticker$/); assert.equal(await p.locator('#stk-ven img').count(), 0); await p.context().close();
  });
  await t('a failed read says so and does not guess', async () => { const p = await open(1440, '/panel/earn/venues'); await p.evaluate(async (x) => { switchTab('evenues'); await erVenues(); window.__vpFail = 1; await erVenuePage(x); }, id(2304)); await p.waitForTimeout(700); assert.match(await txt(p, '#er-main'), /Owner Couldn’t load .*Email Couldn’t load Membership Couldn’t load/); await p.context().close(); });
  for (const [w, s] of [[1440, 'light'], [390, 'dark']]) await t('a sticker for a place that isn’t a venue: one press, not live ' + w, async () => {
    const p = await open(w, '/panel/campaigns/stickers', '', s); await p.evaluate(() => stkOpen({ code: 'QDCEZB' })); await p.waitForTimeout(700); await p.fill('.stk-sh input[type="search"], .stk-sh input', 'rice bar'); await p.waitForTimeout(800);
    assert.match(await txt(p, '.stk-vs'), /Ricebar 12 Jalan SS 2\/24, Petaling Jaya Not live yet/); await p.locator('.stk-vs button').first().click(); if (SHOTS) await p.screenshot({ path: SHOTS + '/sheet-' + s + '-' + w + '.png' });
    await p.getByRole('button', { name: /^Add to Ricebar/ }).click(); await p.waitForTimeout(900); const c = await calls(p, 'panel_sticker_place'); assert.equal(c.length, 1); assert.equal(c[0].p_place, id(9500)); assert.equal((await calls(p, 'panel_sticker_set')).length, 0);
    const v = await p.evaluate(async () => (await db.rpc('panel_earn_data')).data.venues.find((x) => x.name === 'Ricebar')); assert.equal(v.active, false); await p.evaluate(async (x) => { switchTab('evenues'); await erVenues(); await erVenuePage(x); }, v.id); await p.waitForTimeout(900); assert.match(await txt(p, '#er-main'), /Ricebar.* Not live yet|Not live yet.* Ricebar/); assert.doesNotMatch(await txt(p, '#er-main'), /Owner|Contact|Phone|Email|Membership/); assert.doesNotMatch(await txt(p, '#er-main'), /Draft/); if (SHOTS) await p.screenshot({ path: SHOTS + '/not-live-' + s + '-' + w + '.png', fullPage: true });
    await p.click('[data-sv="resume"]'); assert.equal(await txt(p, '#vp-msg'), 'Add at least one time.'); await p.click('[data-sv="times"]'); await p.waitForTimeout(800); assert.equal(await p.locator('#se-push').isVisible(), false); await p.click('[data-sd="1"]'); assert.match(await txt(p, '#se-push'), /^The notification people get /); assert.equal(await p.locator('#se-ft [data-sv="live"]').count(), 0); await p.click('#se-ft [data-sv="save"]'); await p.waitForTimeout(900);
    await p.evaluate((y) => { window.__vreqs = [{ id: 'rq-mine', status: 'set_up', venue_id: y }, { id: 'rq-other', status: 'set_up', venue_id: 'x' }, { id: 'rq-new', status: 'new', venue_id: y }]; }, v.id); const live = () => p.evaluate(() => (window.__po || []).filter((x) => x.action === 'panel_earn_live').map((x) => x.request_id));
    await p.click('[data-sv="resume"]'); await p.waitForTimeout(900); assert.deepEqual(await live(), ['rq-mine'], 'the owner who asked is emailed once'); assert.equal(await p.evaluate(async (y) => (await db.rpc('panel_earn_data')).data.venues.find((x) => x.id === y).active, v.id), true); assert.equal(await p.locator('[data-sv="pause"]').count(), 1); await p.context().close();
  });
  await t('Scan and Earn has the QR stickers row, Campaigns has none, and Back returns', async () => {
    const p = await open(1440, '/panel/earn'); await p.waitForTimeout(1200); assert.match(await txt(p, '#cm-main'), /Venues .*QR stickers 504 Open/); if (SHOTS) await p.screenshot({ path: SHOTS + '/scan-and-earn-light-1440.png' }); await p.click('[data-se-go="stickers"]'); await p.waitForTimeout(1200); assert.equal(await p.locator('#stk-ch').count(), 1); await p.click('[data-stk-back]'); await p.waitForTimeout(900); await p.waitForTimeout(900); assert.match(await txt(p, '#cm-main'), /Venues .*QR stickers 504 Open/);
    await p.evaluate(() => cmGo('')); await p.waitForTimeout(1000); assert.doesNotMatch(await txt(p, '#pane-camp'), /QR stickers/); await p.context().close();
  });
  for (const [w, s] of [[1440, 'light'], [390, 'dark']]) await t('Scan and Earn switched off: Ready and the line on the page and in the list ' + w, async () => {
    const p = await open(w, '/panel/earn/venues', '', s); await p.evaluate(async (x) => { const r = db.rpc.bind(db); db.rpc = async (n, a) => { const y = await r(n, a); if (n === 'earn_overview') y.data.enabled = window.__on === true; return y; }; await erVenues(); }, 0); await p.waitForTimeout(500); assert.match(await txt(p, '#er-main'), /Ready/); assert.doesNotMatch(await txt(p, '#er-main .hm-t'), /Live now|Next /); assert.equal(await txt(p, '.se-off'), 'Scan and Earn is off for customers'); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.se-off')).color === getComputedStyle(document.querySelector('#er-main h2, #er-main h3')).color), true, 'the line is as dark, or as white, as a heading'); if (SHOTS) await p.screenshot({ path: SHOTS + '/off-list-' + s + '-' + w + '.png' });
    await p.evaluate((x) => erVenuePage(x), id(2304)); await p.waitForTimeout(700); assert.equal(await txt(p, '#er-main .pl-bar .pl-t'), 'Ready'); assert.equal(await txt(p, '.se-off'), 'Scan and Earn is off for customers'); if (SHOTS) await p.screenshot({ path: SHOTS + '/off-' + s + '-' + w + '.png' });
    await p.evaluate(async (x) => { window.__on = true; await erVenuePage(x); }, id(2304)); await p.waitForTimeout(700); assert.match(await txt(p, '#er-main .pl-bar .pl-t'), /Live now|Next/); assert.equal(await p.locator('.se-off').count(), 0); await p.context().close();
  });
  await t('Resume after a pause sends no email', async () => { const p = await open(1440, '/panel/earn/venues', '', 'light'); await p.evaluate((x) => { window.__vreqs = [{ id: 'rq-mine', status: 'set_up', venue_id: x }]; return erVenuePage(x); }, id(2304)); await p.waitForSelector('[data-sv="pause"]'); await p.click('[data-sv="pause"]'); await p.waitForSelector('[data-sv="resume"]'); assert.equal(await txt(p, '[data-sv="resume"]'), 'Resume'); await p.click('[data-sv="resume"]'); await p.waitForSelector('[data-sv="pause"]'); assert.equal(await p.evaluate(() => (window.__po || []).filter((x) => x.action === 'panel_earn_live').length), 0); await p.context().close(); });
  await t('no script errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
if (bad) { console.log(bad + ' failed'); process.exit(1); } console.log('all passed');
