// W-31, then W-364 (= iOS I-799, Brian 28 Nov: 'if there's no creator name then leave it blank'): Suna's own
// itineraries on /i/ have NO byline and never say 'By Suna'. The page is rendered by the real
// handler with a stubbed public_itineraries row for each case, and the owner
// account's name and avatar must appear nowhere for partner_slug 'suna'.
// `node by-suna.test.mjs`; the browser check of the client-side fallback runs
// when `playwright` is installed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const OWNER = 'ownerzz_secret';
const AVATAR = 'https://cdn.example/avatars/ownerzz.jpg';
const rows = {
  suna: { partner_slug: 'suna', partner_name: 'Suna' },
  worq: { partner_slug: 'worq', partner_name: 'WORQ' },
  creator: { partner_slug: null, partner_name: null },
  tagged: { partner_slug: null, partner_name: null, is_creator: true },
  worqTagged: { partner_slug: 'worq', partner_name: 'WORQ', is_creator: true },
  sunaTagged: { partner_slug: 'suna', partner_name: 'Suna', is_creator: true },
};
let current = 'suna';
const stops = [0, 1, 2, 3].map((i) => ({
  order_index: i, place_name: `Stop ${i + 1}`, city_name: 'Kuala Lumpur', suggested_time: `${9 + i}:00`,
  duration_label: '1h', creator_note: '', latitude: 3.15, longitude: 101.7, landmark_id: null,
  category: 'Food', country_code: 'MY', place_image_url: null, moment_path: null, moment_bucket: null,
}));
globalThis.fetch = async (url) => {
  const u = String(url);
  const ok = (b) => ({ ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) });
  if (u.includes('/rest/v1/public_itineraries')) {
    assert(u.includes('partner_slug'), 'the select asks for partner_slug');
    return ok([{ id: 'p1', name: 'KL in a day', intro_story: 'Old town to KLCC.', resolved_city_name: 'Kuala Lumpur',
      recommended_timing: null, creator_username: OWNER, creator_avatar_url: AVATAR, cover_media_path: null, ...rows[current] }]);
  }
  if (u.includes('/rest/v1/public_itinerary_stops')) return ok(stops);
  return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
};
const { default: handler } = await import('./api/itinerary.js');
async function render(kind, query = '') {
  current = kind;
  let html = '';
  await handler({ url: `/i/kl-in-a-day--abc123${query}`, headers: { host: 'app.unaryx.com' } },
    { setHeader() { return this; }, status() { return this; }, send(b) { html = b; return this; }, end() {} });
  return html;
}
const head = (h) => h.slice(0, h.indexOf('</head>'));
const about = (h) => (h.match(/<section class="about">[\s\S]*?<\/section>/) || [''])[0];
const tag = (h, re) => (h.match(re) || [])[1];

let bad = 0;
const t = async (name, fn) => { try { await fn(); console.log('  ok   ' + name); } catch (e) { bad++; console.log('  FAIL ' + name + '\n       ' + e.message); } };

