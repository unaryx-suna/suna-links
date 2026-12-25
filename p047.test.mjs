// The pin a business set itself, beside the address it typed, before staff approve (Dex 25 Dec 12:10, Web 12:19).
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p047');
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
  // Only the server's answer and Apple's are ours.
  const wire = (p, answers, apple = []) => p.evaluate(([answers, apple]) => {
    window.__ap = []; window.__mail = []; window.__copy = []; window.__q = []; window.__cp = window.__cp || { ok: true, live: false, went_live: false, needs: ['photos'] }; const f = window.fetch.bind(window); let n = 0;
    window.fetch = async (u, o) => { const s = String(u); if (s.includes('/admin-add-place')) { const b = JSON.parse(o.body); window.__ap.push(b); const [st, a] = answers[Math.min(n++, answers.length - 1)]; if (!st) throw new TypeError('gone'); return new Response(JSON.stringify(a.linked ? { ...a, added: { id: b.id, name: 'Warung Kak Ros' } } : a), { status: st }); } if (s.includes('/functions/v1/place-owner')) { const b = JSON.parse(o.body); if (b.action === 'panel_setup_copy') { window.__copy.push(b.request_id); return new Response(JSON.stringify(window.__cp), { status: window.__cp.error ? 409 : 200 }); } window.__mail.push(b); return new Response('{"emailed":true}'); } return f(u, o); };
    amToken = async () => 'fixture'; searchApple = async (q) => { window.__q.push(q); return apple; };
  }, [answers, apple]);
  const YES = [200, { linked: true, live: false }], LIVE = [200, { linked: true, live: true }], open = async (th, w, q = '') => { const { ctx, p } = await panel(th, w, P, '&biz=1' + q); await p.waitForTimeout(500); await p.click('#pz-main .hm-b[data-pz-go^="request-"]'); await p.waitForSelector('#pz-ra'); return { ctx, p }; }, press = async (p) => { await p.click('[data-pz-radd]'); await p.waitForTimeout(600); }, ap = (p) => p.evaluate(() => window.__ap);
  const px = (p) => p.route('**/api/map**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320"><rect width="640" height="320" fill="#8a8f98"/><circle cx="320" cy="160" r="14" fill="#fff"/></svg>' }));
  const go = async (th, w, q) => { const { ctx, p } = await panel(th, w, P, '&biz=1' + q); await px(p); await p.evaluate(() => { initMapkit = () => Promise.reject(new Error('none')); }); await p.waitForTimeout(500); await p.click('#pz-main .hm-b[data-pz-go^="request-"]'); await p.waitForSelector('#pz-ra'); await p.waitForTimeout(400); return { ctx, p }; };
  for (const [th, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(th + ' ' + w + ': the address and the pin together, and it says when the pin is far', async () => {
    for (const [q, far] of [['far', true], ['near', false]]) { const { ctx, p } = await go(th, w, '&bizp=' + q), s = await txt(p, '#pz-main'); assert.match(s, far ? /Address Lorong Haji Taib 2, Kuala Lumpur Pin Pin is far from the address Sent / : /Address Lorong Haji Taib 2, Kuala Lumpur Pin Sent /); assert.doesNotMatch(s, /No location yet/);
      assert.equal(await p.locator('#rq-map img').count(), 1); assert.match(await p.getAttribute('#rq-map img', 'src'), /lat=3\.15770&lng=101\.70050/); assert.equal(await p.locator('#rq-map').getAttribute('aria-label'), 'Their pin on a map'); await fine(p, w, 'pin-' + q + '-' + th + '-' + w); await ctx.close(); }
  });
  await t('no pin on the request: the page is as it was', async () => { const { ctx, p } = await go('light', 1440, ''); assert.equal(await p.locator('#rq-map, .rq-pin').count(), 0); await ctx.close(); });
  await t('Approve starts from their pin and asks Apple nothing', async () => { const { ctx, p } = await go('light', 1440, '&bizp=far'); await wire(p, [[200, { linked: true, live: false }]], [{ address: 'Lorong Haji Taib 2, Kuala Lumpur', lat: 9, lon: 9 }]); await p.click('[data-pz-radd]'); await p.waitForTimeout(600); assert.deepEqual((await p.evaluate(() => window.__ap))[0].pin, { lat: 3.1577, lng: 101.7005 }); assert.deepEqual(await p.evaluate(() => window.__q), []); await ctx.close(); });
  await t('the map stays put when only the search changes', async () => { const { ctx, p } = await go('light', 1440, '&bizp=near'); await p.evaluate(() => { document.getElementById('rq-map').dataset.mine = '1'; }); await p.click('[data-pz-ron]'); await p.waitForTimeout(300); assert.equal(await p.locator('#rq-map[data-mine="1"]').count(), 1); await ctx.close(); });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
