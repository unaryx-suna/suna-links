// P-039 (Dex 24 Dec 20:25): 'Add the place' on a business's request saves the place and links it to them in one go. The server part is
// claude/sql/panel-2412-request-add.sql and admin-add-place's request_id. What they added while waiting (W-521 (9)) shows and goes into the form.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p039');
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
  // The whole save, queue and all: only the server's answers are ours.
  const wire = (p, answer) => p.evaluate((answer) => {
    window.__add = []; window.__mail = []; const f = window.fetch.bind(window), jpg = async () => { const c = document.createElement('canvas'); c.width = 40; c.height = 30; c.getContext('2d').fillRect(0, 0, 40, 30); return new Promise((ok) => c.toBlob(ok, 'image/jpeg')); };
    window.fetch = async (u, o) => { const s = String(u); if (s.includes('/admin-add-place')) { const b = JSON.parse(o.body); window.__add.push(b); const [st, a] = answer === 'ok' ? [200, { added: { id: b.manual.id, name: b.manual.name }, linked: true, city: 'Kuala Lumpur' }] : answer === 'old' ? [200, { added: { id: b.manual.id } }] : [409, { request: answer }]; return new Response(JSON.stringify(a), { status: st }); } if (s.includes('/functions/v1/place-owner')) { window.__mail.push(JSON.parse(o.body)); return new Response('{"emailed":true}'); } if (s.includes('/landmark-covers/requests/')) return new Response(await jpg()); return f(u, o); };
    ensureSession = async () => true; amToken = async () => 'fixture';
    const none = { data: {}, error: null }; Object.defineProperty(db, 'storage', { configurable: true, value: { from: (b) => ({ upload: async () => none, getPublicUrl: (x) => ({ data: { publicUrl: 'https://x.test/storage/v1/object/public/' + b + '/' + x } }) }) } });
  }, answer);
  const open = async (th, w, q = '') => { const { ctx, p } = await panel(th, w, P, '&biz=1' + q); await p.waitForTimeout(500); return { ctx, p }; };
  const add = async (p) => { await p.click('#pz-main .hm-b[data-pz-go^="request-"]'); await p.waitForSelector('[data-pz-radd]'); await p.click('[data-pz-radd]'); await p.waitForTimeout(700); };
  const fill = (p) => p.evaluate(() => { cap.lat = 3.15; cap.lon = 101.69; cap.locFrom = 'link'; cap.cityId = 'c0c0c0c0-0000-4000-8000-000000000001'; cap.category = cap.category || 'Cafe & Workspace'; if (!cap.photos.length) cap.photos.push({ photoId: crypto.randomUUID(), blob: new Blob(['x'], { type: 'image/jpeg' }), width: 4, height: 3 }); renderSaveState(); return doSave(); });
  for (const [th, w] of [['light', 1440], ['dark', 390]]) await t(th + ' ' + w + ': Save makes the place and links it; the request is gone and the business is emailed', async () => {
    const { ctx, p } = await open(th, w); await wire(p, 'ok'); await add(p); await fill(p); await p.waitForTimeout(300); assert.match(await txt(p, '#pl-toast'), /Added and linked/); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => { const a = document.getElementById('pl-toast').getBoundingClientRect(), b = document.getElementById('saved-name').getBoundingClientRect(); return a.top < b.bottom && b.top < a.bottom && a.left < b.right && b.left < a.right; }), false, 'the toast covers the line'); await shot(p, 'added-' + th + '-' + w); await p.waitForTimeout(500);
    const [b] = await p.evaluate(() => window.__add); assert.equal(b.request_id, id(2601)); assert.equal(b.manual.name, 'Warung Kak Ros'); assert.deepEqual(await p.evaluate(() => window.__mail), [{ action: 'panel_request_live', request_id: id(2601) }]);
    assert.equal(await p.evaluate(() => pzBiz.requests.length), 0); assert.equal(await p.evaluate(() => pzReq), null); assert.equal(await last(p, 'panel_place_request_link'), undefined); assert.equal(await p.evaluate(async () => (await idbAll('queue')).length), 0);
    await ctx.close();
  });
  await t('an answered request: nothing is saved, it says so, and the request stays', async () => {
    const { ctx, p } = await open('light', 1440); await wire(p, 'answered'); await add(p); await fill(p); await p.waitForTimeout(700); assert.match(await txt(p, '#pl-toast'), /^That request is already answered$/); assert.equal(await p.isVisible('#saved-next'), false, 'nothing was saved'); await shot(p, 'refused-light-1440');
    const q = await p.evaluate(async () => (await idbAll('queue')).map((x) => [x.state, x.attempts, x.request])); assert.deepEqual(q, [['failed', 1, id(2601)]]); assert.equal(await p.evaluate(() => pzBiz.requests.length), 1); assert.deepEqual(await p.evaluate(() => window.__mail), []); await ctx.close();
  });
  await t('a server without the link says the place is not linked; the request stays open', async () => {
    const { ctx, p } = await open('light', 1440); await wire(p, 'old'); await add(p); await fill(p); await p.waitForTimeout(700); assert.match(await txt(p, '#save-cityline'), /added, not linked\. Open it and link it to the business\./); assert.equal(await p.evaluate(() => pzBiz.requests.length), 1); await ctx.close();
  });
  await t('a place saved with no photo is linked, and the email waits until it is live', async () => {
    const { ctx, p } = await open('light', 1440); await wire(p, 'ok'); await add(p); await p.evaluate(() => { cap.lat = 3.15; cap.lon = 101.69; cap.locFrom = 'link'; cap.category = 'Cafe & Workspace'; return doSave(); }); await p.waitForTimeout(700); assert.match(await txt(p, '#pl-toast'), /Added and linked/); assert.deepEqual(await p.evaluate(() => window.__mail), []); assert.equal(await p.evaluate(() => Object.values(pzMails())[0]), id(2601)); await ctx.close();
  });
  await t('the next place added after leaving the form belongs to nobody', async () => {
    const { ctx, p } = await open('light', 1440); await wire(p, 'ok'); await add(p); await p.evaluate(() => { resetForm(); cap.name = 'Another place'; document.getElementById('f-name').value = 'Another place'; }); await fill(p); await p.waitForTimeout(700); assert.equal('request_id' in (await p.evaluate(() => window.__add))[0], false); assert.equal(await p.evaluate(() => pzBiz.requests.length), 1); await ctx.close();
  });
  for (const [th, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(th + ' ' + w + ': No location yet on the row; what they added shows on the request and goes into the form', async () => {
    const g = '-' + th + '-' + w, { ctx, p } = await open(th, w, '&bizd=1'); await wire(p, 'ok'); await p.evaluate(() => { categories = ['Cafe & Workspace', 'Museum']; renderCategories(); }); assert.match(await txt(p, '#pz-main'), /Warung Kak Ros Lorong Haji Taib 2 No location yet New place to add/); await fine(p, w, 'places' + g);
    await p.click('#pz-main .hm-b[data-pz-go^="request-"]'); await p.waitForSelector('#pz-ra'); assert.match(await txt(p, '#pz-main'), /Location No location yet Category Cafe & Workspace Phone \+60 3 0000 0000 Hours .*8 AM to 5 PM.* Photo Open the photo Photo by Ros Business Warung Kak Ros/); await fine(p, w, 'request' + g);
    await p.click('[data-pz-radd]'); await p.waitForTimeout(900); const c = await p.evaluate(() => ({ cat: cap.category, h: Object.keys(cap.hours).length, s: cap.photos.map((x) => x.stock) })); assert.equal(c.cat, 'Cafe & Workspace'); assert.equal(c.h, 7); assert.deepEqual(c.s, [{ provider: 'business', ref: '', photographer: 'Ros' }]); await shot(p, 'form' + g, true);
    await fill(p); await p.waitForTimeout(600); const m = (await p.evaluate(() => window.__add))[0].manual; assert.deepEqual([m.cover_source, m.cover_source_ref, m.photographer_name, m.operating_hours.periods.length], ['business', '', 'Ros', 6]); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await t('nothing that is off on live is switched on by ?fixture=1 in the address', () => { const h = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8').split('\n').filter((l) => /fixture=1/.test(l)); assert.equal(h.length, 2); assert.match(h[1], /location\.hostname !== 'app\.unaryx\.com'/); });
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);

