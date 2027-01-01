// W-450 Scan and Earn venue code page (Brian approved 17 Dec 10:07; claude/design/rm1-landing-1712/rm1-landing-v2.png): app.unaryx.com/rm1/<code>
// states open / taken / retired / off from earn_code_page, the plain open state before that read exists, never the code on screen, ct=rm1 on
// the store links, earners hidden under 10, the laptop view with a QR. `node w450.test.mjs` (browser part: PLAYWRIGHT_PATH). SHOTS=<dir>.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import handler, { render, readCode } from './api/rm1.js';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w450');
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const CODE = 'QAx7k2';
const PH = 'https://voogrbonwmvfwtgzzrxc.supabase.co/storage/v1/object/public/landmark-covers/x.jpg';
const NEAR = [{ name: 'Gudang Lama', photo_url: PH, m: 400, first_sen: 100 }, { name: 'Rumah Teh Sri', photo_url: PH, m: 900 }, { name: 'Dapur Senja', photo_url: PH, m: 1200 }];
const STATES = {
  plain: null,
  open: { state: 'open', venue: { name: 'Kopi Tepi Tasik', area: 'Bangsar', photo_url: PH }, first_sen: 100, bonus_sen: 10, earners_week: 41 },
  taken: { state: 'taken', venue: { name: 'Kopi Tepi Tasik', area: 'Bangsar', photo_url: PH }, first_sen: 100, bonus_sen: 10, near: NEAR, earners_week: 41 },
  retired: { state: 'retired', near: NEAR },
  off: { state: 'off' },
};
const visible = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');

await t("open (W-477 v3): 'Join Scan and Earn' with no amount (Brian 26 Dec), the venue card, the scan photo, Get Suna (App Store on an iPhone), 'I have Suna. Open it', How Scan and Earn works", () => {
  const h = render({ data: { ...STATES.open, welcome_gift_sen: 500 }, ua: IPHONE, link: `https://app.unaryx.com/rm1/${CODE}`, code: CODE });
  assert.match(h, /<h1 class="v3-h">Join Scan and Earn<\/h1>/);
  assert.match(h, /<div class="sv-card"><img src="[^"]+" alt=""><div><b>Kopi Tepi Tasik<\/b><small id="sv-line" class="sv-wait">Saving your scan here<\/small><\/div><button id="sv-again" class="sv-again" type="button" hidden>Try again<\/button><\/div>/);
  assert.match(h, /<img class="v3-ph" src="\/rm1\/scan\.jpg"/);
  assert.match(h, /<a class="v3-b p" id="get" href="https:\/\/apps\.apple\.com\/app\/id6759053765\?pt=128539200&ct=rm1&mt=8" rel="noopener">Get Suna<\/a>/);
  assert.match(h, /<a class="v3-b s" id="open" href="suna:\/\/rm1\/[^"]+">I have Suna\. Open it<\/a><a class="v3-how" href="https:\/\/unaryx\.com\/kl\/scan-and-earn">How Scan and Earn works<\/a>/);
  assert.doesNotMatch(visible(h), /RM1|RM0\.10|people/);
  assert.match(h, /<title>Join Scan and Earn · Suna<\/title>/);
  assert.equal(render({ data: { ...STATES.open, welcome_gift_sen: 800 }, ua: IPHONE, code: CODE, link: 'x' }).includes('RM8'), false, 'the server\'s amount is never shown');
});
await t('never the code on screen; never who scanned', () => {
  for (const [k, d] of Object.entries(STATES)) { const h = render({ data: d, ua: IPHONE, link: `https://app.unaryx.com/rm1/${CODE}`, code: CODE }); assert.doesNotMatch(visible(h), new RegExp(CODE), k); }
});
await t('taken: the same v3 page (the RM0.10 bonus is off); Google Play first on Android', () => {
  const h = render({ data: { ...STATES.taken, welcome_gift_sen: 500 }, ua: ANDROID, code: CODE, link: 'x' });
  assert.match(h, /<h1 class=\"v3-h\">Join Scan and Earn<\/h1>/); assert.doesNotMatch(visible(h), /RM0\.10|Bonus|Still RM1/);
  assert.match(h, /id="get" href="https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.unaryx\.suna&referrer=utm_source%3Drm1[^"]*"/);
});
await t("retired: Pipi, 'This code has retired', 'Still near you'; off: 'starts soon', no wallet card, the map, see what's on", () => {
  const r = visible(render({ data: STATES.retired, ua: IPHONE, code: CODE, link: 'x' }));
  assert.match(r, /This code has\s+retired\s+Still near you/);
  const o = visible(render({ data: STATES.off, ua: IPHONE, code: CODE, link: 'x' }));
  assert.match(o, /Scan and Earn\s+starts soon[\s\S]*See what's on near you/); assert.doesNotMatch(o, /Things to do|on a break|Your earnings|still on/);
});
await t("paused (earn_code_page's own state) shows the break page, never 'Get RM1'", () => {
  const h = visible(render({ data: { state: 'paused' }, ua: IPHONE, code: CODE, link: 'x' }));
  assert.match(h, /Scan and Earn is\s+on a break\s+Your earnings\s+Safe\s+Cash out any time\s+In the app[\s\S]*Things to do near you are still on/); assert.doesNotMatch(h, /Get RM1|starts soon/);
});
await t('before the read exists: the plain open state, no amount, no venue card; only our storage images', () => {
  const h = render({ data: null, ua: IPHONE, code: CODE, link: 'x' });
  assert.match(h, /<h1 class="v3-h">Join Scan and Earn<\/h1>/); assert.doesNotMatch(h, /class="sv-card"/);
  assert.doesNotMatch(render({ data: { ...STATES.open, venue: { name: 'X', photo_url: 'https://evil.example/p.jpg' } }, ua: IPHONE, code: CODE, link: 'x' }), /evil\.example/);
});
await t('the handler: a code reads earn_code_page with the code; a malformed one is the retired page and reads nothing; noindex', async () => {
  const seen = []; const real = globalThis.fetch;
  globalThis.fetch = async (u, o) => { seen.push([String(u), o && o.body]); return new Response(JSON.stringify(STATES.open), { status: 200 }); };
  try {
    const call = async (url) => { let body = '', hd = {}; await handler({ url, headers: { 'user-agent': IPHONE } }, { setHeader(k, v) { hd[k] = v; }, status() { return this; }, end(b) { body = b; } }); return { body, hd }; };
    const a = await call(`/api/rm1?code=${CODE}`); assert.match(a.body, /Kopi Tepi Tasik/); assert.equal(a.hd['X-Robots-Tag'], 'noindex');
    assert.equal(seen.length, 1); assert.match(seen[0][0], /\/rest\/v1\/rpc\/earn_code_page$/); assert.equal(JSON.parse(seen[0][1]).p_code, CODE);
    const b = await call('/api/rm1?code=%3Cscript%3E'); assert.match(b.body, /This code has/); assert.equal(seen.length, 1);
    globalThis.fetch = async () => new Response('{"code":"PGRST202"}', { status: 404 }); assert.equal(await readCode(CODE), null, 'no read yet: null');
  } finally { globalThis.fetch = real; }
});
await t('the route: /rm1/<code> goes to the page; the app link still claims /rm1/*', () => {
  const v = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url))); const r = (v.rewrites || []).find((x) => x.source === '/rm1/:path*');
  assert.equal(r.destination, '/api/rm1?code=:path*');
  assert.match(readFileSync(new URL('./public/.well-known/apple-app-site-association', import.meta.url), 'utf8'), /"\/rm1\/\*"/);
});

