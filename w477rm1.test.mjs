// W-477 (Ops - Design 20 Dec, Brian approved 12:23; Figma 3963:8303): the venue code page saves the scan before Suna is
// installed. On a phone: a token kept for the code, earn_save_scan with the location ('Your scan here is saved'), the token in
// the Play install referrer (earn_token=, A-174) and in 'I have Suna. Open it' (suna://rm1/<code>?t=). A token saved earlier
// reads back without the location. Too far, location refused and a failed call say so and retry on tap. A computer never saves.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { render } from './api/rm1.js';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w477rm1');
const CODE = 'kopikaki01', ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const DATA = { state: 'open', venue: { name: 'Kopi Kaki Collective', area: 'Bangsar' }, welcome_gift_sen: 500 };
await t('the page hands the script the code, the store and the server; no script on the break or retired pages', () => {
  const h = render({ data: DATA, ua: ANDROID, code: CODE, link: 'x' });
  assert.match(h, /window\.RM1=\{"code":"kopikaki01","android":true,"url":"https:\/\/voogrbonwmvfwtgzzrxc\.supabase\.co","key":"sb_publishable_[^"]+","play":"https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.unaryx\.suna"\}/);
  assert.match(h, /<script src="\/rm1\/save\.js" defer><\/script>/);
  for (const st of ['off', 'retired', 'paused']) assert.doesNotMatch(render({ data: { state: st }, ua: ANDROID, code: CODE, link: 'x' }), /save\.js/, st);
});
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
await t('no amount anywhere, in any state; an iPhone is told to come back after installing, Android is not (Google passes the scan on)', () => {
  const near = [{ name: 'Kopi Dua', m: 400, first_sen: 100 }];
  for (const state of ['open', 'taken', 'retired', 'off', 'paused']) for (const ua of [IPHONE, ANDROID]) { const h = render({ data: { ...DATA, state, near }, ua, code: CODE, link: 'x' }).replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' '); assert.doesNotMatch(h, /RM ?\d|and get/, state); }
  const ios = render({ data: DATA, ua: IPHONE, code: CODE, link: 'x' }); assert.match(ios, /Get Suna<\/a><p class="v3-back">Come back to this page after you install<\/p><a class="v3-b s" id="open"/); assert.match(ios, /<title>Join Scan and Earn · Suna/); assert.doesNotMatch(render({ data: DATA, ua: ANDROID, code: CODE, link: 'x' }), /Come back/);
});
let chromium = null;
try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const srv = createServer((q, r) => { const p = new URL(q.url, 'http://x').pathname;
    if (p === '/rm1/' + CODE) { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end(render({ data: DATA, ua: q.headers['user-agent'] || '', code: CODE, link: 'x' })); }
    const f = new URL('./public' + p, import.meta.url); if (!existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : p.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream' }); r.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const URL0 = `http://localhost:${srv.address().port}/rm1/${CODE}`;
  const b = await chromium.launch();
  const phone = async ({ geo = true, reply }) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, userAgent: ANDROID, isMobile: true, hasTouch: true, ...(geo ? { geolocation: { latitude: 3.1319, longitude: 101.6706 }, permissions: ['geolocation'] } : {}) });
    const calls = []; await ctx.route('**/rest/v1/rpc/earn_save_scan', (rt) => { const body = JSON.parse(rt.request().postData()); calls.push(body); const d = reply(body, calls.length); rt.fulfill(d === 500 ? { status: 500, body: '' } : { contentType: 'application/json', body: JSON.stringify(d) }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(URL0); await p.waitForTimeout(900);
    return { ctx, p, calls, errs };
  };
  const SAVED = { result: 'saved', venue: DATA.venue, welcome_gift_sen: 500 };
  await t('phone: saves with the location; the token rides in the Play referrer and the open link; the same token next visit, read back without asking', async () => {
    const kept = new Set(); const { ctx, p, calls, errs } = await phone({ reply: (bd) => (kept.has(bd.p_token) ? SAVED : bd.p_lat == null ? { result: 'problem', problem: 'location_needed' } : (kept.add(bd.p_token), SAVED)) });
    assert.equal(await p.textContent('#sv-line'), 'Your scan here is saved'); assert.equal(await p.getAttribute('#sv-line', 'class'), 'sv-ok');
    assert.equal(calls.length, 2); const tok = calls[1].p_token; assert.match(tok, /^[A-Za-z0-9_-]{16,64}$/);
    assert.deepEqual({ ...calls[1], p_token: 'T' }, { p_code: CODE, p_lat: 3.1319, p_lng: 101.6706, p_token: 'T', p_source: 'web' });
    for (const id of ['#get', '#get-top']) assert.equal(await p.getAttribute(id, 'href'), `https://play.google.com/store/apps/details?id=com.unaryx.suna&referrer=earn_token%3D${tok}%26utm_source%3Drm1%26utm_campaign%3Drm1`);
    assert.equal(await p.getAttribute('#open', 'href'), `suna://rm1/${CODE}?t=${tok}`);
    await p.reload(); await p.waitForTimeout(700);
    assert.equal(calls.length, 3); assert.equal(calls[2].p_token, tok); assert.equal(calls[2].p_lat, null, 'read back first');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('phone: too far says so and a tap tries again; refused location asks to allow it; a failed call offers a retry', async () => {
    let far = true;
    const a = await phone({ reply: (bd) => (bd.p_lat == null ? { result: 'problem', problem: 'location_needed' } : far ? { result: 'problem', problem: 'too_far', distance_m: 900 } : SAVED) });
    assert.equal(await a.p.textContent('#sv-line'), 'Your scan saves when you\u2019re here. Tap to try again');
    far = false; await a.p.click('.sv-card'); await a.p.waitForTimeout(500); assert.equal(await a.p.textContent('#sv-line'), 'Your scan here is saved'); await a.ctx.close();
    const c = await phone({ geo: false, reply: () => ({ result: 'problem', problem: 'location_needed' }) });
    assert.match(await c.p.textContent('#sv-line'), /^(Allow location to save your scan\. Tap to try again|Saving your scan here)$/); await c.ctx.close();
    const d = await phone({ reply: () => 500 }); assert.equal(await d.p.textContent('#sv-line'), 'We couldn\u2019t save your scan. Tap to try again'); await d.ctx.close();
  });
  if (process.env.SHOTS) await t('picture on an iPhone', async () => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, userAgent: IPHONE, isMobile: true }); await ctx.route('**/rest/v1/rpc/earn_save_scan', (rt) => rt.fulfill({ contentType: 'application/json', body: JSON.stringify(SAVED) })); const p = await ctx.newPage(); await p.goto(URL0); await p.waitForTimeout(700); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.screenshot({ path: process.env.SHOTS + '/rm1-iphone-390.png', fullPage: true }); await ctx.close(); });
  await t('computer: no save, no line; the QR block shows', async () => {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const calls = []; await ctx.route('**/rest/v1/rpc/earn_save_scan', (rt) => { calls.push(1); rt.fulfill({ body: '{}' }); });
    const p = await ctx.newPage(); await p.goto(URL0); await p.waitForTimeout(700);
    assert.equal(calls.length, 0); assert.equal(await p.isVisible('#sv-line'), false); assert.equal(await p.isVisible('.dq'), true); await ctx.close();
  });
  await b.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
