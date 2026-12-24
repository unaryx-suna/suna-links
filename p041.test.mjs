// P-041 (frame 4171:1128, Brian 24 Dec 23:00): reopen an account an admin closed. Server: panel-2412-user-reopen.sql and panel-user-delete's reopen. Off on live with Delete.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p041');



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
  const calls = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => !n || x[0] === n), n), AINA = 'aina.travels', openEd = async (p, n) => { await p.locator('#us-main .hm-r', { hasText: n }).first().locator('[data-us-ed]').click(); await p.waitForSelector('.us-ed'); await p.waitForTimeout(400); };
  const tall = (p) => p.$$eval('#us-main :is(button:not(.sc-sw), input, select)', (x) => x.filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.innerText || e.id));
  const closed = async (th, w, o = {}) => { const x = await panel(th, w, '/panel/users'), p = x.p; await p.waitForSelector('#us-main .hm-r'); await p.evaluate((o) => { Object.assign(window.__users.find((u) => u.username === 'rizal.goes'), { ours: true }); if (o.late) { const f = db.rpc.bind(db); db.rpc = (n, a) => (n === 'panel_user_detail' ? f(n, a).then((r) => { r.data.leaving = new Date(Date.now() - 31 * 864e5).toISOString(); return r; }) : f(n, a)); } window.__re = []; window.__ok = false; const g = window.fetch; window.fetch = (u, i) => (/panel-user-delete/.test(u) ? (window.__re.push(JSON.parse(i.body)), window.__ok && Object.assign(window.__users.find((z) => z.username === 'rizal.goes'), { ours: false, leaving: false }), Promise.resolve({ ok: window.__ok })) : g(u, i)); usRows = null; usList(); }, o); await p.waitForTimeout(500); await p.locator('#us-main .hm-r', { hasText: 'rizal.goes' }).first().locator('[data-us]').click(); await p.waitForSelector('.us-dl'); return x; };
  for (const [th, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(`the closed page and its question, ${th} ${w}`, async () => {
    const { ctx, p } = await closed(th, w); assert.match(await txt(p), /Closed by an admin Reopen account Details Name Rizal Hakim/); assert.ok(await wide(p)); assert.deepEqual(await tall(p), []); assert.equal(await p.locator('#us-main .us-top button').count(), 2); await shot(p, w + '-' + th + '-closed');
    await p.click('[data-us-open]'); await p.waitForSelector('.cm-box'); assert.match(await txt(p, '.cm-box'), /^Reopen this account\? They can sign in again Everything they had comes back They are emailed Keep closed Reopen account$/); assert.ok(await p.locator('.cm-box [data-yes]').evaluate((b) => b.classList.contains('go') && !b.classList.contains('no'))); await shot(p, w + '-' + th + '-question'); await ctx.close();
  });
  await t('Keep closed sends nothing; a failed answer says so and stays; a good one brings the ordinary page back', async () => {
    const { ctx, p } = await closed('light', 1440); await p.click('[data-us-open]'); await p.click('.cm-box [data-no]'); assert.deepEqual(await p.evaluate(() => window.__re), []);
    await p.click('[data-us-open]'); await p.click('.cm-box [data-yes]'); await p.waitForTimeout(400); assert.match(await txt(p, '.cm-box'), /Didn’t reopen\. Try again\./);
    await p.evaluate(() => { window.__ok = true; }); await p.click('.cm-box [data-yes]'); await p.waitForTimeout(900); const s = await p.evaluate(() => window.__re); assert.equal(s.length, 2); assert.equal(s[1].reopen, true); assert.match(await txt(p), /Edit/); assert.doesNotMatch(await txt(p), /Closed|Reopen/); assert.match(await txt(p, '#pl-toast'), /Account reopened/); await ctx.close();
  });
  await t('after the 30 days there is no button', async () => { const { ctx, p } = await closed('light', 1440, { late: true }); assert.match(await txt(p), /Closed by an admin/); assert.equal(await p.locator('[data-us-open]').count(), 0); await ctx.close(); });
  await t('someone who asked themselves has no Reopen, and a closed account’s edit address goes to its page', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/users'); await p.waitForSelector('#us-main .hm-r'); await p.locator('#us-main .hm-r', { hasText: 'rizal.goes' }).first().locator('[data-us]').click(); await p.waitForSelector('.us-dl'); assert.match(await txt(p), /Asked to delete/); assert.equal(await p.locator('[data-us-open]').count(), 0); await ctx.close();
    const y = await closed('light', 1440); await y.p.evaluate(() => usGo(usCur.id, '', true)); await y.p.waitForTimeout(700); assert.doesNotMatch(await at(y.p), /edit/); assert.match(await txt(y.p), /Reopen account/); await y.ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
