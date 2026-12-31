// P-063 (Brian 31 Dec): no limit on About and on an event's description but a far stop, and the box grows with its text.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('long-about');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel/campaigns', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => { if (location.protocol !== 'data:') localStorage.setItem('suna-panel-theme', x); }, theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#cm-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#cm-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const L = 'A long line about this place, in our own words. '.repeat(40).trim(), PL = '/panel/places/p-f1f1f1f1-0000-4000-8000-000000002502', full = (p, s) => p.$eval(s, (e) => e.scrollHeight <= e.clientHeight + 1);
  for (const [th, w] of [['light', 1440], ['dark', 390]]) await t('About takes 1,900 letters, grows and shrinks, and sends all of it, ' + th + ' ' + w, async () => { const { ctx, p } = await panel(th, w, PL); await p.waitForSelector('#pz-about'); const h0 = (await p.locator('#pz-about').boundingBox()).height; assert.ok(L.length > 1800); await p.fill('#pz-about', L); assert.equal(await p.inputValue('#pz-about'), L); assert.ok(await full(p, '#pz-about')); assert.ok((await p.locator('#pz-about').boundingBox()).height > h0 + 100); assert.ok(await wide(p)); await p.evaluate(() => document.querySelector('#pz-about').scrollIntoView({ block: 'center' })); await shot(p, 'about-' + th + '-' + w); await p.click('[data-pz-save]'); await p.waitForTimeout(700); assert.equal((await rpc(p, 'panel_place_update')).pop().p.about, L); await p.fill('#pz-about', 'Short.'); assert.ok((await p.locator('#pz-about').boundingBox()).height <= h0 + 2); await ctx.close(); });
  await t('a place with a long About: the box is as tall as its text as it opens (Dex 19:20)', async () => { const { ctx, p } = await panel('light', 1440, PL); await p.waitForSelector('#pz-about'); await p.fill('#pz-about', L); await p.click('[data-pz-save]'); await p.waitForTimeout(700); await p.evaluate(() => pzGo('')); await p.waitForTimeout(400); await p.evaluate(() => pzGo('p-f1f1f1f1-0000-4000-8000-000000002502')); await p.waitForSelector('#pz-about'); await p.waitForTimeout(500); assert.equal(await p.inputValue('#pz-about'), L); assert.ok(await full(p, '#pz-about')); await ctx.close(); });
  await t('a far stop at 10,000', async () => { const { ctx, p } = await panel('light', 1440, PL); await p.waitForSelector('#pz-about'); assert.equal(await p.getAttribute('#pz-about', 'maxlength'), '10000'); await ctx.close(); });
  for (const [th, w] of [['light', 1440], ['dark', 390]]) await t('an event’s description: the same, no count until near the stop, ' + th + ' ' + w, async () => { const { ctx, p } = await panel(th, w, '/panel/events'); await p.evaluate(() => switchTab('events')); await p.waitForTimeout(500); await p.evaluate(() => openEventEditor('f1f1f1f1-0000-4000-8000-000000000502')); await p.waitForSelector('#ed-desc'); await p.fill('#ed-desc', L); assert.ok(await full(p, '#ed-desc')); assert.equal(await p.innerText('#ed-count'), ''); assert.doesNotMatch(await p.evaluate(() => JSON.stringify(edValidate(ed, true))), /description/); assert.ok(await wide(p)); await p.evaluate(() => document.querySelector('#ed-desc').scrollIntoView({ block: 'center' })); await shot(p, 'event-' + th + '-' + w); await p.fill('#ed-desc', 'x'.repeat(9600)); assert.equal(await p.innerText('#ed-count'), '9,600 / 10,000'); await ctx.close(); });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
