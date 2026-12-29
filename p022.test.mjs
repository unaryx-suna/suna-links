// P-022 (Dex 24 Dec 11:33): the top search finds hidden places; a save says so and opens the place; one Open and a Delete that asks; the location search
// starts empty. With W-520: the link staff get opens the place, and a place waiting for its owner's photo says so.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p022');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8'), cut = (k) => html.split('/* ' + k + '-LOGIC-START */')[1].split('/* ' + k + '-LOGIC-END */')[0];
const L = new Function(cut('SE') + cut('P016') + '; return { pzWhy, pzMiss, pzCredBad, pzCred, pzDays, pzHours, pzText, pzBad, pzEnds, pzChange, pzCheck, pzDiff };')();
const T = (a, b) => [{ starts: a, ends: b }], every = (w) => Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, w]));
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
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('#cm-main :is(button, a, input), #pz-main :is(button, a, input, select)')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.height + (e.matches('.sc-sw') ? 18 : 0) < 44 ? (e.innerText || e.id) + ' ' + Math.round(r.height) : null; }).filter(Boolean));
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };



  const P = '/panel/places', pz = async (p) => (await p.innerText('#pz-main')).replace(/\s+/g, ' ').trim(), find = async (p, q) => { await p.fill('#pz-q', q); await p.click('#pz-find [type="submit"]'); await p.waitForTimeout(700); }, r1 = (p, n) => p.locator('#pz-main .hm-r', { hasText: n }).first(), calls = (p, n) => p.evaluate((n) => (window.__pz || []).filter((x) => x[0] === n).map((x) => x[1]), n), opn = async (p, n) => { await r1(p, n).locator('[data-pz-go]').last().click(); await p.waitForTimeout(800); }, toast = async (p) => { await p.getByText('Undo', { exact: true }).last().click(); await p.waitForTimeout(700); };

  const PNG = { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') }, id = (n) => 'f1f1f1f1-0000-4000-8000-00000000' + n, off = async (p) => ((await p.locator('#pz-off').count()) ? (await p.innerText('#pz-off')).replace(/\s+/g, ' ').trim() : ''), last = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]).pop(), n);
  const open = async (th, w, n) => { const x = await panel(th, w, P + '/p-' + id(n)); await x.p.waitForTimeout(500); await x.p.evaluate(() => { const f = db.from.bind(db); window.__up = []; db.storage.from = () => ({ upload: async () => ({ data: {}, error: null }), getPublicUrl: (k) => ({ data: { publicUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' } }) }); db.from = (t) => { const q = f(t); if (t !== 'landmarks') return q; const u = q.update && q.update.bind(q); q.update = (v) => { window.__up.push(v); return { eq: () => ({ select: async () => ({ data: [{ id: 1 }], error: null }) }) }; }; return q; }; }); return x; };
  const said = async (p) => { await p.waitForTimeout(900); return (await p.innerText('body')).replace(/\s+/g, ' '); };

  for (const th of ['light', 'dark']) for (const w of [1440, 390]) await t(th + ' ' + w + ': the top search finds a hidden place, labelled, and opens its page', async () => {
    const { ctx, p } = await panel(th, w, '/panel'); if (w < 600) await p.click('#pn-find-btn'); await p.fill('#pn-find-in', 'kasturi'); await p.waitForTimeout(1500); const r = (await p.$$eval('#pn-find-res .fd-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim())));
    assert.ok(r.includes('Kasturi Walk Market & Bazaar in Chinatown'), r.join('|')); assert.ok(r.includes('Kasturi Kopitiam Hidden Cafe & Workspace in Chinatown'), r.join('|')); await shot(p, 'search-' + th + '-' + w); assert.deepEqual(await p.evaluate(low, '#pn-find-res'), []);
    await p.locator('#pn-find-res .fd-r', { hasText: 'Kasturi Kopitiam' }).click(); await p.waitForTimeout(900); assert.equal(await at(p), P + '/p-' + id(2503)); assert.match(await pz(p), /Kasturi Kopitiam Hidden/); await ctx.close();
  });
  await t('from a place with changes, the search asks before leaving', async () => { const { ctx, p } = await open('light', 1440, 2502); await p.fill('#pz-name', 'New'); await p.fill('#pn-find-in', 'kasturi walk'); await p.waitForTimeout(1500); await p.keyboard.press('Enter'); await p.waitForTimeout(300); assert.match(await p.innerText('#pz-ft'), /Leave without saving\?/); assert.equal(await at(p), P + '/p-' + id(2502)); await ctx.close(); });
  for (const [th, w] of [['light', 1440], ['dark', 390]]) await t(th + ' ' + w + ': after a save it says saved, never Needs; Open the place goes to its page', async () => {
    const { ctx, p } = await panel(th, w, '/panel/places'); await p.evaluate(() => { switchTab('capture'); resetForm(); renderSaveState(); }); assert.match(await p.innerText('#save-why'), /^Needs a name and a location/); await p.evaluate((i) => { window.placeInQueue = async () => false; offerAnotherNearby(3.1, 101.7); showSavedNext({ id: i, name: 'Kopi Lorong', category: 'Cafe' }); }, id(2507)); assert.equal(await p.innerText('#save-why'), ''); assert.equal(await p.innerText('#saved-name'), 'Kopi Lorong is saved'); assert.equal(await p.innerText('#another-nearby'), 'Add another nearby'); await p.evaluate(() => document.querySelector('#saved-next').scrollIntoView({ block: 'center' })); await shot(p, 'saved-' + th + '-' + w);
    assert.deepEqual(await p.evaluate(low, '#saved-next'), []); await p.click('#saved-open'); await p.waitForTimeout(900); assert.equal(await at(p), P + '/p-' + id(2507)); await ctx.close();
  });
  await t('typing the next place brings the line back', async () => { const { ctx, p } = await panel('light', 1440, '/panel/places'); await p.evaluate(() => { switchTab('capture'); resetForm(); showSavedNext({ id: 'x', name: 'A' }); cap.name = 'B'; renderSaveState(); }); assert.match(await p.innerText('#save-why'), /^Needs a location/); await ctx.close(); });
  await t('the location search starts empty and looks for nothing by itself', async () => { const { ctx, p } = await panel('light', 1440, '/panel/places'); await p.evaluate(() => { switchTab('capture'); window.__rs = 0; const r = runSearch; runSearch = (q) => { window.__rs++; return r(q); }; document.getElementById('f-name').value = 'Kopi Lorong'; cap.name = 'Kopi Lorong'; cap.lat = null; openLocationSheet(); }); await p.waitForTimeout(900); assert.equal(await p.inputValue('#opt-search'), ''); assert.equal(await p.evaluate(() => window.__rs), 0); await ctx.close(); });
  await t('one Open on each row, no Edit; Delete asks; the note sits clear of Cancel and Save and Undo is a button', async () => {
    const { ctx, p } = await panel('light', 1440, P); await find(p, 'kasturi'); assert.equal(await p.locator('#pz-main .hm-r .hm-b', { hasText: 'Edit' }).count(), 0); await opn(p, 'Kasturi Walk'); await p.setViewportSize({ width: 1440, height: 760 }); await p.evaluate(() => { document.querySelector('#pz-ft').scrollIntoView({ block: 'end' }); plToast('Hidden', () => {}); }); await p.waitForTimeout(200); await shot(p, 'note-light-1440');
    const o = await p.evaluate(() => { const a = document.getElementById('pl-toast').getBoundingClientRect(), b = document.getElementById('pz-ft').getBoundingClientRect(); return a.bottom <= b.top || a.top >= b.bottom; }); assert.equal(o, true); assert.equal(await p.locator('#pl-toast .hm-b').count(), 1); await p.locator('#pl-toast .hm-b').click(); await p.click('[data-pz-del]'); assert.match(await p.innerText('.cm-box'), /Delete Kasturi Walk\?/); await ctx.close();
    const y = await open('light', 1440, 2507); assert.match(await pz(y.p), /Kopi Lorong Hidden Delete/); await y.p.click('[data-pz-del]'); await y.p.click('.cm-box [data-yes]'); await y.p.waitForTimeout(900); assert.deepEqual(await last(y.p, 'panel_place_hide'), { p_id: id(2507), p_on: true, p_reason: 'deleted' }); await y.ctx.close();
  });
  await t('a business’s own waiting place says so, with Hide and no Show; the link staff get opens the place', async () => {
    const { ctx, p } = await open('light', 1440, 2507); await p.evaluate(() => { pzCur.row.wait = true; pzPage(); }); assert.match(await off(p), /^(Not on Suna yet|Needs a photo from them)( Still to add: (hours and story|hours|story))?$/); assert.equal(await p.locator('[data-pz-show]').count(), 0); assert.equal(await p.locator('[data-pz-hide]').count(), 1); await shot(p, 'owner-light-1440', 1);
    await p.evaluate((i) => { history.replaceState(null, '', '/field.html#place=' + i); pnForward(); }, id(2502)); await p.waitForTimeout(900); assert.equal(await at(p), P + '/p-' + id(2502)); assert.match(await pz(p), /Central Market Live/); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed'); process.exit(bad ? 1 : 0);
