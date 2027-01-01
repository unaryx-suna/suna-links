// Panel v284 (Dex 28 Dec 22:32): a pin its owner moved more than 200 m shows on Home by itself.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('owner-pins');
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
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const id = (n) => 'f1f1f1f1-0000-4000-8000-' + String(n).padStart(12, '0'), n = (p, f) => p.evaluate((f) => window.__rpc.filter((x) => x[0] === f).length, f);
  for (const [th, w] of [['light', 1440], ['dark', 390], ['light', 390]]) await t(th + ' ' + w + ': it shows on Home, counts, and Open is its place', async () => {
    const { ctx, p } = await panel(th, w, '/panel', '&opin=1'); await p.waitForSelector('#hm-pins'); assert.equal((await rows(p, '#hm-pins')).join('|').replace(/ \d+ [A-Z]\w\w(?: \d{4})?(?= )/, ''), 'Kasturi Walk The owner 640 m Open'.replace(' Open', '') + ' Open'); assert.ok(await wide(p)); await shot(p, 'home-pin-' + th + '-' + w, true);
    const c = Number(await p.innerText('#wait-count')); await p.evaluate(() => { hmPins = []; hmDraw(); }); assert.equal(Number(await p.innerText('#wait-count')), c - 1); assert.equal(await p.locator('#hm-pins').count(), 0); await p.evaluate(() => hmPinLoad()); await p.waitForSelector('#hm-pins');
    await p.click('#hm-pins [data-hm^="pin:"]'); await p.waitForFunction(() => location.pathname.endsWith('/places/p-' + 'f1f1f1f1-0000-4000-8000-000000002501')); await p.waitForFunction(() => /Kasturi Walk/.test(document.querySelector('#pz-main').innerText)); assert.ok(await n(p, 'panel_places_home') >= 1, 'Need you is read again'); await ctx.close(); });
  await t('none: no group, and it comes by itself', async () => { const { ctx, p } = await panel('light', 1440, '/panel'); assert.equal(await p.locator('#hm-pins').count(), 0); await p.evaluate(() => { const r = db.rpc; db.rpc = (a, b) => (a === 'panel_owner_pins' ? Promise.resolve({ data: [{ id: 'x', place: 'Ricebar Test', far: '300 m', at: new Date().toISOString() }] }) : r(a, b)); hmAt = 0; hmLook(0); }); await p.waitForSelector('#hm-pins'); await ctx.close(); });
  await t('no page errors', async () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed'); process.exit(bad ? 1 : 0);
