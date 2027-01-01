// app.unaryx.com/u/<username>: the link inside a person's Suna QR code and
// Share (W-155; the app half is I-316).
//
// With Suna installed, iOS opens the app on this link (AASA /u/*) and it
// never reaches here. Without it there is no page (Brian, 24 Oct: a scan
// should take them to download the app): a 302 by device, the way
// unaryx.com/get answers. iPhone and iPad → the App Store, ct=invite-qr from
// a code (?via=qr), else ct=invite-link; Android → Google Play (W-241), the same ct as its
// install referrer campaign; a
// computer → /get's QR page. The username is never shown, stored or put in
// ct; since W-242 it rides in Play's install referrer (suna_target) so the
// app can open the profile after the install. A bad username
// gets the same redirects. Never cached, since the answer depends on the phone.

// W-159: the one App Store link the sites use (unaryx.com/get, SITE-ALIGNMENT),
// with no storefront in it, so Apple opens the visitor's own country's store.
// W-246: Apple's link carries the channel (creator-* → creators …); Play below keeps the full ct.
import { appleCt } from './_clip.js';
const STORE = (ct) => `https://apps.apple.com/app/id6759053765?pt=128539200&ct=${appleCt(ct)}&mt=8`;
const CT = /^[a-z0-9-]{1,40}$/;
// W-241: Suna is on Google Play; the campaign rides in the install referrer.
export const PLAY = 'https://play.google.com/store/apps/details?id=com.unaryx.suna';
// W-242: the referrer also carries the profile (suna_target=/u/<username>,
// encoded), so the app opens it after the install; only a clean username,
// 200 encoded characters at most, else left out.
const USER = /^[A-Za-z0-9._]{1,40}$/;
export function targetFrom(rawURL) {
  let p = '';
  try { p = new URL(String(rawURL || ''), 'https://app.unaryx.com').pathname.replace(/\/+$/, ''); } catch { return ''; }
  const m = p.match(/^\/u\/([^/]+)$/);
  if (!m || !USER.test(m[1])) return '';
  const e = encodeURIComponent(p);
  return e.length <= 200 ? e : '';
}
// W-555 (Dex 26 Dec 18:59): the inviter's own key (?k=, 18 hex from invite_keys) rides beside it, so an install from Play can open
// the invite. Its own field, not inside suna_target: an app that doesn't know it still opens the profile. Only with a clean profile.
export function keyFrom(rawURL) {
  try { const k = new URL(String(rawURL || ''), 'https://app.unaryx.com').searchParams.get('k') || ''; return /^[0-9a-f]{18}$/.test(k) && targetFrom(rawURL) ? k : ''; } catch { return ''; }
}
export const playURL = (ct, target = '', key = '') => {
  const camp = CT.test(String(ct || '')) ? ct : '';
  if (!camp && !target) return PLAY;
  return `${PLAY}&referrer=${encodeURIComponent(`utm_source=suna${camp ? `&utm_campaign=${camp}` : ''}${target ? `&suna_target=${target}` : ''}${target && key ? `&suna_invite_key=${key}` : ''}`)}`;
};

/** 'ios', 'android' or 'desktop'. Android first, as /get does. */
export function deviceFrom(ua) {
  const s = String(ua || '');
  if (/Android/i.test(s)) return 'android';
  if (/iPhone|iPad|iPod/.test(s)) return 'ios';
  return 'desktop';
}

/**
 * The link's own ct when it carries an allowed one (W-159: the app's Ask Suna
 * invite sends ct=ask-invite), else invite-qr from a code, else invite-link.
 */
export function ctFrom(rawURL) {
  let q = new URLSearchParams();
  try { q = new URL(String(rawURL || ''), 'https://app.unaryx.com').searchParams; } catch { /* none */ }
  const ct = q.get('ct') || '';
  if (CT.test(ct)) return ct;
  return q.get('via') === 'qr' ? 'invite-qr' : 'invite-link';
}

export function targetFor(device, ct, target = '', key = '') {
  if (device === 'ios') return STORE(CT.test(ct) ? ct : 'invite-link');
  if (device === 'android') return playURL(CT.test(ct) ? ct : 'invite-link', target, key);
  // QA W3: a computer keeps the link's own ct too (a creator's /u/ link was counted as invite-link on desktop).
  return `https://unaryx.com/get?ct=${encodeURIComponent(CT.test(ct) ? ct : 'invite-link')}`;
}

