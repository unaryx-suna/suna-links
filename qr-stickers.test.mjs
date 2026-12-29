// QR stickers (Ops - Design 28 Dec 11:30, Dex 11:31): the list, the sheet, the venue page and staff.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('qr-stickers');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const L = new Function(html.split('/* STK-LOGIC-START */')[1].split('/* STK-LOGIC-END */')[0] + '\nreturn { stkRead, stkNot, stkErr };')();
await t('the scanner reads our link only: any case, with or without www', () => {
  for (const s of ['https://unaryx.com/c/QDCEZB', 'https://www.unaryx.com/c/qdcezb', 'HTTPS://UNARYX.COM/C/QDCEZB', 'unaryx.com/c/qdcezb/', 'https://unaryx.com/c/QDCEZB?x=1']) assert.equal(L.stkRead(s), 'QDCEZB', s);
  for (const s of ['', 'QDCEZB', 'https://unaryx.com.evil.test/c/QDCEZB', 'https://evil.test/unaryx.com/c/QDCEZB', 'https://unaryx.com/e/QDCEZB', 'https://unaryx.com/c/QDCEZB/x', 'https://notunaryx.com/c/QDCEZB']) assert.equal(L.stkRead(s), null, s);
});
await t('words for what can’t be used, and for refusals', () => {
  assert.equal(L.stkNot({ state: 'none' }), 'Not one of our stickers'); assert.equal(L.stkNot({ state: 'card' }), 'This is a card, not a sticker'); assert.equal(L.stkNot({ state: 'other', what: 'checkpoint' }), 'Already used for a checkpoint'); assert.equal(L.stkNot({ state: 'other', what: 'event' }), 'Already used for an event'); assert.equal(L.stkNot({ state: 'unused' }), '');
  assert.match(L.stkErr('used'), /just added/); assert.match(L.stkErr('changed'), /just changed/); assert.match(L.stkErr('net'), /Try again/);
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p.startsWith('/panel')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const errs = [];
  const open = async (w, path = '/panel/campaigns/stickers', more = '', scheme = 'light', cam = true) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 900 ? 844 : 900 }, colorScheme: scheme, permissions: cam ? ['camera'] : [] }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), scheme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    if (!cam) await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('no')); });
    await p.goto('http://localhost:' + srv.address().port + path + '?fixture=1' + more); await p.waitForTimeout(1800); return p;
  };
  const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + n + '.png' }); };
  const calls = (p, n) => p.evaluate((x) => (window.__stk || []).filter((c) => c[0] === x).map((c) => c[1]), n);
  const see = (p, raw) => p.evaluate((x) => { drReader = async () => x; }, raw);   // what the camera sees
  const p = await open(1440);

  await t('the list: counts, 50 at a time', async () => {
    assert.match((await p.locator('#stk-ch').innerText()).replace(/\s+/g, ' '), /All 504 Unused 498 In use 6/); assert.equal(await p.locator('#stk-rows .hm-r').count(), 50); await shot(p, 'list-1440');
    assert.match(await p.locator('#stk-rows .hm-r').first().innerText(), /98X9WD[\s\S]*Kopi Corner[\s\S]*Aina[\s\S]*Change/);
    await p.locator('[data-stk-more]').click(); await p.waitForTimeout(400); assert.equal(await p.locator('#stk-rows .hm-r').count(), 100);
  });
  await t('a checkpoint says what it is and has no button', async () => { const r = p.locator('#stk-rows .hm-r', { hasText: 'CHKPT2' }); assert.match(await r.innerText(), /Checkpoint/); assert.equal(await r.locator('button').count(), 0); });
  await t('In use, and search by venue then by number; typing keeps the cursor', async () => {
    await p.locator('[data-stk-state="used"]').click(); await p.waitForTimeout(400); assert.equal(await p.locator('#stk-rows .hm-r').count(), 6);
    await p.locator('#stk-q').pressSequentially('kopi', { delay: 30 }); await p.waitForTimeout(600); assert.equal(await p.locator('#stk-rows .hm-r').count(), 2); assert.equal(await p.evaluate(() => document.activeElement.id), 'stk-q');
    await p.locator('[data-stk-state="all"]').click(); await p.locator('#stk-q').fill('qdce'); await p.waitForTimeout(600); assert.equal(await p.locator('#stk-rows .hm-r').count(), 1);
  });
  await t('Add a venue: nothing saves until one is picked, then the row changes', async () => {
    await p.locator('[data-stk-open="QDCEZB"]').click(); await p.waitForTimeout(500); assert.equal(await p.locator('.stk [data-save]').isDisabled(), true);
    await p.locator('.stk [data-vq]').fill('laksa'); await p.waitForTimeout(500); await p.locator('.stk [data-v]').first().click(); assert.equal(await p.locator('.stk [data-save]').innerText(), 'Add to Laksa Lab'); await shot(p, 'add-1440');
    await p.locator('.stk [data-save]').click(); await p.waitForTimeout(600); assert.equal(await p.locator('.stk').count(), 0); assert.match(await p.locator('#stk-rows').innerText(), /Laksa Lab[\s\S]*Change/); assert.match(await p.locator('#pl-toast').innerText(), /Added to Laksa Lab/);
  });
  await t('Change sends the venue it was showing; Remove asks first', async () => {
    await p.locator('[data-stk-open="QDCEZB"]').click(); await p.waitForTimeout(500); await shot(p, 'change-1440'); await p.locator('.stk [data-vq]').fill('roti'); await p.waitForTimeout(500); await p.locator('.stk [data-v]').first().click(); await p.locator('.stk [data-save]').click(); await p.waitForTimeout(600);
    const c = (await calls(p, 'panel_sticker_set')).pop(); assert.ok(c.p_was && c.p_venue && c.p_was !== c.p_venue);
    const n = (await calls(p, 'panel_sticker_set')).length; await p.locator('[data-stk-open="QDCEZB"]').click(); await p.waitForTimeout(500); await p.locator('.stk [data-off]').click(); await p.waitForTimeout(200); assert.equal((await calls(p, 'panel_sticker_set')).length, n); assert.match(await p.locator('.cm-box').innerText(), /Remove QDCEZB from Roti House\?[\s\S]*Keep it[\s\S]*Remove/); await shot(p, 'off-1440');
    await p.locator('.cm-box [data-yes]').click(); await p.waitForTimeout(600); assert.equal((await calls(p, 'panel_sticker_set')).pop().p_venue, null); assert.match(await p.locator('#stk-rows').innerText(), /Unused/); assert.equal(await p.locator('.stk').count(), 0);
  });
  await t('somebody else first: nothing is overwritten and the sheet shows whose it is now', async () => {
    await p.locator('[data-stk-open="QDCEZB"]').click(); await p.waitForTimeout(500); await p.evaluate(() => { const x = window.__stkR.find((r) => r.code === 'QDCEZB'); x.v = window.__stkV[0].id; x.at = new Date().toISOString(); x.by = 'Mei'; });
    await p.locator('.stk [data-v]').nth(1).click(); await p.locator('.stk [data-save]').click(); await p.waitForTimeout(700); assert.match(await p.locator('.stk').innerText(), /Now at Kopi Corner[\s\S]*just changed/); await p.keyboard.press('Escape'); assert.equal(await p.locator('.stk').count(), 0);
  });
  await t('a failed save says so and can be pressed again', async () => {
    await p.locator('#stk-q').fill('ngpuf4'); await p.waitForTimeout(600); await p.locator('[data-stk-open="NGPUF4"]').click(); await p.waitForTimeout(500); await p.locator('.stk [data-v]').first().click(); await p.evaluate(() => { window.__stkFail = 'x'; }); await p.locator('.stk [data-save]').click(); await p.waitForTimeout(500);
    assert.match(await p.locator('.stk').innerText(), /Didn’t save\. Try again\./); await p.evaluate(() => { window.__stkFail = null; }); assert.equal(await p.locator('.stk [data-save]').isDisabled(), false); await p.locator('.stk [data-x]').click();
  });
  await t('Scan and Earn opens it; Back returns', async () => { await p.locator('[data-stk-back]').click(); await p.waitForTimeout(1500); await shot(p, 'campaigns-1440'); await p.locator('[data-se-go="stickers"]').click(); await p.waitForTimeout(900); assert.match(p.url(), /campaigns\/stickers/); assert.equal(await p.locator('#stk-rows .hm-r').count(), 50); });

  await t('the venue’s page: its numbers, and Add a sticker with the venue picked', async () => {
    const q = await open(390, '/panel/earn/venues'); await q.evaluate(async () => { const v = seRows.find((x) => !x.gone && !/^\[QA/.test(x.name)); await erVenuePage(v.id); }); await q.waitForTimeout(800);
    const name = await q.evaluate(() => seEd.v.name); assert.equal(await q.locator('#stk-ven [data-stk-open]').count(), 0); await see(q, 'https://unaryx.com/c/hmjgqn'); await q.locator('[data-stk-add]').click(); await q.waitForTimeout(1500);
    assert.match(await q.locator('.stk h3').innerText(), /HMJGQN/); assert.equal(await q.locator('.stk [data-save]').innerText(), 'Add to ' + name); await q.locator('.stk [data-save]').click(); await q.waitForTimeout(700);
    assert.equal(await q.locator('#stk-ven .vp-q strong').innerText(), 'HMJGQN'); if (SHOTS) { await q.locator('#stk-ven').scrollIntoViewIfNeeded(); await q.waitForTimeout(6000); await shot(q, 'venue-390'); }
    await q.locator('#stk-ven [data-stk-open]').click(); await q.waitForTimeout(500); assert.match(await q.locator('.stk').innerText(), new RegExp('Now at ' + name)); await q.context().close();
  });
  for (const [w, scheme] of [[390, 'light'], [360, 'dark'], [390, 'dark']]) await t('on a phone (' + w + ' ' + scheme + '): scan, the camera stops, 44 px targets, no sideways scroll', async () => {
    const q = await open(w, '/panel/campaigns/stickers', '', scheme); assert.ok(await q.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1)); await shot(q, 'list-' + w + '-' + scheme);
    await see(q, ''); await q.locator('[data-stk-scan]').click(); await q.waitForTimeout(1200); assert.equal(await q.locator('.stk-cam').isVisible(), true); await shot(q, 'scan-' + w + '-' + scheme); await q.evaluate(() => { window.__tr = document.querySelector('.stk video').srcObject.getTracks()[0]; });
    await q.locator('.stk [name="no"]').fill('98x9wd'); await q.locator('.stk [data-find]').click(); await q.waitForTimeout(600); assert.equal(await q.evaluate(() => window.__tr.readyState), 'ended'); assert.match(await q.locator('.stk').innerText(), /Now at Kopi Corner[\s\S]*Added [\s\S]*by Aina/); await shot(q, 'used-' + w + '-' + scheme);
    const small = await q.evaluate(() => [...document.querySelectorAll('.stk button, #stk-rows button, #stk-ch button')].map((e) => { const r = e.getBoundingClientRect(); return r.width < 44 || r.height < 44 ? e.textContent + ' ' + r.width + 'x' + r.height : null; }).filter(Boolean)); assert.deepEqual(small, []); await q.context().close();
  });
  await t('a stranger’s QR stays in the scanner; no camera asks for the number', async () => {
    const q = await open(390); await see(q, 'https://example.test/x'); await q.locator('[data-stk-scan]').click(); await q.waitForTimeout(1500); assert.match(await q.locator('.stk').innerText(), /Not one of our stickers/); assert.equal((await calls(q, 'panel_sticker_get')).length, 0); await q.locator('.stk [data-x]').click(); assert.equal(await q.evaluate(() => document.querySelectorAll('.stk').length), 0); await q.context().close();
    const n = await open(390, undefined, '', 'light', false); await n.locator('[data-stk-scan]').click(); await n.waitForTimeout(900); assert.match(await n.locator('.stk').innerText(), /No camera\. Type the number\./); await n.locator('.stk [name="no"]').fill('ZZZZZZ'); await n.keyboard.press('Enter'); await n.waitForTimeout(500); assert.match(await n.locator('.stk').innerText(), /Not one of our stickers[\s\S]*Scan another/); await n.context().close();
  });
  await t('staff: the row only with the right; they fill an unused one and only read a used one', async () => {
    const s0 = await open(390, '/field', '&as=staff'); await s0.evaluate(() => { smTab = 'me'; smRender(); }); await s0.waitForTimeout(700); assert.doesNotMatch(await s0.locator('#sm-me').innerText(), /QR stickers/); await s0.context().close();
    const s = await open(390, '/field', '&as=staff&areas=on'); await s.evaluate(() => { smTab = 'me'; smRender(); }); await s.waitForTimeout(700); assert.equal((await s.locator('#sa-work .sa-row', { hasText: 'QR stickers' }).innerText()).replace(/\s*›\s*/, ''), 'QR stickers'); await see(s, 'https://www.unaryx.com/c/98X9WD'); await s.locator('#sa-work .sa-row', { hasText: 'QR stickers' }).click(); await s.waitForTimeout(1500);
    assert.match(await s.locator('.stk').innerText(), /Now at Kopi Corner/); assert.equal(await s.locator('.stk [data-save], .stk [data-off], .stk [data-vq]').count(), 0); await shot(s, 'staff-used-390');
    await see(s, 'https://unaryx.com/c/QDCEZB'); await s.locator('.stk [data-scan]').click(); await s.waitForTimeout(1500); await s.locator('.stk [data-vq]').fill('laksa'); await s.waitForTimeout(500); await s.locator('.stk [data-v]').first().click(); await shot(s, 'staff-add-390'); assert.ok(await s.evaluate(() => { const lum = (c) => { const [r, g, b] = c.match(/\d+/g).map(Number); return (r * 3 + g * 6 + b) / 2550; }, sh = document.querySelector('.stk-sh'); return Math.abs(lum(getComputedStyle(sh).backgroundColor) - lum(getComputedStyle(sh.querySelector('h3')).color)) > .5; }), 'the number reads on the sheet in light'); await s.locator('.stk [data-save]').click(); await s.waitForTimeout(600); assert.match(await s.locator('#pl-toast').innerText(), /Added to Laksa Lab/); await s.context().close();
  });
  await t('no page errors', () => { assert.deepEqual(errs, []); });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ all passed\n');
process.exit(bad ? 1 : 0);
