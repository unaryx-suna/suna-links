// Feedback on Home says how many people stopped each kind of email (Brian 27 Dec 01:03, Figma 4293:1128). Counts only, no names.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('stopped-emails');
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
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(theme + ' ' + w + ': both kinds, above the list', async () => {
    const { ctx, p } = await panel(theme, w, '/panel', '&p010=1&unsub=1&stopped=12,5'); await go(p);
    assert.match(await text(p, '#hm-page'), /^Back Feedback Stopped these emails Events near you 12 people News from Suna 5 people .*Not near me/); assert.equal(await p.locator('.hm-stop button, .hm-stop a').count(), 0); assert.ok(await wide(p));
    if (SHOTS) await p.screenshot({ path: SHOTS + '/stopped-' + theme + '-' + w + '.png', fullPage: true }); await ctx.close();
  });
  await t('one kind only, and one person', async () => { const { ctx, p } = await panel('light', 390, '/panel', '&p010=1&stopped=1,0'); await go(p); assert.match(await text(p, '.hm-stop'), /^Stopped these emails Events near you 1 person$/); if (SHOTS) await p.screenshot({ path: SHOTS + '/stopped-one-light-390.png', fullPage: true }); await ctx.close(); });
  for (const q of ['&stopped=0,0', '']) await t('nobody stopped' + (q ? '' : ', or the server read isn’t live yet') + ': no block', async () => { const { ctx, p } = await panel('light', 1440, '/panel', '&p010=1' + q); await go(p); assert.equal(await p.locator('.hm-stop').count(), 0); assert.match(await text(p, '#hm-page'), /Dark map please/); await ctx.close(); });
  await t('people stopped but nobody wrote: Feedback can still be opened', async () => { const { ctx, p } = await panel('dark', 390, '/panel', '&p010=1&nofb=1&stopped=3,1200'); await go(p); assert.match(await text(p, '#hm-page'), /3 people News from Suna 1,200 people Nothing to read\./); await ctx.close(); });
  assert.deepEqual(errs, []); await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
