// The sitemap, generated from what is actually published.
//
// A creator post decays in about 48 hours. An indexed page does not — it is a
// floor that rises as content is added, which is the only acquisition channel
// here that compounds. That only holds if the sitemap stays true as content
// changes, so nothing in this file is hand-written: every URL comes from the
// database at request time.
//
// PAGINATION IS LOAD-BEARING. PostgREST caps a response at 1000 rows and says
// nothing about it — HTTP 200, a short array, no error field. The admin panel
// has two scans that ask for `limit=100000`, receive exactly 1000, and report
// the remaining 2300 landmarks as clean. A sitemap with that bug would silently
// stop listing most of the catalogue, so `fetchAll` below pages explicitly with
// Range and keeps going until a page comes back short.

import { placeVerified } from './place.js';   // W-412 (d): the same PLACE-TRUTH rule as the redirect
const SUPABASE_URL = 'https://voogrbonwmvfwtgzzrxc.supabase.co';
// Publishable key: public by design, the same one every page here already ships.
const PUBLISHABLE_KEY = 'sb_publishable_Fbarg84I-sAT--HQkoZ9lw_y-YDKp7R';

const SITE = 'https://app.unaryx.com';
const PAGE_SIZE = 1000;
/** Sitemaps are capped at 50,000 URLs by the spec; stop well short of it. */
const MAX_URLS = 45000;

/**
 * Every row for a query, one page at a time.
 *
 * Uses Range rather than limit/offset because PostgREST reports the true total
 * in `content-range`, so a short page is an unambiguous end-of-data signal
 * rather than a guess.
 */
async function fetchAll(path, { max = MAX_URLS } = {}) {
  const rows = [];
  for (let from = 0; from < max; from += PAGE_SIZE) {
    const to = Math.min(from + PAGE_SIZE - 1, max - 1);
    const read = () => fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      headers: {
        apikey: PUBLISHABLE_KEY,
        Authorization: `Bearer ${PUBLISHABLE_KEY}`,
        Range: `${from}-${to}`,
        'Range-Unit': 'items',
      },
      signal: AbortSignal.timeout(5000),
    }).then(async (x) => (x.ok ? x.json() : x.status === 416 ? [] : null)).catch(() => null);
    // W-586: a page that fails is asked for once more. Still nothing: what we have is marked `partial`, so a short list is
    // never kept for six hours as if it were the whole one (29 Dec: 5,298 of 7,035).
    const page = (await read()) || (await read());
    if (!page) { rows.partial = true; break; }
    if (!Array.isArray(page) || page.length === 0) break;
    rows.push(...page);
    // Short page means the table is exhausted.
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

/**
 * The readable half of a share link, mirroring `ItineraryShareLink.swift`.
 *
 * The database stores only the bare ten-character token in `share_slug`; the
 * readable prefix is composed at share time and is a URL concern, never a
 * column. Reproducing it here means the sitemap advertises the same address the
 * app hands out, so the two do not compete as separate URLs for one page.
 */
