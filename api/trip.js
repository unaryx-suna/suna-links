// app.unaryx.com/trip/<name>--<8 hex>?via=<username>&k=<64 hex>: the page behind a trip invite (Brian 29 Dec 18:02, Figma 4433:953
// screen 2, light and dark). With Suna on the phone, iOS and Android open the app on this link and it never gets here.
// With its secret (k): 'Aina invited you to Japan'. A trip shared with everyone, without one: the trip's name, never 'invited'.
// Neither: 'This invite has ended'. The name in `via` is never shown, anybody can type one there. Never cached: it's a private trip.
import { segmentAfter, tailOf } from './_slug.js';
import { escapeHtml as esc, SUPABASE_URL } from './_clip.js';
import { deviceFrom, targetFor } from './invite.js';
import { LEGAL, LEGAL_CSS } from './_legal.js';
import { HEAD_FONTS } from './_placepage.js';

const KEY = 'sb_publishable_Fbarg84I-sAT--HQkoZ9lw_y-YDKp7R', CT = 'trip-invite';
const ID = /^([0-9a-f]{8}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/, TOKEN = /^[0-9a-f]{64}$/, USER = /^[A-Za-z0-9._]{1,40}$/;

/** The link's own parts, each only when it has the right shape. */
export function partsOf(url) {
  const id = tailOf(segmentAfter(url, 'trip')).toLowerCase(); let q = new URLSearchParams();
  try { q = new URL(String(url || ''), 'https://app.unaryx.com').searchParams; } catch { /* none */ }
  const k = q.get('k') || '', via = q.get('via') || '';
  return { id: ID.test(id) ? id : '', k: TOKEN.test(k) ? k : '', via: USER.test(via) ? via : '' };
}
const DAY = 86400000, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** The app saves a day as midnight on her own phone: 16:00 UTC is the next day in Kuala Lumpur, 08:00 UTC the same day in Los Angeles. Any other time: Kuala Lumpur's day. */
export function dayOf(iso) {
  const t = Date.parse(iso || ''); if (!Number.isFinite(t)) return null;
  const d = new Date(t), whole = d.getUTCMinutes() % 15 === 0 && d.getUTCSeconds() === 0, up = whole ? (d.getUTCHours() >= 12 ? DAY : 0) : 8 * 3600000;
  return Math.floor((t + up) / DAY) * DAY;
}
/** ['14 to 16 Jan', '3 days'], ['14 Jan'] without an end, [] without a start. The year only when it isn't near. */
export function tagsOf(starts, ends, now = Date.now()) {
  const a = dayOf(starts), z = dayOf(ends); if (a === null) return [];
  const A = new Date(a), far = Math.abs(a - now) > 300 * DAY, yr = (d) => (far ? ' ' + d.getUTCFullYear() : ''), one = (d) => d.getUTCDate() + ' ' + MON[d.getUTCMonth()];
  if (z === null || z < a) return [one(A) + yr(A)];
  const n = Math.round((z - a) / DAY) + 1, Z = new Date(z), same = A.getUTCMonth() === Z.getUTCMonth() && A.getUTCFullYear() === Z.getUTCFullYear();
  return [n === 1 ? one(A) + yr(A) : (same ? A.getUTCDate() : one(A)) + ' to ' + one(Z) + yr(Z), n + (n === 1 ? ' day' : ' days')];
}
/** What to say. `t`: the trip, null when the link opens nothing, undefined when we couldn't ask. */
export function wordsFor(t, k) {
  if (t === null) return { title: 'This invite has ended', ended: true };
  const name = t && String(t.name || '').replace(/\s+/g, ' ').trim(), by = t && t.by;
  if (!t) return { title: k ? 'You’re invited to a trip' : 'A trip on Suna' };
  if (!t.invited) return { title: name || 'A trip on Suna', tags: tagsOf(t.starts, t.ends) };
  return { title: by ? `${by} invited you ${name ? 'to ' + name : 'on a trip'}` : `You’re invited ${name ? 'to ' + name : 'on a trip'}`, tags: tagsOf(t.starts, t.ends) };
}
async function rpc(fn, args) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(4000) });
  if (r.status === 404) return undefined;   // not in the database yet
  if (!r.ok) throw new Error('rpc ' + r.status);
  const j = await r.json(); return (Array.isArray(j) ? j[0] : j) || null;
}
/** With the secret: iOS's trip_invite_card (a row only when it's the right one), and until that's live trip_preview, which has no dates.
 *  Without: only a trip shared with others, asked by its short id, since a whole id opens a private one too. */
