// W-237 (1) (Ops OPS-217; iOS I-637, in 3.2.6): app.unaryx.com/cp/<code>, the link on a Suna
// checkpoint card's QR code.
//
// With Suna installed the phone opens the app on this link (AASA /cp/*), which logs the find.
// Without it, this page, built to Ops's W1 frame (Figma 3700:6631, Brian's yes 18 Nov 11:40):
// SUNA, "You found a Suna checkpoint", the points card (5 points are waiting), the 24-hour
// line, three steps, the rules link, and both stores at the bottom, on every device.
//
// It never logs a find. The place on the card (Brian 18 Nov: "yes, place lookup"): checkpoint
// codes stay unreadable to the public (I-637's RLS: knowing a code is a free find), so this
// server looks the code up with the service key and puts ONLY the place's name on the page:
// never the code list, the label, the partner or anything else. Only an active code of the
// database's own shape (6-16 lowercase letters and digits) is looked up; the answer is cached
// with the page (an hour at the CDN). Unknown, inactive, slow (1.5 s) or failed: the card says
// "This checkpoint", the same page as any other code. The code only goes into Play's install referrer (suna_target=/cp/<code>, W-242),
// so the app can open it after the install. Not for search engines.

import { page, send, escapeHtml, segment } from './_clip.js';

const ORIGIN = 'https://app.unaryx.com';
// W-246: checkpoint cards are print, so Apple's link says ct=print; Play keeps campaign checkpoint.
const STORE = 'https://apps.apple.com/app/id6759053765?pt=128539200&ct=print&mt=8';
const PLAY = 'https://play.google.com/store/apps/details?id=com.unaryx.suna';
const RULES = 'https://unaryx.com/checkpoints';
// What a card carries: letters, digits and dashes. Anything else gets the page without a target.
const CODE = /^[A-Za-z0-9-]{3,40}$/;

const SUPABASE_URL = 'https://voogrbonwmvfwtgzzrxc.supabase.co';
// The shape checkpoints.code has in the database (I-637's check constraint).
const DB_CODE = /^[a-z0-9]{6,16}$/;

// W-247 (iOS I-680): a printed sticker (print_codes kind sticker, unaryx.com/c/<code>) can BE a
// checkpoint. unaryx.com/c/<code> sends a checkpoint sticker here as /cp/<sticker code>, so the
// page names its place the same way. The sticker's row says which checkpoint; the checkpoint's own
// code is never read or shown. Six characters, no 0/O/1/I (unaryx-site api/c.js ALPHABET).
const STICKER = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function read(path, key) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(1500),
  });
  if (!r.ok) throw new Error(`read ${r.status}`);   // a failed read is not 'no such code'
  const rows = await r.json();
  return Array.isArray(rows) ? rows[0] || null : null;
}

function nameOf(row) {
  const name = row && row.landmarks && row.landmarks.name;
  return typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : null;
}

/** Dex 7 Dec 22:3x (5) (Android QWC-1): what the database says about a code. `known` is true for an active
 *  checkpoint (a /cp/ code first, then a checkpoint sticker), false when the database answered and it is none
 *  (or the code can't be one), null when we couldn't ask (no key, slow, failed). `name` is its place, or null.
 *  Never throws. */
export async function lookup(code, key = process.env.SUPABASE_SERVICE_ROLE_KEY) {
  if (!code) return { known: false, name: null };
  if (!key) return { known: null, name: null };
  const c = String(code).toLowerCase();
  try {
    if (DB_CODE.test(c)) {
      const row = await read(`checkpoints?code=eq.${c}&active=is.true&select=landmarks(name)&limit=1`, key);
      if (row) return { known: true, name: nameOf(row) };
    }
    const s = String(code).toUpperCase();
    if (!STICKER.test(s)) return { known: false, name: null };
    const pc = await read(`print_codes?code=eq.${s}&kind=eq.sticker&target_type=eq.checkpoint&select=target&limit=1`, key);
    if (!pc || !UUID.test(String(pc.target || ''))) return { known: false, name: null };
    const row = await read(`checkpoints?id=eq.${pc.target}&active=is.true&select=landmarks(name)&limit=1`, key);
    return row ? { known: true, name: nameOf(row) } : { known: false, name: null };
  } catch { return { known: null, name: null }; }
}

/** The place's name for an active code, or null. Never throws. */
export async function placeFor(code, key = process.env.SUPABASE_SERVICE_ROLE_KEY) {
  return (await lookup(code, key)).name;
}

/** The code from `/cp/<code>`, or null when it isn't one a card could carry. */
export function codeFrom(rawURL) {
  const s = segment(rawURL, 'cp');
  return CODE.test(s) ? s : null;
}

/** Google Play, the campaign checkpoint, and this card as the page to open after the install (W-242). */
export function playFor(code) {
  const target = code ? `&suna_target=${encodeURIComponent(`/cp/${code}`)}` : '';
  return `${PLAY}&referrer=${encodeURIComponent(`utm_source=suna&utm_campaign=checkpoint${target}`)}`;
}

