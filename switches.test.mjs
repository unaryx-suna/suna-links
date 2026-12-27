// Ops - Design 27 Dec 14:12: by day every switch that's off is grey #D3D2CD with a white knob, and one that's on is purple.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.stack || e.message).split('\n').slice(0, 9).join('\n       ')); } };
console.log('switches');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p.startsWith('/panel')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const open = async (theme, w, path, q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1500); await p.evaluate(() => { window.__rpc2 = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc2.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n) => { if (SHOTS) { await p.waitForTimeout(200); await p.screenshot({ path: SHOTS + '/' + n + '.png' }); } };
  const KINDS = { 'sc-sw': '<button class="sc-sw" role="switch" aria-checked="ON"></button>', switch: '<button class="switch" role="switch" aria-checked="ON"></button>', 'og-sw': '<button class="og-sw" role="switch" aria-checked="ON"><i></i></button>', 'sn-sw': '<label class="sn-sw"><input type="checkbox" role="switch" CHK></label>', 'ib-test': '<label class="ib-test"><input type="checkbox" role="switch" CHK></label>', tog: '<button class="ed-tg" aria-pressed="ON"><i class="tog"></i></button>' };
  const look = (p) => p.evaluate((K) => { const out = {}; for (const pane of ['pane-users', 'pane-earn', 'pane-spots', 'pane-wait', '']) for (const k in K) for (const on of [true, false]) {
    const w = document.createElement('div'); w.innerHTML = K[k].replace('ON', on).replace('CHK', on ? 'checked' : ''); (pane && document.getElementById(pane) || document.getElementById('app')).appendChild(w);
    const el = w.querySelector('input, i.tog') || w.querySelector('button'); el.style.transition = 'none'; const knob = k === 'og-sw' ? getComputedStyle(el.querySelector('i')) : getComputedStyle(el, '::after'); out[pane + ' ' + k + ' ' + (on ? 'on' : 'off')] = getComputedStyle(el).backgroundColor + ' ' + knob.backgroundColor; w.remove(); } return out; }, KINDS);
  await t('by day: off is grey with a white knob, on is purple, every kind on every page', async () => { const { ctx, p } = await open('light', 1440, '/field', ''); try { const r = await look(p); for (const k in r) assert.equal(r[k], (k.endsWith('off') ? 'rgb(211, 210, 205)' : 'rgb(90, 68, 200)') + ' rgb(255, 255, 255)', k); assert.equal(Object.keys(r).length, 60); } finally { await ctx.close(); } });
  await t('by night the track and the knob never match', async () => { const { ctx, p } = await open('dark', 1440, '/field', ''); try { const r = await look(p); for (const k in r) { const [a, b] = r[k].split(/ (?=rgb)/); assert.notEqual(a, b, k); } } finally { await ctx.close(); } });
  for (const [theme, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(theme + ' ' + w + ': Poster shows children, off then on', async () => { const { ctx, p } = await open(theme, w, '/field', '&evmid=1#event=f1f1f1f1-0000-4000-8000-000000000590'); try {
    await p.waitForSelector('#wt-detail .sc-sw', { state: 'visible' }); await p.locator('#wt-detail .sc-sw').scrollIntoViewIfNeeded(); await p.waitForTimeout(250); await shot(p, 'shows-children-off-' + theme + '-' + w); await p.evaluate(() => document.querySelector('#wt-detail .sc-sw').setAttribute('aria-checked', 'true')); await p.waitForTimeout(250); await shot(p, 'shows-children-on-' + theme + '-' + w);
  } finally { await ctx.close(); } });
  await t('Show test data, by day', async () => { const { ctx, p } = await open('light', 390, '/field', ''); try { await p.evaluate(() => { const m = $('menu-test'); m.hidden = false; (document.getElementById('app')).prepend(m); $('pn-test').checked = true; }); await p.locator('#pn-test').scrollIntoViewIfNeeded(); await p.waitForTimeout(250); await shot(p, 'test-data-on-light-390'); } finally { await ctx.close(); } });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n✗ ' + bad + ' failed\n' : '\n✓ switches checks pass\n');
process.exit(bad ? 1 : 0);
