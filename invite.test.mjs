// W-155: app.unaryx.com/u/<username> without Suna: a 302 by device, no page.
// Plain node: `node invite.test.mjs`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import handler, { ctFrom } from './api/invite.js';

let bad = 0;
const t = async (name, fn) => { try { await fn(); console.log('  ok   ' + name); } catch (e) { bad++; console.log('  FAIL ' + name + '\n       ' + e.message); } };
const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1',
  instagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0.0',
  ipad: 'Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
};
globalThis.fetch = async () => new Response('[]', { status: 200 });   // W-314: no public profile → the old redirect
const call = async (url, ua) => { const o = { code: 0, h: {}, body: null }; await handler({ url, headers: { 'user-agent': ua } }, { status(c) { o.code = c; return this; }, setHeader(k, v) { o.h[k] = v; return this; }, end(b) { o.body = b ?? ''; return this; }, send(b) { o.body = b; return this; } }); return o; };
const STORE = (ct) => `https://apps.apple.com/app/id6759053765?pt=128539200&ct=${ct}&mt=8`;

await t('iPhone, iPad, in-app browsers → the App Store: ct=invite-qr from a code, else invite-link; never the username', async () => {
  for (const ua of [UA.iphone, UA.instagram, UA.ipad]) {
    const q = (await call('/u/aina?via=qr', ua));
    assert.equal(q.code, 302);
    assert.equal(q.h.Location, STORE('invite-qr'));
    assert.equal((await call('/u/aina', ua)).h.Location, STORE('invite-link'));
    assert.equal((await call('/u/aina?via=share', ua)).h.Location, STORE('invite-link'));
    assert.doesNotMatch(q.h.Location, /aina/);
  }
  assert.equal(ctFrom('/u/aina?via=qr'), 'invite-qr');
});

