// W-439c (panel-pages.png, Brian 16 Dec 10:45): each page loads its own data first (the sidebar counts after, once a minute, no repeats),
// and Find top right (places, people, orders, events) from any page; phone: 'Find' in the bar. `node w439c.test.mjs` (PLAYWRIGHT_PATH). SHOTS=<dir>.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w439c');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const srv = createServer((req, res) => { let q = new URL(req.url, 'http://x').pathname; if (q === '/field' || q.startsWith('/panel')) q = '/field.html'; const f = new URL('./public' + q, import.meta.url);
    if (!existsSync(f) || q.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': q.endsWith('.js') ? 'text/javascript' : 'text/html' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const open = async (w, theme = 'dark', path = '') => {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme });
    await ctx.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await ctx.addInitScript(() => { window.__reqs = []; let deep = 0; const wrap = (f) => function (u, o) { if (deep) return f.apply(this, arguments); try { window.__reqs.push(String((u && u.url) || u).replace(/^https?:\/\/[^/]+/, '').split('?')[0] + (o && o.method && o.method !== 'GET' ? ' ' + o.method : '')); } catch (e) {} deep++; try { return f.apply(this, arguments); } finally { deep--; } };   // one request counts once, however many times fetch is wrapped
      let cur = wrap(window.fetch); Object.defineProperty(window, 'fetch', { configurable: true, get: () => cur, set: (v) => { cur = wrap(v); } }); });
    await p.goto('http://localhost:' + srv.address().port + (path || '/panel') + '?fixture=1'); await p.waitForTimeout(1200);
    return { ctx, p, errs };
  };
  for (const theme of ['dark', 'light']) await t(`1440 ${theme}: Find top right on every page; grouped results; Enter opens the first; a person opens Team; Esc closes`, async () => {
    const { ctx, p, errs } = await open(1440, theme, '/panel/money/orders');
    assert.equal(await p.getAttribute('#pn-find-in', 'placeholder'), 'Find a place, person, order or event');
    const box = await p.locator('#pn-find').boundingBox(), act = await p.locator('#pn-h1').boundingBox();
    assert.ok(box.x > 900 && Math.abs(box.y - act.y) < 30, 'top right, on the heading line');
    await p.fill('#pn-find-in', 'kopi'); await p.waitForTimeout(900);
    assert.deepEqual(await p.$$eval('#pn-find-res .fd-g', (e) => e.map((x) => x.textContent)), ['Places', 'People', 'Businesses', 'Events']);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/1440-${theme}-find.png` });
    await p.keyboard.press('Escape'); assert.equal(await p.isVisible('#pn-find-res'), false);
    await p.fill('#pn-find-in', 'aina'); await p.waitForTimeout(900);
    await p.locator('#pn-find-res .fd-r', { has: p.locator('small', { hasText: /^Team$/ }) }).first().click(); await p.waitForTimeout(700);
    assert.equal(await p.evaluate(() => location.pathname), '/panel/team');
    await p.fill('#pn-find-in', 'fixture'); await p.waitForTimeout(900); await p.keyboard.press('Enter'); await p.waitForTimeout(800);
    assert.equal(await p.evaluate(() => pnTab), 'spots', 'Enter: the first result (a place) opens its page');
    await p.keyboard.press('/'); assert.equal(await p.evaluate(() => document.activeElement.id), 'pn-find-in', "'/' focuses Find");
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t("390: 'Find' in the bar (not under the page's action) opens the field; results full width", async () => {
    const { ctx, p, errs } = await open(390, 'dark', '/panel/team');
    assert.equal(await p.isVisible('#pn-find-in'), false);
    await p.click('#pn-find-btn'); await p.waitForTimeout(100);
    assert.equal(await p.isVisible('#pn-find-in'), true);
    await p.fill('#pn-find-in', 'kopi'); await p.waitForTimeout(900);
    assert.ok((await p.locator('#pn-find-res .fd-r').count()) > 0);
    assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1), 'no sideways scroll');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/390-dark-find.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('a page loads its own data first: Money > Package orders asks for its orders before the sidebar counts; Team reads its people once', async () => {
    let { ctx, p, errs } = await open(1440, 'dark', '/panel/money/orders'); await p.waitForTimeout(1200);
    let r = await p.evaluate(() => window.__reqs);
    const own = r.indexOf('/api/panel-order POST'), counts = r.findIndex((x) => /staff_leads|staff_tasks|panel_waiting_reads|admin_event_tickets/.test(x));
    assert.ok(own >= 0 && counts > own, `the page's own read first (${own} before ${counts})`);
    await ctx.close();
    ({ ctx, p, errs } = await open(1440, 'dark', '/panel/team')); await p.waitForTimeout(1200);
    r = await p.evaluate(() => window.__reqs);
    assert.equal(r.filter((x) => x === '/rest/v1/shifts').length, 1, 'the week of shifts read once');
    assert.ok(r.length <= 62, `${r.length} requests (58 before W-439c)`);   // v306 adds one, the halal labels to look at; v299 adds one, halal certificates; v289 adds two, the calls to make and the claims kept after the robot check, one read each; v284 adds one, pins owners moved; v282 adds one, emails nobody opened; v280 adds one, the Scan and Earn requests; v279 adds two: which delivered orders are read, and links whose set-up wasn't copied. 49 before P-007's, P-016's, P-026's and P-027's counts, one read each
    assert.match(await p.locator('#dk-side').innerText(), /Home\s*\d+/, 'the counts still come');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await b.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
