// Ops - Design 2 Jan 18:03: in the Event images list an event with no image shows its first letter, purple on lavender by day, white on forest at night.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('event-letter');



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
  for (const [theme, bg, ink] of [['light', 'rgb(236, 233, 250)', 'rgb(90, 68, 200)'], ['dark', 'rgb(46, 91, 59)', 'rgb(255, 255, 255)']]) for (const w of [1440, 390]) await t(theme + ' ' + w, async () => {
    const { ctx, p } = await panel(theme, w, '/panel/events/photos'); await p.waitForSelector('.evrow'); await p.evaluate(() => { evRows[0].name = '“école” night'; evRows[0].image_url = null; evRows[0].image_urls = null; evRows[1].name = '雪 market'; window.__i = evImg; }); await p.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'All' && b.offsetWidth).click()); await p.waitForTimeout(400);
    const L = await p.$$eval('.evrow', (x) => x.map((r) => ({ n: r.querySelector('strong').textContent, t: r.querySelector('.evthumb').textContent, img: !!r.querySelector('.evthumb img'), bg: getComputedStyle(r.querySelector('.evthumb')).backgroundColor, ink: getComputedStyle(r.querySelector('.evthumb')).color }))), no = L.filter((r) => !r.img);
    assert.ok(no.length, 'none without an image'); for (const r of no) { assert.equal(r.t, [...r.n].find((c) => /[\p{L}\p{N}]/u.test(c)).toUpperCase()); assert.equal(r.bg, bg); assert.equal(r.ink, ink); } for (const r of L.filter((x) => x.img)) assert.equal(r.t, ''); await shot(p, 'list-' + theme + '-' + w); await ctx.close(); });
  await t('no errors on the page', async () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
