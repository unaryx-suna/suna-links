// Ops - Design 27 Dec 20:01 and Dex 20:06: every Scan and Earn venue has a place on Suna; only the '[QA]' ones may go without. Server: panel-2712-venue-needs-place.sql.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('venue-place');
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
  const open = async (theme, w, n, h, q = '&noplace=1') => { const ctx = await browser.newContext({ viewport: { width: w, height: h || (w < 600 ? 844 : 900) }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); await ctx.route('**/api/map?*', (r) => { maps.push(new URL(r.request().url()).searchParams); return r.fulfill({ contentType: 'image/svg+xml', body: road(/scheme=light/.test(r.request().url())) }); }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + '/panel/earn/venues?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); if (n) { await p.locator('#er-main .hm-r', { hasText: n }).first().locator('[data-se-v="open"]').last().click(); await p.waitForTimeout(900); await p.click('[data-sv="edit"]'); await p.waitForTimeout(900); } return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const saves = (p) => p.evaluate(() => window.__rpc.filter((x) => x[0] === 'panel_venue_save').map((x) => x[1])), er = async (p) => (await p.innerText('#er-main')).replace(/\s+/g, ' ').trim(), foot = (p) => p.innerText('#se-ft');
  const pick = async (p) => { await p.fill('#se-place', 'Ho Kow'); await p.waitForTimeout(600); await p.click('[data-sp="0"]'); };
  await t('the list says which venue has no place', async () => { const { ctx, p } = await open('light', 1440); const row = (n) => p.locator('#er-main .hm-r', { hasText: n }).first().innerText(); assert.match(await row('Merchant'), /No place yet/); assert.doesNotMatch(await row('Kopi Kaki'), /No place yet/); await ctx.close(); });
  await t('a venue with no place: it says so and will not save or go live until one is picked', async () => {
    const { ctx, p } = await open('light', 1440, 'Merchant'); assert.equal(await p.inputValue('#se-place'), ''); assert.match(await er(p), /Place on Suna No place yet\. Pick one\./); await p.locator('#se-ft [data-sv="save"]').click(); assert.match(await er(p), /Pick a Suna place from the list\./); assert.equal((await saves(p)).length, 0);
    await pick(p); await p.locator('#se-ft [data-sv="save"]').click(); await p.waitForTimeout(700); const s = await saves(p); assert.equal(s.length, 1); assert.ok(s[0].p.landmark_id); assert.match(await er(p), /Ho Kow/); assert.doesNotMatch(await er(p), /No place yet/); await ctx.close();
  });
  await t('paused with no place: it can be paused, and Resume asks for the place first', async () => {
    const { ctx, p } = await open('light', 1440, 'Merchant'); await p.click('[data-sv="list"]'); await p.waitForTimeout(900); assert.match(await er(p), /Place No place yet/); await p.click('[data-sv="pause"]'); await p.waitForTimeout(900); assert.deepEqual((await saves(p)).map((x) => x.p), [{ active: false }]); await p.click('[data-sv="resume"]'); await p.waitForTimeout(300); assert.match(await p.innerText('#vp-msg'), /Pick a Suna place first\./); assert.equal((await saves(p)).length, 1); await ctx.close();
  });
  await t('the server says no place: the page says it in words', async () => { const { ctx, p } = await open('light', 1440, 'Kopi Kaki'); await p.evaluate(() => { window.__seFail = 'no_place'; }); await p.locator('#se-ft [data-sv="save"]').click(); await p.waitForTimeout(500); assert.match(await foot(p), /Pick a Suna place first\./); await ctx.close(); });
  await t('Put it back is refused for no place: it says what to do; any other refusal says try again', async () => {
    const no = 'new row for relation "earn_venues" violates check constraint "earn_venues_has_place"', toast = async (p) => { await p.waitForTimeout(400); return p.innerText('#pl-toast'); };
    const { ctx, p } = await open('light', 1440, 'Merchant'); const id = await p.evaluate(() => seEd.v.id); await p.evaluate((x) => db.rpc('panel_venue_delete', { p_id: x, p_on: true }), id); await p.evaluate((x) => erVenuePage(x), id); await p.waitForTimeout(600);
    await p.evaluate((x) => { window.__seFail = x; }, no); await p.click('[data-sv="back"]'); assert.equal(await toast(p), 'Pick a Suna place first.'); assert.equal(await p.isDisabled('[data-sv="back"]'), false); await p.evaluate(() => { window.__seFail = 'x'; }); await p.click('[data-sv="back"]'); assert.equal(await toast(p), 'Didn’t come back. Try again.'); await ctx.close();
  });
  await t('a venue with a place shows it, and an admin can change it', async () => { const { ctx, p } = await open('light', 1440, 'Kopi Kaki'); assert.equal(await p.inputValue('#se-place'), 'Kopi Kaki Collective'); assert.doesNotMatch(await er(p), /No place yet/); await pick(p); await p.locator('#se-ft [data-sv="save"]').click(); await p.waitForTimeout(700); assert.ok((await saves(p))[0].p.landmark_id); await ctx.close(); });
  await t('a test venue saves without a place, and keeps its name when given one', async () => {
    const { ctx, p } = await open('light', 1440); const id = await p.evaluate(async () => { localStorage.setItem('suna-panel-show-test', '1'); const { data } = await db.from('earn_venues').select('*'); const v = data[0]; v.landmark_id = null; v.name = '[QA] Suna test venue'; const r = db.rpc.bind(db); db.rpc = async (n, a) => { const x = await r(n, a); if (n === 'panel_earn_data') { const y = x.data.venues.find((q) => q.id === v.id); y.name = v.name; y.test = true; y.landmark_id = window.__tied || null; } return x; }; await erVenuePage(v.id, 'edit'); return v.id; });
    await p.waitForTimeout(700); assert.doesNotMatch(await er(p), /No place yet/); await p.fill('#se-contact', 'Mei'); await p.locator('#se-ft [data-sv="save"]').click(); await p.waitForTimeout(700); let s = await saves(p); assert.equal(s.length, 1); assert.equal('landmark_id' in s[0].p, false);
    await p.evaluate((x) => erVenuePage(x, 'edit'), id); await p.waitForTimeout(700); await pick(p); await p.locator('#se-ft [data-sv="save"]').click(); await p.waitForTimeout(500); s = await saves(p); assert.ok(s[1].p.landmark_id); assert.equal(await p.innerText('#pl-toast'), 'Saved'); await ctx.close();
  });
  await t('390 and 1440, light and dark: fits', async () => { for (const th of ['light', 'dark']) for (const w of [390, 1440]) { let { ctx, p } = await open(th, w); await shot(p, 'list-' + th + '-' + w, 1); assert.ok(await wide(p)); await ctx.close(); ({ ctx, p } = await open(th, w, 'Merchant')); assert.ok(await wide(p)); await shot(p, 'noplace-' + th + '-' + w, 1); await ctx.close(); } });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
