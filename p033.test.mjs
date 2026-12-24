// P-033 and R4-2 (Dex 24 Dec 15:49): 'Ours' credits Suna, never the signed-in admin's username; the 'Where Google puts the pin' map is the Panel's own, never OpenStreetMap's.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p033');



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
  await t('Ours is credited to Suna', async () => { const { ctx, p } = await panel('light', 1440, '/panel/places'); assert.deepEqual(await p.evaluate(() => pzCred({ who: 'us', name: '', link: '' }, 'Kopi')), { cover_source: 'user', cover_source_ref: null, photographer_name: 'Suna' }); await ctx.close(); });
  await t('the pin map in Add a place asks OpenStreetMap for nothing', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/places/add'), asked = []; p.on('request', (r) => asked.push(r.url()));
    await p.evaluate(() => { switchTab('capture'); amRender({ title: 'Kopi', tone: 'ok', facts: [], pin: { lat: 3.1466, lng: 101.6958 } }, {}); }); assert.equal(await p.locator('#am-out .ammap').count(), 1); assert.equal(await p.getAttribute('#am-out .ammap', 'data-wt-map'), '3.14660,101.69580,1'); assert.equal(await p.getAttribute('#am-out .ammap', 'aria-label'), 'Where Google puts the pin'); await p.waitForTimeout(1500);
    assert.deepEqual(asked.filter((u) => /openstreetmap/.test(u)), []); assert.equal(await p.locator('#am-out iframe').count(), 0); assert.doesNotMatch(readFileSync(new URL('./public/field.html', import.meta.url), 'utf8'), /openstreetmap\.org/); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n✗ ' + bad + ' failed' : '\n✓ all passed'); process.exit(bad ? 1 : 0);
