// W-640 (I-934 / A-348; Dex 2 Jan 2027): the pages behind the campus QR codes. Design: Figma 4380:953 light, 4380:954 dark, screen 10.
//   /campus/<code>              the orientation table's code
//   /campus/<code>/<place id>   a shop's sticker, with the shop's offer
// Both carry the code into the app, which calls campus_join(code) for a new account: on Android in the store's referrer
// (campus=<code>, and the shop's page as suna_target), on iPhone in 'I have Suna. Open it' (suna://campus/<code>[/<place id>]).
// The offer comes from offers_near, which answers for today only: a day without it, before the server is there or when a read
// fails, the card shows the shop's name alone. A printed code never lands on a dead end, and never promises what isn't on.
import { LEGAL, LEGAL_CSS } from './_legal.js';
import { SUPABASE_URL } from './_clip.js';

const KEY = 'sb_publishable_Fbarg84I-sAT--HQkoZ9lw_y-YDKp7R';
export const CODE = /^[a-z0-9-]{3,24}$/;   // campus_join's own rule
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const APPLE = 'https://apps.apple.com/app/id6759053765?pt=128539200&ct=campus&mt=8';
const PLAY = 'https://play.google.com/store/apps/details?id=com.unaryx.suna';
/** campus first, so it is read even if the store cuts the rest. */
export const playFor = (code, place) => `${PLAY}&referrer=${encodeURIComponent(`${code ? `campus=${code}&` : ''}utm_source=campus&utm_campaign=campus${place ? `&suna_target=${encodeURIComponent(`/place/${place}`)}` : ''}`)}`;
export const openFor = (code, place) => (code ? `suna://campus/${code}${place ? `/${place}` : ''}` : 'suna://');

/** The shop and its offer today. null: no such place, or it isn't shown. */
export async function readShop(id, fetchImpl = fetch) {
  const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
  try {
    const r = await fetchImpl(`${SUPABASE_URL}/rest/v1/landmarks?id=eq.${id}&is_hidden=eq.false&select=id,name,latitude,longitude`, { headers, signal: AbortSignal.timeout(3000) });
    const l = r.ok ? (await r.json())[0] : null;
    if (!l || !l.name) return null;
    const shop = { id, name: String(l.name).slice(0, 80) };
    if (l.latitude == null || l.longitude == null) return shop;
    try {
      const o = await fetchImpl(`${SUPABASE_URL}/rest/v1/rpc/offers_near`, { method: 'POST', headers, body: JSON.stringify({ p_lat: l.latitude, p_lng: l.longitude }), signal: AbortSignal.timeout(3000) });
      const mine = o.ok ? (await o.json()) : [];
      const hit = Array.isArray(mine) ? mine.find((x) => x && x.landmark_id === id && x.big) : null;
      if (hit) Object.assign(shop, { big: String(hit.big).slice(0, 12), small: String(hit.small || '').slice(0, 24), students_only: hit.students_only === true });
      else if (o.ok && Array.isArray(mine) && !mine.some((x) => x && x.landmark_id === id)) shop.none = true;   // the server answered: no offer today. No answer says nothing.
    } catch { /* the name alone */ }
    return shop;
  } catch { return null; }
}

