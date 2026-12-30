// Home shows the two email alerts Web's W-605b writes (Dex 30 Dec 16:31), under Emails: the title, and Done on the row; nothing opens.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('home-email-alerts');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel', q = '&p010=1') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const text = (p, s) => p.innerText(s).then((x) => x.replace(/\s+/g, ' '));
  const wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const tile = (p) => p.locator('#hm-rest .hm-mini', { hasText: 'Emails' });
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(theme + ' ' + w + ': both show with their title, nothing opens, Done saves', async () => {
    const { ctx, p } = await panel(theme, w, '/panel', '&p010=1&mails=1'), tag = theme + '-' + w; assert.match((await tile(p).innerText()).replace(/\s+/g, ' '), /2 Emails/);
    if (SHOTS) await p.screenshot({ path: SHOTS + '/emails-home-' + tag + '.png', fullPage: true }); await tile(p).locator('button').click(); await p.waitForTimeout(300);
    const list = await text(p, '#hm-page'); assert.match(list, /1 h ago/); assert.match(list, /2 h ago/); for (const s of ['70 of today\'s 100 emails are used', '100 a day at most', 'An email was refused today', 'Somebody didn’t get theirs']) assert.ok(list.includes(s), s + ' in ' + list); assert.doesNotMatch(list, /undefined|null|_|429|Open/); assert.equal(await p.locator('#hm-page [data-hm^="alert:"]').count(), 0); assert.ok(await wide(p)); if (SHOTS) await p.screenshot({ path: SHOTS + '/emails-list-' + tag + '.png', fullPage: true });
    await p.locator('#hm-page .hm-r', { hasText: '70 of' }).locator('[data-hm^="read:"]').click(); await p.waitForTimeout(500); assert.equal(await p.locator('#hm-page .hm-r').count(), 1, 'the list stays while it has one more'); await p.locator('#hm-page [data-hm^="read:"]').click(); await p.waitForTimeout(700);
    assert.ok(await p.evaluate(() => ibRows.filter((x) => /^email_/.test(x.kind)).every((x) => x.read_at))); assert.equal(await p.evaluate(() => hmView), null, 'back on Home'); assert.equal(await tile(p).count(), 0); await ctx.close(); });
  await t('Done that doesn’t save: said, and it stays', async () => { const { ctx, p } = await panel('light', 1440, '/panel', '&p010=1&mails=1'); await tile(p).locator('button').click(); await p.waitForTimeout(300); await p.evaluate(() => { const o = orCall; orCall = (b) => (b.action === 'inbox_read' ? Promise.reject(new Error('x')) : o(b)); }); await p.locator('#hm-page [data-hm^="read:"]').first().click(); await p.waitForTimeout(400); assert.match(await p.innerText('body'), /Didn’t save. Try again./); assert.equal(await p.locator('#hm-page .hm-r').count(), 2); await ctx.close(); });
  await t('no alert, no Emails', async () => { const { ctx, p } = await panel('light', 1440); assert.equal(await tile(p).count(), 0); await ctx.close(); });
  assert.deepEqual(errs, []); await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