// W-314 DEX-148 (1) (Brian 15:25): a real person's link opens a page that keeps who invited them; an unknown or
// hidden name (or a failed read) keeps the old redirect.
// OD-web-Q3-1 invite page (Ops - Design 29 Nov 02:1x, Brian 02:11 'yes'; claude/design/invite-following/
// invite-link-page.png): light, Urbanist, no middots. Suna + 'Open in Suna' on top; a white card with their photo
// (else the initial on lilac #C9BEFF), '@<username> invited you to Suna', the line, chips '<N> countries' '<N>
// places' (0s hidden); 'Recently saved by @<username>': their 3 newest saves with OUR photos (none: no row); one ink
// 'Get Suna, free' to this phone's store (a computer: both stores and the QR). The preview: '@<username> invited
// you to Suna', '<counts>. Follow each other's picks.', and a per-person card from unaryx.com/api/invite-image.
// The data is invite_card() (claude/sql/20261129050000); until that exists, the profile alone (no chips, no row).
import { page, escapeHtml as esc, rest, SUPABASE_URL } from './_clip.js';
import { scheduleBackground } from './_open-log.js';

// W-545 (Dex 24 Dec 22:57): /u/ had no PostHog. Two events, the way unaryx.com/get sends get_redirect: no cookie, no
// person, a fresh random id, geoip off, never the username. invite_opened (server: device, ct, page or redirect) and
// invite_store_tapped (the page's store buttons: cta, device, ct). Production only.
const PH_KEY = 'phc_MoWYaoDp41kMHRXcJyNEiVrZ6Jy3hVmPD77KhAjhoA3';
const PH_CAPTURE = 'https://us.i.posthog.com/i/v0/e/';
export function inviteEventBody(event, props, id) {
  return { api_key: PH_KEY, event, distinct_id: id, properties: { ...props, site: 'app.unaryx.com', $process_person_profile: false, $geoip_disable: true } };
}
async function sendInvite(event, props, fetchImpl = fetch) {
  try {
    await fetchImpl(PH_CAPTURE, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(inviteEventBody(event, props, crypto.randomUUID())), signal: AbortSignal.timeout(800) });
  } catch { /* the page matters more */ }
}
/** The store buttons' tap event (ES5; sendBeacon as text/plain, so no preflight). */
export function tapScript(device, ct) {
  const base = JSON.stringify({ api_key: PH_KEY, event: 'invite_store_tapped', properties: { device, ct, site: 'app.unaryx.com', $process_person_profile: false, $geoip_disable: true } }).replace(/</g, '\\u003c');
  return `<script>(function(){var B=${base};document.addEventListener("click",function(e){var a=e.target&&e.target.closest?e.target.closest("a[data-cta]"):null;if(!a||!navigator.sendBeacon)return;try{var b=JSON.parse(JSON.stringify(B));b.distinct_id=String(Date.now())+Math.random().toString(36).slice(2);b.properties.cta=a.getAttribute("data-cta");navigator.sendBeacon("${PH_CAPTURE}",new Blob([JSON.stringify(b)],{type:"text/plain"}));}catch(_){}},true);})();</script>`;
}
const KEY = 'sb_publishable_Fbarg84I-sAT--HQkoZ9lw_y-YDKp7R';
async function rpcCard(name) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/invite_card`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_username: name }), signal: AbortSignal.timeout(4000) });
  if (r.status === 404) return undefined;            // not deployed yet: fall back to the profile
  if (!r.ok) throw new Error(`rpc ${r.status}`);
  const c = await r.json();
  return c && c.username ? c : null;                 // null = hidden or unknown
}
/** W-614: is this a friend's Scan and Earn link? For Android's line only, until the app there reads the friend from Play (Ops - Design 1 Jan 11:03); on iPhone the link opened again brings the friend. Same link as the ordinary invite (iOS, 31 Dec): the key decides, and the server's switch. Anything but true: the page as it was. */
export async function earnInvite(name, key, fetchImpl = fetch) {
  if (!key) return false;
  try {
    const r = await fetchImpl(`${SUPABASE_URL}/rest/v1/rpc/earn_invite_shown`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_username: name, p_key: key }), signal: AbortSignal.timeout(2500) });
    return r.ok && (await r.json()) === true;
  } catch { return false; }
}
const OURS = /^https:\/\/voogrbonwmvfwtgzzrxc\.supabase\.co\/storage\/v1\/object\/public\/landmark-covers\//;
export async function loadInviter(name, readImpl = rest, cardImpl = rpcCard) {
  if (!USER.test(name)) return null;
  try {
    const c = await cardImpl(name);
    if (c === null) return null;
    if (c) {
      return { username: String(c.username), avatar: /^https:\/\//.test(c.avatar_url || '') ? c.avatar_url : null,
        countries: Number(c.countries) || 0, places: Number(c.places) || 0,
        saves: (Array.isArray(c.saves) ? c.saves : []).filter((x) => x && x.name && OURS.test(x.image || '')).slice(0, 3) };
    }
    const p = await readImpl(`public_profiles?select=username,avatar_url&username=eq.${encodeURIComponent(name)}&limit=1`);
    const u = Array.isArray(p) && p[0];
    if (!u || !u.username) return null;
    return { username: String(u.username), avatar: /^https:\/\//.test(u.avatar_url || '') ? u.avatar_url : null, countries: 0, places: 0, saves: [] };
  } catch { return null; }
}
/** '13 countries', '161 places', each only when above 0 (Ops). Pure. */
export function chips(inv) {
  const n = (x, one, many) => (x > 0 ? `${x} ${x === 1 ? one : many}` : '');
  return [n(inv.countries, 'country', 'countries'), n(inv.places, 'place', 'places')].filter(Boolean);
}
const sized = (u, w) => `${String(u).replace('/storage/v1/object/public/', '/storage/v1/render/image/public/')}?width=${w}&quality=70`;
export function invitePage(inv, { device, ct, target, key = '', url, earn = false }) {
  const n = `@${inv.username}`, c = CT.test(ct) ? ct : 'invite-link';
  const store = targetFor(device, ct, target, key);
  const ios = STORE(c), play = playURL(c, target, key);
  const ch = chips(inv);
  const saves = inv.saves.map((x) => `<figure><img src="${esc(sized(x.image, 360))}" alt="" width="180" height="200" loading="lazy" onerror="this.onerror=null;this.src='${esc(x.image)}'"><figcaption>${esc(x.name)}</figcaption></figure>`).join('');
  const qr = `https://unaryx.com/api/qr?u=${encodeURIComponent(inv.username)}${key ? `&k=${key}` : ''}`;   // W-555: the phone that scans it keeps the key
  const get = device === 'desktop'
    ? `<div class="iv-desk"><img src="${esc(qr)}" width="132" height="132" alt="QR code to open this on your phone"><div><b>Get Suna</b><span>Point your phone's camera at the code, or:</span>
       <p><a class="iv-store" href="${esc(ios)}" data-cta="invite-ios">App Store</a><a class="iv-store" href="${esc(play)}" data-cta="invite-android">Google Play</a></p></div></div>`
    : `<a class="iv-get" href="${esc(store)}" data-cta="invite-get">Get Suna</a>${key && device === 'ios' ? '<p class="iv-help">Open this link again after you install</p>' : ''}`;
  const body = `<style>
body.iv-light { background: #F4F3EF; color: #140F2E; }
.iv { max-width: 480px; margin: 0 auto; padding: 0 16px 40px; }
.iv-top { display: flex; align-items: center; justify-content: space-between; min-height: 64px; }
.iv-logo { display: flex; gap: 10px; align-items: center; } .iv-logo img { display: block; }
.iv-open { display: inline-flex; align-items: center; min-height: 36px; padding: 0 14px; border: 1.5px solid #140F2E; border-radius: 999px; color: #140F2E; font: 600 14px/1 Urbanist, system-ui; text-decoration: none; }
.iv-card { background: #fff; border-radius: 20px; padding: 28px 20px 24px; text-align: center; box-shadow: 0 1px 0 rgba(20,15,46,.06); }
.iv-av { width: 96px; height: 96px; margin: 0 auto 16px; border-radius: 50%; object-fit: cover; display: block; background: #C9BEFF; }
.iv-av.init { display: grid; place-items: center; font: 700 40px/1 Urbanist, system-ui; color: #140F2E; }
.iv-card h1 { margin: 0 0 10px; font: 700 26px/1.2 Urbanist, system-ui; overflow-wrap: anywhere; }
.iv-card p { margin: 0; color: #5C5873; font-size: 16px; line-height: 1.45; }
.iv-card .iv-earn { margin-top: 16px; padding: 14px 16px; border-radius: 14px; background: #F1EFEA; color: #140F2E; } .iv-earn b { font-weight: 700; overflow-wrap: anywhere; }
body.iv-light .legal { color: #5C5873; }
.iv-chips { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin: 16px 0 0; padding: 0; list-style: none; }
.iv-chips li { padding: 7px 12px; border-radius: 999px; background: #F1EFEA; font: 600 14px/1 Urbanist, system-ui; }
.iv h2 { margin: 26px 0 12px; font: 700 18px/1.2 Urbanist, system-ui; }
.iv-saves { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.iv-saves figure { margin: 0; min-width: 0; }
.iv-saves img { width: 100%; aspect-ratio: 9 / 10; height: auto; object-fit: cover; border-radius: 12px; background: #E6E3DC; display: block; }
.iv-saves figcaption { margin-top: 6px; font: 600 13px/1.3 Urbanist, system-ui; overflow-wrap: anywhere; }
.iv-get { display: flex; align-items: center; justify-content: center; min-height: 54px; margin-top: 28px; border-radius: 999px; background: #140F2E; color: #fff; font: 700 17px/1 Urbanist, system-ui; text-decoration: none; }
.iv-help { margin: 12px 0 0; text-align: center; color: #140F2E; font: 700 15px/1.35 Urbanist, system-ui; }
.iv-desk { display: flex; gap: 18px; align-items: center; margin-top: 28px; padding: 18px; background: #fff; border-radius: 20px; }
.iv-desk img { flex: none; border-radius: 10px; }
.iv-desk b { display: block; font: 700 18px/1.2 Urbanist, system-ui; } .iv-desk span { display: block; margin-top: 4px; color: #5C5873; font-size: 14px; }
.iv-desk p { display: flex; gap: 8px; margin: 12px 0 0; flex-wrap: wrap; }
.iv-store { display: inline-flex; align-items: center; min-height: 40px; padding: 0 16px; border-radius: 999px; background: #140F2E; color: #fff; font: 600 14px/1 Urbanist, system-ui; text-decoration: none; }
</style>
<main class="iv">
  <header class="iv-top"><span class="iv-logo" role="img" aria-label="Suna"><img src="/rm1/suna-mark.svg" alt="" width="12" height="26"><img src="/rm1/suna-wordmark-light.svg" alt="" width="51" height="16"></span><a class="iv-open" href="${esc(store)}" data-cta="invite-open">Open in Suna</a></header>
  <section class="iv-card">
    ${inv.avatar ? `<img class="iv-av" src="${esc(inv.avatar)}" alt="">` : `<span class="iv-av init" aria-hidden="true">${esc(inv.username.slice(0, 1).toUpperCase())}</span>`}
    <h1>${esc(n)} invited you to Suna</h1>
    <p>Join and you’ll follow each other. See what’s on near you, and the places they love.</p>
    ${earn && device === 'android' ? `<p class="iv-earn">Type <b>${esc(inv.username)}</b> when Suna asks who told you</p>` : ''}
    ${ch.length ? `<ul class="iv-chips">${ch.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
  </section>
  ${saves ? `<h2>Recently saved by ${esc(n)}</h2><div class="iv-saves">${saves}</div>` : ''}
  ${get}
</main>${process.env.VERCEL_ENV === 'production' ? tapScript(device, c) : ''}`;
  const desc = ch.length ? `${ch.join(', ')}. Follow each other’s picks.` : 'Follow each other’s picks on Suna.';
  return page({ title: `${n} invited you to Suna`, description: desc, canonical: url, noindex: true, bodyClass: 'iv-light',
    image: `https://unaryx.com/api/invite-image?u=${encodeURIComponent(inv.username)}`, body, ct: c });
}

