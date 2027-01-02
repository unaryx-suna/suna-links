// P-071 (drawing approved by Brian 2 Jan 22:13): 'Serves only', Vegetarian or Vegan, in a place's form. Server: claude/sql/panel-0201-serves-only.sql.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('serves-only');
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
  const KW = 'f1f1f1f1-0000-4000-8000-000000002501', CM = 'f1f1f1f1-0000-4000-8000-000000002502', PL = '/panel/places/p-' + KW, ML = '/panel/places/p-' + CM, txt = async (p, s) => (await p.innerText(s)).replace(/\s+/g, ' ').trim(), sets = (p) => rpc(p, 'panel_inside_set'), w8 = (p, n = 700) => p.waitForTimeout(n);
  const both = [['light', 1440], ['dark', 390]], see = async (p, n) => { await p.evaluate(() => document.querySelector('#in-pl').scrollIntoView({ block: 'center' })); await shot(p, n); };
  const open = async (th, w, q = '&diet=1') => { const x = await panel(th, w, PL, q); await x.p.waitForSelector('#dt-pl [data-dt]'); return x; }, seeD = async (p, n) => { await p.evaluate(() => document.querySelector('#dt-pl').scrollIntoView({ block: 'center' })); await shot(p, n); }, press = async (p) => { await p.evaluate(() => pzSave()); await w8(p, 900); }, got = (p) => rpc(p, 'panel_place_diet_set');
  for (const [th, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t('one or none, with where it says so, ' + th + ' ' + w, async () => { const { ctx, p } = await open(th, w); assert.equal(await txt(p, '#dt-pl'), 'Serves only Vegetarian Vegan'); await p.click('[data-dt="vegetarian"]'); await p.click('[data-dt="vegan"]'); assert.equal(await p.locator('#dt-pl [aria-pressed="true"]').count(), 1); assert.match(await txt(p, '#dt-pl'), /Where it says so$/); await press(p); assert.match(await txt(p, '#dt-pl'), /Add where it says so\./); assert.equal((await got(p)).length, 0);
    await p.fill('#dt-r', ' https://aina.test '); assert.doesNotMatch(await txt(p, '#dt-pl'), /Add where/); for (const b of await p.locator('#dt-pl button, #dt-pl input').all()) assert.ok((await b.boundingBox()).height >= (w < 600 ? 44 : 40)); assert.ok(await wide(p)); await seeD(p, 'picked-' + th + '-' + w); await press(p); assert.deepEqual(await got(p), [{ p_id: KW, p_diet: 'vegan', p_ref: 'https://aina.test' }]); assert.equal((await rpc(p, 'panel_place_update')).length, 0);
    await p.waitForSelector('[data-dt="vegan"][aria-pressed="true"]'); await p.click('[data-dt="vegan"]'); assert.equal(await p.locator('#dt-r').count(), 0); await press(p); assert.deepEqual((await got(p)).pop(), { p_id: KW, p_diet: null, p_ref: null }); await ctx.close(); });
  await t('an old tag without a source: other changes save without asking for one', async () => { const { ctx, p } = await open('light', 1440, '&diet=veg'); assert.equal(await p.getAttribute('[data-dt="vegetarian"]', 'aria-pressed'), 'true'); await p.fill('#pz-about', 'x'); await press(p); assert.equal((await rpc(p, 'panel_place_update')).length, 1); assert.equal((await got(p)).length, 0); await ctx.close(); });
  await t('it didn’t save: says so', async () => { const { ctx, p } = await open('light', 1440); await p.evaluate(() => { window.__dtBad = 1; }); await p.click('[data-dt="vegan"]'); await p.fill('#dt-r', 'The owner'); await press(p); assert.equal(await txt(p, '#pl-toast'), 'Saved, but not what it serves. Try again.'); await ctx.close(); });
  await t('only for places with food or drink: it follows the kind', async () => { const { ctx, p } = await open('light', 1440); await p.evaluate(() => { categories = ['Market & Bazaar', 'Museum', 'Culinary Spot']; pzPage(); }); await p.selectOption('#pz-kind', 'Museum'); await w8(p, 100); assert.equal(await p.innerHTML('#dt-pl'), ''); await p.selectOption('#pz-kind', 'Culinary Spot'); await w8(p, 100); assert.equal(await p.locator('#dt-pl [data-dt]').count(), 2); await ctx.close(); });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
