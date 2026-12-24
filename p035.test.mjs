// P-035 (Brian 24 Dec 16:4x: 'the UI needs to show that it's been deleted'; frame 4148:1128): a deleted place says Deleted, never Hidden, leaves every list and search,
// and is kept in Deleted with Put it back. Server read: claude/sql/panel-2412-places-deleted.sql.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p035');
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
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('#hm-pr :is(button, a), #pz-main :is(button, a, input, select)')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.height + (e.matches('.sc-sw') ? 18 : 0) < 44 ? (e.innerText || e.id) + ' ' + Math.round(r.height) : null; }).filter(Boolean));
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const P = '/panel/places', pz = async (p) => (await p.innerText('#pz-main')).replace(/\s+/g, ' ').trim(), find = async (p, q) => { await p.fill('#pz-q', q); await p.click('#pz-find [type="submit"]'); await p.waitForTimeout(700); }, r1 = (p, n) => p.locator('#pz-main .hm-r', { hasText: n }).first(), calls = (p, n) => p.evaluate((n) => (window.__pz || []).filter((x) => x[0] === n).map((x) => x[1]), n), opn = async (p, n) => { await r1(p, n).locator('[data-pz-go]').last().click(); await p.waitForTimeout(800); }, toast = async (p) => { await p.getByText('Undo', { exact: true }).last().click(); await p.waitForTimeout(700); };
  const id = (n) => 'f1f1f1f1-0000-4000-8000-00000000' + n, txt = async (p, s) => (await p.innerText(s)).replace(/\s+/g, ' ').trim(), last = (p, n) => p.evaluate((n) => (window.__rpc.filter((x) => x[0] === n).pop() || [])[1], n), fine = async (p, w, g, s) => { assert.equal(await wide(p), true, 'sideways'); assert.deepEqual(await p.evaluate(low, s || '#pz-main'), []); if (w < 600) assert.deepEqual(await small(p), []); await shot(p, g, 1); };
  for (const [th, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(th + ' ' + w + ': Delete, the Deleted list with Undo, the place’s page, Put it back', async () => {
    const g = '-' + th + '-' + w, { ctx, p } = await panel(th, w, P + '/p-' + id(2507), '&biz=1'); await p.waitForSelector('[data-pz-del]'); await p.click('[data-pz-del]'); assert.match(await txt(p, '.cm-box'), /^Delete Kopi Lorong\? It leaves Suna now You can put it back from Deleted Keep it Delete$/); await p.waitForTimeout(200); assert.deepEqual(await p.evaluate(low, '.cm-box'), []); await shot(p, 'delete' + g); await p.click('.cm-box [data-yes]'); await p.waitForSelector('#pz-lr .hm-r');
    assert.equal(await at(p), P + '/deleted'); assert.match(await txt(p, '#pz-main'), /^Back Deleted Kopi Lorong Kuala Lumpur Deleted \w+ \d+ \w+ By an admin Open Put it back$/); assert.match(await txt(p, '#pl-toast'), /^Deleted Undo$/); await fine(p, w, 'deleted' + g);
    await p.locator('#pz-lr .hm-b', { hasText: 'Open' }).click(); await p.waitForSelector('#pz-gone'); const one = await txt(p, '#pz-main'); assert.match(one, /^Back Kopi Lorong Deleted Put it back Deleted \w{3} \d+ \w{3} \d+:\d\d (AM|PM) by an admin It is off Suna and out of search Details Name Kopi Lorong Kind .+ Address .+ Owner Kopi Lorong Group$/); assert.doesNotMatch(one, /Hidden|Show on Suna/); assert.equal((await p.$$('#pz-main :is(input, textarea, select)')).length, 0); assert.equal((await p.$$('#pz-main .hm-b')).length, 2); await p.waitForTimeout(6200); await fine(p, w, 'deleted-place' + g);
    await p.click('[data-pz-go="deleted"]'); await p.waitForSelector('#pz-lr .hm-r'); await p.click('[data-pz-go=""]'); await p.waitForSelector('#pz-more'); assert.match(await txt(p, '#pz-more'), /Deleted 1 Open/); await fine(p, w, 'places' + g);
    await find(p, 'kopi'); assert.doesNotMatch(await pz(p), /Kopi Lorong/); assert.deepEqual(await p.evaluate(async () => (await fdSearch('kopi lorong')).filter((x) => x.k === 'place').map((x) => x.t)), []);
    await p.goto(root + P + '?fixture=1&biz=1'); await p.waitForSelector('#pz-more'); assert.doesNotMatch(await txt(p, '#pz-more'), /Deleted/); await ctx.close();
  });
  await t('Undo and Put it back bring it back as it was; one that only is hidden stays Hidden; a refused put back says so', async () => {
    const { ctx, p } = await panel('light', 1440, P, '&biz=1'); await find(p, 'central'); await r1(p, 'Central Market').locator('[data-pz-del]').click(); await p.click('.cm-box [data-yes]'); await p.waitForSelector('#pz-lr .hm-r'); await p.click('#pl-toast button'); await p.waitForTimeout(700); assert.match(await pz(p), /Deleted None$/); assert.match(await txt(p, '#pl-toast'), /^Put back$/); assert.deepEqual((await calls(p, 'panel_place_hide')).pop(), { p_id: id(2502), p_on: false, p_reason: null });
    await p.click('[data-pz-go=""]'); await p.waitForSelector('#pz-q'); await find(p, 'central'); assert.match((await rows(p, '#pz-main'))[0], /Live/); await opn(p, 'Central Market'); await p.click('[data-pz-del]'); await p.click('.cm-box [data-yes]'); await p.waitForSelector('#pz-lr .hm-r'); await p.locator('#pz-lr .hm-n').click(); await p.waitForSelector('#pz-gone'); await p.click('[data-pz-undel]'); await p.waitForSelector('[data-pz-save]'); assert.match(await pz(p), /^Back Central Market Live/);
    await p.click('[data-pz-hide]'); await p.waitForTimeout(800); assert.match(await pz(p), /^Back Central Market Hidden/); await p.evaluate(() => pzGo('')); await p.waitForSelector('#pz-more'); assert.doesNotMatch(await txt(p, '#pz-more'), /Deleted/); await find(p, 'central'); assert.match((await rows(p, '#pz-main'))[0], /Hidden/); await ctx.close();
  });
  await t('a request can’t be linked to a deleted place', async () => {
    const { ctx, p } = await panel('light', 1440, P, '&biz=1'); await find(p, 'central'); await r1(p, 'Central Market').locator('[data-pz-del]').click(); await p.click('.cm-box [data-yes]'); await p.waitForSelector('#pz-lr .hm-r'); await p.evaluate((i) => pzGo('request-' + i), id(2601)); await p.click('[data-pz-ron]'); await p.fill('#pz-rq', 'central'); await p.press('#pz-rq', 'Enter'); await p.waitForTimeout(600); assert.match(await pz(p), /No place found/); assert.equal(await p.locator('[data-pz-rlink]').count(), 0); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