const suna = await render('suna');
await t('suna (W-364): no byline at all: no By Suna, no mark, no pick pill', async () => {
  const hit = suna.match(/.{60}(By Suna|Suna's pick|class="by"|by-mark).{60}/s); assert(!hit, hit && hit[0]);
});
await t('suna: no Follow, no Partner tag, no profile link', async () => {
  assert(!/class="follow"/.test(suna)); assert(!/class="tag">Partner/.test(suna)); assert(!/Their itinerary/.test(suna));
});
await t('suna: the owner\'s username and avatar appear NOWHERE (body, title, og:, twitter:)', async () => {
  assert(!suna.includes(OWNER), 'username leaked'); assert(!suna.includes(AVATAR), 'avatar leaked');
  assert(!suna.includes('ownerzz'), 'any part of it leaked');
});
await t('suna (W-364): <title> and og:title are the name alone, never "by Suna"', async () => {
  assert.equal(tag(head(suna), /<title>([^<]*)<\/title>/), 'KL in a day');
  assert.equal(tag(head(suna), /<meta property="og:title" content="([^"]*)"/), 'KL in a day');
  assert.equal(tag(head(suna), /<meta name="twitter:title" content="([^"]*)"/) ?? 'KL in a day', 'KL in a day');
});
// W-314 OD-web-Q9-6: /i/ now has an ItemList (plan name, url, stop names); it must never carry the owner.
await t('suna: the JSON-LD on /i/ never names the owner or an author', async () => {
  const ld = (suna.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1] || '';
  assert(!ld.includes(OWNER)); assert(!/"author"|"creator"/.test(ld));
});
await t('suna: ?via= still renders the same page (via is client-side)', async () => {
  const v = await render('suna', '?via=tiktok-jass');
  assert(!v.includes('By Suna') && !v.includes(OWNER) && v.includes('KL in a day'));
});

const creator = await render('creator');
const worq = await render('worq');
await t('worq: unchanged — "By WORQ" + Partner tag, no Follow, no pick pill', async () => {
  assert.match(worq, /<p class="by-name">By WORQ<span class="tag">Partner<\/span><\/p>/);
  assert(!/class="follow"/.test(worq)); assert(!/class="pick"/.test(worq)); assert(!about(worq).includes('suna-mark.svg'));
});
await t('worq: <title>/og:title say "by WORQ", never the owner (W-31 add-on)', async () => {
  assert.equal(tag(head(worq), /<title>([^<]*)<\/title>/), 'KL in a day, by WORQ');
  assert.equal(tag(head(worq), /<meta property="og:title" content="([^"]*)"/), 'KL in a day, by WORQ');
  assert(!head(worq).includes(OWNER), 'owner in the head');
});
await t('creator: <title> still "by @username"', async () => {
  assert.equal(tag(head(creator), /<title>([^<]*)<\/title>/), `KL in a day, by @${OWNER}`);
});

await t('creator: unchanged — @username, avatar, Follow', async () => {
  assert.match(creator, new RegExp(`<p class="by-name">@${OWNER}</p>`));
  assert(creator.includes(AVATAR)); assert(/class="follow"/.test(creator)); assert(!/class="pick"/.test(creator));
});

// W-27: the purple Creator pill (I-60's public_itineraries.is_creator).
await t('W-27 creator: the select asks for is_creator; the pill sits right of @username', async () => {
  let asked = '';
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => { if (String(url).includes('/rest/v1/public_itineraries')) asked = String(url); return real(url); };
  const h = await render('tagged');
  globalThis.fetch = real;
  assert.match(asked, /is_creator/);
  assert.match(h, new RegExp(`<p class="by-name">@${OWNER}<span class="pick creator">Creator</span></p>`));
  assert(/class="follow"/.test(h), 'Follow stays');
  assert.match(readFileSync(new URL('./public/i.html', import.meta.url), 'utf8'), /\.pick\.creator \{ background: #6E4BD8; \}/);
});
await t('W-27 creator: no pill when is_creator is false or missing, never with By WORQ or By Suna', async () => {
  assert(!/pick creator/.test(about(creator)));
  const worq = about(await render('worqTagged'));
  assert.match(worq, /By WORQ/); assert(!/pick creator|>Creator</.test(worq));
  const suna2 = about(await render('sunaTagged'));
  assert(!/By Suna/.test(suna2)); assert(!/pick creator|>Creator</.test(suna2));
});

await t('the mark is a plain SVG (no script, no href)', async () => {
  const svg = readFileSync(new URL('./public/icons/suna-mark.svg', import.meta.url), 'utf8');
  assert(svg.startsWith('<svg') && !/<script|href=|on[a-z]+=/i.test(svg));
});

// The client-side fallback in i.html (the generic shell, when the server
// rendered no body): same rule.
let chromium;
try { ({ chromium } = await import('playwright')); } catch { console.log('  (playwright not installed: client fallback skipped)'); }
if (chromium) {
  const shell = readFileSync(new URL('./public/i.html', import.meta.url), 'utf8');
  const browser = await chromium.launch();
  for (const kind of ['suna', 'worq', 'creator']) {
    await t(`client fallback, ${kind}`, async () => {
      const page = await browser.newPage();
      await page.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (u.hostname === 'app.unaryx.com') return r.fulfill({ contentType: 'text/html', body: shell });
        if (u.pathname.includes('/rest/v1/public_itineraries')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 'p1', name: 'KL in a day', creator_username: OWNER, creator_avatar_url: AVATAR, ...rows[kind] }]) });
        if (u.pathname.includes('/rest/v1/public_itinerary_stops')) return r.fulfill({ contentType: 'application/json', body: '[]' });
        return r.fulfill({ status: 204, body: '' });
      });
      await page.goto('https://app.unaryx.com/i/kl-in-a-day--abc123');
      if (kind === 'suna') await page.waitForFunction(() => document.querySelector('#stops, .stop, h1') && document.body.innerText.includes('KL in a day'));
      else await page.waitForFunction(() => !document.getElementById('byline').hidden);
      const st = await page.evaluate(() => ({ text: document.getElementById('creator').textContent, src: document.getElementById('avatar').getAttribute('src'), avatarHidden: document.getElementById('avatar').hidden, hidden: document.getElementById('byline').hidden, body: document.body.innerHTML }));
      if (kind === 'suna') { assert.equal(st.hidden, true); assert(!st.body.includes('By Suna') && !st.body.includes('ownerzz')); }
      if (kind === 'worq') { assert.equal(st.text, 'By WORQ'); assert(st.avatarHidden); }
      if (kind === 'creator') { assert.equal(st.text, '@' + OWNER); assert.equal(st.src, AVATAR); }
      await page.close();
    });
  }
  await browser.close();
}
console.log(bad ? `\nby-suna: ${bad} FAILED` : '\nby-suna: all passed');
process.exit(bad ? 1 : 0);
