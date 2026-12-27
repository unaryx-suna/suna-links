// P-006: our own calendar and time tiles, which every form uses. Tried on the Explore Malaysia form (App notice went on 27 Dec).
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p006');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const L = new Function(html.split('/* P006-LOGIC-START */')[1].split('/* P006-LOGIC-END */')[0] + '; return { wnTime, dtpDay, dtpHour, dtpHours, dtpMonth, dtpStep };')();
const now = Date.parse('2026-12-23T07:00:00Z');
await t('a moment in words', () => { assert.equal(L.wnTime('2026-12-20T08:10:00Z'), 'Sun 20 Dec at 4:10 PM'); assert.equal(L.wnTime('2026-12-01T01:00:00Z'), 'Tue 1 Dec at 9 AM'); });
await t('our picker: days, half hours, months from Monday, leap years', () => {
  assert.equal(L.dtpDay('2027-01-23', now), 'Sat 23 Jan'); assert.equal(L.dtpDay('2028-02-29', now), 'Tue 29 Feb 2028'); assert.equal(L.dtpHour('09:00'), '9 AM'); assert.equal(L.dtpHour('22:30'), '10:30 PM'); assert.equal(L.dtpHour('00:00'), '12 AM'); assert.equal(L.dtpHour('12:00'), '12 PM');
  assert.equal(L.dtpHours('').length, 48); assert.equal(L.dtpHours('18:22').length, 49); const m = L.dtpMonth('2027-01'); assert.equal(m.indexOf('2027-01-01'), 4, '1 Jan 2027 is a Friday'); assert.equal(m.length, 35); assert.equal(L.dtpMonth('2028-02').filter(Boolean).length, 29); assert.equal(L.dtpStep('2026-12', 1), '2027-01'); assert.equal(L.dtpStep('2027-01', -1), '2026-12');
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1600); return { ctx, p }; };
  const shot = async (p, n) => { if (SHOTS) { await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png' }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);

  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(theme + ' ' + w + ': a day and a time; no end before the start; keys and taps shut it; text 14 px or more', async () => {
    const { ctx, p } = await panel(theme, w, '/panel/campaigns/new/explore'), tag = theme + '-' + w;
    const nx = L.dtpStep(new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 7), 1), D23 = nx + '-23', words = L.dtpDay(D23); assert.equal(await p.locator('#cm-main input[type^="date"]').count(), 0, 'never the browser’s own box'); assert.equal(await p.innerText('#cm-starts'), 'Pick a start'); assert.equal(await p.innerText('#cm-ends'), 'Pick an end');
    await p.locator('#cm-starts [data-dtp="d"]').click(); await p.locator('#cm-starts [data-dtp-mon="1"]').click(); assert.ok(await wide(p)); await p.locator('#cm-starts [data-dtp-day="' + D23 + '"]').click(); assert.equal((await p.innerText('#cm-starts')).replace(/\s+/g, ' '), words + ' 9 AM');
    await p.locator('#cm-ends [data-dtp="d"]').click(); assert.equal(await p.locator('#cm-ends [data-dtp-day="' + nx + '-22"]').isDisabled(), true, 'no end before the start'); await p.locator('#cm-ends [data-dtp-day="' + nx + '-23"]').click(); await p.locator('#cm-ends [data-dtp="t"]').click(); await p.locator('#cm-ends [data-dtp-hm="22:30"]').click(); assert.match(await p.innerText('#cm-ends'), /10:30 PM/);
    await p.locator('#cm-ends [data-dtp="t"]').click(); await p.waitForTimeout(200); assert.ok(await p.$eval('.dtp-t', (e) => { const b = e.querySelectorAll('button'), a = b[0].getBoundingClientRect(), c = b[1].getBoundingClientRect(), on = e.querySelector('[aria-selected="true"]').getBoundingClientRect(), box = e.getBoundingClientRect(); const n = getComputedStyle(e).gridTemplateColumns.split(' ').length, e5 = b[n].getBoundingClientRect(); return n === (box.width < 340 ? 3 : 4) && c.top === a.top && c.left > a.right && e5.left === a.left && e5.top > a.bottom && a.height >= 44 && on.top >= box.top && on.bottom <= box.bottom; }), 'four times a row, three where the form is narrow (Ops - Design 27 Dec), the picked one in view'); await shot(p, 'time-' + tag); await p.keyboard.press('Escape'); assert.equal(await p.locator('.dtp-pop').count(), 0); assert.equal(await p.locator('#cm-town').isVisible(), true, 'Escape shuts the list, not the form');
    await p.locator('#cm-starts [data-dtp="d"]').click(); await p.waitForTimeout(200); const tiny = await p.$$eval('.dtp *', (e) => e.filter((x) => x.offsetParent && x.textContent.trim() && parseFloat(getComputedStyle(x).fontSize) < 14).length); assert.equal(tiny, 0); await shot(p, 'calendar-' + tag); await p.locator('#cm-town').click(); assert.equal(await p.locator('.dtp-pop').count(), 0, 'a tap elsewhere shuts it'); await ctx.close();
  });
  await t('a date that may be empty can be taken off', async () => { const { ctx, p } = await panel('light', 1440, '/panel/campaigns/new/banner'); assert.equal(await p.innerText('#cm-ends'), 'No end date'); const nx = L.dtpStep(new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 7), 1); await p.locator('#cm-ends [data-dtp="d"]').click(); await p.locator('#cm-ends [data-dtp-mon="1"]').click(); await p.locator('#cm-ends [data-dtp-day="' + nx + '-20"]').click(); assert.notEqual(await p.innerText('#cm-ends'), 'No end date'); await p.locator('#cm-ends [data-dtp="d"]').click(); await p.locator('#cm-ends [data-dtp-no]').click(); assert.equal(await p.innerText('#cm-ends'), 'No end date'); await ctx.close(); });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n✗ ' + bad + ' failed\n' : '\n✓ p006 checks pass\n');
process.exit(bad ? 1 : 0);
