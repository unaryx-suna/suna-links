// W-476 (Ops - Design frame 6E, Brian approved 20 Dec 12:09): Scan and Earn > Venues > Venue requests (WhatsApp, Set up into Add a
// venue then marked set up, Dismiss). Light and dark, 1440 and 390. The website banner moved to p014.test.mjs.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w476');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
await t('build in step in both files', () => {
  const bv = html.match(/const BUILD = '(field-v\d+)'/)[1]; assert.match(readFileSync(new URL('./public/field-sw.js', import.meta.url), 'utf8'), new RegExp(`CACHE_VERSION = '${bv}'`));
});
let chromium = null;
try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1'; const browser = await chromium.launch();
  const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const panel = async (theme, w) => { const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
    await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') }); await p.goto(base); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__rpc = []; const f = window.fetch; window.fetch = function (i, init) { const m = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(String((i && i.url) || i)); if (m) { let b = null; try { b = JSON.parse(init && init.body); } catch (e) {} window.__rpc.push([m[1], b]); } return f.apply(this, arguments); }; });
    return { ctx, p, errs }; };
  const go = async (theme, w, tab) => { const x = await panel(theme, w); await x.p.evaluate((tb) => switchTab(tb), tab); await x.p.waitForTimeout(700); return x; };
  const rpc = async (p, name) => (await p.evaluate(() => window.__rpc)).filter((x) => x[0] === name).map((x) => x[1]);
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`Venue requests ${theme} ${w}: above the venues, WhatsApp to wa.me, 4.5:1`, async () => {
    const { ctx, p, errs } = await go(theme, w, 'evenues');
    const card = await p.innerText('.vr'); assert.match(card, /Requests 2\s*Turned down/); assert.match(card, /Kopi Pagi Bangsar\s*Mei Ling Tan/); assert.match(card, /Roti Bakar Kampung\s*Hafiz Rahman/);
    if (w === 1440) { assert.match(card, /Weekday afternoons\s*Today 1:10 PM/); assert.match(card, /Weekends\s*Yesterday 12 PM/); }
    assert.deepEqual(await p.$$eval('.vr-a a', (a) => a.map((x) => x.getAttribute('href'))), ['https://wa.me/60123456789', 'https://wa.me/60132223344']);
    assert.ok(await p.evaluate(() => { const v = document.querySelector('.vr'), c = document.querySelector('#er-main .hm-t.c9'); return v.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING; }), 'before the venue chips');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-vreq-${theme}-${w}.png`, fullPage: true });
    assert.deepEqual(await p.evaluate(low, '.vr'), []);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('.vr-a > *')].every((e) => e.getBoundingClientRect().right <= document.querySelector('.vr').getBoundingClientRect().right + 1)), 'buttons inside the card, no sideways scroll');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Venue requests: Set up opens Add a venue with the place picked, Open the venue marks it set up with the new venue; Dismiss marks dismissed', async () => {
    const { ctx, p, errs } = await go('dark', 1440, 'evenues');
    await p.click('[data-vr-set]'); await p.waitForTimeout(900);
    assert.equal(await p.inputValue('#se-place'), 'Kopi Pagi Bangsar'); assert.equal(await p.inputValue('#se-contact'), 'Mei Ling Tan'); assert.equal(await p.inputValue('#se-phone'), '12 345 6789');
    await p.click('[data-sd="1"]'); await p.click('[data-sv="live"]'); await p.waitForTimeout(1200);   // v277: a real venue needs a time
    const mk = (await rpc(p, 'earn_venue_request_mark')).pop(); const req = await p.evaluate(() => window.__vreqs[0].id);
    assert.equal(mk.p_id, req); assert.equal(mk.p_status, 'set_up'); await p.waitForTimeout(300); assert.deepEqual(await p.evaluate(() => window.__po.filter((x) => x.action === 'panel_earn_live')), [{ action: 'panel_earn_live', request_id: req }]); assert.match(mk.p_venue, /^[0-9a-f-]{36}$/);
    await p.waitForSelector('#stk-ven'); await p.click('[data-sv="list"]').catch(() => {}); await p.waitForSelector('.vr');   // v283: it opens the venue at its stickers, and Back is the list
    assert.doesNotMatch(await p.innerText('.vr'), /Kopi Pagi Bangsar/);
    await p.click('[data-vr]'); await p.waitForTimeout(200);
    const side = await p.innerText('#er-side'); assert.match(side, /Roti Bakar Kampung/); assert.match(side, /On Suna\s*No, typed in/); assert.match(side, /hafiz@example\.test/);
    await p.click('#er-side [data-vr-do="off"]'); await p.click('.cm-box [data-yes]'); await p.waitForTimeout(700);
    assert.deepEqual((await rpc(p, 'earn_venue_request_mark')).pop(), { p_id: await p.evaluate(() => window.__vreqs[1].id), p_status: 'dismissed' });
    assert.match(await p.innerText('.vr'), /Requests\s*Turned down 1\s*No requests/);
    await p.click('[data-er-addv]').catch(() => {}); await p.waitForTimeout(100);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