await t('W-159: the App Store link has no storefront (/au/), as /get', async () => {
  for (const u of ['/u/aina', '/u/aina?via=qr', '/u/aina?ct=ask-invite']) {
    const l = (await call(u, UA.iphone)).h.Location;
    assert.doesNotMatch(l, /apps\.apple\.com\/[a-z]{2}\//, u);
    assert.match(l, /^https:\/\/apps\.apple\.com\/app\/id6759053765\?pt=128539200&ct=[a-z0-9-]+&mt=8$/, u);
  }
});

await t('W-159: an allowed ct on the link goes through (the Ask Suna invite); anything else keeps the default', async () => {
  assert.equal((await call('/u/aina?via=ask-for-sam&ct=ask-invite', UA.iphone)).h.Location, STORE('ask-invite'));
  assert.equal((await call('/u/aina?via=qr&ct=ask-invite', UA.iphone)).h.Location, STORE('ask-invite'), 'the link’s own ct wins');
  for (const bad of ['Ask', 'a b', 'a%26pt%3D1', 'x'.repeat(41), '']) assert.equal((await call(`/u/aina?via=qr&ct=${bad}`, UA.iphone)).h.Location, STORE('invite-qr'), bad);
  assert.equal((await call('/u/aina?ct=' + 'x'.repeat(40), UA.iphone)).h.Location, STORE('x'.repeat(40)));
});

await t('Android → Google Play with the invite ct as its referrer campaign (W-241), the profile as suna_target (W-242); a computer → /get?ct=invite-link', async () => {
  const PLAY = 'https://play.google.com/store/apps/details?id=com.unaryx.suna&referrer=';
  assert.equal((await call('/u/aina?via=qr', UA.android)).h.Location, PLAY + encodeURIComponent('utm_source=suna&utm_campaign=invite-qr&suna_target=%2Fu%2Faina'));
  assert.equal((await call('/u/aina', UA.android)).h.Location, PLAY + encodeURIComponent('utm_source=suna&utm_campaign=invite-link&suna_target=%2Fu%2Faina'));
  assert.equal((await call('/u/aina?ct=ask-invite', UA.android)).h.Location, PLAY + encodeURIComponent('utm_source=suna&utm_campaign=ask-invite&suna_target=%2Fu%2Faina'));
  assert.equal((await call('/u/aina', UA.mac)).h.Location, 'https://unaryx.com/get?ct=invite-link');
  assert.equal((await call('/u/aina', undefined)).h.Location, 'https://unaryx.com/get?ct=invite-link');
  // QA W3: a creator's link keeps its own ct on a computer too.
  assert.equal((await call('/u/Elina.lotus?via=creator&ct=creator-elina-lotus', UA.mac)).h.Location, 'https://unaryx.com/get?ct=creator-elina-lotus');
  assert.equal((await call('/u/aina?ct=<bad>', UA.mac)).h.Location, 'https://unaryx.com/get?ct=invite-link');
});

await t('bad usernames get the same redirects; never cached, noindex, no page body', async () => {
  for (const u of ['/u/', '/u/bad%20name', '/u/<x>', '/u/%E0%A4%A']) {
    const r = (await call(u, UA.iphone));
    assert.equal(r.code, 302, u);
    assert.equal(r.h.Location, STORE('invite-link'), u);
    assert.equal(r.h['Cache-Control'], 'private, no-store');
    assert.equal(r.h['X-Robots-Tag'], 'noindex');
    assert.equal(r.body, '');
  }
});

await t('the AASA still lists /u/*, the appclips entry unchanged; /u/* is routed here', async () => {
  const a = JSON.parse(readFileSync(new URL('./public/.well-known/apple-app-site-association', import.meta.url), 'utf8'));
  assert.ok(a.applinks.details[0].components.some((c) => c['/'] === '/u/*'));
  const main = JSON.parse(execSync('git show origin/main:public/.well-known/apple-app-site-association', { encoding: 'utf8' }));
  assert.deepEqual(a.appclips, main.appclips, 'appclips as on main');
  const v = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'));
  assert.ok(v.rewrites.some((r) => r.source === '/u/:path*' && r.destination === '/api/invite'));
});

await t('W3 flow pass: no App Store link anywhere on app.unaryx.com names a storefront (/e/ and /i/ said /au/)', async () => {
  const files = execSync('git ls-files api public', { encoding: 'utf8' }).split('\n').filter((f) => /\.(js|mjs|html)$/.test(f));
  for (const f of files) assert.doesNotMatch(readFileSync(f, 'utf8'), /apps\.apple\.com\/[a-z]{2}\//, f);
});

if (bad) { console.log(`\n${bad} failed`); process.exit(1); }

// W-314 DEX-148 (1) (Brian 15:25): a real person's link is a page that keeps who invited them.
// OD-web-Q3-1 invite page (Ops 29 Nov 02:1x, Brian 02:11): the design in claude/design/invite-following/.
const COVER = (n) => `https://voogrbonwmvfwtgzzrxc.supabase.co/storage/v1/object/public/landmark-covers/${n}/cover.jpg`;
const CARD = { username: 'aina', avatar_url: null, countries: 13, places: 161, saves: [
  { name: 'Lumphini Park', image: COVER('a') }, { name: 'Wat Pha Lad', image: COVER('b') }, { name: 'SEA LIFE Sydney Aquarium', image: COVER('c') },
  { name: 'A Google one', image: 'https://lh3.googleusercontent.com/p/x=s800' }] };
const withFetch = async (fn, impl) => { const real = globalThis.fetch; globalThis.fetch = impl; try { return await fn(); } finally { globalThis.fetch = real; } };
const cardFetch = (card) => async (u) => String(u).includes('/rpc/invite_card') ? new Response(JSON.stringify(card), { status: 200 }) : new Response('[]', { status: 200 });
await t('a known username (iPhone): "@aina invited you to Suna", the initial on lilac, chips, 3 saves with our photos, Get Suna, free to the App Store; never cached', async () => {
  const r = await withFetch(() => call('/u/aina?via=qr', UA.iphone), cardFetch(CARD));
  assert.equal(r.code, 200); assert.equal(r.h['Cache-Control'], 'private, no-store'); assert.equal(r.h['X-Robots-Tag'], 'noindex');
  assert.match(r.body, /<h1>@aina invited you to Suna<\/h1>/);
  assert.match(r.body, /<span class="iv-av init" aria-hidden="true">A<\/span>/); assert.match(r.body, /\.iv-av \{[^}]*background: #C9BEFF;/);
  assert.match(r.body, /<ul class="iv-chips"><li>13 countries<\/li><li>161 places<\/li><\/ul>/);
  assert.match(r.body, /<h2>Recently saved by @aina<\/h2>/);
  assert.equal((r.body.match(/<figure><img /g) || []).length, 3); assert.doesNotMatch(r.body, /googleusercontent/);
  assert.match(r.body, /<figcaption>SEA LIFE Sydney Aquarium<\/figcaption>/);
  assert.ok(r.body.includes('<a class="iv-get" href="' + STORE('invite-qr').replace(/&/g, '&amp;') + '"'), 'Get Suna, free: the App Store, ct kept');
  assert.ok(r.body.includes('<a class="iv-open" href="' + STORE('invite-qr').replace(/&/g, '&amp;') + '"'), 'Open in Suna');
  assert.match(r.body, /<meta property="og:title" content="@aina invited you to Suna">/);
  assert.match(r.body, /<meta property="og:description" content="13 countries, 161 places\. Follow each other’s picks\.">/);
  assert.match(r.body, /<meta property="og:image" content="https:\/\/unaryx\.com\/api\/invite-image\?u=aina">/);
  assert.match(r.body, /<meta name="apple-itunes-app" content="app-id=6759053765/);
  assert.doesNotMatch(r.body.replace(/<style[\s\S]*?<\/style>/g, ''), /·/);
});
await t('Android: Get Suna, free is Google Play with the profile in the install referrer', async () => {
  const r = await withFetch(() => call('/u/aina', UA.android), cardFetch(CARD));
  assert.match(r.body, /<a class="iv-get" href="https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.unaryx\.suna&amp;referrer=[^"]*suna_target%3D%252Fu%252Faina/);
});
await t('W-555: the inviter\'s key goes to Google Play as its own field, on the button, the top link and the redirect; a bad key, no key or a bad name: as before; never to Apple', async () => {
  const K = '0123456789abcdef01', ref = (u) => new URL(u).searchParams.get('referrer'), want = `utm_source=suna&utm_campaign=invite-link&suna_target=%2Fu%2Faina`;
  const r = await withFetch(() => call(`/u/aina?via=link&k=${K}`, UA.android), cardFetch(CARD)), hrefs = [...r.body.matchAll(/href="(https:\/\/play[^"]+)"/g)].map((m) => ref(m[1].replace(/&amp;/g, '&')));
  assert.ok(hrefs.length >= 2); for (const h of hrefs) { assert.equal(h, `${want}&suna_invite_key=${K}`); const q = new URLSearchParams(h); assert.deepEqual([q.get('suna_target'), q.get('suna_invite_key')], ['/u/aina', K]); }
  assert.equal(ref((await call(`/u/aina?k=${K}`, UA.android)).h.Location), `${want}&suna_invite_key=${K}`);
  for (const k of ['', 'abc123', K + '0', K.toUpperCase().replace(/[0-9]/g, 'G'), '%26x%3D1', '<b>']) assert.equal(ref((await call(`/u/aina?k=${k}`, UA.android)).h.Location), want, k);
  // a computer's page: the QR and its Google Play link carry the key; the App Store link never; no key, the QR as before
  const d = (await withFetch(() => call(`/u/aina?k=${K}`, UA.mac), cardFetch(CARD))).body, d0 = (await withFetch(() => call('/u/aina', UA.mac), cardFetch(CARD))).body;
  assert.ok(d.includes(`src="https://unaryx.com/api/qr?u=aina&amp;k=${K}"`)); assert.ok(d0.includes('src="https://unaryx.com/api/qr?u=aina"'));
  assert.match(d, new RegExp(`href="https://play[^"]*suna_invite_key%3D${K}"`)); assert.doesNotMatch(d.match(/href="https:\/\/apps\.apple[^"]*"/)[0], /0123456789/);
  assert.doesNotMatch((await call(`/u/bad%20name?k=${K}`, UA.android)).h.Location, /invite_key/); assert.doesNotMatch((await call(`/u/aina?k=${K}`, UA.iphone)).h.Location, /0123456789/); assert.doesNotMatch((await call(`/u/aina?k=${K}`, UA.mac)).h.Location, /0123456789/);
});
await t('a computer: both stores and the QR, no single phone button', async () => {
  const r = await withFetch(() => call('/u/aina', UA.mac || 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)'), cardFetch(CARD));
  assert.match(r.body, /<img src="https:\/\/unaryx\.com\/api\/qr\?u=aina"/); assert.match(r.body, /data-cta="invite-ios">App Store<\/a><a class="iv-store" href="https:\/\/play\.google\.com/);
  assert.doesNotMatch(r.body, /class="iv-get"/);
});
await t('no saves with our photos and no counts: no chips, no saves row; the preview says "Follow each other’s picks on Suna."', async () => {
  const r = await withFetch(() => call('/u/aina', UA.iphone), cardFetch({ username: 'aina', avatar_url: 'https://x.supabase.co/a.jpg', countries: 0, places: 0, saves: [{ name: 'G', image: 'https://lh3.googleusercontent.com/p' }] }));
  assert.doesNotMatch(r.body, /<ul class="iv-chips"|Recently saved/); assert.match(r.body, /<img class="iv-av" src="https:\/\/x\.supabase\.co\/a\.jpg"/);
  assert.match(r.body, /<meta property="og:description" content="Follow each other’s picks on Suna\.">/);
});
await t('a hidden person (invite_card null): the old redirect, no name', async () => {
  const r = await withFetch(() => call('/u/aina', UA.iphone), cardFetch(null));
  assert.equal(r.code, 302); assert.equal(r.h.Location, STORE('invite-link'));
});
await t('before invite_card is deployed (404): the profile alone still makes the page', async () => {
  const r = await withFetch(() => call('/u/aina', UA.iphone), async (u) => String(u).includes('/rpc/') ? new Response('{}', { status: 404 }) : new Response(JSON.stringify([{ username: 'aina', avatar_url: null }]), { status: 200 }));
  assert.equal(r.code, 200); assert.match(r.body, /<h1>@aina invited you to Suna<\/h1>/); assert.doesNotMatch(r.body, /<ul class="iv-chips"|Recently saved/);
});
await t('an unknown username or a failed read: the old redirect', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('down'); };
  try { const r = await call('/u/aina', UA.iphone); assert.equal(r.code, 302); assert.equal(r.h.Location, STORE('invite-link')); } finally { globalThis.fetch = real; }
});

await t('W-545: in production one invite_opened (device, ct, page or redirect; never the username), and a tap script on the page', async () => {
  const real = globalThis.fetch, sent = []; process.env.VERCEL_ENV = 'production';
  globalThis.fetch = async (u, o) => { if (String(u).includes('posthog')) { sent.push(JSON.parse(o.body)); return new Response('{}'); }
    if (String(u).includes('rpc/invite_card')) return new Response(JSON.stringify({ username: 'aina.k', avatar_url: null, countries: 2, places: 5, saves: [] }));
    return new Response('[]'); };
  try {
    const r = await call('/u/aina.k?via=qr', UA.android);
    assert.equal(r.code, 200); assert.equal(sent.length, 1);
    assert.equal(sent[0].event, 'invite_opened'); assert.deepEqual([sent[0].properties.device, sent[0].properties.ct, sent[0].properties.kind], ['android', 'invite-qr', 'page']);
    assert.equal(sent[0].properties.$process_person_profile, false); assert.ok(!JSON.stringify(sent[0]).includes('aina'), 'no username');
    const html = String(r.body); assert.match(html, /invite_store_tapped/); assert.match(html, /sendBeacon/);
    const at = html.lastIndexOf('<script>', html.indexOf('invite_store_tapped')), tap = html.slice(at, html.indexOf('</script>', at)); assert.ok(at > 0 && tap.includes('sendBeacon')); assert.ok(!tap.includes('aina'), 'no username in the tap');
    sent.length = 0; globalThis.fetch = async (u, o) => { if (String(u).includes('posthog')) { sent.push(JSON.parse(o.body)); return new Response('{}'); } return new Response('null', { status: 200 }); };
    const g = await call('/u/nobody', UA.iphone); assert.equal(g.code, 302); assert.equal(sent.length, 1); assert.equal(sent[0].properties.kind, 'redirect');
  } finally { globalThis.fetch = real; delete process.env.VERCEL_ENV; }
});
await t('W-545: outside production nothing is sent and no tap script', async () => {
  const real = globalThis.fetch; let ph = 0;
  globalThis.fetch = async (u) => { if (String(u).includes('posthog')) ph++; return new Response('[]'); };
  try { await call('/u/aina', UA.iphone); assert.equal(ph, 0); } finally { globalThis.fetch = real; }
});

if (bad) { console.log(`\ninvite: ${bad} failed`); process.exit(1); }
console.log('\ninvite: all ok');
