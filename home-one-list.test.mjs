// P-065 (Brian 31 Dec): Home said '2' beside Priorities and 'Nothing needs you.' under it. One list (HM_KINDS) makes the number, the tiles and the sections.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('home-one-list');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel/campaigns', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => { if (location.protocol !== 'data:') localStorage.setItem('suna-panel-theme', x); }, theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#cm-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#cm-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const txt = async (p, s) => (await p.innerText(s)).replace(/\s+/g, ' ').trim();
  const see = (p) => p.evaluate(() => ({ n: Number(document.querySelector('#wait-count').textContent), tiles: [...document.querySelectorAll('#hm-pr .hm-tile')].map((x) => [x.dataset.hmTo, Number(x.querySelector('b').textContent)]), secs: [...document.querySelectorAll('#hm-pr .hm-sec')].map((x) => x.id), none: /Nothing needs you/.test(document.querySelector('#hm-pr').innerText) }));
  await t('as it is: the number is the tiles together, and every tile has its section', async () => { const { ctx, p } = await panel('light', 1440, '/panel', '&hlab=hidden&halal=1'); const s = await see(p); assert.ok(s.tiles.length > 4); assert.deepEqual(s.tiles.map((x) => x[0]), s.secs); assert.equal(s.n, s.tiles.filter((x) => x[0] !== 'hm-rest').reduce((a, x) => a + x[1], 0)); assert.ok(s.secs.includes('hm-halal')); await ctx.close(); });
  await t('each kind by itself, and a new one: the number, its tile and its section', async () => { const { ctx, p } = await panel('light', 1440, '/panel', '&hlab=hidden'); await p.evaluate(() => { HM_KINDS.push({ id: 'zz', name: 'A new kind', n: () => 0, all: () => '', body: () => 'x' }); window.__k = HM_KINDS.map((k) => k.id); }); const ids = await p.evaluate(() => window.__k); assert.equal(ids.length, 13);
    for (const id of ids) { await p.evaluate((i) => { for (const k of HM_KINDS) k.n = () => (k.id === i ? 2 : 0); hmDraw(); }, id); const s = await see(p); assert.deepEqual([s.n, s.tiles, s.secs, s.none], [id === 'rest' ? 0 : 2, [['hm-' + id, 2]], ['hm-' + id], false], id); }
    await p.evaluate(() => { for (const k of HM_KINDS) k.n = () => 0; hmDraw(); }); const s = await see(p); assert.deepEqual([s.n, s.tiles.length, s.none], [0, 0, true]); await ctx.close(); });
  for (const [th, w] of [['light', 1440], ['dark', 390]]) await t('what Brian saw: only halal labels, ' + th + ' ' + w, async () => { for (const [st, n] of [['hidden', 1], ['ends', 1], ['none', 0]]) { const { ctx, p } = await panel(th, w, '/panel', '&hlab=' + st); await p.waitForFunction(() => hlTodo); await p.evaluate(() => { for (const k of HM_KINDS) if (k.id !== 'halal') k.n = () => 0; hmDraw(); pnSide(); }); const s = await see(p); assert.equal(s.n, n, st); assert.equal(s.none, !n, st); assert.equal(s.tiles.length, n); if (n) assert.match(await txt(p, '#hm-pr'), /^1 Halal labels Halal labels 1 /); assert.ok(await wide(p)); await shot(p, 'only-' + st + '-' + th + '-' + w); await ctx.close(); } });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
