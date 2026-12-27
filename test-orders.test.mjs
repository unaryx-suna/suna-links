// Web 27 Dec 20:18: Stripe's test orders show in Payments and in Find when 'Show test data' is on, marked Test, and never count as money.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('test-orders');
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
  const open = async (theme, w, n, h, q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: h || (w < 600 ? 844 : 900) }, colorScheme: theme }); await ctx.addInitScript((x) => { localStorage.setItem('suna-panel-theme', x[0]); if (x[1]) localStorage.setItem('suna-panel-show-test', '1'); }, [theme, n]); await ctx.route('**/api/map?*', (r) => { maps.push(new URL(r.request().url()).searchParams); return r.fulfill({ contentType: 'image/svg+xml', body: road(/scheme=light/.test(r.request().url())) }); }); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + '/panel/payments?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; });  return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const body = async (p) => (await p.innerText('body')).replace(/\s+/g, ' ');
  await t('test data off: the test order is nowhere, and is never asked for', async () => { const { ctx, p } = await open('light', 1440, 0); assert.doesNotMatch(await body(p), /QA Kit 2712/); assert.equal(await p.evaluate(() => orRows.some((o) => o.session_id === 'cs_test_fixture2712')), false); await ctx.close(); });
  await t('test data on: it shows once, marked Test, with what was paid; no money counted', async () => {
    const { ctx, p } = await open('light', 1440, 1); assert.match(await body(p), /QA Kit 2712 - delete me/); assert.equal(await p.evaluate(() => orRows.filter((o) => o.session_id === 'cs_test_fixture2712').length), 1); assert.doesNotMatch(await body(p), /Paid to us this month/); await p.evaluate(() => loadOrders(true)); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => orRows.filter((o) => o.session_id === 'cs_test_fixture2712').length), 1);
    await p.locator('#dk-or', { hasText: 'QA Kit 2712' }).getByText('QA Kit 2712').first().click(); await p.waitForTimeout(400); const b = await body(p); assert.match(b, /RM265/); assert.match(b, /Test/); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.dk-tbl .cl-tag, .dk-tbl .or-test')].filter((e) => e.scrollHeight > e.clientHeight + 2 || e.getClientRects().length > 1).map((e) => e.innerText)), []); await shot(p, 'orders-light-1440'); await ctx.close();
  });
  await t('the open order says where it is for and what the buyer sent; a link that is not https is left out', async () => {
    for (const th of ['light', 'dark']) for (const w of [1440, 390]) { const { ctx, p } = await open(th, w, 1); if (w === 1440) await p.locator('#dk-or', { hasText: 'QA Kit 2712' }).getByText('QA Kit 2712').first().click(); else await p.evaluate(() => { orOpen = 'cs_test_fixture2712'; renderOrders(); }); await p.waitForTimeout(400);
      const box = p.locator('.od-for:visible'), b = (await box.innerText()).replace(/\s+/g, ' '); assert.match(b, /^Details Place QA Kit Night - delete me Copy Address Central Market, Kuala Lumpur Copy Date \d+ \w+( \d{4})? Notes Doors open at 6 PM\. Lion dance at 8 PM\. Links instagram\.com\/qakit Photos 2$/); assert.equal(await box.locator('a').count(), 1); assert.match(await body(p), /Name QA Tester/); assert.ok(await wide(p));
      const tiny = await box.locator('*').evaluateAll((e) => e.filter((x) => x.textContent.trim() && parseFloat(getComputedStyle(x).fontSize) < 13).length); assert.equal(tiny, 0); await box.scrollIntoViewIfNeeded(); await shot(p, 'order-place-' + th + '-' + w); await ctx.close(); }
  });
  await t('an event picked on Suna shows by its name, read only when its order opens; a failed read shows the order without it', async () => { const { ctx, p } = await open('light', 1440, 0); const n = await p.evaluate(async () => { const o = orRows.find((x) => x.event_or_venue_id); const before = Object.keys(orPl).filter((k) => k !== dkOrSel).length; const d = document.createElement('div'); d.dataset.orFor = o.session_id; document.body.appendChild(d); delete orPl[o.event_or_venue_id]; await orPlaceRead(o); const r = [before, d.innerText, orPl[o.event_or_venue_id].name]; d.remove(); return r; }); assert.ok(n[2]); assert.ok(n[1].includes(n[2]), n[1]); assert.match(n[1], /Place/);
    assert.match(await p.evaluate(async () => { const g = window.fetch; window.fetch = () => Promise.reject(new Error('x')); try { const o = { session_id: 's', event_or_venue_id: 'x', event_date: '2027-01-02' }; await orPlaceRead(o); return orSent(o) + ('x' in orPl); } finally { window.fetch = g; } }), /Date.*false$/s); assert.equal(await p.evaluate(() => orSent({})), ''); await ctx.close(); });
  await t('Find finds it by its business name', async () => { const { ctx, p } = await open('light', 1440, 1); const q = p.getByPlaceholder(/Find a place, person/).first(); await q.fill('QA Kit 2712'); await p.waitForTimeout(1200); assert.doesNotMatch(await body(p), /Nothing matches/); assert.match(await body(p), /Orders/); await ctx.close(); });
  await t('if the test list fails, the real orders still show', async () => { const { ctx, p } = await open('light', 1440, 1); await p.evaluate(async () => { const c = orCall; orCall = (b) => (b.test ? Promise.reject(new Error('x')) : c(b)); await loadOrders(true); }); assert.equal(await p.evaluate(() => orRows.length), 1); await ctx.close(); });
  await t('390 and 1440, light and dark: fits', async () => { for (const th of ['light', 'dark']) for (const w of [390, 1440]) { const { ctx, p } = await open(th, w, 1); assert.ok(await wide(p)); assert.match(await body(p), /QA Kit 2712/); if (w === 1440 && th === 'dark') { const c = await p.evaluate(() => { const td = document.querySelector('.dk-tbl tr.on td'), s = getComputedStyle(td); return (s.backgroundColor.match(/[\d.]+/g) || []).map(Number); }); assert.ok(c[1] > c[2] && c[1] > c[0], 'the picked row is green at night: ' + c); } await shot(p, 'payments-' + th + '-' + w); await ctx.close(); } });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
