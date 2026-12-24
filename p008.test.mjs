// P-008 (Dex 23 Dec 14:23, Brian: changes to a live event go live at once, Ops can undo): Events > Claims > Event changes shows who, when and
// each part before and after; Undo asks once; a change that waits has Approve and Turn down. Server: claude/sql/panel-2412-event-edits.sql.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p008');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8'), P6 = html.split('/* P006-LOGIC-START */')[1].split('/* P006-LOGIC-END */')[0];
const L = new Function(P6 + html.split('/* P008-LOGIC-START */')[1].split('/* P008-LOGIC-END */')[0] + '; return { oeRows, oeKept, oeSold, oeAt, oeMoves };')();
await t('each part before and after; no rows for the pin or daily hours alone; what stays', () => {
  assert.deepEqual(L.oeRows({ fields: { name: 'B', daily_start_time: '10:00', venue_landmark_id: 'x' }, before: { name: 'A' } }), [{ label: 'Name', was: 'A', now: 'B' }]);
  assert.deepEqual(L.oeRows({ fields: { venue: 'Hall', latitude: 1 }, before: { venue: 'Hall', latitude: 2 } }), [{ label: 'Place', was: '', now: 'The pin moved' }]); assert.deepEqual(L.oeRows({ fields: { gallery: [] }, before: {}, photos: 2 }), [{ label: 'Photos', was: '', now: '2 added' }]);
  assert.match(L.oeRows({ fields: { start_time: '2027-01-16T10:30:00Z' }, before: {} })[0].now, /^Sat 16 Jan( 2027)? 6:30 PM$/); assert.equal(L.oeAt(null), '');
  assert.deepEqual(L.oeKept([{ part: 'name', why: 'later' }, { part: 'when', why: 'passed' }]), ['Name changed again later', 'The old date has passed']); assert.deepEqual(L.oeKept(null), []); assert.equal(L.oeSold(1), '1 ticket is sold'); assert.equal(L.oeMoves({ fields: { name: 1 } }), false);
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel/events/claims', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#oe-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#oe-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('#oe-main button, #oe-main a, #oe-main input')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.height < 44 ? (e.innerText || e.id) + ' ' + Math.round(r.height) : null; }).filter(Boolean));
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };

  const txt = async (p, s) => (await p.innerText(s)).replace(/\s+/g, ' ').trim(), box = '.cm-box', card = (p, n) => p.locator('.oe', { hasText: n }).first(), ct = async (p, n) => (await card(p, n).innerText()).replace(/\s+/g, ' ').trim();
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(theme + ' ' + w + ': every kind of change; 14 px or more, 44 px to tap, 4.5:1, no sideways scroll', async () => {
    const { ctx, p } = await panel(theme, w), tag = theme + '-' + w; assert.equal(await p.locator('.oe').count(), 6); assert.deepEqual((await p.locator('.oe').first().locator('.pl-line small').allInnerTexts()).slice(0, 2), ['Kopi Kaki Collective', 'events@example.test']); assert.match(await ct(p, 'Jazz on the Rooftop'), /Waiting.*Rooftop, KLCC.*The Row.*9 tickets are sold.*Turn down Approve$/); assert.match(await ct(p, 'Saturday Market'), /Live.*Saturday Night Market.*2 added.*Undo$/); assert.match(await ct(p, 'Batik'), /Name changed again later.*Undo$/); assert.match(await ct(p, 'Night Pasar'), /The old date has passed Open the event$/); assert.match(await ct(p, 'Sentul Book Swap'), /Undone.*The pin moved Open the event$/); assert.match(await ct(p, 'Kite Morning'), /Turned down.*closed that day/);
    assert.ok(await wide(p)); assert.deepEqual(await p.evaluate(low, '#oe-main'), []); if (w === 390) assert.deepEqual(await small(p), []); assert.deepEqual(await p.$$eval('#oe-main *', (e) => e.filter((x) => x.offsetParent && [...x.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && parseFloat(getComputedStyle(x).fontSize) < 14).map((x) => x.textContent.slice(0, 20))), []); assert.doesNotMatch(await txt(p, '#oe-main'), /·|undefined|null|NaN/); await shot(p, 'changes-' + tag, 1);
    await card(p, 'Saturday Market').locator('[data-oe-undo]').click(); await p.waitForSelector(box); assert.match(await txt(p, box), /^Undo this change\? 1 ticket is sold People with tickets aren’t told Email them first Keep it Undo$/); await shot(p, 'undo-' + tag); await ctx.close();
  });
  await t('Undo asks once, sends the change and shows Undone; Keep it does nothing', async () => {
    const { ctx, p } = await panel('light', 1440), c = card(p, 'Saturday Market'); await c.locator('[data-oe-undo]').click(); await p.click(box + ' [data-no]'); assert.equal((await rpc(p, 'panel_event_edit_undo')).length, 0);
    await c.locator('[data-oe-undo]').click(); await p.click(box + ' [data-yes]'); await p.waitForTimeout(600); assert.equal((await rpc(p, 'panel_event_edit_undo')).length, 1); assert.match(await ct(p, 'Saturday Market'), /Undone/); assert.equal(await card(p, 'Saturday Market').locator('[data-oe-undo]').count(), 0); await ctx.close();
  });
  await t('a waiting change: Turn down needs a reason, Approve goes live and can be undone', async () => {
    const { ctx, p } = await panel('dark', 390), c = card(p, 'Jazz on the Rooftop'); await c.locator('[data-oe-no]').click(); await p.click(box + ' [data-yes]'); assert.match(await txt(p, box), /Add a reason\./); await shot(p, 'turn-down'); await p.click(box + ' [data-no]');
    await c.locator('[data-oe-yes]').click(); assert.match(await txt(p, box), /^Approve this change\? 9 tickets are sold People with tickets aren’t told Email them first Not now Approve$/); assert.deepEqual(await p.$$eval(box + ' .oe-k', (e) => e.map((x) => [x.textContent, getComputedStyle(x).color])), [['People with tickets aren’t told', 'rgb(240, 179, 126)'], ['Email them first', 'rgb(240, 179, 126)']]); await shot(p, 'approve'); await p.click(box + ' [data-yes]'); await p.waitForTimeout(600); assert.match(await ct(p, 'Jazz on the Rooftop'), /Live.*Undo$/); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