export default async function handler(req, res) {
  const device = deviceFrom(req.headers && req.headers['user-agent']), ct = ctFrom(req.url), target = targetFrom(req.url), key = keyFrom(req.url);
  let name = '';
  try { name = (new URL(String(req.url || ''), 'https://app.unaryx.com').pathname.match(/^\/u\/([^/]+)\/?$/) || [])[1] || ''; } catch { name = ''; }
  let dec = ''; try { dec = decodeURIComponent(name); } catch { dec = ''; }   // a malformed name keeps the redirect
  const [inv, earn] = dec ? await Promise.all([loadInviter(dec), earnInvite(dec, key)]) : [null, false];
  if (process.env.VERCEL_ENV === 'production') {
    const sent = sendInvite('invite_opened', { device, ct, kind: inv ? 'page' : 'redirect' });
    if (!scheduleBackground(sent)) await sent;   // no waitUntil: block (800 ms at most), never lose it
  }
  res.setHeader('X-Robots-Tag', 'noindex');
  if (!inv) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(302).setHeader('Location', targetFor(device, ct, target, key)).end();
    return;
  }
  res.setHeader('Cache-Control', 'private, no-store');   // the buttons depend on the phone
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(invitePage(inv, { device, ct, target, key, earn, url: `https://app.unaryx.com/u/${encodeURIComponent(inv.username)}` }));
}
