// W-553 follow-up (Brian 26 Dec 14:02): no amounts on this page, and on an iPhone 'Come back to this page after you install': Apple
// passes nothing through an install, so her saved scan only reaches Suna from here ('I have Suna. Open it').
// W-450 Scan and Earn venue code page (Ops - Design 17 Dec 10:1x, Brian approved 10:07; claude/design/rm1-landing-1712/
// rm1-landing-v2.png, page code first / taken / dead / paused.html). app.unaryx.com/rm1/<code> on a phone WITHOUT Suna (with
// it, the universal link opens the scan; .well-known keeps /rm1/*). States from the server's read (earn_code_page, anon-safe):
//   open    W-477 v3 (Ops - Design 20 Dec, Brian approved 12:23, Figma 3963:8303): 'Join Scan and Earn',
//           the venue card 'Your scan here is saved' (earn_save_scan on load with the phone's location and a token kept on this
//           phone), the scan photo, Get Suna (Play carries earn_token=<token> in the install referrer; App Store on iPhone),
//           'I have Suna. Open it' (suna://rm1/<code>?t=<token>), 'How Scan and Earn works' to unaryx.com/kl/scan-and-earn.
//   taken   the same page: the RM0.10 bonus is off, so a taken venue still saves the scan for the welcome gift.
//   retired Pipi with the old code, 'This code has retired', 'Still near you'
//   off     'Scan and Earn starts soon' (not switched on yet, Dex 28 Dec 21:35): no wallet card, nobody has earnings yet
//   paused  'Scan and Earn is on a break', the wallet card, the map, 'Things to do near you are still on'
// A computer gets the stage on the right and a QR of this same link. Never who scanned, never the code on screen. Before the
// read exists (or if it fails) the page is the open state without venue details. Store links carry ct=rm1.
import { LEGAL, LEGAL_CSS } from './_legal.js';
import { SUPABASE_URL } from './_clip.js';

const KEY = 'sb_publishable_Fbarg84I-sAT--HQkoZ9lw_y-YDKp7R';
/** W-614 (1): Safari's banner for the App Clip (Dex 1 Jan 10:33). Off until iOS says the Clip in the App Store reads a venue's code (I-1003). */
export const CLIP_READY = false;
const CLIP = '<meta name="apple-itunes-app" content="app-id=6759053765, app-clip-bundle-id=com.unaryx.TravelMug.Clip">\n';
const CODE = /^[A-Za-z0-9_-]{3,40}$/;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const APPLE = 'https://apps.apple.com/app/id6759053765?pt=128539200&ct=rm1&mt=8';
const PLAY = 'https://play.google.com/store/apps/details?id=com.unaryx.suna&referrer=utm_source%3Drm1%26utm_campaign%3Drm1';
const PLAY_BASE = 'https://play.google.com/store/apps/details?id=com.unaryx.suna';
const HOW = 'https://unaryx.com/kl/scan-and-earn';
export const playWith = (t) => `${PLAY_BASE}&referrer=${encodeURIComponent(`earn_token=${t}&utm_source=rm1&utm_campaign=rm1`)}`;   // A-174 reads earn_token
const dist = (m) => { const n = Number(m); return !Number.isFinite(n) ? '' : n < 1000 ? `${Math.round(n / 50) * 50 || 50} m` : `${(n / 1000).toFixed(1).replace(/\.0$/, '')} km`; };
const safeImg = (u) => (/^https:\/\/voogrbonwmvfwtgzzrxc\.supabase\.co\/storage\/v1\/object\/public\//.test(String(u || '')) ? String(u) : '');

/** The server's read; null when it isn't there yet or fails (then the page is the plain open state). */
export async function readCode(code, fetchImpl = fetch) {
  try {
    const r = await fetchImpl(`${SUPABASE_URL}/rest/v1/rpc/earn_code_page`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_code: code }), signal: AbortSignal.timeout(3000) });
    if (!r.ok) return null;
    const d = await r.json();
    return d && typeof d === 'object' && !Array.isArray(d) ? d : null;
  } catch { return null; }
}

const TICK = '<span class="tick"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.5l2.6 2.5L11 4.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';

