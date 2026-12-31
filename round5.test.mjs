// The tester's fifth round (Dex 27 Dec 22:47): R5-1 hide a paying partner's place, R5-3 no pin or area before Approve, R5-13 deleted places never read 'Hidden'.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('round5');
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
  const ALL = [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]], box = (p) => txt(p, '.cm-box'), hold = (p, v) => p.evaluate((v) => { window.__pzHold = v; }, v);
  const page = async (th, w) => { const x = await panel(th, w, P + '/p-' + id(2501)); await x.p.waitForSelector('[data-pz-hide]'); return x; };
  for (const [th, w] of ALL) await t(th + ' ' + w + ': R5-1 a paying partner’s place hides after one question, and comes back', async () => {
    const { ctx, p } = await page(th, w); await hold(p, 'partner:kasturi'); await p.click('[data-pz-hide]'); await p.waitForSelector('.cm-box');
    assert.equal(await box(p), 'Hide Kasturi Walk? It leaves Suna now Their membership stays on and is still charged Keep it Hide'); await shot(p, 'hide-paid-' + th + '-' + w); assert.equal((await rpc(p, 'panel_place_hide')).length, 1);
    await p.click('.cm-box [data-yes]'); await p.waitForTimeout(700); assert.deepEqual((await rpc(p, 'panel_place_hide')).map((x) => [x.p_on, x.p_reason]), [[true, 'hidden'], [true, 'hidden_plan']]); assert.match(await pz(p), /Kasturi Walk Hidden/); assert.match(await txt(p, '#pl-toast'), /^Hidden/);
    await p.click('#pl-toast button'); await p.waitForTimeout(700); assert.equal((await rpc(p, 'panel_place_hide')).pop().p_on, false); assert.match(await pz(p), /Kasturi Walk Live/); await ctx.close();
  });
  await t('R5-1 Keep it hides nothing; Scan and Earn still stops it; Delete still stops for a partner; Undo of Show works', async () => {
    const { ctx, p } = await page('light', 1440); await hold(p, 'partner:kasturi'); await p.click('[data-pz-hide]'); await p.waitForSelector('.cm-box'); await p.click('.cm-box [data-no]'); assert.match(await pz(p), /Kasturi Walk Live/); assert.equal((await rpc(p, 'panel_place_hide')).length, 1);
    await hold(p, 'earn:x1'); await p.click('[data-pz-hide]'); await p.waitForSelector('.cm-box'); assert.match(await box(p), /^This place is in Scan and Earn/); await p.click('.cm-box [data-no]');
    await hold(p, 'partner:kasturi'); await p.click('[data-pz-hide]'); await p.waitForSelector('.cm-box'); await hold(p, 'earn:x1'); await p.click('.cm-box [data-yes]'); await p.waitForTimeout(500); assert.match(await box(p), /^This place is in Scan and Earn/); await p.click('.cm-box [data-no]');
    await hold(p, 'partner:kasturi'); await p.click('[data-pz-hide]'); await p.waitForSelector('.cm-box'); await p.click('.cm-box [data-yes]'); await p.waitForTimeout(700); await p.click('#pz-main [data-pz-go=""]'); await p.waitForTimeout(700); await find(p, 'Kasturi Walk'); await p.locator('[data-pz-back]').first().click(); await p.waitForTimeout(700); assert.match(await txt(p, '#pl-toast'), /^It’s back/); assert.equal((await rpc(p, 'panel_place_get')).pop().p_id, id(2501)); await p.click('#pl-toast button'); await p.waitForTimeout(700); assert.equal((await rpc(p, 'panel_place_hide')).pop().p_reason, 'hidden_plan'); await ctx.close();
  });
  // R5-3: Apple's answer is ours; the look-up runs when the page opens.
  const req = async (th, w, apple, q = '&bizd=1') => { const x = await panel(th, w, P, '&biz=1' + q); await wire(x.p, [YES], apple); await x.p.waitForTimeout(400); await x.p.click('#pz-main .hm-b[data-pz-go^="request-"]'); await x.p.waitForSelector('#pz-ra'); await x.p.waitForTimeout(500); return x; };
  const KL = { name: 'Chow Kit', address: 'Lorong Haji Taib 2, 50350 Kuala Lumpur', lat: 3.1655, lon: 101.698 }, FAR = { name: 'Taman Negara', address: 'Jerantut', lat: 5.9, lon: 108.2 };
  for (const [th, w] of ALL) await t(th + ' ' + w + ': R5-3 no pin: said before Approve, an address or a link adds it, and it is sent', async () => {
    const g = '-' + th + '-' + w, { ctx, p } = await req(th, w, []); assert.match(await pz(p), /Location No location yet .* Add a pin to approve Find Approve /); await fine(p, w, 'no-pin' + g);
    await p.evaluate((k) => { searchApple = async () => [k, { ...k, name: 'Chow Kit Market' }]; }, KL); await p.fill('#rq-pq', 'Lorong Haji Taib'); await p.click('#rq-pf button'); await p.waitForTimeout(300); assert.equal(await p.inputValue('#rq-pq'), 'Lorong Haji Taib'); assert.equal(await p.locator('[data-pz-pinat]').count(), 2); await fine(p, w, 'no-pin-found' + g);
    await p.click('[data-pz-pinat="0"]'); await p.waitForTimeout(400); assert.equal(await p.locator('#rq-no').count(), 0); assert.match(await pz(p), /Pin Added by you Change/); assert.doesNotMatch(await pz(p), /No location yet/); await fine(p, w, 'pin-added' + g);
    await press(p); assert.deepEqual((await ap(p))[0].pin, { lat: KL.lat, lng: KL.lon }); await ctx.close();
  });
  await t('R5-3 the address finds it: no warning, Change takes a link, a link with no pin and a bad link say so', async () => {
    const { ctx, p } = await req('light', 1440, [KL], '&bizd=1'); await p.evaluate((k) => { for (const i in pzPins) delete pzPins[i]; pzBiz.requests[0].address = k.address; pzRender(); }, KL); await p.waitForTimeout(500);
    assert.match(await pz(p), /Pin From the address Change/); assert.equal(await p.locator('#rq-no').count(), 0); await p.click('[data-pz-pin]'); assert.equal(await p.evaluate(() => document.activeElement.id), 'rq-pq'); const say = async (v) => { await p.fill('#rq-pq', v); await p.press('#rq-pq', 'Enter'); await p.waitForTimeout(400); return p.locator('#rq-no .err').innerText(); };
    await p.evaluate(() => { resolveShortLink = async (u) => { if (/bad/.test(u)) throw new Error('x'); return 'https://www.google.com/maps/place/Somewhere'; }; searchApple = async () => []; }); assert.equal(await say('https://maps.app.goo.gl/bad'), 'Couldn’t read that link. Try again.'); assert.equal(await say('https://maps.app.goo.gl/none'), 'That link has no pin'); assert.equal(await say('nowhere at all'), 'No place found');
    await press(p); assert.deepEqual(await ap(p), [], 'Approve asks for the pin (Dex 29 Dec 18:04)'); assert.equal(await p.evaluate(() => document.activeElement.id), 'rq-pq'); await ctx.close();
    const b = await req('light', 1440, []); await b.p.fill('#rq-pq', '3.1655, 101.698'); await b.p.press('#rq-pq', 'Enter'); await b.p.waitForTimeout(400); assert.match(await pz(b.p), /Pin Added by you/); await b.ctx.close();
  });
  for (const [th, w] of ALL) await t(th + ' ' + w + ': R5-3 a pin with none of our areas near it says so; one the server has says nothing', async () => {
    const { ctx, p } = await req(th, w, [FAR]); await p.evaluate(() => {}); await p.fill('#rq-pq', 'Taman Negara'); await p.press('#rq-pq', 'Enter'); await p.waitForTimeout(300); await p.click('[data-pz-pinat="0"]'); await p.waitForTimeout(400);
    assert.match(await pz(p), / Pick an area to approve Pick an area .*Approve /); await fine(p, w, 'no-area-' + th + '-' + w); await ctx.close(); const b = await req(th, w, [], ''); assert.equal(await b.p.locator('#rq-no').count(), 0); await b.ctx.close();
  });
  await t('R5-13 deleted places: not in the lists, never “Hidden”; a failed read isn’t a guess', async () => {
    const { ctx, p } = await panel('light', 1440, P); const r = await p.evaluate(async (ids) => { const K = (o) => ({ name: 'A', hidden: true, ...o }), g = db.rpc.bind(db); let bad = false; db.rpc = (n, a) => n === 'panel_places_deleted' ? Promise.resolve(bad ? { error: {} } : { data: [{ id: ids[0] }] }) : n === 'panel_place_stamps_list' ? Promise.resolve({ data: [K({ id: ids[0] }), K({ id: ids[1] })] }) : g(n, a);
      const a = await pzKept([K({ id: ids[0] }), K({ id: ids[1] }), K({ id: 'x', hidden: false })]), i = await pzIconLoad(); bad = true; return [a.map((x) => x.id), i.map((x) => x.id), await pzKept([K({ id: ids[1] })])]; }, ['d1', 'h1']);
    assert.deepEqual(r, [['h1', 'x'], ['h1'], null]);
    assert.deepEqual(await p.evaluate(() => { dupeDismissed = false; dupeCandidates = [{ id: 'd1', name: 'A', is_hidden: true, gone: true, same_name: true }]; dupeNote(); const n = $('dupe-note').textContent; showDuplicateSheet(); const s = $('dupe-options').textContent; $('dupe-close').click(); return [n, s]; }), ['A place with this name was deleted. Put it back instead. Tap Save to see it.', 'ADeleted. Put it back from Places, Deleted.Open Deleted']); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
if (bad) { console.log(bad + ' failed'); process.exit(1); }
console.log('all passed');
