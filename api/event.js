// app.unaryx.com/e/<event id>: one event (W-42; laid out to Ops's W1–W4 in W-48 (2)).
//
// What a shared event link shows anyone the app or the Clip doesn't open
// for. Brian, 14 Oct: "too many buttons". So one sand button per page:
//   paid, with a seller link  → Get tickets ↗ through unaryx.com/go (the one
//                                place an outbound link is checked and
//                                attributed), then Directions | Save in Suna;
//   anything else             → Save in Suna, then Directions, with "Free
//                                entry · no ticket needed" above when it's free.
// No line under Get tickets (Brian, 21:50): the price is in the facts card and
// the commission note is in the footer.
//
// An event that has ended keeps its page (200, noindex) so a shared link
// never dead-ends: Ops's W4, with what's on this week instead. W-85 (I-210):
// once events-cleanup deletes the row, its tombstone (public read) keeps the
// page, W4 "ended" or W5 "cancelled"; past 90 days crawlers get 410 and
// nothing is cached, so they always reach it. Only a link to nothing at all
// gets "This event isn't listed": a 404 with noindex (W-179), or a 200 with
// noindex when the database didn't answer.

import { createHash } from 'node:crypto';
import {
  EVENT_SELECT, rest, escapeHtml, cityFor, zoneFor, whenText, whenFact, hoursFact, eventState, priceShort,
  ourImage, eventLD, eventPageURL, eventsPage, storeURL, page, send, segment, eyebrow, eventRow,
  eventsAround, footer, MARK,
} from './_clip.js';
import { directions, saveInSuna } from './_maps.js';
import { ampm } from './_placepage.js';
import { placeTitle, fitDescription } from './place.js';

const ORIGIN = 'https://app.unaryx.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The uuid from `/e/<uuid>` or `/e/e-<uuid>` (the /go id form), else null. */
export function eventId(rawURL) {
  const s = segment(rawURL, 'e').replace(/^e-/i, '');
  return UUID.test(s) ? s.toLowerCase() : null;
}

/** DEX-150 (9): the short form printed on a story image, `/e/<first 8 hex>`, else null. */
export function shortId(rawURL) {
  const s = segment(rawURL, 'e').replace(/^e-/i, '');
  return /^[0-9a-f]{8}$/i.test(s) ? s.toLowerCase() : null;
}
/** The one approved or ended event whose id starts with `p`, or null when none or several do. */
export async function byShort(p) {
  const rows = await rest(`world_events?id=gte.${p}-0000-0000-0000-000000000000&id=lte.${p}-ffff-ffff-ffff-ffffffffffff&select=id&limit=2`);
  return Array.isArray(rows) && rows.length === 1 ? rows[0].id : null;
}

async function loadEvent(id) {
  // W-217 (1): events-cleanup marks an ended event `completed` (or it was
  // `cancelled`) and keeps the row, so those are read too and get the W4/W5
  // page. The public read policy decides what this key sees: today only
  // `approved`, so until the policy covers the other two this is unchanged.
  const rows = await rest(`world_events?id=eq.${id}&status=in.(approved,completed,cancelled)&select=${EVENT_SELECT},status&limit=1`);
  const e = rows[0] || null;
  // WHERE is the venue, never just the city (W-48). Every live event has
  // venue text today; when one doesn't, the place it's linked to names it.
  if (e && !String(e.venue || '').trim() && e.venue_landmark_id) {
    try {
      const place = await rest(`landmarks?id=eq.${encodeURIComponent(e.venue_landmark_id)}&is_hidden=eq.false&select=name&limit=1`);
      if (place[0] && place[0].name) e.venue = place[0].name;
    } catch { /* the city it is */ }
  }
  return e;
}

/** A cleared-out event's tombstone, as an event-shaped row, or null. Never throws. */
async function loadTombstone(id) {
  try {
    const rows = await rest(`event_tombstones?event_id=eq.${id}&select=event_id,name,venue,latitude,longitude,start_time,end_time,reason,removed_at&limit=1`);
    const t = rows[0];
    if (!t || !Number.isFinite(t.latitude) || !Number.isFinite(t.longitude)) return null;
    return { ...t, id: t.event_id, image_url: null, cancelled: t.reason === 'cancelled', tombstone: true };
  } catch { return null; }
}