let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const srv = createServer((req, res) => { const u = new URL(req.url, 'http://x'); const m = /^\/state\/(\w+)$/.exec(u.pathname);
    if (m) { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(render({ data: STATES[m[1]], ua: req.headers['user-agent'] || '', link: `https://app.unaryx.com/rm1/${CODE}`, code: CODE }).replace(/https:\/\/voogrbonwmvfwtgzzrxc[^"')]+x\.jpg/g, '/rm1/cam.jpg').replace(/https:\/\/unaryx\.com\/api\/qr\?rm1=[^"]+/g, '/rm1/icon.png')); }
    const f = new URL('./public' + u.pathname, import.meta.url); if (!existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': u.pathname.endsWith('.css') ? 'text/css' : u.pathname.endsWith('.svg') ? 'image/svg+xml' : u.pathname.endsWith('.png') ? 'image/png' : u.pathname.endsWith('.jpg') ? 'image/jpeg' : 'font/woff2' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  for (const w of [390, 1440]) await t(`${w}: every state renders without errors or sideways scroll; the laptop shows the QR, the phone the buttons`, async () => {
    for (const k of Object.keys(STATES)) {
      const ctx = await b.newContext({ viewport: { width: w, height: 900 }, userAgent: w < 600 ? IPHONE : undefined }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(`http://localhost:${srv.address().port}/state/${k}`); await p.waitForTimeout(1600);
      assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1), `${k} ${w}: no sideways scroll`);
      if (w > 900 && ['open', 'taken', 'plain'].includes(k)) { assert.equal(await p.locator('.dq').isVisible(), true, 'QR'); assert.equal(await p.locator('.v3-cta').isVisible(), false); }
      if (w < 900 && ['open', 'taken'].includes(k)) assert.equal(await p.locator('.v3-cta').isVisible(), true);
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${w}-${k}.png`, fullPage: true });
      assert.deepEqual(errs, []); await ctx.close();
    }
  });
  await t('reduced motion: no animation runs', async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' }); const p = await ctx.newPage();
    await p.goto(`http://localhost:${srv.address().port}/state/open`); await p.waitForTimeout(500);
    const running = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getTiming().iterations === Infinity).length);
    assert.equal(running, 0); await ctx.close();
  });
  await b.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
