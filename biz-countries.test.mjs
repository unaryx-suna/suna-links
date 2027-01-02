// P-028 Countries on Business (Brian 2 Jan 18:03, Figma Web 4788:1098). Server: claude/sql/panel-0201-countries.sql.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('biz-countries');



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
  const txt = async (p, s = '#bz-main') => (await p.innerText(s)).replace(/\s+/g, ' ').trim(), calls = (p) => p.evaluate(() => window.__bc || []), at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const go = async (th, w, path = '/panel/business', wait = '#bc-list .bc-r') => { const x = await panel(th, w, path); await x.p.waitForSelector(wait); return x; };
  for (const [th, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(th + ' ' + w + ': the list and a country', async () => {
    const { ctx, p } = await go(th, w); assert.match(await txt(p, '#bc-sec'), /^Countries .*Accounts Active Malaysia 98 124 Singapore 21 38 Australia 14 22 Indonesia 9 11 Thailand 6 8 3 more countries 8 1 Not known 2 Total 158 204$/); assert.doesNotMatch(await txt(p), /Spent/); assert.ok(await wide(p));
    const low = async () => w > 480 ? [] : p.$$eval('#bz-main :is(button, input, select, .bc-d)', (x) => x.filter((e) => e.offsetHeight < 44).map((e) => e.outerHTML.slice(0, 90))); assert.deepEqual(await low(), []); await p.evaluate(() => document.getElementById('bc-sec').scrollIntoView()); await shot(p, 'list-' + th + '-' + w);
    await p.click('[data-bc="MY"]'); await p.waitForSelector('.bc-bars'); assert.equal(await at(p), '/panel/business/my'); assert.match(await txt(p), /^Back Malaysia .*Accounts 98 New accounts 14 Active each month 38 Aug 46 Sep 61 Oct 83 Nov 118 Dec 124 Jan What people did Places saved 310 Check-ins 86 Going to an event 27 Cities Kuala Lumpur 52 Petaling Jaya 17 George Town 11 Johor <b>Bahru<\/b> 8 Ipoh 3 3 more cities 6 Not known 1$/);
    assert.ok(await wide(p)); assert.deepEqual(await low(), []); assert.ok(await p.$eval('.bc-hd h2', (h) => { const r = document.createRange(); r.selectNodeContents(h); return r.getClientRects().length === 1; }), 'the name stays on one line'); await shot(p, 'country-' + th + '-' + w); await ctx.close(); });
  await t('search: by name, without accents; no total; nothing found; Dates and typing keep what was typed', async () => {
    const { ctx, p } = await go('light', 1440); await p.fill('#bc-q', 'mal'); assert.match(await txt(p, '#bc-list'), /^Accounts Active Malaysia 98 124 Maldives 2 1 Mali 1$/); assert.equal(await p.evaluate(() => document.activeElement.id), 'bc-q'); await shot(p, 'search-light-1440'); await p.fill('#bc-q', 'cote'); assert.match(await txt(p, '#bc-list'), /C.te d.Ivoire 5$/); await p.fill('#bc-q', 'zz'); assert.equal(await txt(p, '#bc-list'), 'No country with that name.');
    await p.fill('#bc-q', 'mal'); await p.selectOption('[data-bc-dates]', 'last'); await p.waitForFunction(() => /Malaysia\s+97/.test(document.querySelector('#bc-list').innerText)); assert.equal(await p.inputValue('#bc-q'), 'mal'); await ctx.close(); });
  await t('more countries opens the whole list in place', async () => { const { ctx, p } = await go('light', 1440); await p.click('[data-bc-all]'); assert.match(await txt(p, '#bc-list'), /Mali 1 Not known 2 Total/); assert.equal(await p.$('[data-bc-all]'), null); await ctx.close(); });
  await t('Dates: whole months in Malaysia, the same on the list and the country; no line about December', async () => {
    const { ctx, p } = await go('dark', 1440); const s = await p.evaluate(() => ['month', 'last', 'six', 'all'].map((k) => [bcSpan(k, Date.parse('2026-12-31T16:30:00Z')), bcSpan(k, Date.parse('2026-12-31T15:30:00Z'))])); assert.deepEqual(s[0], [{ p_from: '2027-01-01', p_to: '2027-02-01' }, { p_from: '2026-12-01', p_to: '2027-01-01' }]); assert.deepEqual(s[1][0], { p_from: '2026-12-01', p_to: '2027-01-01' }); assert.deepEqual(s[2][0], { p_from: '2026-08-01', p_to: '2027-02-01' }); assert.deepEqual(s[3][0], { p_from: '2025-01-01', p_to: '2027-02-01' });
    await p.selectOption('[data-bc-dates]', 'all'); await p.waitForFunction(() => window.__bc[window.__bc.length - 1][1].p_from === '2025-01-01'); await p.waitForTimeout(200); assert.doesNotMatch(await txt(p), /is counted from/); await p.click('[data-bc="MY"]'); await p.waitForSelector('.bc-bars'); assert.equal(await p.inputValue('[data-bc-dates]'), 'all'); assert.equal((await calls(p)).pop()[1].p_from, '2025-01-01');
    await p.selectOption('[data-bc-dates]', 'last'); await p.waitForFunction(() => /New accounts\s+3/.test(document.querySelector('#bz-main').innerText)); assert.doesNotMatch(await txt(p), /Going to an event/); await ctx.close(); });
  await t('Back, the browser’s Back, the menu and the address', async () => {
    const { ctx, p } = await go('light', 1440, '/panel/business/my', '.bc-bars'); await p.click('[data-bc-back]'); await p.waitForSelector('#bc-list .bc-r'); assert.equal(await at(p), '/panel/business'); await p.goBack(); await p.waitForSelector('.bc-bars'); assert.equal(await at(p), '/panel/business/my'); await p.goForward(); await p.waitForSelector('#bc-list .bc-r'); await p.click('[data-bc="SG"]'); await p.waitForSelector('.bc-bars'); assert.match(await txt(p), /Active each month 30 Dec 38 Jan Cities/); await p.click('[data-bc-back]'); await p.waitForSelector('#bc-list .bc-r'); await p.click('[data-bc="AU"]'); await p.waitForFunction(() => /No accounts in these dates/.test(document.querySelector('#bz-main').innerText));
    await p.evaluate(() => switchTab('biz')); await p.waitForSelector('#bc-list .bc-r'); assert.equal(await at(p), '/panel/business'); assert.match(await txt(p), /^Cash /); await ctx.close(); });
  await t('without the server part nothing of it shows; another fault says so and can be tried again', async () => {
    const { ctx, p } = await go('light', 1440); await p.evaluate(() => { window.__bcFail = { code: 'PGRST202', message: 'x' }; bzLoad(); }); await p.waitForFunction(() => document.querySelector('#bc-sec') && /^Cash/.test(document.querySelector('#bz-main').innerText.trim())); await p.waitForTimeout(300); assert.equal(await txt(p, '#bc-sec'), ''); assert.match(await txt(p), /Goals .*Payroll and dues/);
    await p.evaluate(() => { window.__bcFail = { code: 'XX000', message: 'x' }; bcLoad(); }); await p.waitForSelector('#bc-list [data-bc-again]'); await p.evaluate(() => { window.__bcFail = null; }); await p.click('[data-bc-again]'); await p.waitForSelector('#bc-list .bc-r'); await ctx.close(); });
  await t('no errors on the page', async () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
