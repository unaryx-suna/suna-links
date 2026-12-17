// W-450 Scan and Earn venue code page (Ops - Design 17 Dec 10:1x, Brian approved 10:07; claude/design/rm1-landing-1712/
// rm1-landing-v2.png, page code first / taken / dead / paused.html). app.unaryx.com/rm1/<code> on a phone WITHOUT Suna (with
// it, the universal link opens the scan; .well-known keeps /rm1/*). States from the server's read (earn_code_page, anon-safe):
//   open    'Scan this. Get RM1': venue chip, the phone stage, three steps, the store badge, '<n> people earned' (hidden < 10)
//   taken   'Get RM0.10', grey coin, Bonus, plus 'Still RM1 near here' (3 closest unclaimed venues)
//   retired Pipi with the old code, 'This code has retired', 'RM1 is still near you'
//   off     'Scan and Earn is on a break', the wallet card, the map, 'Things to do near you are still on'
// A computer gets the stage on the right and a QR of this same link. Never who scanned, never the code on screen. Before the
// read exists (or if it fails) the page is the open state without venue details. Store links carry ct=rm1.
import { LEGAL, LEGAL_CSS } from './_legal.js';
import { SUPABASE_URL } from './_clip.js';

const KEY = 'sb_publishable_Fbarg84I-sAT--HQkoZ9lw_y-YDKp7R';
const CODE = /^[A-Za-z0-9_-]{3,40}$/;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const APPLE = 'https://apps.apple.com/app/id6759053765?pt=128539200&ct=rm1&mt=8';
const PLAY = 'https://play.google.com/store/apps/details?id=com.unaryx.suna&referrer=utm_source%3Drm1%26utm_campaign%3Drm1';
const rm = (sen) => { const v = Number(sen) / 100; return 'RM' + (Number.isInteger(v) ? v : v.toFixed(2)); };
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

const LOGO = '<svg class="mk" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 368 772" fill="currentColor" aria-hidden="true"><polygon points="193.5,6 6.5,350.5 142,337.5 178,334"/><polygon points="178,334 142,337.5 142,417" fill-opacity=".5"/><polygon points="193.5,6 178,334 142,417 231,351.5" fill-opacity=".72"/><polygon points="193.5,6 231,351.5 348.5,403"/><polygon points="29.5,381.5 179,765.5 143,431"/><polygon points="143,431 229.5,368 195,447 179,765.5" fill-opacity=".72"/><polygon points="229.5,368 229.5,446 195,447" fill-opacity=".5"/><polygon points="195,447 229.5,446 360.5,433 179,765.5"/></svg><img class="wm" src="/rm1/wordmark.svg" alt="Suna">';
const TICK = '<span class="tick"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.5l2.6 2.5L11 4.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';

