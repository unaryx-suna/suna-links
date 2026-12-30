// P-054 (Dex 30 Dec 07:34, words and place Ops - Design 07:50): the automatic ID check where a person is approved. Server: sql/panel-3012-id-check.sql.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('id-check');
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
  const uid = 'f1f1f1f1-0000-4000-8000-000000002301', ALL = [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]];
  const grey = (p, s) => p.evaluate((s) => { const x = document.createElement('i'); document.querySelector(s).replaceChildren(x); }, s);
  const lines = (p) => p.$$eval('.er-idc p', (x) => x.map((e) => [e.innerText.trim(), e.classList.contains('pl-red') ? 'red' : 'ink']));
  const queue = async (th, w, k) => { const x = await panel(th, w, '/panel/waiting', k ? '&idc=' + k : ''); await x.p.click('#hm-rest [data-hm="g:earn"]'); await x.p.waitForTimeout(500); await x.p.locator('.wt-row:visible', { hasText: 'Nadia wants to join' }).click(); await x.p.waitForSelector('#er-photo'); await x.p.waitForTimeout(500); await grey(x.p, '#er-photo'); return x; };
  const own = async (th, w, k) => { const x = await panel(th, w, '/panel/campaigns', k ? '&idc=' + k : ''); await x.p.evaluate(() => { switchTab('emembers'); }); await x.p.waitForSelector('[data-er-m]'); await x.p.evaluate((u) => { erSel = u; return erMember(u); }, uid); await x.p.waitForSelector('#em-photo'); await x.p.waitForTimeout(500); await grey(x.p, '#em-photo'); return x; };
  const OK = [['Name matches', 'ink'], ['Last 4 match', 'ink'], ['Birth date matches', 'ink']], RED = [['Photo of a screen or a copy', 'red'], ['Name doesn’t match', 'red'], ['Last 4 match', 'ink'], ['Birth date matches', 'ink']];
  const look = (p) => p.evaluate(() => { const b = document.querySelector('.er-idc'), a = [...b.children].map((e) => { const s = getComputedStyle(e); return [s.fontSize, +s.fontWeight >= 700 ? 'bold' : 'plain', s.color, s.backgroundColor]; }), n = document.querySelector('.er-ic .er-kv, #em-photo'), yes = document.querySelector('[data-er="yes"], [data-em="yes"]'), kv = document.querySelector('.er-kv2'); return { a, afterAbove: b.getBoundingClientRect().top >= n.getBoundingClientRect().bottom, beforeButtons: b.getBoundingClientRect().bottom < yes.getBoundingClientRect().top, beforeKv: !kv || b.getBoundingClientRect().bottom <= kv.getBoundingClientRect().top, on: !yes.disabled }; });
  for (const [th, w] of ALL) for (const [name, open] of [['ID checks', queue], ['their own page', own]]) await t(name + ', all right and with red, ' + th + ' ' + w, async () => { for (const [k, want] of [['ok', OK], ['red', RED]]) { const { ctx, p } = await open(th, w, k); assert.deepEqual(await lines(p), want); const l = await look(p); assert.ok(l.afterAbove && l.beforeButtons && l.beforeKv && l.on, JSON.stringify(l)); l.a.forEach((x, i) => { assert.equal(x[0], '16px'); assert.equal(x[1], want[i][1] === 'red' ? 'bold' : 'plain'); assert.equal(x[3], 'rgba(0, 0, 0, 0)'); assert.equal(x[2] === (th === 'dark' ? 'rgb(255, 138, 142)' : 'rgb(179, 38, 30)'), want[i][1] === 'red', x[2]); }); assert.ok(await wide(p)); await p.locator('.er-idc').scrollIntoViewIfNeeded(); await shot(p, (open === queue ? 'id-checks-' : 'member-') + k + '-' + th + '-' + w); await ctx.close(); } });
  for (const [name, open] of [['ID checks', queue], ['their own page', own]]) await t(name + ': not an ID, or can’t be read, stands alone; no check, no line and no space', async () => { for (const [k, want] of [['not', [['Not an ID', 'red']]], ['blur', [['Can’t be read', 'red']]], ['none', []], ['', []]]) { const { ctx, p } = await open('light', 1440, k); assert.deepEqual(await lines(p), want, k); assert.equal(await p.locator('.er-idc').count(), want.length); await ctx.close(); } });
  await t('a check with a part missing says nothing about it, and nothing from it is drawn as markup', async () => { const { ctx, p } = await panel('light', 1440, '/panel'); assert.deepEqual(await p.evaluate(() => [erIdLines(null), erIdLines({}), erIdLines('x'), erIdLines({ is_id: true, readable: true, name_match: true, doc_type: '<b>' })]), ['', '', '', '<div class="er-idc"><p>Name matches</p></div>']); await ctx.close(); });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