const CSS = `
@font-face{font-family:Urbanist;src:url(/fonts/urbanist-medium.woff2) format("woff2");font-weight:400 600;font-display:swap}
@font-face{font-family:Urbanist;src:url(/fonts/urbanist-bold.woff2) format("woff2");font-weight:700 900;font-display:swap}
:root{color-scheme:light dark;--bg:#f5f5f3;--ink:#140f2e;--mute:#4a4660;--card:#5a44c8;--btn:#140f2e;--btni:#fff;--b2:#fff;--line:#e2e1dc}
@media (prefers-color-scheme:dark){:root{--bg:#111312;--ink:#fff;--mute:#b9bab6;--card:#2e5b3b;--btn:#fff;--btni:#140f2e;--b2:#1c1f1d;--line:#2f3331}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:Urbanist,-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-wrap:anywhere}
.w{min-height:100vh;min-height:100svh;max-width:430px;margin:0 auto;padding:24px 20px calc(16px + env(safe-area-inset-bottom));display:flex;flex-direction:column}
.logo{display:block;margin:0 auto 42px;height:22px;width:auto}
.card{background:var(--card);color:#fff;border-radius:34px;overflow:hidden;text-align:center;margin:0 4px}.card .in{padding:34px 20px 28px}
.card p{margin:0;font-weight:700;font-size:20px;line-height:24px}.card h1{margin:6px 0 4px;font-weight:800;font-size:72px;line-height:78px;letter-spacing:-.035em}.card h1.n{font-size:40px;line-height:44px;margin:12px 0;letter-spacing:-.025em}
.card .s{font-size:24px;line-height:30px}.card .st{display:inline-block;margin-top:12px;padding:7px 14px;border-radius:99px;background:rgba(255,255,255,.18);font-size:16px;line-height:20px}
.band{height:36px;background:linear-gradient(90deg,transparent 17px,var(--card) 17px) 0 0/18px 100%,linear-gradient(transparent 17px,var(--card) 17px) 0 0/100% 18px,repeating-linear-gradient(90deg,#ff5a5f 0 36px,#ff9f1c 36px 72px,#ffd23f 72px 108px,#3ddc84 108px 144px,#3fa7f5 144px 180px,#6c5ce7 180px 216px,#b16cea 216px 252px)}
.cta{margin-top:auto;padding-top:40px;display:grid;gap:12px}.b{display:flex;align-items:center;justify-content:center;min-height:56px;border-radius:99px;font-weight:700;font-size:17px;text-decoration:none;background:var(--btn);color:var(--btni)}.b.o{background:var(--b2);color:var(--ink);border:1px solid var(--line)}
.b:focus-visible{outline:3px solid #5a44c8;outline-offset:3px}.pc{display:none}
@media (min-width:900px){.w{justify-content:center;max-width:460px}.cta{margin-top:0}.mob{display:none}.pc{display:flex;gap:18px;align-items:center;justify-content:center;padding-top:36px}.pc img{width:132px;height:132px;border-radius:14px;background:#fff}.pc b{font-size:20px}}
`;

export function render({ code = '', shop = null, ua = '' } = {}) {
  const android = /Android/i.test(ua), place = shop ? shop.id : '', store = android ? playFor(code, place) : APPLE;
  const card = !shop ? '<h1 class="n">Offers near your campus</h1><p class="s">Check in and show the cashier</p>'
    : shop.big ? `<p>${esc(shop.name)}</p><h1>${esc(shop.big)}</h1>${shop.small ? `<p class="s">${esc(shop.small)}</p>` : ''}${shop.students_only ? '<p class="st">Show your student card</p>' : ''}`
      : `<h1 class="n">${esc(shop.name)}</h1>${shop.none ? '<p class="s">No offer today</p>' : ''}`;
  const title = shop ? (shop.big ? `${shop.big} at ${shop.name}` : shop.name) : 'Offers near your campus';
  const qr = code ? `https://unaryx.com/api/qr?campus=${code}${place ? `&shop=${place}` : ''}` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${esc(title)} · Suna</title>
<style>${CSS}${LEGAL_CSS.replace("rgba(255,255,255,.7)", "var(--mute)")}</style>
</head>
<body><div class="w"><picture><source srcset="/rm1/suna-wordmark-white.svg" media="(prefers-color-scheme:dark)"><img class="logo" src="/rm1/suna-wordmark-light.svg" alt="Suna"></picture>
<main class="card"><div class="in">${card}</div><div class="band" aria-hidden="true"></div></main>
<div class="cta mob"><a class="b" id="get" href="${esc(store)}" rel="noopener">Get Suna</a><a class="b o" id="open" href="${esc(openFor(code, place))}">I have Suna. Open it</a></div>
${qr ? `<div class="pc"><img src="${esc(qr)}" alt="QR code of this page"><b>Scan with your phone</b></div>` : `<div class="pc"><a class="b" style="padding:0 32px" href="${esc(APPLE)}" rel="noopener">Get Suna</a></div>`}
</div>
${LEGAL}
<script>(function(){var o=document.getElementById("open");o.addEventListener("click",function(){var t=Date.now();setTimeout(function(){if(document.hidden||Date.now()-t>1600)return;location.href=document.getElementById("get").href},1200)})})()</script>
</body>
</html>`;
}

export default async function handler(req, res) {
  const u = new URL(req.url || '/', 'https://app.unaryx.com');
  const [c = '', p = ''] = String(u.searchParams.get('path') || u.pathname.replace(/^\/campus\/?/, '')).toLowerCase().split('/');
  const code = CODE.test(c) ? c : '', shop = ID.test(p) ? await readShop(p) : null;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex');
  // The store differs by phone, and an offer can change any hour: kept for a minute, one copy for each kind of phone
  res.setHeader('Cache-Control', 'private, max-age=60');
  res.status(200).end(render({ code, shop, ua: String(req.headers['user-agent'] || '') }));
}
