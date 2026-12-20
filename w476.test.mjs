// W-476 (Ops - Design frames 4D and 6E, Brian approved 20 Dec 12:09): Panel > Campaigns (the home page spot: list with
// one switch on at a time, Live on unaryx.com, the editor with a photo upload, Save, Delete) and Scan and Earn > Venues >
// Venue requests (WhatsApp, Set up into Add a venue then marked set up, Dismiss). Light and dark, 1440 and 390.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w476');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
await t('markup: Campaigns is its own page after Scan and Earn, admin only; build in step in both files', () => {
  const a = html.indexOf("['earn', 'Scan and Earn', 'earn',"), b = html.indexOf("['campaigns', 'Campaigns', 'campaigns', [['sitec', 'Home page spot', 'home']]]"), c = html.indexOf("['explore', 'Explore Malaysia', 'explore',");
  assert.ok(a > 0 && b > a && c > b, 'after Scan and Earn, before Explore');
  assert.match(html, /\$\('menu-sitec'\)\.hidden = !profile\.is_admin;/); assert.match(html, /\$\('menu-sitec'\)\.hidden = !\(profile && profile\.is_admin\);/);
  const bv = html.match(/const BUILD = '(field-v\d+)'/)[1]; assert.ok(Number(bv.slice(7)) >= 178); assert.match(readFileSync(new URL('./public/field-sw.js', import.meta.url), 'utf8'), new RegExp(`CACHE_VERSION = '${bv}'`));
  const blk = html.slice(html.indexOf('/* ── W-476 (Ops - Design frame 4D'), html.indexOf('async function bzLoad() {'));
  assert.doesNotMatch(blk, /·/); assert.ok(blk.length > 2000);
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
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`Campaigns ${theme} ${w}: the list, Live on unaryx.com, the editor; switching one on turns the other off; 4.5:1`, async () => {
    const { ctx, p, errs } = await go(theme, w, 'sitec');
    assert.equal(await p.isVisible('#pane-sitec'), true);
    if (w === 1440) assert.equal(await p.innerText('#pn-h1'), 'Campaigns');
    const list = await p.innerText('.sc2-list'); assert.match(list, /Scan and Earn\s*5 Jan to 28 Feb[\s\S]*Chinese New Year 2027\s*10 Feb to 24 Feb/);
    assert.deepEqual(await p.$$eval('.sc2-row .sc-sw', (a) => a.map((x) => x.getAttribute('aria-checked'))), ['true', 'false']);
    assert.match(await p.innerText('.sc2-prev'), /Scan and Earn\s*RM3 for your first venue\s*See how it works \u203a/);
    assert.equal(await p.inputValue('#sc2-t'), 'Scan and Earn'); assert.equal(await p.inputValue('#sc2-s'), '2027-01-05'); assert.equal(await p.inputValue('#sc2-e'), '2027-02-28');
    assert.equal(await p.inputValue('#sc2-l'), 'unaryx.com/kl/scan-and-earn');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-campaigns-${theme}-${w}.png`, fullPage: true });
    assert.deepEqual(await p.evaluate(low, '#pane-sitec'), []);
    await p.click('.sc2-row:nth-child(2) .sc-sw'); await p.waitForTimeout(400);
    assert.deepEqual((await rpc(p, 'campaign_set_active')).pop(), { p_id: await p.evaluate(() => window.__camps[1].id), p_on: true });
    assert.deepEqual(await p.$$eval('.sc2-row .sc-sw', (a) => a.map((x) => x.getAttribute('aria-checked'))), ['false', 'true']);
    assert.match(await p.innerText('.sc2-prev'), /Chinese New Year 2027/);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Campaigns: edit and Save sends the fields in KL days; Add a campaign needs a title; a photo goes to country-media/site-campaigns; Delete asks twice', async () => {
    const { ctx, p, errs } = await go('dark', 1440, 'sitec');
    await p.evaluate(() => { window.__up = []; const f = window.fetch; window.fetch = function (i) { const u = String((i && i.url) || i); if (/storage\/v1\/object\/country-media\//.test(u)) window.__up.push(u.replace(/^.*object\//, '')); return f.apply(this, arguments); }; });
    await p.fill('#sc2-k', 'RM3 for your first cafe'); await p.fill('#sc2-e', '2027-03-01');
    await p.setInputFiles('#sc2-file', new URL('./public/cp/coin-face.png', import.meta.url).pathname); await p.waitForTimeout(400);
    const up = await p.evaluate(() => window.__up); assert.equal(up.length, 1); assert.match(up[0], /^country-media\/site-campaigns\/[a-z0-9]+\.png$/);
    assert.match(await p.innerText('#sc2-pn'), /^[a-z0-9]+\.png$/);
    await p.click('[data-sc-save]'); await p.waitForTimeout(400);
    const sv = (await rpc(p, 'campaign_save')).pop().p;
    assert.equal(sv.id, await p.evaluate(() => window.__camps[0].id));
    assert.equal(sv.key_line, 'RM3 for your first cafe'); assert.equal(sv.starts_at, '2027-01-05T00:00:00+08:00'); assert.equal(sv.ends_at, '2027-03-01T23:59:59+08:00');
    assert.match(sv.photo_url, /\/storage\/v1\/object\/public\/country-media\/site-campaigns\/[a-z0-9]+\.png$/);
    assert.match(await p.innerText('.sc2-list'), /5 Jan to 1 Mar/);
    await p.click('[data-sc-new]'); assert.match(await p.innerText('.sc2-ed h2'), /New campaign/);
    assert.equal(await p.inputValue('#sc2-t'), ''); await p.click('[data-sc-save]'); assert.equal(await p.innerText('#sc2-msg'), 'Add a title.');
    assert.equal(await p.evaluate(() => document.activeElement.id), 'sc2-t');
    await p.fill('#sc2-t', 'Ramadan in KL'); await p.fill('#sc2-s', '2027-02-18'); await p.fill('#sc2-e', '2027-02-10'); await p.click('[data-sc-save]');
    assert.equal(await p.innerText('#sc2-msg'), 'The last day is before the first.');
    await p.fill('#sc2-e', '2027-03-19'); await p.click('[data-sc-save]'); await p.waitForTimeout(400);
    const nw = (await rpc(p, 'campaign_save')).pop().p; assert.equal(nw.id, undefined); assert.equal(nw.title, 'Ramadan in KL'); assert.equal(nw.button_text, 'See how it works');
    assert.match(await p.innerText('.sc2-list'), /Ramadan in KL\s*18 Feb to 19 Mar/); assert.match(await p.innerText('.sc2-ed h2'), /Ramadan in KL/);
    await p.click('[data-sc-del]'); assert.equal(await p.innerText('[data-sc-del]'), 'Delete it for good'); assert.equal((await rpc(p, 'campaign_archive')).length, 0);
    await p.click('[data-sc-del]'); await p.waitForTimeout(400); assert.equal((await rpc(p, 'campaign_archive')).length, 1);
    assert.doesNotMatch(await p.innerText('.sc2-list'), /Ramadan/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`Venue requests ${theme} ${w}: above the venues, WhatsApp to wa.me, 4.5:1`, async () => {
    const { ctx, p, errs } = await go(theme, w, 'evenues');
    const card = await p.innerText('.vr'); assert.match(card, /Venue requests/); assert.match(card, /Kopi Pagi Bangsar\s*Mei Ling Tan/); assert.match(card, /Roti Bakar Kampung\s*Hafiz Rahman/);
    if (w === 1440) { assert.match(card, /Weekday afternoons\s*Today, 1:10 PM/); assert.match(card, /Weekends\s*Yesterday, 12:00 PM/); }
    assert.deepEqual(await p.$$eval('.vr-a a', (a) => a.map((x) => x.getAttribute('href'))), ['https://wa.me/60123456789', 'https://wa.me/60132223344']);
    assert.ok(await p.evaluate(() => { const v = document.querySelector('.vr'), c = document.querySelector('.er-chips2'); return v.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING; }), 'before the venue chips');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-vreq-${theme}-${w}.png`, fullPage: true });
    assert.deepEqual(await p.evaluate(low, '.vr'), []);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('.vr-a > *')].every((e) => e.getBoundingClientRect().right <= document.querySelector('.vr').getBoundingClientRect().right + 1)), 'buttons inside the card, no sideways scroll');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Venue requests: Set up opens Add a venue with the place picked, Open the venue marks it set up with the new venue; Dismiss marks dismissed', async () => {
    const { ctx, p, errs } = await go('dark', 1440, 'evenues');
    await p.click('[data-vr-set]'); await p.waitForTimeout(200);
    assert.match(await p.innerText('#er-side'), /Set up Kopi Pagi Bangsar\s*Mei Ling Tan asked today, 1:10 PM/);
    assert.equal(await p.inputValue('#ev-q'), 'Kopi Pagi Bangsar');
    await p.click('[data-ev-save="open"]'); await p.waitForTimeout(500);
    const mk = (await rpc(p, 'earn_venue_request_mark')).pop(); const req = await p.evaluate(() => window.__vreqs[0].id);
    assert.equal(mk.p_id, req); assert.equal(mk.p_status, 'set_up'); assert.match(mk.p_venue, /^[0-9a-f-]{36}$/);
    assert.doesNotMatch(await p.innerText('.vr'), /Kopi Pagi Bangsar/);
    await p.click('[data-vr]'); await p.waitForTimeout(200);
    const side = await p.innerText('#er-side'); assert.match(side, /Roti Bakar Kampung/); assert.match(side, /On Suna\s*No, typed in/); assert.match(side, /hafiz@example\.test/);
    await p.click('[data-vr-dis]'); await p.waitForTimeout(500);
    assert.deepEqual((await rpc(p, 'earn_venue_request_mark')).pop(), { p_id: await p.evaluate(() => window.__vreqs[1].id), p_status: 'dismissed' });
    assert.equal(await p.$('.vr'), null, 'no requests left: no card');
    await p.click('[data-er-addv]').catch(() => {}); await p.waitForTimeout(100);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