/** The whole page for a state. ua: the visitor's User-Agent (which store comes first); link: this page's own address (the QR). */
export function render({ data = null, ua = '', link = '', code = '' } = {}) {
  const st = data && ['open', 'taken', 'retired', 'off', 'paused'].includes(data.state) ? (data.state === 'paused' ? 'off' : data.state) : 'open';   // earn_code_page: paused shows the break page too
  const v = data && data.venue ? data.venue : null;
  const vName = v && v.name ? String(v.name).slice(0, 60) : '', vArea = v && v.area ? String(v.area).slice(0, 40) : '', vImg = safeImg(v && v.photo_url) || '/rm1/cam.jpg';
  const first = rm(data && Number(data.first_sen) > 0 ? data.first_sen : 100), bonus = rm(data && Number(data.bonus_sen) > 0 ? data.bonus_sen : 10);
  const amount = st === 'taken' ? bonus : first;
  const android = /Android/i.test(ua);
  const qr = link ? `https://unaryx.com/api/qr?rm1=${encodeURIComponent(code)}` : '';
  const near = (data && Array.isArray(data.near) ? data.near : []).slice(0, 3);
  const earners = data && Number(data.earners_week) >= 10 ? Number(data.earners_week) : 0;
  const open = code ? `suna://rm1/${encodeURIComponent(code)}` : '';
  const badge = android
    ? `<a href="${PLAY}" rel="noopener"><img class="badge" src="/rm1/google-play.png" alt="Get it on Google Play" style="height:76px;margin:-11px 0"></a>`
    : `<a href="${APPLE}" rel="noopener"><img class="badge" src="/rm1/app-store.svg" alt="Download on the App Store"></a>`;
  const other = android ? `<a class="l" href="${APPLE}" rel="noopener">On iPhone? App Store</a>` : `<a class="l" href="${PLAY}" rel="noopener">On Android? Google Play</a>`;
  const cta = `<div class="cta mob">${badge}${open ? `<a class="btn s" id="open" href="${esc(open)}" style="width:100%">I have Suna. Open it</a>` : ''}${other}</div>`;
  const where = vName ? `<div class="where"><img src="${esc(vImg)}" alt="">${esc(vName)}${vArea ? ` <small>${esc(vArea)}</small>` : ''}</div>` : '';
  const stage = () => `<div class="stage" aria-hidden="true"><div class="ven"><img src="${esc(vImg)}" alt=""><b>${esc(vName || 'This venue')}</b>${vArea ? `<small>${esc(vArea)}</small>` : '<small>Scan the code here</small>'}${qr ? `<div class="qr"><img src="${esc(qr)}" alt="" style="width:100%"></div>` : ''}</div>
<div class="phone"><div class="cam"${vImg !== '/rm1/cam.jpg' ? ` style="background-image:url('${esc(vImg)}')"` : ''}></div><div class="frame"><i></i></div><div class="got"><small>${esc(vName || 'Scan and Earn')}</small><b>+${esc(amount)}</b><em>${st === 'taken' ? 'Bonus' : 'First here'}</em></div></div>
<div class="coin" style="left:150px;top:4px${st === 'taken' ? ';width:56px;height:56px;border-radius:28px;background:#E4E4E0' : ''}">${esc(amount)}</div>
<div class="bub" style="left:0;bottom:30px;animation-delay:.6s">Paid to your bank<small>or Touch 'n Go</small></div></div>`;
  const road = `<div class="road"><div class="st"><div class="art a1"><span class="n">1</span><img src="/rm1/icon.png" alt=""></div><b>Get Suna</b><small>Free</small></div>
<div class="st"><div class="art a2"><span class="n">2</span><div class="ic"></div>${TICK}</div><b>Join Scan and Earn</b><small>18 and over</small></div>
<div class="st"><div class="art a3"><span class="n">3</span><span></span></div><b>Scan again</b><small>Right here</small></div></div>`;
  const nearHTML = (title) => near.length ? `<h2>${esc(title)}</h2><div class="near">${near.map((x) => `<div class="nc"><div class="ph"><img src="${esc(safeImg(x.photo_url) || '/rm1/cam.jpg')}" alt=""><span class="t">${esc(rm(x.first_sen || 100))}</span></div><b>${esc(String(x.name || '').slice(0, 40))}</b><small>${esc(dist(x.m))}</small></div>`).join('')}</div>` : '';
  const dq = qr ? `<div class="dq"><img src="${esc(qr)}" alt="QR code of this page"><div><b>Scan with your phone</b><small>Then follow the steps there</small></div></div>` : '';
  const avs = earners ? `<div class="avs"><div class="av"><span style="background:#BFE0B4"></span><span style="background:#C9BFFF"></span><span style="background:#F6CB94"></span><span style="background:#fff">+${earners - 3}</span></div><div><b>${earners} people</b><small>earned at venues this week</small></div></div>` : '';
  let body;
  if (st === 'retired') {
    body = `<div class="empty"><img class="pip" src="/rm1/pipi.png" alt="">${qr ? `<div class="oldqr"><img src="${esc(qr)}" alt=""></div>` : ''}</div>
<h1 style="text-align:center;font-size:34px">This code has <span class="shim">retired</span></h1>
${nearHTML('RM1 is still near you')}${cta}`;
  } else if (st === 'off') {
    body = `<div class="empty"><img class="pip" src="/rm1/pipi.png" alt=""></div>
<h1 style="text-align:center;font-size:34px">Scan and Earn is <span class="shim">on a break</span></h1>
<div class="wal"><small>Your earnings</small><b>Safe</b><div class="lk"><i></i></div><div class="row"><span>Cash out any time</span><span>In the app</span></div></div>
<div class="mini" aria-hidden="true"><div class="rd" style="left:-10px;right:-10px;top:70px;height:16px"></div><div class="rd" style="left:150px;top:-10px;bottom:-10px;width:16px;transform:rotate(14deg)"></div>
<span class="pin" style="left:60px;top:40px;animation-delay:.2s"></span><span class="pin" style="left:230px;top:96px;animation-delay:.45s;background:#406543"></span><span class="pin" style="left:120px;top:110px;animation-delay:.7s"></span>
<span class="lab" style="left:200px;top:24px">Live music tonight</span><span class="lab" style="left:16px;top:130px">Night market</span></div>
<h2 style="text-align:center;margin-top:18px">Things to do near you are still on</h2>${cta}`;
  } else {
    body = `<div class="hero"><div><h1>Scan this.<br>Get <span class="shim">${esc(amount)}</span></h1>
${where}
<div class="mob">${stage()}</div>${st === 'taken' ? nearHTML('Still RM1 near here') : ''}${road}${cta}${dq}${avs}</div><div class="dqs">${stage()}</div></div>`;
  }
  const title = st === 'retired' ? 'This code has retired' : st === 'off' ? 'Scan and Earn is on a break' : `Scan this. Get ${amount}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)} · Suna</title>
<link rel="stylesheet" href="/rm1/rm1.css">
<style>${LEGAL_CSS.replace('rgba(255,255,255,.7)', '#545867')}</style>
</head>
<body><div class="w"><nav><span class="logo">${LOGO}</span><a class="btn p" href="${android ? PLAY : APPLE}" rel="noopener" style="padding:11px 18px;font-size:15px">Get Suna</a></nav>
<main>${body}</main></div>
${LEGAL}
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