export async function read(id, k, ask = rpc) {
  if (k) {
    const c = await ask('trip_invite_card', { p_id: id, p_token: k });
    if (c) return { invited: true, name: c.name, by: c.owner_username, starts: c.trip_date, ends: c.trip_end_date };
    if (c === undefined) { const o = await ask('trip_preview', { p_id: id.slice(0, 8), p_token: k }); return o ? { invited: true, name: o.name, by: o.owner_username } : null; }
  }
  const s = await ask('trip_preview', { p_id: id.slice(0, 8), p_token: null });
  return s ? { invited: false, name: s.name } : null;
}
const CSS = `:root{color-scheme:light dark;--bg:#F5F5F3;--ink:#140F2E;--tile:#EEEAFF;--dot:#5A45C6;--chip:#ECECE8;--go:#140F2E;--gow:#fff;--two:#fff;--edge:#140F2E}
@media (prefers-color-scheme:dark){:root{--bg:#111312;--ink:#fff;--tile:#1F3329;--dot:#7FCF9B;--chip:#2F3230;--go:#fff;--gow:#140F2E;--two:#1C1E1D;--edge:#3A3D3B}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100svh;display:flex;flex-direction:column;background:var(--bg);color:var(--ink);font-family:Urbanist,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
header{padding:16px 20px}header a{display:inline-flex;align-items:center;gap:10px;min-height:44px}header img{display:block}.dk{display:none!important}@media (prefers-color-scheme:dark){.lt{display:none!important}.dk{display:block!important}}
main{flex:1;display:flex;flex-direction:column;align-items:center;width:100%;max-width:480px;margin:0 auto;padding:12px 20px 20px;text-align:center}
.pl{position:relative;width:min(230px,56vw);aspect-ratio:1;border-radius:34px;background:var(--tile)}.pl svg{position:absolute;inset:0;width:100%;height:100%}.pl img{position:absolute;left:49%;top:22%;width:39%;height:auto;filter:drop-shadow(0 2px 3px rgba(20,15,46,.16))}
h1{margin:28px 0 0;font-weight:800;font-size:33px;line-height:1.16;letter-spacing:-.01em;overflow-wrap:anywhere;text-wrap:balance}h1.l{font-size:26px}@media (max-width:359px){h1.l{font-size:22px}}
ul{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:16px 0 0;padding:0;list-style:none}li{padding:8px 11px;border-radius:9px;background:var(--chip);font-weight:700;font-size:15px;line-height:1}
.go{width:100%;margin-top:auto;padding-top:36px}.go a{display:flex;align-items:center;justify-content:center;min-height:56px;border-radius:999px;border:1.5px solid var(--go);background:var(--go);color:var(--gow);font-weight:800;font-size:18px;text-decoration:none}.go a+a{margin-top:12px;background:var(--two);border-color:var(--edge);color:var(--ink)}a:focus-visible{outline:3px solid var(--dot);outline-offset:3px}
@media (min-width:700px){main{justify-content:center;padding-bottom:48px}.go{margin-top:0;max-width:360px}header{padding:20px 32px}}
${LEGAL_CSS}.legal{color:inherit;opacity:.72}`;
/** 'I have Suna': the custom scheme, since iOS never opens the app from a link on this same site. Nothing opened: the store. */
function openClient() {
  var a = document.getElementById('have'), s = document.getElementById('get'); if (!a) return;
  a.addEventListener('click', function () { var at = Date.now(); setTimeout(function () { if (document.hidden || Date.now() - at > 1900) return; location.href = s.href; }, 1500); });
}
export function tripPage(t, { id = '', k = '', via = '', device = 'desktop' } = {}) {
  const w = wordsFor(t, k), store = targetFor(device, CT), tags = w.tags || [], own = !w.ended && id && device === 'ios';   // the public Android app (1.0.3593) can't open suna://trip yet (Dex 29 Dec 20:25); back once its next version is out
  const app = 'suna://trip?id=' + encodeURIComponent(id) + (k ? '&k=' + k : '') + (via ? '&via=' + encodeURIComponent(via) : ''), wm = (c) => `<img class="${c}" src="/icons/lockup-${c === 'lt' ? 'light' : 'dark'}.svg" width="64" height="20" alt="Suna">`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">
<meta name="apple-itunes-app" content="app-id=6759053765, app-clip-bundle-id=com.unaryx.TravelMug.Clip">
<title>${esc(w.title)}</title><meta property="og:title" content="${esc(w.title)}"><meta property="og:description" content="${esc(tags.join(', ') || 'Suna')}"><meta property="og:site_name" content="Suna"><meta property="og:type" content="website"><meta name="twitter:card" content="summary">
${HEAD_FONTS}<style>${CSS}</style></head><body>
<header><a href="https://unaryx.com/"><img src="/icons/lockup-mark.svg" width="15" height="32" alt="">${wm('lt')}${wm('dk')}</a></header>
<main><div class="pl" aria-hidden="true"><svg viewBox="0 0 230 230"><path d="M34 170C46 138 62 130 84 131c26 1 52 10 66-26" fill="none" stroke="var(--dot)" stroke-width="5" stroke-linecap="round" stroke-dasharray=".1 12"/></svg><img src="/icons/trip-plane.png" width="90" height="75" alt=""></div>
<h1${w.title.length > 44 ? ' class="l"' : ''}>${esc(w.title)}</h1>${tags.length ? '<ul>' + tags.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>' : ''}
<div class="go"><a id="get" href="${esc(store)}">Get Suna</a>${own ? `<a id="have" href="${esc(app)}">I have Suna</a>` : ''}</div></main>
${own ? `<script>(${openClient.toString()})();</script>` : ''}${LEGAL}
</body></html>`;
}
export default async function handler(req, res) {
  const p = partsOf(req.url); let t = null;
  if (p.id) try { t = await read(p.id, p.k); } catch { t = undefined; }   // couldn't ask: never call a good invite ended
  res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer');
  res.status(200).send(tripPage(t, { ...p, device: deviceFrom(req.headers && req.headers['user-agent']) }));
}
