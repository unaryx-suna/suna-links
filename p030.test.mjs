// P-030 (Dex 24 Dec 14:28, Brian: 'need a way to delete events on admin panel'): Delete on an event's row and page asks once, takes it off with Undo,
// says why when it can't, and the Deleted list restores (panel-2412-event-delete.sql). Also Ops - Design's fixes on P-026 (14:45).
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p030');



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
  const shot = async (p, n) => { if (SHOTS) { await p.waitForTimeout(300); await p.screenshot({ path: SHOTS + '/' + n + '.png' }); } };
  const calls = (p) => p.evaluate(() => (window.__evd || []).map((x) => x[0])), names = (p) => p.$$eval('#ev-list .evrow strong', (x) => x.map((e) => e.textContent)), toast = (p) => p.innerText('#pl-toast');
  const open = async (theme, w) => { const x = await panel(theme, w, '/panel/events'); await x.p.evaluate(() => switchTab('events')); await x.p.click('#ev-filter-all'); await x.p.waitForSelector('#ev-list .ev-del'); return x; };
  const tag = (theme, w) => w + '-' + theme;
  for (const [theme, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(tag(theme, w) + ': delete asks, goes, comes back by Undo and by Restore', async () => {
    const { ctx, p } = await open(theme, w); const n = 'Fixture event 2', del = p.locator('.evline', { hasText: n }).first().locator('.ev-del');
    assert.ok((await names(p)).includes(n), (await names(p)).join('|')); assert.match(await p.locator('.evline', { hasText: n }).first().innerText(), /\n(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d+ \w+\n+Kuala Lumpur\n/); await shot(p, tag(theme, w) + '-list');
    await del.click(); assert.match(await p.innerText('.cm-box'), /Delete Fixture event 2\?\s+It leaves Suna now and nobody is told\s+Keep it\s+Delete/); await shot(p, tag(theme, w) + '-ask');
    await p.click('.cm-box [data-no]'); assert.deepEqual(await calls(p), []);
    await p.evaluate(() => { window.__evHold = 'paid'; }); await del.click(); await p.click('.cm-box [data-yes]'); await p.waitForFunction(() => !document.querySelector('.cm-box [data-yes]')); assert.match(await p.innerText('.cm-box'), /^Delete Fixture event 2\?\s+Someone has a ticket or an order\s+Cancel it so they are told and refunded\s+Keep it$/); await shot(p, tag(theme, w) + '-paid');
    await p.click('.cm-box [data-no]'); await p.evaluate(() => { window.__evHold = ''; }); await del.click(); await p.click('.cm-box [data-yes]'); await p.waitForSelector('.cm-box', { state: 'detached' }); assert.ok(!(await names(p)).includes(n)); assert.match(await toast(p), /^Deleted\s*Undo$/); await shot(p, tag(theme, w) + '-deleted');
    await p.click('#pl-toast button'); await p.waitForFunction((n) => [...document.querySelectorAll('#ev-list .evrow strong')].some((e) => e.textContent === n), n); assert.match(await toast(p), /^It’s back$/);
    await del.click(); await p.click('.cm-box [data-yes]'); await p.waitForSelector('.cm-box', { state: 'detached' }); await p.click('#ev-filter-deleted'); await p.waitForSelector('.ev-gone'); assert.deepEqual(await names(p), [n]); assert.match(await p.innerText('.ev-gone'), /Deleted Today .* by aina/); await shot(p, tag(theme, w) + '-deleted-list');
    assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1), 'sideways scroll'); assert.ok(await p.$$eval('.ev-gone button', (b) => b.every((x) => x.getBoundingClientRect().height >= 44)));
    await p.click('.ev-gone button'); await p.waitForFunction(() => !document.querySelector('.ev-gone')); assert.equal(await p.innerText('#ev-list-note'), 'Nothing deleted in the last 30 days.');
    await p.click('#ev-filter-all'); await p.waitForFunction((n) => [...document.querySelectorAll('#ev-list .evrow strong')].some((e) => e.textContent === n), n); await ctx.close();
  });
  await t('the event page has Delete for a saved event, not a new one', async () => {
    const { ctx, p } = await open('light', 1440); await p.locator('.evline', { hasText: 'Fixture event 2' }).first().locator('.ev-edit').first().click(); await p.waitForSelector('#ed-del'); await p.locator('#ed-del').scrollIntoViewIfNeeded(); await shot(p, '1440-light-page');
    await p.click('#ed-del'); await p.click('.cm-box [data-yes]'); await p.waitForSelector('#ev-list-screen:not([hidden])'); assert.ok(!(await names(p)).includes('Fixture event 2')); await p.click('#ev-add'); await p.waitForSelector('#ed-title'); assert.equal(await p.$('#ed-del'), null); await ctx.close();
  });
  await t('a failed load of the Deleted list says so', async () => { const { ctx, p } = await open('light', 390); await p.evaluate(() => { const r = db.rpc.bind(db); db.rpc = (n, a) => (n === 'panel_events_deleted' ? Promise.resolve({ error: { message: 'x' } }) : r(n, a)); }); await p.click('#ev-filter-deleted'); await p.waitForFunction(() => /Couldn’t load these/.test(document.getElementById('ev-list-note').textContent)); await ctx.close(); });
  await t('Delete and the Deleted list show on live too, not only with the fake data', () => { const h = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8'); assert.doesNotMatch(h, /EV_DEL\b/); assert.doesNotMatch(h, /'ev-filter-deleted'\)\.hidden = true/); });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n✗ ' + bad + ' failed' : '\n✓ all passed'); process.exit(bad ? 1 : 0);
