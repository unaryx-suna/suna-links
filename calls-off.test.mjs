// Panel v293 (Brian 29 Dec 17:16): 'Call and set up' is off the Panel. Nothing shows it, nothing asks for it, an old link is safe.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('calls-off');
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
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#cm-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#cm-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });

  const none = (s) => assert.doesNotMatch(s, /Call and set up|Late calls|Add a call/i);
  await t('nothing left in the page', () => { const s = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8'); none(s); assert.doesNotMatch(s, /panel_setup_call|\bsc(Late|Load|Rows|Click|Draw|Page|Form|Act)\b/); });
  for (const [th, w] of [['light', 1440], ['dark', 390]]) await t('Home and Places, ' + th + ' ' + w, async () => {
    let { ctx, p } = await panel(th, w, '/panel', '&biz=1'); await p.waitForSelector('#hm-newplaces, #hm-pclaims'); none(await p.innerText('body')); assert.ok(await wide(p)); await shot(p, 'home-' + th + '-' + w, true); await ctx.close();
    ({ ctx, p } = await panel(th, w, '/panel/places', '&biz=1')); await p.waitForSelector('#pz-more'); none(await p.innerText('body')); assert.ok(await p.$$eval('#pz-more .pl-p', (x) => x.length) > 0); assert.ok(await wide(p)); await shot(p, 'places-' + th + '-' + w, true); await ctx.close(); });
  await t('the Places number is the rows that need you', async () => { const { ctx, p } = await panel('light', 1440, '/panel/places', '&biz=1'); await p.waitForSelector('#pz-more'); assert.equal(await p.evaluate(() => pzNeed), await p.evaluate(() => ((pzHome && pzHome.need) || []).length + pcRows.length + hcRows.length + pzBiz.requests.length + pzLate().length)); await ctx.close(); });
  for (const path of ['calls', 'call-f1f1f1f1-0000-4000-8000-000000004812']) await t('an old link, /' + path.slice(0, 5) + ', opens Places', async () => { const { ctx, p } = await panel('light', 1440, '/panel/places/' + path); await p.waitForSelector('#pz-more'); none(await p.innerText('body')); await ctx.close(); });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