function readablePrefix(name) {
  return String(name || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')   // strip diacritics
    .toLowerCase()
    .split(/[^a-z0-9]+/).filter(Boolean).join('-')
    .slice(0, 60);
}

function itineraryPath(row) {
  const prefix = readablePrefix(row.name);
  return prefix ? `/i/${prefix}--${row.share_slug}` : `/i/${row.share_slug}`;
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function urlEntry({ loc, lastmod, changefreq, priority }) {
  return [
    '  <url>',
    `    <loc>${escapeXml(SITE + loc)}</loc>`,
    lastmod ? `    <lastmod>${escapeXml(String(lastmod).slice(0, 10))}</lastmod>` : '',
    changefreq ? `    <changefreq>${changefreq}</changefreq>` : '',
    priority ? `    <priority>${priority}</priority>` : '',
    '  </url>',
  ].filter(Boolean).join('\n');
}

export default async function handler(req, res) {
  const entries = [urlEntry({ loc: '/', changefreq: 'weekly', priority: '1.0' })];
  let partial = false;   // W-349: a read that failed part way

  try {
    // Published creator itineraries. `public_itineraries` is the anon-readable
    // projection that already exists for the reader — the same view the preview
    // renderer uses — so this cannot accidentally list an unpublished plan.
    const itineraries = await fetchAll(
      'public_itineraries?select=share_slug,name,published_at&share_slug=not.is.null&order=published_at.desc'
    );
    if (itineraries.partial) partial = true;
    for (const row of itineraries) {
      if (!row.share_slug) continue;
      entries.push(urlEntry({
        loc: itineraryPath(row),
        lastmod: row.published_at,
        changefreq: 'weekly',
        priority: '0.9',
      }));
    }

    // Public places.
    //
    // The quality gate is `hasRealContent`, applied in JS rather than as a
    // filter, because the obvious filter does nothing: every one of the 3,321
    // non-hidden landmarks has a non-null description, so `description=not.is.null`
    // admits the entire table. About one in ten of those descriptions is
    // generated filler of the form "Highly rated Pub nearby." — a page whose
    // only content is that sentence is thin, and thousands of thin pages is how
    // a domain teaches a search engine to ignore it. That is the opposite of the
    // floor this exists to build, so they are left out of the sitemap. They
    // still render and still resolve if linked directly; they are simply not
    // advertised for crawling.
    //
    // `is_hidden` is respected because it is the existing "do not surface this"
    // flag. Lodging is excluded to match PlaceFilter — the product rule is that
    // hotels and rentals are never surfaced, and a public page IS surfacing.
    // W-223: published tips count toward the gate too. ONE read of the tips for
    // the whole sitemap (a few pages), alongside the places, never one per place.
    // W-585: only places with a text of their own are read. 203,000 imported places without one were about to answer this
    // read too, and the real ones would have fallen past MAX_URLS. A place that counts by its tips alone is read by its id.
    const PLACES = 'landmarks?select=id,name,category,description,updated_at,city_id,cover_image_url,operating_hours,business_status,description_needs_review,approval_status,merged_into'
      + '&is_hidden=eq.false'
      + '&name=not.is.null';
    const [withText, tips] = await Promise.all([fetchAll(PLACES + '&description=not.is.null&order=updated_at.desc,id'), publishedTips()]);
    const have = new Set(withText.map((p) => String(p.id).toLowerCase()));
    const byTips = [...tips.keys()].filter((id) => !have.has(id) && hasRealContent({}, undefined, tips.get(id)));
    const chunks = []; for (let i = 0; i < byTips.length; i += 150) chunks.push(byTips.slice(i, i + 150));
    const more = await Promise.all(chunks.map((c) => fetchAll(`${PLACES}&description=is.null&id=in.(${c.join(',')})&order=id`)));
    if (withText.partial || tips.partial || more.some((m) => m.partial)) partial = true;
    const places = withText.concat(more.flat());
    // W-412 (d): verified KL / Singapore places now live at unaryx.com/places/... (its sitemap-places.xml lists them),
    // and their old URLs 301 there, so they leave this sitemap.
    let moved = new Set();
    try { moved = new Set((await fetchAll('cities?select=id&name=in.(%22Kuala%20Lumpur%22,%22Singapore%22)')).map((c) => c.id)); } catch { /* keep them listed */ }
    for (const row of places) {
      if (!row.id || isLodging(row) || !hasRealContent(row, undefined, tips.get(String(row.id).toLowerCase()))) continue;
      if (moved.has(row.city_id) && placeVerified(row)) continue;
      entries.push(urlEntry({
        loc: `/place/${row.id}`,
        lastmod: row.updated_at,
        changefreq: 'monthly',
        priority: '0.6',
      }));
    }
  } catch {
    // A sitemap that 500s teaches a crawler to stop asking. Serving the entries
    // gathered so far — at minimum the home page — is strictly better.
    partial = true;
  }

  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + entries.join('\n')
    + '\n</urlset>\n';

  res
    .status(200)
    .setHeader('Content-Type', 'application/xml; charset=utf-8')
    // Cached hard: this is a crawler-facing document that changes when content
    // is published, not per request. Six hours at the edge, a day of stale
    // service while it revalidates.
    // W-349 (OPS-357): but a list cut short by a failed read is kept one minute, never six hours (plus a day stale)
    // in place of the whole one.
    .setHeader('Cache-Control', partial ? 'public, max-age=60, s-maxage=60' : 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400')
    .send(xml);
}

/**
 * Mirrors the whole-word half of `PlaceFilter.lodgingWords`.
 *
 * Whole-word matching, not substring, for the reason the Swift version gives:
 * "inn" must not trip on "Dinner". This is the conservative subset — the app
 * also matches phrases and private-access markers, and it stays the authority.
 * A place that slips through here is listed but still never recommended.
 */
const LODGING_WORDS = new Set([
  'hotel', 'hotels', 'resort', 'resorts', 'motel', 'motels',
  'hostel', 'hostels', 'hostal', 'guesthouse', 'aparthotel',
  'inn', 'auberge', 'ryokan', 'pension', 'lodge', 'lodging',
  'homestay', 'airbnb', 'villa', 'villas', 'bungalow', 'bungalows',
  'chalet', 'chalets', 'cottage', 'cottages', 'cabin', 'cabins',
  'campground', 'campgrounds', 'campsite', 'dormitory', 'gite', 'gîte',
]);

/**
 * Whether a place has enough of its own text to be worth indexing.
 *
 * Two rules, both measured against what the data actually looks like today:
 * the generated filler is uniformly short and matches one template, and 3,067
 * of 3,321 descriptions clear the length bar. Raise or drop either constant as
 * the descriptions improve — this is a judgement about content quality, not a
 * correctness rule, and it is meant to be revisited.
 */
const FILLER_DESCRIPTION = /^highly rated .+ nearby\.?$/i;
// W-217 (3), Brian 9 Nov 19:5x ("at 100"): 60 → 100. Search Console had
// 3,960 place pages discovered-not-indexed and 144 crawled-not-indexed: a
// 60-character line is too thin to rank. 100, not 120, keeps KL's best known
// (Petronas Twin Towers 113, Batu Caves 107, Central Market 119): 5,612
// places → 3,678 at the time (KL 420 → 203).
// place.js's `indexable` calls this same function, so the two never drift.
const MIN_DESCRIPTION_LENGTH = 100;

// `min` lets a page that only LISTS places (venue.js's Worth a walk) keep its
// own, lower bar: indexing a place page and showing a name are not the same.
export const LIST_DESCRIPTION_LENGTH = 60;
// W-223 (Brian 12 Nov: "okay" to "count tips"): `tips` are the place's
// published place_hints (strings, or rows with a `body`). Their text counts
// with the description toward `min`: Search Console had 60 real places with
// 79–96-character descriptions plus a tip marked noindex. A filler
// description counts as 0, with or without tips. A caller that passes no tips
// (venue.js's list) gets the description-only rule it always had.
const squeeze = (v) => String(v || '').trim().replace(/\s+/g, ' ');
export function hasRealContent(row, min = MIN_DESCRIPTION_LENGTH, tips = []) {
  const description = squeeze(row.description);
  let length = FILLER_DESCRIPTION.test(description) ? 0 : description.length;
  for (const t of tips || []) length += squeeze(t && typeof t === 'object' ? t.body : t).length;
  return length >= min;
}

/** The filter both readers use, so the page and the sitemap count the same tips. */
export const PUBLISHED_TIPS = 'status=eq.published';
/**
 * Every published tip, grouped by place: Map<landmark id, body[]>. One paged
 * read for the whole sitemap. If it fails or comes back short, the places it
 * missed are judged on their description alone, as before W-223.
 */
export async function publishedTips() {
  const byPlace = new Map();
  let rows = [];
  try { rows = await fetchAll(`place_hints?select=landmark_id,body&${PUBLISHED_TIPS}&order=id`); } catch { /* description only */ }
  if (rows.partial) byPlace.partial = true;
  for (const r of rows) {
    if (!r || !r.landmark_id || !r.body) continue;
    const k = String(r.landmark_id).toLowerCase();
    if (!byPlace.has(k)) byPlace.set(k, []);
    byPlace.get(k).push(r.body);
  }
  return byPlace;
}

export function isLodging(row) {
  const haystack = `${row.name || ''} ${row.category || ''}`.toLowerCase();
  return haystack
    .split(/[^a-zà-ÿ0-9]+/)
    .some((token) => token && LODGING_WORDS.has(token));
}
