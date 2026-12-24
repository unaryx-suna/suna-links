// P-042: dark has no purple, on every Panel page and the staff pages (Ops - Design 24 Dec 11:20, Dex 24 Dec 11:15). Light keeps its purple.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p042');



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
  const txt = async (p, s = '#us-main') => (await p.innerText(s)).replace(/\s+/g, ' ').trim(), names = (p) => p.$$eval('#us-main .us-who b', (x) => x.map((e) => e.textContent)), at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const scan = (p) => p.evaluate(() => { const out = []; const hue = (c) => { const m = c.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/); if (!m) return null; const [r, g, b] = [m[1], m[2], m[3]].map(Number), a = m[4] === undefined ? 1 : +m[4]; const x = Math.max(r, g, b), n = Math.min(r, g, b); if (a < .08 || x < 60 || x - n < 24) return null; let h = x === r ? ((g - b) / (x - n)) % 6 : x === g ? (b - r) / (x - n) + 2 : (r - g) / (x - n) + 4; h = (h * 60 + 360) % 360; return h >= 235 && h <= 300 ? '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('') : null; };
    for (const e of document.querySelectorAll('body *')) { if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; const s = getComputedStyle(e); if (s.visibility === 'hidden' || +s.opacity === 0) continue; const hit = []; const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); let c;
      if (own && (c = hue(s.color))) hit.push('text ' + c); if (c = hue(s.backgroundColor)) hit.push('bg ' + c); for (const m of s.backgroundImage.matchAll(/rgba?\([^)]*\)/g)) if (c = hue(m[0])) hit.push('img ' + c); if (parseFloat(s.borderTopWidth) && (c = hue(s.borderTopColor))) hit.push('border ' + c); if (e instanceof SVGElement) { if (c = hue(s.stroke)) hit.push('stroke ' + c); if (c = hue(s.fill)) hit.push('fill ' + c); }
      if (hit.length) out.push((e.id ? '#' + e.id : '') + '.' + String(e.getAttribute('class') || e.tagName).trim().split(/\s+/).join('.') + ' [' + (e.innerText || '').replace(/\s+/g, ' ').slice(0, 24) + '] ' + [...new Set(hit)].join(', ')); } return out; });

  for (const w of [1440, 390]) for (const who of ['admin', 'staff']) await t(`no purple in dark, ${who} ${w}`, async () => {
    const { ctx, p } = await panel('dark', w, who === 'staff' ? '/field' : '/panel/campaigns', who === 'staff' ? '&as=staff' : ''), hits = [];
    const pages = who === 'staff' ? await p.$$eval('#sm-tabs button', (x) => x.map((b) => b.dataset.sm)) : await p.evaluate(() => PN_PAGES.flatMap((x) => x[3].map((y) => y[0])));
    assert.ok(pages.length >= 4); for (const k of pages) { if (who === 'staff') await p.click('#sm-tabs button[data-sm="' + k + '"]'); else await p.evaluate((k) => switchTab(k), k); await p.waitForTimeout(600); for (const h of await scan(p)) hits.push(k + ' ' + h); if (who === 'staff' || /^(suna|orgs|creators|orders|payments|pmenu|review|team|shifts|leads|photos|expenses)$/.test(k)) await shot(p, 'dark-' + who + '-' + k + '-' + w); }
    assert.deepEqual(hits, []); await ctx.close(); });
  await t('no colour in the stylesheet is purple in dark: every one is a token', () => {
    const css = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8').split('</style>')[0].replace(/\/\*[\s\S]*?\*\//g, ''), left = [];
    for (const l of css.split('\n')) { if (/^\s*(html\.pnl \{|@media \(prefers-color-scheme: light\))/.test(l)) continue;
      for (const m of l.replace(/([^{}]*)\{([^{}]*)\}/g, (x, s) => (s.split(',').every((y) => /html\.pnl|html\.pna\.pnl/.test(y)) ? '' : x)).matchAll(/#([0-9a-f]{6})\b|rgba?\((\d+), ?(\d+), ?(\d+)/gi)) { const [r, g, b] = m[1] ? [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16)) : [+m[2], +m[3], +m[4]], x = Math.max(r, g, b), n = Math.min(r, g, b); if (x < 60 || x - n < 24) continue; const h = ((x === r ? ((g - b) / (x - n)) % 6 : x === g ? (b - r) / (x - n) + 2 : (r - g) / (x - n) + 4) * 60 + 360) % 360; if (h >= 235 && h <= 300) left.push(m[0] + ' ' + l.trim().slice(0, 60)); } }
    assert.deepEqual(left.filter((x) => !/^#45415E \.cm-dev|^#5A44C8 html\.staff|^#3B3363/.test(x)), []); });   // .cm-web is a picture of the website
  await t('on a phone the tags are tags: Late is 22 high, Waiting for review stays on one line', async () => { const { ctx, p } = await panel('dark', 390); await p.evaluate(() => switchTab('orders')); await p.waitForTimeout(700); assert.equal(await p.locator('.or2 .chip').first().evaluate((e) => Math.round(e.getBoundingClientRect().height)), 22); await p.evaluate(() => switchTab('photos')); await p.waitForTimeout(700); const [a, b] = await p.locator('.ph-h .tag').first().evaluate((e) => [e.scrollWidth <= e.clientWidth, e.getBoundingClientRect().height < 30]); assert.ok(a && b); await ctx.close(); });
  await t('light keeps its purple: the picked chip, the pill of a person waiting', async () => { const { ctx, p } = await panel('light', 1440); const v = await p.evaluate(() => ['--pur', '--lil', '--sel', '--pur2'].map((k) => getComputedStyle(document.documentElement).getPropertyValue(k).trim())); assert.deepEqual(v, ['#5A44C8', '#C9BFFF', '#5A44C8', '#6E4BD8']); await ctx.close(); });
  await t('on the week, another place and a Suna event still look different in dark', async () => { const { ctx, p } = await panel('dark', 1440); await p.evaluate(() => switchTab('shifts')); await p.waitForTimeout(700); const [a, b] = await p.evaluate(() => ['k-place', 'k-event'].map((k) => getComputedStyle(document.querySelector('.sh-key .' + k)).backgroundColor)); assert.notEqual(a, b); await ctx.close(); });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
