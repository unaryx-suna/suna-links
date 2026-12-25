// People and reported posts still show once suspended people are hidden from others (I-904): the Panel reads them through its own call.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p049');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel/campaigns', q = '', hidden = null) => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.addInitScript((h) => { if (h) window.__hidden = h; }, hidden); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#cm-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#cm-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('#hm-pr :is(button, a), #pz-main :is(button, a, input, select)')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.height + (e.matches('.sc-sw') ? 18 : 0) < 44 ? (e.innerText || e.id) + ' ' + Math.round(r.height) : null; }).filter(Boolean));
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const P = '/panel/places', pz = async (p) => (await p.innerText('#pz-main')).replace(/\s+/g, ' ').trim(), find = async (p, q) => { await p.fill('#pz-q', q); await p.click('#pz-find [type="submit"]'); await p.waitForTimeout(700); }, r1 = (p, n) => p.locator('#pz-main .hm-r', { hasText: n }).first(), calls = (p, n) => p.evaluate((n) => (window.__pz || []).filter((x) => x[0] === n).map((x) => x[1]), n), opn = async (p, n) => { await r1(p, n).locator('[data-pz-go]').last().click(); await p.waitForTimeout(800); }, toast = async (p) => { await p.getByText('Undo', { exact: true }).last().click(); await p.waitForTimeout(700); };
  const id = (n) => 'f1f1f1f1-0000-4000-8000-00000000' + n, txt = async (p, s) => (await p.innerText(s)).replace(/\s+/g, ' ').trim(), last = (p, n) => p.evaluate((n) => (window.__rpc.filter((x) => x[0] === n).pop() || [])[1], n), fine = async (p, w, g, s) => { assert.equal(await wide(p), true, 'sideways'); assert.deepEqual(await p.evaluate(low, s || '#pz-main'), []); if (w < 600) assert.deepEqual(await small(p), []); await shot(p, g, 1); };
  const HID = [{ id: id(2311), username: 'lina.hidden', is_creator: true, creator_since: '2026-12-01T00:00:00Z', is_banned: true, created_at: '2026-11-01T00:00:00Z' }, { id: id(2399), username: 'tess.hidden', is_tester: true, created_at: '2026-11-01T00:00:00Z' }];
  const asked = (p, n) => p.evaluate((n) => (window.__pp || []).filter((x) => x[0] === n).map((x) => x[1]), n);
  await t('a hidden person is still found: names, testers, creators, search', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/home', '', HID);
    assert.ok((await asked(p, 'panel_people')).some((x) => x.p_what === 'testers')); assert.equal(await p.evaluate((i) => pnTesters.ids.has(i), id(2399)), true, 'a hidden tester counts as a tester');
    assert.equal(await p.evaluate(async (i) => { await erHandles([i]); return erWho(i, 'x'); }, id(2311)), '@lina.hidden');
    assert.equal(await p.evaluate(async () => { await loadCreators(); return crCurrent.some((x) => x.username === 'lina.hidden'); }), true);
    assert.equal(await p.evaluate(async () => (await fdSearch('lina.hid')).some((x) => x.t === '@lina.hidden')), true); assert.equal(await p.evaluate(async () => (await fdSearch('tess.hid')).some((x) => x.t === '@tess.hidden')), false, 'a tester stays out of search'); await ctx.close();
  });
  await t('before its SQL runs, everything reads as it did', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/home', '&nopp=1');
    assert.ok((await asked(p, 'panel_people')).length, 'asked first'); assert.equal(await p.evaluate(async () => { await loadCreators(); return crCurrent.some((x) => x.username === 'fixture-creator'); }), true);
    assert.equal(await p.evaluate(async (i) => { await erHandles([i]); return erWho(i, 'x'); }, id('0800')), '@fixture-creator'); assert.equal(await p.evaluate(async () => (await fdSearch('fixture-cre')).some((x) => x.t === '@fixture-creator')), true); await ctx.close();
  });
  for (const th of ['light', 'dark']) for (const w of [1440, 390]) await t(th + ' ' + w + ': a reported post by a hidden person shows, and its words can be read', async () => {
    const { ctx, p } = await panel(th, w, '/panel/inbox', '&p010=1', HID); await p.click('#hm-reports .hm-r [data-hm]'); await p.waitForTimeout(700);
    assert.equal((await asked(p, 'panel_reported_posts')).pop().p_ids.length, 1); assert.match(await p.innerText('#wt-detail'), /@lina\.eats[\s\S]*Best kopi in town/); assert.deepEqual(await p.evaluate(low, '#wt-detail .wt-rep'), []); await shot(p, 'reported-' + th + '-' + w); await ctx.close();
  });
  await t('no page errors', async () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