// Google, Bing and the others, and link-preview fetchers. People never match.
const CRAWLER = /bot\b|crawler|spider|slurp|bingpreview|facebookexternalhit|embedly|google-inspectiontool|duckduckgo|yandex|baidu/i;
const GONE_AFTER_MS = 90 * 86400000;
export function pastGone(t, now = Date.now()) {
  const ended = Date.parse(t.end_time) || Date.parse(t.removed_at);
  return Number.isFinite(ended) && now - ended > GONE_AFTER_MS;
}

/**
 * W-109 (W-100's rule): "<venue>, <city>", without the city when the venue
 * already ends with it as a whole word ("Jalan Dato Lee Fong Yee, Seremban").
 */
export function withCity(venue, cityName) {
  const v = String(venue || '').trim();
  if (!v) return cityName || '';
  if (!cityName) return v;
  const esc = String(cityName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}])${esc}[\\s.,;]*$`, 'iu').test(v) ? v.replace(/[\s,;]+$/, '') : `${v}, ${cityName}`;
}

// Ops's notes: 3 events from the next 7 days nearest the pin, within 5 km,
// else the city; never ended, never this one.
const MORE_KM = 5;
const MORE_SHOWN = 3;

async function moreThisWeek(e, now) {
  const city = cityFor(e.latitude, e.longitude);
  const reach = Math.max(MORE_KM, city ? city.radius_km : 0);
  // Never this one: another date of the same show is this one too, and so is
  // a second listing of anything already in the rail.
  const key = (r) => String(r.name || '').trim().toLowerCase();
  const seen = new Set([key(e)]);
  const rows = (await eventsAround(e.latitude, e.longitude, { km: reach, now }))
    .filter((r) => r.id !== e.id && !seen.has(key(r)) && seen.add(key(r)));
  const near = rows.filter((r) => r.km <= MORE_KM);
  const pick = (near.length ? near : rows).slice(0, MORE_SHOWN);
  return pick.sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time));
}

const fmtDay = (d, tz) => new Intl.DateTimeFormat('en-AU', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' }).format(d).replace(',', '');

export function eventBody(e, now = new Date(), more = [], { ct = 'web-e' } = {}) {
  const tz = zoneFor(e.latitude, e.longitude);
  const city = cityFor(e.latitude, e.longitude);
  // W-85: a cancelled event (a tombstone, cancelled) is over too: Ops's W5.
  const over = e.cancelled ? 'cancelled' : eventState(e, now.getTime());
  const img = ourImage(e.image_url);
  const venue = (e.venue && String(e.venue).trim()) || null;
  const where = withCity(venue, city && city.name);
  const price = priceShort(e);
  const pricePill = e.price_type === 'free' ? 'Free' : (price && price.startsWith('From ') ? price : null);   // W-314 OD-web-Q3-17: no bare PAID chip
  // W-172: this page's App Store link opens Apple's event custom product page.
  const store = `${storeURL(ct, 'web-e')}&ppid=${EVENT_PPID}`;
  const save = (cls) => saveInSuna(`suna://event?id=${encodeURIComponent(e.id)}`, store, cls);
  const dir = (cls) => directions(e.latitude, e.longitude, venue || e.name, cls);
  const tickets = !over && e.price_type === 'paid' && e.source_url;
  const go = `https://unaryx.com/go/e-${escapeHtml(e.id)}`;

  // W-197 (5), Ops OPS-135: a darker scrim under the title, so poster text never shows through it.
  const hero = `<header class="hero hero-e${img ? '' : ' hero-fold'}">   ${''/* OD-web-Q3-21: no cover, no empty 200 pt: the hero folds */}
    ${img ? `<img src="${escapeHtml(img)}" alt="" fetchpriority="high" decoding="async">` : ''}
    <div class="hero-top">${MARK}</div>
    <div>
      <div class="pills">${over
        ? `<span class="pill pill-over">${over === 'cancelled' ? 'Cancelled' : 'Ended'}</span>`
        : `<span class="pill pill-now">${escapeHtml(eyebrow(e, tz, now))}</span>${pricePill ? `<span class="pill">${pricePill}</span>` : ''}`}</div>
      <h1>${escapeHtml(e.name)}</h1>
      ${venue ? `<p class="hero-sub">${escapeHtml(venue)}</p>` : ''}
    </div>
  </header>`;

  const rows = more.length
    ? `<ul class="rows">${more.map((r) => eventRow(r, { timeZone: tz, now, km: r.km })).join('')}</ul>` : '';

  if (over) {
    const near = venue ? `near ${venue}` : city ? `in ${city.name}` : 'nearby';
    return `<main class="over">
  ${hero}
  ${over === 'cancelled'
    ? `<div class="state"><p class="state-lead">The organiser cancelled this.</p>
    <p class="state-sub">Here’s what else is on nearby.</p></div>`
    : `<div class="state"><p class="state-lead">This ended on ${escapeHtml(fmtDay(new Date(e.end_time), tz))}.</p>
    <p class="state-sub">Here’s what’s on ${escapeHtml(near)} this week.</p></div>`}
  ${rows ? `<h2>On this week instead</h2>${rows}` : ''}
  <a class="btn btn-outline" href="${escapeHtml(eventsPage(city))}">See what’s on ${city ? `in ${escapeHtml(city.name)}` : 'this week'}</a>
  ${footer()}
</main>`;
  }

  let actions;
  if (tickets) {
    actions = `<a class="btn" href="${go}" target="_blank" rel="nofollow noopener">Get tickets ↗</a>`
      + dir('btn btn-outline half') + save('btn btn-outline half');
  } else {
    actions = (e.price_type === 'free' ? '<p class="note">Free entry, no ticket needed</p>' : '')
      + save('btn') + '<p class="caption">Opens Suna, or the App Store if you don’t have it</p>'
      + dir('btn btn-outline');
  }
  // W-314 OD-web-Q3-22: one time format ('2pm to 8pm'); a one-day event's Hours only repeats When, so it goes.
  const oneFmt = (t) => ampm(String(t || '').replace(/\s*[–—]\s*/g, ' to '));
  const oneDay = !e.recurrence_type || e.recurrence_type === 'once'
    ? new Date(e.start_time).toLocaleDateString('en-GB', { timeZone: tz }) === new Date(Date.parse(e.end_time) - 1).toLocaleDateString('en-GB', { timeZone: tz }) : false;
  const hours = oneDay ? '' : oneFmt(hoursFact(e, tz));
  const facts = [
    ['When', oneFmt(whenFact(e, tz, now))],
    ['Hours', hours],
    ['Where', where],
    ['Price', price],
  ].filter((f) => f[1]);
  const desc = String(e.description || '').trim();
  const organiser = e.source_url ? `<a class="link" href="${go}" target="_blank" rel="nofollow noopener">More from the organiser ↗</a>` : '';
  return `<main>
  ${hero}
  <div class="actions">${actions}</div>
  <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join('')}</dl>
  ${desc || organiser ? `<section class="about">${desc ? `<h2>About</h2><p class="desc">${escapeHtml(desc)}</p>` : ''}${organiser}</section>` : ''}
  ${rows ? `<h2>More nearby this week</h2>${rows}` : ''}
  ${footer({ tickets: Boolean(tickets) })}
</main>`;
}

