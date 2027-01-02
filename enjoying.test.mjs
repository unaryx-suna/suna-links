// P-067: Feedback shows the answers to Pipi's 'Are you enjoying Suna?' (Brian 2 Jan), and marks a note written after 'Not really'. Counts only, no names.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('enjoying');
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
  const text = (p, s) => p.innerText(s).then((x) => x.replace(/\s+/g, ' ')), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const go = async (p) => { await p.evaluate(() => switchTab('inbox')); await p.waitForTimeout(700); await p.click('#hm-fb [data-hm]'); await p.waitForTimeout(300); };
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(theme + ' ' + w + ': both times, above the emails and the notes', async () => {
    const { ctx, p } = await panel(theme, w, '/panel', '&p010=1&pipi=1&stopped=12,5&joy=12,5,3,1040,200,60'); await go(p);
    assert.match(await text(p, '#hm-page'), /^Back Feedback Are you enjoying Suna\? Last 30 days Before Loving it 12 60% 1,040 80% It’s okay 5 25% 200 15% Not really 3 15% 60 5% Stopped these emails/); assert.equal(await p.locator('.hm-joy button, .hm-joy a').count(), 0); assert.ok(await wide(p));
    if (SHOTS) await p.screenshot({ path: SHOTS + '/enjoying-' + theme + '-' + w + '.png', fullPage: true }); await ctx.close();
  });
  await t('only the last 30 days: one column, and nobody is an empty cell', async () => { const { ctx, p } = await panel('light', 390, '/panel', '&p010=1&joy=1,0,0,0,0,0'); await go(p); assert.equal((await text(p, '.hm-joy')).trim(), 'Are you enjoying Suna? Last 30 days Loving it 1 100% It’s okay Not really'); if (SHOTS) await p.screenshot({ path: SHOTS + '/enjoying-one-light-390.png', fullPage: true }); await ctx.close(); });
  await t('nobody in the last 30 days: only Before', async () => { const { ctx, p } = await panel('light', 390, '/panel', '&p010=1&joy=0,0,0,2,1,0'); await go(p); assert.match(await text(p, '.hm-joy'), /^Are you enjoying Suna\? Before Loving it 2 67% It’s okay 1 33% Not really *$/); await ctx.close(); });
  for (const q of ['&joy=0,0,0,0,0,0', '']) await t('nobody answered' + (q ? '' : ', or the server read isn’t live yet') + ': no block', async () => { const { ctx, p } = await panel('light', 1440, '/panel', '&p010=1' + q); await go(p); assert.equal(await p.locator('.hm-joy').count(), 0); assert.match(await text(p, '#hm-page'), /Dark map please/); await ctx.close(); });
  await t('answers but no notes: Feedback can still be opened', async () => { const { ctx, p } = await panel('dark', 390, '/panel', '&p010=1&nofb=1&joy=3,0,0,0,0,0'); await go(p); assert.match(await text(p, '#hm-page'), /Loving it 3 100%.*Nothing to read\./); await ctx.close(); });
  for (const [theme, w] of [['light', 1440], ['dark', 390]]) await t(theme + ' ' + w + ': a note after Not really says Asked by Pipi, the others don’t', async () => {
    const { ctx, p } = await panel(theme, w, '/panel', '&p010=1&pipi=1'); await go(p);
    assert.equal(await p.locator('#hm-page .hm-r', { hasText: 'Asked by Pipi' }).count(), 1); const row = p.locator('#hm-page .hm-r', { hasText: 'the same cafes' }); assert.match(await row.innerText(), /Asked by Pipi/);
    await row.locator('.hm-b').first().click(); await p.waitForTimeout(300); assert.match(await text(p, '#hm-page'), /Asked by Pipi @mei\.w I keep seeing the same cafes\. Kind Idea/); assert.ok(await wide(p));
    if (SHOTS) await p.screenshot({ path: SHOTS + '/note-' + theme + '-' + w + '.png', fullPage: true }); await ctx.close();
  });
  assert.deepEqual(errs, []); await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
