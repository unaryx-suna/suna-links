// P-073 (Dex 2 Jan 21:53): Add on a team event waits, says why it can't, and Remove takes somebody off; the other presses that failed without a word. Server: claude/sql/panel-0201-team-events.sql.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('team-event-add');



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
  const go = async (th, w) => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: th }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), th); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') });
    await p.goto(root + '/field?fixture=1'); await p.waitForTimeout(1200); await p.evaluate(() => { window.__rpc = []; window.__say = {}; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); const s = window.__say[n]; return s ? new Promise((ok) => setTimeout(() => ok(s), s.wait || 0)) : r(n, a); }; tmWeekMon = tmMonday(tmDay(Date.now())); switchTab('shifts'); });
    await p.waitForTimeout(1200); await p.evaluate(() => teOpen(teEvents.find((e) => /Christmas Lights/.test(e.name)).id)); return { ctx, p }; };
  const say = (p, o) => p.evaluate((x) => { window.__say = x; }, o), calls = (p, n) => p.evaluate((x) => window.__rpc.filter((r) => r[0] === x).map((r) => r[1]), n), txt = async (p, s) => (await p.innerText(s)).replace(/\s+/g, ' ').trim(), toast = (p) => p.waitForFunction(() => { const x = document.getElementById('pl-toast'); return x && !x.hidden && x.innerText; }).then((h) => h.jsonValue());
  for (const [th, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(th + ' ' + w + ': Add waits, then Joined and Remove; Remove takes them off', async () => {
    const { ctx, p } = await go(th, w); assert.match(await txt(p, '#te-going'), /Aina Add .*Mei Joined Remove/); await shot(p, 'going-' + th + '-' + w); await say(p, { staff_event_join: { data: { ok: true }, wait: 500 } });
    const a = p.locator('#te-going .av-r', { hasText: 'Aina' }).first(); await a.locator('button').click(); assert.match(await txt(p, '#te-going'), /Aina Adding…/); assert.equal(await p.$$eval('.te-b', (b) => b.every((x) => x.disabled)), true); await p.evaluate(() => document.querySelector('#te-going [data-te-add]')?.click());
    await p.waitForFunction(() => /Aina\s*Joined/.test(document.querySelector('#te-going').innerText)); assert.equal((await calls(p, 'staff_event_join')).length, 1, 'one press, one call'); assert.equal(await p.isVisible('#te-need'), false); assert.ok(await p.evaluate(() => document.activeElement.dataset.teOff));
    await p.waitForTimeout(600); await a.locator('[data-te-off]').click(); await p.waitForFunction(() => /Aina\s*Add/.test(document.querySelector('#te-going').innerText)); const l = (await calls(p, 'staff_event_leave'))[0], j = (await calls(p, 'staff_event_join'))[0]; assert.deepEqual(l, j); assert.equal(await p.isVisible('#te-need'), true);
    assert.deepEqual(await p.$$eval('#te-going button', (b) => b.filter((x) => x.offsetHeight < 44).length), 0); assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1)); await ctx.close(); });
  await t('it says why it can’t, and the button is back', async () => {
    const { ctx, p } = await go('light', 1440), b = p.locator('[data-te-add]').first();
    for (const [r, w] of [[{ data: { ok: false, reason: 'event' } }, 'This event was cancelled or deleted.'], [{ data: { ok: false, reason: 'staff' } }, 'They aren’t on the team any more.'], [{ error: { message: 'x' } }, 'Didn’t save. Try again.']]) { await say(p, { staff_event_join: r }); await b.click(); await p.waitForFunction((x) => { const m = document.getElementById('te-msg'); return !m.hidden && m.textContent === x; }, w); assert.equal(await b.textContent(), 'Add'); assert.equal(await b.isEnabled(), true); }
    await shot(p, 'why-light-1440'); await say(p, { staff_event_leave: { error: {} } }); await p.locator('[data-te-off]').first().click(); await p.waitForFunction(() => !document.getElementById('te-msg').hidden); assert.match(await txt(p, '#te-going'), /Mei Joined Remove/);
    await p.click('#te-x'); await p.evaluate(() => teOpen(teEvents.find((e) => /Christmas Lights/.test(e.name)).id)); assert.equal(await p.isVisible('#te-msg'), false, 'gone when it opens again'); await ctx.close(); });
  await t('a double press adds once and never takes them off again', async () => { const { ctx, p } = await go('light', 1440);
    await p.evaluate(() => { const box = document.getElementById('te-going'); new MutationObserver(() => { const r = box.querySelector('[data-te-off]:not([aria-label="Remove Mei"])'); if (r && !window.__hit) { window.__hit = 1; r.click(); } }).observe(box, { childList: true, subtree: true }); });   // the second press, the moment 'Remove' is there
    await p.locator('[data-te-add]').first().click(); await p.waitForFunction(() => window.__hit); await p.waitForTimeout(400); assert.equal((await calls(p, 'staff_event_leave')).length, 0); assert.match(await txt(p, '#te-going'), /Aina Joined/); await ctx.close(); });
  await t('closed while it saves: the page still says when it didn’t', async () => { const { ctx, p } = await go('dark', 1440); await say(p, { staff_event_join: { error: {}, wait: 400 } }); await p.locator('[data-te-add]').first().click(); await p.click('#te-x'); assert.match(await toast(p), /Didn’t save\. Try again\./); await ctx.close(); });
  await t('the other presses say it too', async () => {
    const { ctx, p } = await go('light', 1440); await p.click('#te-x'); await say(p, { earn_member_detail: { error: {} } }); await p.evaluate(() => { erMember('00000000-0000-4000-8000-000000000001'); }); assert.match(await toast(p), /Couldn’t open them\. Try again\./); await ctx.close();
    const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8'); for (const [name, re] of [['the Panel’s and the person’s extra time', /(tp|x)\.disabled = false; return;/], ['the payroll tick', /staff_payroll_confirm'[^\n]{0,90}=> null\); tpDetailsDraw/], ['Agree', /avRender\(\); \} return; \}/], ['the poster switch', /apply\(!on\); return false;/], ['the poster’s Undo', /if \(r\.error\) apply\(on\); \}/], ['the code’s download', /catch \(e\) \{ \/\* offline \*\/ \} d\.disabled/]]) assert.doesNotMatch(html, re, name); });
  await t('no errors on the page', async () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