export function missingBody() {
  return `<main>
  <div class="clipbar">${MARK}</div>
  <h1 class="venue-h1">This event isn't listed</h1>
  <p class="empty">It may have finished, been cancelled, or the link may be incomplete.</p>
  <div class="actions"><a class="btn btn-outline" href="https://unaryx.com/events">See what’s on this week</a></div>
  ${footer()}
</main>`;
}

/**
 * W-112 (4): unaryx.com's Save in Suna opens this page as
 * /e/<id>?action=save&src=event-web. With the app installed the universal
 * link never reaches here (I-262 saves it in the app); without it, this
 * page's App Store links carry ct=event-web, so those installs are counted
 * as the event page's. Any other src keeps web-e. W-171: a known `via`
 * wins (see ctFrom).
 */
/**
 * unaryx.com's 1200×630 preview for this event (W-112 (1), unaryx-site
 * api/event-image.js), with the same ?v= as its page there: a hash of what the
 * image shows (unaryx-site api/_lib/event-share.js imageVersion; keep the two
 * lists the same, though a difference only costs a cache key).
 */
export function previewImage(e) {
  // W-117: the rules number and source_url joined the list on unaryx.com.
  const shown = [2, e.name, e.venue, e.start_time, e.end_time, e.daily_start_time, e.daily_end_time,
    e.recurrence_type, e.price_type, e.price_amount, e.price_currency, e.image_url, e.latitude, e.longitude, e.source_url || null];
  const v = createHash('sha256').update(JSON.stringify(shown)).digest('hex').slice(0, 10);
  return `https://unaryx.com/api/og/event/${e.id}.jpg?v=${v}`;
}