/** The whole page for a state. ua: the visitor's User-Agent (which store comes first); link: this page's own address (the QR). */
export function render({ data = null, ua = '', link = '', code = '', clip = CLIP_READY } = {}) {
  const st = data && ['open', 'taken', 'retired', 'off', 'paused'].includes(data.state) ? data.state : 'open';   // off: not switched on yet. paused: a break
  const v = data && data.venue ? data.venue : null;
  const vName = v && v.name ? String(v.name).slice(0, 60) : '', vArea = v && v.area ? String(v.area).slice(0, 40) : '', vImg = safeImg(v && v.photo_url) || '/rm1/cam.jpg';
  const android = /Android/i.test(ua);
  const qr = link ? `https://unaryx.com/api/qr?rm1=${encodeURIComponent(code)}` : '';
  const near = (data && Array.isArray(data.near) ? data.near : []).slice(0, 3);
  const open = code ? `suna://rm1/${encodeURIComponent(code)}` : '';
  const badge = android
    ? `<a href="${PLAY}" rel="noopener"><img class="badge" src="/rm1/google-play.png" alt="Get it on Google Play" style="height:76px;margin:-11px 0"></a>`
    : `<a href="${APPLE}" rel="noopener"><img class="badge" src="/rm1/app-store.svg" alt="Download on the App Store"></a>`;
  const other = android ? `<a class="l" href="${APPLE}" rel="noopener">On iPhone? App Store</a>` : `<a class="l" href="${PLAY}" rel="noopener">On Android? Google Play</a>`;
  const cta = `<div class="cta mob">${badge}${open ? `<a class="btn s" id="open" href="${esc(open)}" style="width:100%">I have Suna. Open it</a>` : ''}${other}</div>`;
  const nearHTML = (title) => near.length ? `<h2>${esc(title)}</h2><div class="near">${near.map((x) => `<div class="nc"><div class="ph"><img src="${esc(safeImg(x.photo_url) || '/rm1/cam.jpg')}" alt=""></div><b>${esc(String(x.name || '').slice(0, 40))}</b><small>${esc(dist(x.m))}</small></div>`).join('')}</div>` : '';
  const dq = qr ? `<div class="dq"><img src="${esc(qr)}" alt="QR code of this page"><div><b>Scan with your phone</b><small>Then follow the steps there</small></div></div>` : '';
  let body;
  if (st === 'retired') {
    body = `<div class="empty"><img class="pip" src="/rm1/pipi.png" alt="">${qr ? `<div class="oldqr"><img src="${esc(qr)}" alt=""></div>` : ''}</div>
<h1 style="text-align:center;font-size:34px">This code has <span class="shim">retired</span></h1>
${nearHTML('Still near you')}${cta}`;
  } else if (st === 'off' || st === 'paused') {
    body = `<div class="empty"><img class="pip" src="/rm1/pipi.png" alt=""></div>
<h1 style="text-align:center;font-size:34px">Scan and Earn ${st === 'off' ? '<br><span class="shim">starts soon</span>' : 'is <span class="shim">on a break</span>'}</h1>
${st === 'off' ? '' : '<div class="wal"><small>Your earnings</small><b>Safe</b><div class="lk"><i></i></div><div class="row"><span>Cash out any time</span><span>In the app</span></div></div>'}
<div class="mini" aria-hidden="true"><div class="rd" style="left:-10px;right:-10px;top:70px;height:16px"></div><div class="rd" style="left:150px;top:-10px;bottom:-10px;width:16px;transform:rotate(14deg)"></div>
<span class="pin" style="left:60px;top:40px;animation-delay:.2s"></span><span class="pin" style="left:230px;top:96px;animation-delay:.45s;background:#406543"></span><span class="pin" style="left:120px;top:110px;animation-delay:.7s"></span>
<span class="lab" style="left:200px;top:24px">Live music tonight</span><span class="lab" style="left:16px;top:130px">Night market</span></div>
<h2 style="text-align:center;margin-top:18px">${st === 'off' ? 'See what\'s on near you' : 'Things to do near you are still on'}</h2>${cta}`;
  } else {
    const card = vName ? `<div class="sv-card"><img src="${esc(vImg)}" alt=""><div><b>${esc(vName)}</b><small id="sv-line" class="sv-wait">Saving your scan here</small></div><button id="sv-again" class="sv-again" type="button" hidden>Try again</button></div>` : '';
    body = `<div class="v3"><div class="v3-col"><h1 class="v3-h">Join Scan and Earn</h1>
${card}<img class="v3-ph" src="/rm1/scan.jpg" alt="A phone scanning the Suna code on a cafe table" width="350" height="230">
<div class="v3-cta mob">${vName ? '<p class="v3-back" id="first">Install Suna before you leave</p>' : ''}<a class="v3-b p" id="get" href="${android ? PLAY : APPLE}" rel="noopener">Get Suna</a>${android ? '' : '<p class="v3-back">Come back to this page after you install</p>'}${open ? `<a class="v3-b s" id="open" href="${esc(open)}">I have Suna. Open it</a>` : ''}<a class="v3-how" href="${HOW}">How Scan and Earn works</a></div>
${dq}</div></div>`;
  }
  const title = st === 'retired' ? 'This code has retired' : st === 'off' ? 'Scan and Earn starts soon' : st === 'paused' ? 'Scan and Earn is on a break' : 'Join Scan and Earn';
  const v3 = st === 'open' || st === 'taken';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
${clip && v3 && code ? CLIP : ''}<title>${esc(title)} · Suna</title>
<link rel="stylesheet" href="/rm1/rm1.css">
<style>${LEGAL_CSS.replace('rgba(255,255,255,.7)', '#545867')}</style>
</head>
<body><div class="w"><nav><span class="logo lk" aria-label="Suna"><img src="/rm1/suna-mark.svg" alt="" width="12" height="26"><img src="/rm1/suna-wordmark-light.svg" alt="" width="51" height="16"></span><a class="btn p" id="get-top" href="${android ? PLAY : APPLE}" rel="noopener" style="padding:9px 16px;font-size:14px">Get Suna</a></nav>
<main>${body}</main></div>
${LEGAL}
${v3 && code ? `<script>window.RM1=${JSON.stringify({ code, android, url: SUPABASE_URL, key: KEY, play: PLAY_BASE })};</script><script src="/rm1/save.js" defer></script>` : ''}
${open ? `<script>(function(){var o=document.getElementById('open');if(!o)return;o.addEventListener('click',function(){var t=Date.now();setTimeout(function(){if(document.hidden||Date.now()-t>1600)return;location.href=${JSON.stringify(android ? PLAY : APPLE)};},1200);});})();</script>` : ''}
</body>
</html>`;
}

export default async function handler(req, res) {
  const u = new URL(req.url || '/', 'https://app.unaryx.com');
  const code = String(u.searchParams.get('code') || u.pathname.replace(/^\/rm1\/?/, '') || '').split('/')[0];
  const ok = CODE.test(code);
  const data = ok ? await readCode(code) : { state: 'retired' };
  const html = render({ data, ua: String(req.headers['user-agent'] || ''), link: ok ? `https://app.unaryx.com/rm1/${code}` : '', code: ok ? code : '' });
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
  res.status(200).end(html);
}
