// P-029 (Brian 24 Dec 14:4x: 'I can't find users on admin panel based on username'; frames approved 15:03): Users is above Team; newest first with a count, search, tags,
// one user's page at its own address, Make or Remove Creator with Undo, and no button for what the server can't do yet (panel-2412-users.sql, panel-2412-users-list.sql).
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p029');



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
  const txt = async (p, s = '#us-main') => (await p.innerText(s)).replace(/\s+/g, ' ').trim(), names = (p) => p.$$eval('#us-main .us-who b', (x) => x.map((e) => e.textContent)), at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const small = (p) => p.$$eval('#us-main button, #us-main input', (x) => x.filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.innerText || e.id));
  for (const [theme, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(w + '-' + theme + ': someone who paused their account says Paused, on the list and their page', async () => {
    const { ctx, p } = await panel(theme, w, '/panel/users', '&paused=1'); await p.waitForSelector('#us-main .hm-r'); const r = p.locator('#us-main .hm-r', { hasText: 'mei.weekends' }); assert.deepEqual(await r.locator('.hm-tag').allTextContents(), ['Paused', 'Scan and Earn']); assert.ok(await wide(p)); await shot(p, 'paused-list-' + theme + '-' + w);
    await r.locator('[data-us]').click(); await p.waitForSelector('.us-dl'); assert.match(await txt(p, '.us-tags'), /^Paused\b/); await shot(p, 'paused-page-' + theme + '-' + w); await ctx.close(); });
  for (const [theme, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(w + '-' + theme + ': the list, a search, one user, Creator with Undo', async () => {
    const n = w + '-' + theme, { ctx, p } = await panel(theme, w, '/panel/users'); await p.waitForSelector('#us-main .hm-r'); assert.equal(await at(p), '/panel/users');
    assert.equal((await names(p)).length, 50); assert.equal((await names(p))[0], '@aina.travels'); assert.equal(await p.innerText('#us-n'), '60 users'); assert.ok(await wide(p)); assert.deepEqual(await small(p), []); await shot(p, n + '-list');
    const line = await p.$$eval('#us-main .hm-r', (r) => r.slice(0, 7).map((x) => [...x.querySelectorAll('.hm-tag')].map((e) => e.textContent).join('|'))); assert.deepEqual(line, ['Creator|Scan and Earn', 'Scan and Earn', '', 'Asked to delete', 'Tester', 'Suspended', 'Pro']);
    const xs = await p.$$eval('#us-main .hm-r [data-us]', (b) => [...new Set(b.map((e) => Math.round(e.getBoundingClientRect().right)))]); assert.equal(xs.length, 1, 'Open lines up on every row: ' + xs);
    assert.doesNotMatch(await txt(p), /Suspend\b|Add a user|example\.test/); await p.click('[data-us-more]'); await p.waitForFunction(() => document.querySelectorAll('#us-main .hm-r').length === 60); assert.equal(await p.$('[data-us-more]'), null);
    await p.fill('#us-q', '@AI'); await p.click('#us-find button'); await p.waitForFunction(() => /found/.test((document.getElementById('us-n') || {}).textContent)); assert.equal(await p.innerText('#us-n'), '1 found'); await shot(p, n + '-search');
    await p.click('#us-main [data-us]'); await p.waitForSelector('.us-dl'); assert.match(await at(p), /^\/panel\/users\/[0-9a-f-]{36}$/); const one = await txt(p);
    assert.match(one, /^Back A? ?@aina\.travels Aina Yusof Creator Scan and Earn Remove Creator Edit Suspend Delete Details Email aina\.travels@example\.test Home Kuala Lumpur, Malaysia Joined \w{3} \d+ \w+ \d{4} Last active .+ Phone iPhone Activity 42 Saves 18 Places visited 6 Posts 2 Events going Scan and Earn Member Joined .+ Open the member Business Kedai Kopi Aina Open the business$/); assert.ok(await wide(p)); assert.deepEqual(await small(p), []); await shot(p, n + '-one');
    await p.click('[data-us-cr]'); await p.waitForFunction(() => /Make Creator/.test(document.querySelector('[data-us-cr]').textContent)); assert.match(await txt(p, '#pl-toast'), /^No longer a Creator Undo$/); await p.click('#pl-toast button'); await p.waitForFunction(() => /Remove Creator/.test(document.querySelector('[data-us-cr]').textContent));
    await p.reload(); await p.waitForSelector('.us-dl'); assert.match(await txt(p), /@aina\.travels/); await p.click('[data-us-back]'); await p.waitForSelector('#us-main .hm-r'); assert.equal(await at(p), '/panel/users'); await ctx.close();
  });
  await t('nothing found, one letter, a failed load, an unknown user, and empty sections left out', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/users'); await p.waitForSelector('#us-main .hm-r'); const go = async (q, re) => { await p.fill('#us-q', q); await p.press('#us-q', 'Enter'); await p.waitForFunction((r) => new RegExp(r).test(document.getElementById('us-main').innerText), re); };
    await go('zzzz', 'Nobody matches that'); await go('a', 'Type at least 2 letters'); await p.evaluate(() => { window.__usFail = 1; }); await go('mei', 'Couldn’t load'); await p.evaluate(() => { window.__usFail = 0; }); await p.click('[data-us-again]'); await p.waitForSelector('#us-main .hm-r'); await p.click('#us-main [data-us]'); await p.waitForSelector('.us-dl'); assert.doesNotMatch(await txt(p), /Business|Posts|Places visited|\b0\b/); assert.ok(await p.$('img.us-av.big'));
    await p.goto(root + '/panel/users/00000000-0000-4000-8000-00000000dead?fixture=1'); await p.waitForFunction(() => /couldn’t find that user/.test((document.getElementById('us-main') || {}).innerText || '')); await ctx.close();
  });
  await t('Open the member and Open the business go there; the menu has Users above Team; Back in the browser works', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/users'); await p.waitForSelector('#us-main .hm-r'); const side = await p.$$eval('#dk-side .dk-nav', (x) => x.map((e) => e.firstChild.textContent)); assert.equal(side.indexOf('Users') + 1, side.indexOf('Team'));
    await p.click('#us-main [data-us]'); await p.waitForSelector('.us-dl'); await p.goBack(); await p.waitForSelector('#us-main .hm-r'); await p.click('#us-main [data-us]'); await p.waitForSelector('.us-dl'); await p.click('[data-us-earn]'); await p.waitForFunction(() => location.pathname === '/panel/earn/members');
    await p.goBack(); await p.waitForSelector('.us-dl'); await p.click('[data-us-biz]'); await p.waitForFunction(() => location.pathname === '/panel/events/organisers'); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n✗ ' + bad + ' failed' : '\n✓ all passed'); process.exit(bad ? 1 : 0);