// W-171 (Axel AXL-091): unaryx.com's Save in Suna now carries the page's
// `via`, so an organiser's, partner's, creator's or ad's link keeps its own
// App Store ct here, the same rule as unaryx.com (unaryx-site api/_lib/via.js;
// AXL-052 / AXL-065). Only these four kinds, lowercase, 40 at most; anything
// else is ignored. No via: event-web from unaryx.com's button, else web-e.
const VIA_CT = /^(?:org|partner|creator|ad)-[a-z0-9-]+$/;

// W-172 (Axel AXL-092): Apple's approved custom product page "Event page
// visitors · event-web". The App Store resolves this id (Ops's, from App
// Store Connect) as the page's variant; the same id is unaryx-site
// api/_lib/cpp.js EVENT_PPID. Only this page's link carries it.
export const EVENT_PPID = 'fec2691e-4d4c-4e48-8520-eda55592bfe1';

export function ctFrom(url) {
  try {
    const q = new URL(url, 'https://app.unaryx.com').searchParams;
    const via = q.get('via') || '';
    if (via.length <= 40 && VIA_CT.test(via)) return via;
    // W-261 (Ops OPS-277): opened from a user's share in the app: one channel ct, never the user's code.
    if (q.get('utm_source') === 'user_share') return 'user-share';
    return q.get('src') === 'event-web' ? 'event-web' : 'web-e';
  } catch { return 'web-e'; }
}

/**
 * W-234 follow-up: does Suna sell tickets for this event (a ticket_price, the column unaryx.com's
 * event page already reads)? Read on its own, so a failure, or the column missing, is "no" and
 * the share page stays.
 */
export async function sellsTickets(id) {
  try {
    const rows = await rest(`world_events?id=eq.${id}&select=ticket_price&limit=1`);
    return Array.isArray(rows) && rows[0] != null && rows[0].ticket_price != null;
  } catch { return false; }
}