// Ops's W1: cream ground, ink text, Jersey 15 for SUNA and the headline, Urbanist for the rest.
const CSS = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jersey+15&family=Urbanist:wght@500;600;700&display=swap">
<style>
  body { background: #fff9d5; color: #1e160c; }
  .cp { max-width: 390px; min-height: 100vh; min-height: 100svh; margin: 0 auto; padding: 26px 24px 32px; display: flex; flex-direction: column; }
  .cp-body { display: flex; flex-direction: column; gap: 14px; }
  .cp-mark, .cp h1 { margin: 0; font-family: "Jersey 15", monospace; font-weight: 400; color: #1e160c; }
  .cp-mark { font-size: 40px; line-height: 1.2; }
  .cp h1 { font-size: 34px; line-height: 1.2; }
  .cp-card { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 16px; background: rgba(246,203,148,.5); }
  .cp-coin { position: relative; flex: none; width: 34px; height: 34px; }
  .cp-coin img { position: absolute; display: block; }
  .cp-coin .ring { inset: 0; }
  .cp-coin .face { left: 3.4px; top: 3.4px; width: 27.2px; height: 27.2px; }
  .cp-coin span { position: absolute; left: 0; right: 0; top: 7px; text-align: center; font: 400 14.28px/1.2 "Jersey 15", monospace; color: #1e160c; }
  .cp-card p { margin: 0; }
  .cp-place { font: 700 17px/1.2 var(--font); }
  .cp-wait { margin-top: 1px !important; font: 500 14px/1.2 var(--font); color: #78644e; }
  .cp-what { margin: 0; font: 500 16px/23px var(--font); }
  .cp-steps { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 14px; font: 600 15px/1.2 var(--font); }
  .cp-rules { margin: 0; font: 500 13px/1.2 var(--font); color: #78644e; }
  .cp-rules a { color: inherit; }
  .cp-actions { margin-top: auto; padding-top: 32px; display: flex; flex-direction: column; gap: 10px; }
  .cp-actions a { display: flex; align-items: center; justify-content: center; padding: 16px 20px; border-radius: 26px; font: 700 17px/1.2 var(--font); text-decoration: none; }
  .cp-actions .store { background: #1e160c; color: #fff9d5; }
  .cp-actions .play { background: rgba(30,22,12,.06); border: 1px solid rgba(30,22,12,.2); color: #1e160c; }
</style>`;

export function checkpointBody(code, place = null) {
  const where = place ? escapeHtml(place) : 'This checkpoint';
  return `${CSS}<main class="cp">
  <div class="cp-body">
    <p class="cp-mark">SUNA</p>
    <h1>You found a Suna checkpoint</h1>
    <div class="cp-card">
      <span class="cp-coin" aria-hidden="true"><img class="ring" src="/cp/coin-ring.svg" alt="" width="34" height="34"><img class="face" src="/cp/coin-face.png" alt="" width="27.2" height="27.2"><span>5</span></span>
      <div><p class="cp-place">${where}</p><p class="cp-wait">5 points are waiting for you</p></div>
    </div>
    <p class="cp-what">Get Suna and open this link again within 24 hours to keep the points. Most points each week wins a ticket to a Suna event, up to RM100.</p>
    <ol class="cp-steps">
      <li>1. Get Suna (free)</li>
      <li>2. Sign in</li>
      <li>3. Tap “Claim my 5 points” or scan the card again</li>
    </ol>
    <p class="cp-rules">Rules: <a href="${RULES}">unaryx.com/checkpoints</a>, 18+</p>
  </div>
  <div class="cp-actions">
    <a class="store" href="${escapeHtml(STORE)}" rel="noopener" data-android="store" data-cta="checkpoint_app_store">Download on the App Store</a>
    <a class="play" href="${escapeHtml(playFor(code))}" rel="noopener" data-android="store" data-cta="checkpoint_play">Get it on Google Play</a>
  </div>
</main>`;
}

// Dex 7 Dec 22:3x (5) (Android QWC-1): a code the database says isn't a checkpoint gets no points card, only
// what it is and the store button for her phone (public/android.js turns it into Google Play on Android).
export function unknownBody() {
  return `${CSS}<main class="cp">
  <div class="cp-body">
    <p class="cp-mark">SUNA</p>
    <h1>This isn’t a Suna checkpoint</h1>
    <p class="cp-what">Check the card and scan it again.</p>
  </div>
  <div class="cp-actions">
    <a class="store" href="${escapeHtml(STORE)}" rel="noopener" data-cta="checkpoint_unknown_store">Get Suna</a>
  </div>
</main>`;
}

export default async function handler(req, res) {
  const code = codeFrom(req.url);
  const { known, name: place } = await lookup(code);
  if (known === false) {
    return send(res, page({
      title: 'Not a Suna checkpoint',
      description: 'This code isn’t a Suna checkpoint.',
      canonical: `${ORIGIN}/cp/`,
      body: unknownBody(),
      noindex: true,
      android: { from: 'checkpoint' },
    }), 3600, 404);
  }
  send(res, page({
    title: 'You found a Suna checkpoint',
    description: 'Get Suna and open this link again within 24 hours to keep the points. Most points each week wins a ticket to a Suna event, up to RM100.',
    canonical: `${ORIGIN}/cp/${code ? encodeURIComponent(code) : ''}`,
    body: checkpointBody(code, place),
    noindex: true,
    android: { from: 'checkpoint' },
  }), 3600);
}
