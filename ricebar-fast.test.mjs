// Panel v283 (Dex 28 Dec 21:35): a claim or a Scan and Earn request is seen without a reload, and set up in one press.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('ricebar-fast');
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
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const id = (n) => 'f1f1f1f1-0000-4000-8000-' + String(n).padStart(12, '0'), n = (p, f) => p.evaluate((f) => window.__rpc.filter((x) => x[0] === f).length, f);
  for (const [th, w] of [['light', 1440], ['dark', 390]]) await t(th + ' ' + w + ': Home shows a new request and a new claim by itself', async () => {
    const { ctx, p } = await panel(th, w, '/panel'); await p.waitForSelector('#hm-pr section');
    await p.evaluate((x) => { const r = db.rpc; db.rpc = (a, b) => { if (a === 'panel_earn_requests') { r(a, b); return Promise.resolve({ data: [{ id: x[0], place: 'Ricebar Test', who: 'Mei', area: 'Bangsar', at: new Date().toISOString(), own: null }] }); }
      if (a === 'panel_place_claims') return r(a, b).then((q) => ({ data: [{ ...(q.data || [])[0], id: x[1], landmark_id: x[1], place_name: 'Ricebar Claim', name: 'Mei', role: 'owner', status: 'checking', email_confirmed: true }, ...(q.data || [])] })); return r(a, b); }; }, [id(4901), id(4902)]);
    assert.doesNotMatch(await p.innerText('#hm-pr'), /Ricebar/); await p.waitForFunction(() => /Ricebar Test/.test(document.querySelector('#hm-pr').innerText), null, { timeout: 24000 }); await p.waitForFunction(() => pcRows.some((c) => c.name === 'Mei'), null, { timeout: 4000 }); await shot(p, 'home-new-' + th + '-' + w, true); await ctx.close(); });
  await t('it looks only while Home is in front, and draws only when something changed', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel'); await p.waitForTimeout(500); await p.evaluate(() => { window.__d = 0; new MutationObserver(() => { window.__d++; }).observe(document.querySelector('#hm-pr'), { childList: true }); hmAt = 0; hmLook(0); }); await p.waitForTimeout(900);
    assert.equal(await n(p, 'panel_earn_requests'), 1); assert.deepEqual(await p.evaluate(() => window.__rpc.filter((x) => x[0] === 'panel_place_claims').map((x) => x[1].p_status)), ['open', 'human_check']); assert.equal(await p.evaluate(() => window.__d), 0);
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(300); assert.equal(await n(p, 'panel_earn_requests'), 1, 'not again within 3 seconds');
    await p.evaluate(() => { hmAt = 0; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(300); assert.equal(await n(p, 'panel_earn_requests'), 2, 'on coming back');
    await p.evaluate(() => { switchTab('users'); hmAt = 0; window.__rpc = []; hmLook(0); }); await p.waitForTimeout(300); assert.equal(await n(p, 'panel_earn_requests'), 0); await ctx.close(); });
  for (const [th, w] of [['light', 1440], ['dark', 390]]) await t(th + ' ' + w + ': Set up is filled in, times too, and one press makes it live and shows the stickers', async () => {
    const { ctx, p } = await panel(th, w, '/panel/earn/venues', '&vtimes=1'); await p.click('[data-vr-set="' + id(4771) + '"]'); await p.waitForSelector('#se-times .se-day');
    assert.equal(await p.inputValue('#se-place'), 'Kopi Pagi Bangsar'); assert.equal(await p.inputValue('#se-contact'), 'Mei Ling Tan'); assert.equal((await p.inputValue('#se-phone')).replace(/ /g, ''), '123456789'); assert.equal(await p.locator('#se-times .se-day:not(.off)').count(), 2); assert.ok(await wide(p)); await shot(p, 'setup-' + th + '-' + w, true);
    await p.click('[data-sv="live"]'); await p.waitForSelector('#stk-ven'); await p.waitForTimeout(700); const s = (await p.evaluate(() => window.__rpc.filter((x) => x[0] === 'panel_venue_save'))).pop()[1].p;
    assert.deepEqual([s.landmark_id, s.active, s.phone], [id(4781), true, '+60123456789']); assert.deepEqual(s.times, [{ dow: 1, starts: '14:00', ends: '17:00' }, { dow: 3, starts: '09:00', ends: '11:30' }, { dow: 3, starts: '20:00', ends: '23:59' }]);
    const m = (await p.evaluate(() => window.__rpc.filter((x) => x[0] === 'earn_venue_request_mark'))).pop()[1]; assert.equal(m.p_status, 'set_up'); assert.ok(m.p_venue); assert.ok(await p.evaluate(() => { const r = document.querySelector('#stk-ven').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'the stickers are in view'); assert.match(await p.innerText('#stk-ven'), /Add a sticker/); await shot(p, 'after-' + th + '-' + w); await ctx.close(); });
  for (const [th, w] of [['light', 1440], ['dark', 390]]) await t(th + ' ' + w + ': with no campaign, as on live: it starts today and has no end', async () => {
    const { ctx, p } = await panel(th, w, '/panel/earn/venues', '&vtimes=1'); await p.evaluate(() => { cmRows = []; cmLoaded = true; }); await p.click('[data-vr-set="' + id(4771) + '"]'); await p.waitForSelector('#se-times .se-day'); const e = await p.evaluate(() => [seEd.starts, dtpNow().slice(0, 10), seEd.ends]); assert.equal(e[0], e[1]); assert.equal(e[2], ''); assert.match(await p.innerText('#er-main'), /No end date/); assert.doesNotMatch(await p.innerText('#se-times'), /midnight/i); assert.match(await p.innerText('#se-times'), /12 AM/); await shot(p, 'setup-live-' + th + '-' + w, true); await ctx.close(); });
  await t('no times sent: the days are empty, and a draft goes back to the list', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/earn/venues'); await p.click('[data-vr-set="' + id(4771) + '"]'); await p.waitForSelector('#se-times .se-day'); assert.equal(await p.locator('#se-times .se-day:not(.off)').count(), 0); await p.click('[data-sv="draft"]'); await p.waitForSelector('[data-er-addv]'); await ctx.close(); });
  await t('no page errors', async () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed'); process.exit(bad ? 1 : 0);