export default async function handler(req, res) {
  // DEX-150 (9): unaryx.com/e/<8 hex> (typed from a story image) goes to the event's own address.
  const short = !eventId(req.url) && shortId(req.url);
  if (short) {
    let full = null; try { full = await byShort(short); } catch { /* the not-found page */ }
    if (full) { res.status(301).setHeader('Location', `${ORIGIN}/e/${full}`).setHeader('Cache-Control', 'public, max-age=3600').end(); return; }
  }
  const id = eventId(req.url);
  let e = null, failed = false;
  try { e = id ? await loadEvent(id) : null; } catch { failed = true; /* the honest page below, never a 500 */ }
  // W-217 (1): a row that is over (completed / cancelled) is shown exactly as
  // its tombstone would be: W4 "ended" or W5 "cancelled", noindex, and 410 for
  // crawlers 90 days past its end.
  let over = null;
  if (e && e.status && e.status !== 'approved') {
    over = { ...e, cancelled: e.status === 'cancelled', tombstone: false };
    e = null;
  }
  // W-85: cleared out by events-cleanup? Its tombstone keeps the page.
  const tomb = over || (!e && id ? await loadTombstone(id) : null);
  if (tomb) {
    const gone = pastGone(tomb);
    if (gone && CRAWLER.test(String(req.headers['user-agent'] || ''))) {
      res.status(410).setHeader('Content-Type', 'text/plain; charset=utf-8')
        .setHeader('Cache-Control', 'no-store').setHeader('X-Robots-Tag', 'noindex');
      res.send('This event has ended and its page is gone.');
      return;
    }
    const now = new Date();
    let more = [];
    try { more = await moreThisWeek(tomb, now); } catch { /* the page without the rail */ }
    const city = cityFor(tomb.latitude, tomb.longitude);
    const venue = (tomb.venue && String(tomb.venue).trim()) || (city && city.name) || '';
    const html = page({
      title: `${tomb.name}${venue ? `, ${venue}` : ''}, ${tomb.cancelled ? 'cancelled' : 'ended'} · Suna`,   // W-314 W-Q3-5: commas; only the closing ' · Suna'
      description: tomb.cancelled ? 'The organiser cancelled this. Here’s what else is on nearby.' : 'This has ended. Here’s what’s on nearby this week.',
      canonical: `${ORIGIN}/e/${tomb.id}`,
      body: eventBody(tomb, now, more),
      noindex: true,
      android: { from: 'event', city: city ? city.slug : '' },
    });
    if (gone) {
      // The edge keys on the URL, not the reader: nothing kept, so a crawler
      // always reaches the 410 above.
      res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').setHeader('Cache-Control', 'no-store');
      res.send(html);
    } else send(res, html);
    return;
  }
  // SEO 16 Dec (Search Console '404' on app.unaryx.com/e/<id>?action=save&src=event-web, Dex 15:4x): our own 'Save in Suna'
  // link to an event the public can no longer read is a 301 to unaryx.com's events page (not to unaryx.com/e/<id>, which
  // 308s back here). Any other unknown id keeps the W-179 page (404); a failed read stays 200.
  if (!e && id && !failed && /[?&]action=save(&|$)/.test(String(req.url || ''))) {
    res.status(301).setHeader('Location', eventsPage(null)).setHeader('Cache-Control', 'public, max-age=3600').end(); return;
  }
  if (!e) {
    send(res, page({
      title: 'Event not found · Suna',
      description: "What's on this week, within a short walk, on Suna.",
      canonical: `${ORIGIN}/e/${id || ''}`,
      body: missingBody(),
      // W-179: never one to index. A link to nothing is a 404 (the same
      // friendly page); a database failure stays 200 and isn't cached long,
      // so an outage can't tell Google a real event is gone.
      noindex: true,
      android: { from: 'event' },
    }), failed ? 60 : 300, failed ? 200 : 404);
    return;
  }
  // W-234 follow-up (Brian: "merge W-234", 17 Nov): an event Suna sells tickets for has its
  // page on unaryx.com (the poster, the facts card, Get ticket); this plainer share page can't
  // sell one. So the web goes there (302, the query kept: ct, via). The app and the Clip still
  // open the link themselves, as before. Ended events keep the W4 page here.
  if (!eventState(e) && eventPageURL(e) && await sellsTickets(e.id)) {
    // Vercel's rewrite adds `path` (the /e/:path* capture); that one is ours, not the visitor's.
    const params = new URLSearchParams(String(req.url || '').split('?')[1] || '');
    params.delete('path');
    const q = params.toString();
    res.status(302).setHeader('Location', eventPageURL(e) + (q ? `?${q}` : '')).setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    res.end();
    return;
  }
  const now = new Date();
  let more = [];
  try { more = await moreThisWeek(e, now); } catch { /* the page without the rail */ }
  const tz = zoneFor(e.latitude, e.longitude);
  const city = cityFor(e.latitude, e.longitude);
  const own = `${ORIGIN}/e/${e.id}`;
  // The indexable copy is the event's page on unaryx.com (W-45); this one is
  // the Clip's and the share link's, so it points there and keeps its own
  // og:url. An ended event's page there redirects away, so it keeps its own.
  const canonical = (!eventState(e) && eventPageURL(e)) || own;
  const venue = (e.venue && String(e.venue).trim()) || (city && city.name) || '';
  // W-314 W-Q3-5: the preview reads 'Sun 29 Nov, 7:15pm to 10:30pm, SCG' (commas, 'to'; no middots or dashes).
  const description = [ampm(String(whenText(e, tz) || '').replace(/ · /g, ', ').replace(/\s*[–—]\s*/g, ' to ')), venue].filter(Boolean).join(', ');
  send(res, page({
    // W-314 OD-web-Q9-10: 60 at most (the venue only when it fits); 70 to 160 for the description.
    title: placeTitle(e.name, venue),
    description: fitDescription(description, 'Save it in Suna and get a reminder before it starts.'),
    canonical,
    ogUrl: own,
    // W-112 (Dex 16:24): the event's own preview from unaryx.com, as its page there uses.
    image: previewImage(e),
    body: eventBody(e, now, more, { ct: ctFrom(req.url) }),
    ld: eventLD(e, canonical),
    // Ended: still a page for anyone holding the link, but not one to index.
    // W-239: nor an invite-only one (it works by its link, and is on no list).
    noindex: Boolean(eventState(e, now.getTime())) || e.invite_only === true,
    android: { from: 'event', city: city ? city.slug : '' },
  }));
}
