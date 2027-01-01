// W-614: the page behind a friend's Scan and Earn link. Run: [PLAYWRIGHT_PATH=...] [SHOTS=dir] node w614.test.mjs
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
import handler, { earnInvite, invitePage } from './api/invite.js';
const require = createRequire(import.meta.url); let bad = 0;
const t = async (n, f) => { try { await f(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
const K = 'a1b2c3d4e5f6a7b8c9', IP = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) Safari/604.1', AN = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130 Mobile Safari/537.36';
const LINE = /Joining Scan and Earn\? When it asks if a friend told you, type <b>aina<\/b>/; let shown = true, asked = [];
globalThis.fetch = async (u, o) => { asked.push([String(u), o && o.body]); if (/earn_invite_shown/.test(u)) { if (shown === 'down') throw new Error('down'); if (shown === 'missing') return new Response('{}', { status: 404 }); return new Response(JSON.stringify(shown)); }
  if (/invite_card/.test(u)) return new Response(JSON.stringify({ username: 'aina', countries: 3, places: 12, saves: [] })); return new Response('[]'); };
const call = async (url, ua = IP) => { asked = []; const o = { code: 0, h: {} }; await handler({ url, headers: { 'user-agent': ua } }, { status(c) { o.code = c; return this; }, setHeader(k, v) { o.h[k] = v; return this; }, end() { return this; }, send(b) { o.body = b; return this; } }); return o; };
await t('her own key and the switch on: the line, on both phones, no amount', async () => { for (const ua of [IP, AN]) { const r = await call('/u/aina?via=link&k=' + K, ua); assert.equal(r.code, 200); assert.match(r.body, LINE); assert.doesNotMatch(r.body, /RM ?\d/); } });
await t('the key goes on to Google Play, as before', async () => assert.ok((await call('/u/aina?via=link&k=' + K, AN)).body.includes('suna_invite_key%3D' + K)));
await t('switch off, no function yet, or no answer: the page as it was', async () => { for (const s of [false, null, 'down', 'missing', { a: 1 }]) { shown = s; const r = await call('/u/aina?via=link&k=' + K); assert.equal(r.code, 200); assert.doesNotMatch(r.body, /Scan and Earn/); } shown = true; });
await t('no key or a bad one: the server isn’t asked', async () => { for (const u of ['/u/aina', '/u/aina?via=link&k=zz']) { const r = await call(u); assert.doesNotMatch(r.body, /Scan and Earn/); assert.ok(!asked.some((a) => /earn_invite/.test(a[0]))); } });
await t('nothing is written: the page never calls earn_invite_open', async () => { await call('/u/aina?via=link&k=' + K); assert.ok(!asked.some((a) => /earn_invite_open/.test(a[0]))); });
await t('a name can’t break the page', () => assert.doesNotMatch(invitePage({ username: '<img src=x>', countries: 0, places: 0, saves: [] }, { device: 'ios', ct: 'invite-link', target: '', url: 'x', earn: true }), /<img src=x>/));
if (process.env.PLAYWRIGHT_PATH) await t('in a browser: fits at 320, 390 and 1440, the button in sight on a phone', async () => { const b = await require(process.env.PLAYWRIGHT_PATH).chromium.launch(); try { for (const [w, h, ua] of [[320, 640, IP], [390, 844, IP], [1440, 900, 'Mozilla/5.0 (Macintosh)']]) { const html = (await call('/u/aina?via=link&k=' + K, ua)).body, p = await b.newPage({ viewport: { width: w, height: h } });
  await p.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.pathname === '/x') return r.fulfill({ contentType: 'text/html', body: html }); const f = 'public' + decodeURIComponent(u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ path: f }) : r.abort(); });
  await p.goto('https://app.unaryx.com/x'); await p.evaluate(() => document.fonts.ready); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'too wide at ' + w);
  assert.equal(await p.$eval('.legal', (e) => getComputedStyle(e).color), 'rgb(92, 88, 115)', 'the company name can’t be read');
  if (w === 390) assert.ok(await p.$eval('.iv-get', (e) => e.getBoundingClientRect().bottom <= innerHeight), 'the button is below the fold'); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/earn-link-' + w + '.png' }); await p.close(); } } finally { await b.close(); } });
else console.log('  skip the browser check: no PLAYWRIGHT_PATH');
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
