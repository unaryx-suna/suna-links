// W-513 (Dex 23 Dec 23:50; plan claude/MAINTENANCE-MODE.md): https://app.unaryx.com/status.json, what the iPhone,
// Android and the website ask before letting people in. It copies the public maintenance record so the apps never ask
// the database themselves, and it must keep answering when the database doesn't.
//
// Shape (agreed with iOS, Android and Panel): { mode: 'open'|'notice'|'closed', starts_at, ends_at, message, apps }
//   - apps: which of 'ios', 'android', 'web' the record is for (all three when the record doesn't say).
//   - A 'closed' record past its ends_at answers 'open': Suna opens again by itself, nobody can forget it closed.
//   - A 'closed' record before its starts_at answers 'notice': it is never closed early.
//   - A 'notice' past its ends_at answers 'open'.
//   - Until I-878 adds mode/starts_at/ends_at/apps, the old row (is_active, message) answers 'notice' when on: today
//     that switch only shows the iPhone's bar and never stops anyone, so it must not close the new apps either.
// No personal data, no sign-in; the publishable key reads the row (it is readable by everyone).
//
// Freshness: the CDN keeps an answer 30 s and may serve it 30 s more while it asks again, so it is never more than
// 60 s old. When the database doesn't reply (1.5 s), this instance's last good answer is served; with none, a 503
// that is never cached, so the CDN keeps serving its last good copy (stale-if-error). The apps open as normal when
// this address fails (plan, rule 4), so an error here never locks anyone out.

const SUPABASE_URL = 'https://voogrbonwmvfwtgzzrxc.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_Fbarg84I-sAT--HQkoZ9lw_y-YDKp7R';
const APPS = ['ios', 'android', 'web'];
const MODES = ['open', 'notice', 'closed'];
const CACHE = 'public, max-age=0, s-maxage=30, stale-while-revalidate=30, stale-if-error=86400';

let lastGood = null;   // this instance's last answer from the database

const iso = (v) => {
  if (v == null || v === '') return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};

/** The record → the answer, at `now`. Pure; exported for the tests. */
export function answer(row, now = Date.now()) {
  const open = { mode: 'open', starts_at: null, ends_at: null, message: null, apps: APPS.slice() };
  if (!row || typeof row !== 'object') return open;
  let mode = MODES.includes(row.mode) ? row.mode : (row.is_active === true ? 'notice' : 'open');
  const starts_at = iso(row.starts_at), ends_at = iso(row.ends_at);
  if (mode !== 'open' && ends_at && Date.parse(ends_at) <= now) mode = 'open';
  if (mode === 'closed' && starts_at && Date.parse(starts_at) > now) mode = 'notice';
  if (mode === 'open') return open;
  const msg = typeof row.message === 'string' ? row.message.trim().slice(0, 500) : '';
  const apps = Array.isArray(row.apps) ? APPS.filter((a) => row.apps.includes(a)) : APPS.slice();
  return { mode, starts_at, ends_at, message: msg || null, apps: apps.length ? apps : APPS.slice() };
}

async function readRow() {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/maintenance_status?select=*&limit=1`, {
    headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${PUBLISHABLE_KEY}` },
    signal: AbortSignal.timeout(1500),
  });
  if (!r.ok) throw new Error(`read ${r.status}`);
  const rows = await r.json();
  if (!Array.isArray(rows)) throw new Error('not a list');
  return rows[0] || null;   // no row at all = open
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); res.status(204); return res.send(''); }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  let row;
  try {
    row = await readRow();
    lastGood = { row };
  } catch (e) {
    console.error('status: database read failed', e && e.message);
    if (!lastGood) { res.setHeader('Cache-Control', 'no-store'); res.status(503); return res.send(JSON.stringify({ error: 'unavailable' })); }
    row = lastGood.row;
  }
  res.setHeader('Cache-Control', CACHE);
  res.status(200);
  return res.send(JSON.stringify(answer(row)));
}
