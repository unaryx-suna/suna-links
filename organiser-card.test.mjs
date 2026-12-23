// The organiser card (OPS-459, W-510's second part; Dex 23 Dec 23:48): business, contact person, email and WhatsApp on a pending event and on
// the organiser's page. Server: claude/sql/panel-2412-organiser-card.sql.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('organiser-card');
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
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('.oc')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('.oc .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('.oc button, .oc a, .oc input')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.height < 44 ? (e.innerText || e.id) + ' ' + Math.round(r.height) : null; }).filter(Boolean));
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };

  const card = async (p) => (await p.innerText('.oc')).replace(/\s+/g, ' ').trim(), openEv = async (p, n) => { await p.locator('#hm-events .hm-n', { hasText: n }).first().click(); await p.waitForTimeout(900); };
  const fine = async (p, w) => { assert.ok(await wide(p)); assert.deepEqual(await p.evaluate(low, '.oc'), []); if (w === 390) assert.equal(await p.$$eval('.oc .hm-b', (e) => e.filter((x) => x.offsetParent && x.getBoundingClientRect().height < 44).length), 0); assert.deepEqual(await p.$$eval('.oc *', (e) => e.filter((x) => x.offsetParent && x.textContent.trim() && parseFloat(getComputedStyle(x).fontSize) < 14).map((x) => x.textContent.slice(0, 20))), []); assert.doesNotMatch(await card(p), /·|undefined|null/); };
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(theme + ' ' + w + ': a pending event and the organiser\'s page show who is behind it', async () => {
    const { ctx, p } = await panel(theme, w), tag = theme + '-' + w; await openEv(p, 'Saturday Market'); assert.equal(await card(p), 'Business Kopi Kaki Collective Contact person Mei Tan Email events@example.test WhatsApp +60123456789 Instagram @kopikaki Website example.test Events on Suna 3 Email WhatsApp Instagram Website'); await fine(p, w);
    assert.deepEqual(await p.$$eval('.oc .hm-b', (e) => e.map((x) => x.getAttribute('href'))), ['mailto:events@example.test', 'https://wa.me/60123456789', 'https://instagram.com/kopikaki', 'https://www.example.test/']); await shot(p, 'pending-event-' + tag, 1);
    await p.evaluate(() => switchTab('orgs')); await p.waitForTimeout(900); await p.locator('#og-table tr[data-og-id]').first().click(); await p.waitForTimeout(700); assert.match(await p.innerText('#og-detail .oc'), /Mei Tan/); assert.deepEqual(await p.$$eval('#og-detail .og-sec, #og-table th', (e) => e.filter((x) => getComputedStyle(x).textTransform === 'uppercase').length), 0); assert.doesNotMatch(await p.innerText('#og-detail'), /‹/); await fine(p, w); await shot(p, 'organiser-page-' + tag, 1); await ctx.close();
  });
  await t('only what is known shows; a typed email says Not confirmed; a failed read keeps the name', async () => {
    const { ctx, p } = await panel('light', 1440); await openEv(p, 'Batik for Beginners'); assert.equal(await card(p), 'Business Batik for All Email typed@example.test Not confirmed Email'); await shot(p, 'not-confirmed-light-1440', 1);
    assert.equal(await p.evaluate(() => ocHTML({ business: '<b>x</b>', website: 'javascript:alert(1)', instagram: 'https://instagram.com/a.b/?x', events: 0 }).includes('javascript')), false); assert.match(await p.evaluate(() => ocHTML({ business: '<b>x</b>', instagram: 'https://instagram.com/a.b/?x' })), /&lt;b&gt;x[\s\S]*instagram\.com\/a\.b"/); assert.equal(await p.evaluate(() => ocHTML(null)), ''); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
