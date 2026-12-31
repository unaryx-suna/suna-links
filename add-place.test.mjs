#!/usr/bin/env node
// Suna Panel's "Add from Google Maps link" (W-56), against fixtures: no live call.
//
// The logic sits between two markers in public/field.html; this file runs that
// block on its own. The fixtures are the response shapes in admin-add-place
// (I-124 + I-131, deployed version 2) and claim_api_calls. Plain node, no runner:
//
//     node add-place.test.mjs

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('./public/field-sw.js', import.meta.url), 'utf8');
const block = html.match(/\/\/ W-56 logic begin[^\n]*\n([\s\S]*?)\/\/ W-56 logic end/)[1];
const { amCall, amBody, amLane, amDescribe, amCap } =
  new Function(block + '\nreturn { amCall, amBody, amLane, amDescribe, amCap };')();

let failed = 0;
async function t(name, fn) {
  try { await fn(); console.log('  ok  ', name); } catch (e) { failed++; console.log('  FAIL', name, '\n      ', e.message); }
}

const BASE = 'https://example.supabase.co';
const KEY = 'sb_publishable_test';
const fakeFetch = (status, body, seen) => async (url, init) => {
  seen.push({ url, init });
  return { status, json: async () => { if (body === undefined) throw new Error('no json'); return body; } };
};

// Fixtures: what the function returns.
const HOURS = ['Monday: 7:00 AM – 3:00 PM', 'Tuesday: Closed'];
const DRY = { dry_run: true, name: 'Kedai Kopi Lai Foong', address: '138, Jalan Tun H S Lee, 50000 Kuala Lumpur', lat: 3.1446, lng: 101.6984,
  category: 'Culinary Spot', hours: HOURS, rating: 4.2, reviews: 3120, google_place_id: 'ChIJ0123456789abcdef', duplicate: null, lane: '2 of 20' };
const DRY_DUPE = { ...DRY, duplicate: { match: { id: 'd1', name: 'Lai Foong' }, by: 'place id' }, lane: '2 of 20' };
const DRY_BARE = { ...DRY, address: '', category: 'Other', hours: null, rating: null, reviews: null, lane: '2 of 20' };
const ADDED = { added: { id: 'a1b2c3d4-0000-4000-8000-000000000001', name: 'Kedai Kopi Lai Foong', category: 'Culinary Spot', city_id: 'c1' },
  city: 'Kuala Lumpur', claim: null, from_preview: true, lane: '3 of 20' };
const FILLED = { filled: { id: 'f1', name: 'Lai Foong', latitude: 3.1, longitude: 101.6 }, from: { name: 'Kedai Kopi Lai Foong', lat: 3.1446, lng: 101.6984 },
  moved_pin: false, from_preview: false, lane: '4 of 20' };
const DUPE = { refused: 'duplicate', match: { id: 'd1', name: 'Kedai Kopi Lai Foong' }, by: 'place id', lane: '5 of 20' };
const LEDGER = { refused: 'the admin ledger hid or rejected this place', verdict: {} };
const USED = { error: "today's 20 adds are used", claim: { ok: false, reason: 'daily budget exceeded', provider: 'google_places', surface: 'admin_add_place', limit: 20, requested: 1 } };

await t('the request: POST to admin-add-place with the session token and the publishable key, nothing else', async () => {
  const seen = [];
  const res = await amCall(fakeFetch(200, DRY, seen), BASE, KEY, 'jwt-abc', amBody(' https://maps.app.goo.gl/x ', {}, true));
  assert.equal(seen[0].url, BASE + '/functions/v1/admin-add-place?forceFunctionRegion=ap-southeast-2');
  assert.equal(seen[0].init.method, 'POST');
  assert.equal(seen[0].init.headers.Authorization, 'Bearer jwt-abc');
  assert.equal(seen[0].init.headers.apikey, KEY);
  assert.deepEqual(JSON.parse(seen[0].init.body), { link: 'https://maps.app.goo.gl/x', dry_run: true });
  assert.equal(res.status, 200);
});
await t('the body: optional fields only when set; Add drops dry_run', () => {
  assert.deepEqual(amBody('L', { visitor_mix: 'local', draw: 'notable', landmark_id: 'f1' }, false),
    { link: 'L', visitor_mix: 'local', draw: 'notable', landmark_id: 'f1' });
  assert.deepEqual(amBody('L', { visitor_mix: null, draw: null, landmark_id: null }, false), { link: 'L' });
});
await t('a network failure or a non-JSON answer never throws', async () => {
  const down = await amCall(async () => { throw new TypeError('Load failed'); }, BASE, KEY, 't', {});
  assert.equal(down.status, 0); assert.match(down.body.error, /Could not reach the function/);
  const bare = await amCall(fakeFetch(502, undefined, []), BASE, KEY, 't', {});
  assert.equal(bare.status, 502); assert.match(bare.body.error, /502/);
});

await t('Preview: the real place from Google, its pin, the lane, Add offered', () => {
  const v = amDescribe(200, DRY);
  assert.equal(v.tone, 'ok'); assert.equal(v.title, 'Kedai Kopi Lai Foong'); assert.equal(v.canAdd, true);
  assert.deepEqual(v.pin, { lat: 3.1446, lng: 101.6984 });
  assert.deepEqual(v.facts, [['Address', '138, Jalan Tun H S Lee, 50000 Kuala Lumpur'], ['Category', 'Culinary Spot'],
    ['Hours', 'Monday: 7:00 AM – 3:00 PM\nTuesday: Closed'], ['Rating', '4.2 (3120 reviews)']]);
  assert.equal(v.lane, '2 of 20 today');
});
await t('Preview, nothing but a name and pin from Google: no empty rows, hours said plainly', () => {
  const v = amDescribe(200, DRY_BARE);
  assert.deepEqual(v.facts, [['Category', 'Other'], ['Hours', 'Google has none']]);
  assert.equal(v.canAdd, true);
});
await t('Preview of a duplicate: the match named and linked, no Add', () => {
  const v = amDescribe(200, DRY_DUPE);
  assert.equal(v.tone, 'warn'); assert.equal(v.canAdd, false);
  assert.equal(v.title, 'Already in Suna: Lai Foong');
  assert.equal(v.place.url, 'https://app.unaryx.com/place/d1');
  assert.deepEqual(v.facts.slice(0, 2), [['Google says', 'Kedai Kopi Lai Foong'], ['Matched by', 'place id']]);
  assert.equal(v.lane, '2 of 20 today');
});
await t('Add: the new place, its link, and the lane as n of 20', () => {
  const v = amDescribe(200, ADDED);
  assert.equal(v.title, 'Added: Kedai Kopi Lai Foong');
  assert.equal(v.place.url, 'https://app.unaryx.com/place/a1b2c3d4-0000-4000-8000-000000000001');
  assert.deepEqual(v.facts, [['Category', 'Culinary Spot'], ['City', 'Kuala Lumpur']]);
  assert.equal(v.lane, '3 of 20 today');
  assert.equal(v.note, null, 'from the preview: nothing to explain');
});
await t('W-88: a pin far from any city says so, in sand, and shows "No city yet"', () => {
  const far = { ...ADDED, added: { ...ADDED.added, city_id: null }, city: null,
    city_warning: 'Nearest city is Putrajaya, 35 km away. Ask Dex for a new city.' };
  const v = amDescribe(200, far);
  assert.equal(v.tone, 'warn', 'the known card: its note is sand');
  assert.deepEqual(v.facts, [['Category', 'Culinary Spot'], ['City', 'No city yet']]);
  assert.equal(v.note, 'Nearest city is Putrajaya, 35 km away. Ask Dex for a new city.');
  assert.match(amDescribe(200, { ...far, from_preview: false }).note, /^Nearest city is Putrajaya.*Google was asked again\.$/);
  // Before I-232 (2) is deployed the answer has no city_warning: unchanged.
  assert.equal(amDescribe(200, { ...ADDED, city_warning: null }).tone, 'ok');
});
await t('Fill: the filled place, its link and the lane; says when the preview had expired', () => {
  const v = amDescribe(200, FILLED);
  assert.equal(v.title, 'Filled: Lai Foong'); assert.equal(v.place.url, 'https://app.unaryx.com/place/f1');
  assert.equal(v.lane, '4 of 20 today');
  assert.match(v.note, /over 15 minutes old/);
});
await t('Duplicate: names the match and links to it', () => {
  const v = amDescribe(409, DUPE);
  assert.equal(v.tone, 'warn'); assert.equal(v.title, 'Already in Suna: Kedai Kopi Lai Foong');
  assert.equal(v.place.url, 'https://app.unaryx.com/place/d1');
  assert.equal(v.lane, '5 of 20 today');
});
await t('Ledger refusal and the daily cap', () => {
  assert.match(amDescribe(409, LEDGER).note, /hid or rejected/);
  const v = amDescribe(429, USED);
  assert.equal(v.lane, 'All 20 of today’s Google calls are used');
  // W-67: the title's number is the answer's, never one of our own.
  assert.equal(v.title, 'Today’s 20 Google calls are used');
  assert.equal(amDescribe(429, { ...USED, claim: { ...USED.claim, limit: 100 } }).title, 'Today’s 100 Google calls are used');
  assert.equal(amDescribe(429, { error: 'x' }).title, 'Today’s Google calls are used', 'no number when none came back');
  assert.match(v.note, /08:00 Malaysia time/);
});
await t('W-67 the cap comes from the answer: the lane, else the claim', () => {
  assert.equal(amCap({ lane: '3 of 100' }), 100);
  assert.equal(amCap({ lane: '2 of 20' }), 20);
  assert.equal(amCap(USED), 20);
  assert.equal(amCap({ error: 'x' }), null);
  assert.equal(amCap(null), null);
});
await t('W-67 no 20 is hard-coded in the copy, and BUILD matches the worker', () => {
  assert(!/today's 20|Today’s 20|of 20 today/.test(html.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '')), 'a hard-coded 20');
  assert.match(html, /<span id="am-cap">today's Google calls<\/span>/);
  const build = html.match(/const BUILD = '([^']+)'/)[1];
  assert.equal(build, readFileSync(new URL('./public/field-sw.js', import.meta.url), 'utf8').match(/const CACHE_VERSION = '([^']+)'/)[1]);
});
await t('errors are worded for Ops', () => {
  assert.match(amDescribe(400, { error: 'not a Google Maps place link or place id' }).note, /tap Share/);
  assert.match(amDescribe(401, { error: 'sign in' }).note, /Sign in again/);
  assert.match(amDescribe(403, { error: 'admins only' }).note, /Only admins/);
  assert.match(amDescribe(404, { error: 'Google found no place for that link' }).note, /Google found no place/);
  assert.match(amDescribe(0, { error: 'Could not reach the function. Load failed' }).note, /Could not reach/);
});

await t('the lane: only a well-formed "n of m" is shown', () => {
  assert.equal(amLane({ lane: '0 of 20' }, 200), '0 of 20 today');
  assert.equal(amLane({ lane: '<b>x</b>' }, 200), null);
  assert.equal(amLane({}, 200), null);
});
await t('Preview makes no read of its own: the page no longer queries landmarks for duplicates', () => {
  assert(!/amFindDupe|amDupe/.test(html));
});

await t('the page: admin-only menu row (both gates), one pane, build and worker bumped together', () => {
  assert.match(html, /<button class="opt" id="menu-addplace" hidden>/);
  assert.match(html, /\$\('menu-addplace'\)\.hidden = !\(profile && profile\.is_admin\);/);
  assert.match(html, /\$\('menu-addplace'\)\.hidden = !profile\.is_admin;/);
  assert.match(html, /'creators', 'addplace', 'claims', 'review', 'payments', 'door', 'orders', 'inbox', 'wait', 'orgs', 'team', 'shifts', 'photos', 'links', 'leads', 'earn', 'explore', 'lboard', 'plead'\]\) \{/); // W-202 added Claims after it
  const build = html.match(/const BUILD = '([^']+)'/)[1];
  assert.equal(sw.match(/const CACHE_VERSION = '([^']+)'/)[1], build);
  assert.match(build, /^field-v\d+$/);
});
await t('the copy says Google Maps, never bare "Maps" (Brian, 15 Oct: "Maps" reads as Apple Maps)', () => {
  assert.match(html, /<h1 class=\"am-h\">Add from Google Maps link <span/);
  assert.match(html, /id="menu-addplace" hidden>Add from Google Maps link</);
  assert(!/>Add from Maps link/.test(html));
});
await t('no secret in the page, and no other function or endpoint', () => {
  assert(!/sb_secret_|service_role|SERVICE_ROLE/.test(block));
  assert(!/sb_secret_[A-Za-z0-9]/.test(html));
  assert.deepEqual([...block.matchAll(/\/functions\/v1\/[\w-]+/g)].map((m) => m[0]), ['/functions/v1/admin-add-place']);
});

// ── W-88 (1) + (3): the hand-add through admin-add-place's manual mode (v10) ──
const block88 = html.match(/\/\/ W-88 logic begin[^\n]*\n([\s\S]*?)\/\/ W-88 logic end/)[1];
const { manualBody, manualOutcome } = new Function(block88 + '\nreturn { manualBody, manualOutcome };')();
const ROW = { id: 'a1b2c3d4-0000-4000-8000-0000000000aa', name: 'Kedai Runcit Ah Seng', category: 'Culinary Spot',
  latitude: 2.7258, longitude: 101.9424, city_id: 'panel-city', description: 'Kopi and kaya toast.', address: null,
  operating_hours: { periods: [], weekdayDescriptions: [] }, hours_source: 'admin', building_name: null, signature_dishes: [],
  photographer_name: 'ops', submitted_by: 'someone', coordinate_source: 'gps', coordinate_verified_at: 'x',
  last_verified_at: '2026-10-20T09:00:00.000Z', origin: 'user', place_kind: 'place', approval_status: 'approved', is_hidden: false,
  cover_image_url: 'https://x.supabase.co/storage/v1/object/public/landmark-covers/a1b2c3d4-0000-4000-8000-0000000000aa/cover.jpg',
  cover_source: 'user', cover_source_ref: null };

await t('W-88 the request: the capture\'s own id and buildRow\'s columns; never origin, owner, city or a Google id', () => {
  const b = manualBody(ROW, false);
  assert.deepEqual(Object.keys(b), ['manual'], 'no confirm_duplicate unless he said so');
  assert.deepEqual(b.manual, {
    id: ROW.id, name: ROW.name, category: ROW.category, lat: 2.7258, lng: 101.9424, city_id: 'panel-city',
    description: 'Kopi and kaya toast.', operating_hours: ROW.operating_hours, hours_source: 'admin', photographer_name: 'ops',
    cover_image_url: ROW.cover_image_url, cover_source: 'user', last_verified_at: ROW.last_verified_at,
    approval_status: 'approved', is_hidden: false,
  });
  // W-91 (I-241, v11): the form's city goes too; origin, owner and Google never do.
  for (const k of ['origin', 'submitted_by', 'google_place_id', 'coordinate_source']) assert(!(k in b.manual), k);
  assert.equal(manualBody(ROW, true).confirm_duplicate, true);
  assert.equal(manualBody(ROW, false, 'r1').request_id, 'r1');   // P-039
  assert(!('request_id' in manualBody(ROW, false, null)));
  assert.equal(manualBody({ ...ROW, address: '12 Jalan Dato Bandar' }, false).manual.address, '12 Jalan Dato Bandar');
});
await t('W-88 answers: added, a repeat of the id, and the far-city line', () => {
  assert.deepEqual(manualOutcome(200, { added: { id: ROW.id }, city: 'Seremban', city_warning: null }), { ok: true, cityWarning: null, existing: false });
  assert.equal(manualOutcome(200, { added: { id: ROW.id }, existing: true }).existing, true);
  assert.equal(manualOutcome(200, { added: { id: ROW.id }, city: null, city_warning: 'Nearest city is Putrajaya, 35 km away. Ask Dex for a new city.' }).cityWarning,
    'Nearest city is Putrajaya, 35 km away. Ask Dex for a new city.');
});
await t('W-88 a look-alike stops the item with the server\'s match and offers Add anyway', () => {
  const o = manualOutcome(409, { duplicate: { match: { id: 'd9', name: 'Ah Seng Runcit' }, by: 'name within 50 m' } });
  assert.equal(o.final, true);
  assert.deepEqual(o.duplicate, { id: 'd9', name: 'Ah Seng Runcit' });
  assert.match(o.error, /^Looks like Ah Seng Runcit, already in Suna \(name within 50 m\)\. Tap Add anyway/);
  assert.match(html, /anyway\.textContent = twSame\(item\) \? 'This is another branch' : 'Add anyway';/);
  assert.match(html, /item\.confirmDuplicate = true; item\.duplicate = null;/);
});
await t('W-88 other answers: the server\'s words; only a lapsed session parks the queue', () => {
  assert.equal(manualOutcome(409, { refused: 'the admin ledger hid or rejected this place' }).final, true);
  assert.deepEqual(manualOutcome(409, { request: 'answered' }), { error: 'That request is already answered', final: true });   // P-039
  assert.equal(manualOutcome(400, { error: 'a category' }).error, 'admin-add-place, 400, a category');
  assert.equal(manualOutcome(400, { error: 'a category' }).final, true);
  assert.equal(manualOutcome(403, { error: 'admins only' }).final, true);
  assert.match(manualOutcome(401, { error: 'sign in' }).error, /\b401\b/, 'looksLikeAuthFailure reads 401');
  assert.equal(manualOutcome(500, { error: 'boom' }).final, false, 'a server error retries');
  assert.equal(manualOutcome(0, { error: 'Could not reach the function.' }).final, false);
});
await t('W-88 wiring: only an admin\'s new capture goes this way; edits and others keep the upsert', () => {
  const up = html.slice(html.indexOf('async function uploadOne(item) {'), html.indexOf('async function uploadPhotosToExistingPlace'));
  assert(up.indexOf('if (item.editing) return uploadPhotosToExistingPlace') < up.indexOf('made = await addManualPlace(item, row);'), 'edits return first');
  assert.match(up, /if \(profile && profile\.is_admin\) \{\n    made = await addManualPlace\(item, row\);/);
  assert(up.indexOf("db.storage.from('landmark-covers')") < up.indexOf('addManualPlace'), 'the cover is up before the row');
  assert.match(up, /if \(!made\) \{\n    const op/);
  assert.match(html, /if \(made && made\.cityWarning\) showCityLine\(item\.label, made\.cityWarning\);/);
  assert.match(html, /<p class="cityline" id="save-cityline" hidden><\/p>/);
  assert.match(html, /\.cityline \{ color: var\(--sand\);/);
});

// ── W-91: the 25 km rule in the form, for an admin's new place ──
const block91 = html.match(/\/\/ W-91 logic begin[^\n]*\n([\s\S]*?)\/\/ W-91 logic end/)[1];
const { cityRule, farLine, FAR_CITY_KM } = new Function('const CITY_MAX_KM = 100;\n' + block91 + '\nreturn { cityRule, farLine, FAR_CITY_KM };')();
const SEREMBAN = { id: 'c-seremban', name: 'Seremban', km: 34.0 };

await t('W-91 34 km: no city, and the server\'s line', () => {
  assert.equal(FAR_CITY_KM, 25);
  const r = cityRule(SEREMBAN, true);
  assert.equal(r.cityId, null);
  assert.deepEqual(r.far, { name: 'Seremban', km: 34 });
  assert.equal(farLine(r.far), 'Nearest city is Seremban, 34 km away. Ask Dex for a new city.');
  // and nothing is sent, so admin-add-place applies its own rule
  assert(!('city_id' in manualBody({ ...ROW, city_id: r.cityId }, false).manual));
});

await t('W-91 20 km: that city, and it is sent', () => {
  const r = cityRule({ ...SEREMBAN, km: 20 }, true);
  assert.equal(r.cityId, 'c-seremban'); assert.equal(r.far, null);
  assert.equal(manualBody({ ...ROW, city_id: r.cityId }, false).manual.city_id, 'c-seremban');
});

await t('W-91 a city he picks from the chooser is sent; the chooser clears the far line', () => {
  assert.equal(manualBody({ ...ROW, city_id: 'c-picked' }, false).manual.city_id, 'c-picked');
  assert.match(html, /cap\.cityId = c\.id; cap\.cityName = c\.name; cap\.cityDistanceKm = c\.km;\s*cap\.farCity = null;/);
});

await t('W-91 over 100 km: blocked as before; non-admins keep the 100 km rule', () => {
  const far = cityRule({ ...SEREMBAN, km: 140 }, true);
  assert.equal(far.cityId, null); assert.equal(far.far, null);
  assert.equal(cityRule(SEREMBAN, false).cityId, 'c-seremban');
  assert.match(html, /&& \(cap\.cityId != null \|\| cap\.onServer \|\| cap\.farCity != null\)/);
});

await t('W-91 BUILD and the worker move together', () => {
  const sw = readFileSync(new URL('./public/field-sw.js', import.meta.url), 'utf8');
  assert.equal(html.match(/const BUILD = '([^']+)'/)[1], sw.match(/const CACHE_VERSION = '([^']+)'/)[1]);
  assert.match(html.match(/const BUILD = '([^']+)'/)[1], /^field-v\d+$/);
});

// ── W-96: the update tap, and what the name box may suggest ──
const block96 = html.match(/\/\/ W-96 logic begin[^\n]*\n([\s\S]*?)\/\/ W-96 logic end/)[1];
const { nameSuggestions, NAME_NEAR_KM } = new Function(block96 + '\nreturn { nameSuggestions, NAME_NEAR_KM };')();
const PIN = { lat: 2.7258, lon: 101.9424 };   // Seremban

await t('W-96 the name box: Ops\'s two (Auckland, an apartment block) never come back; a nearby place does', () => {
  assert.equal(NAME_NEAR_KM, 50);
  const rows = [
    { name: '91 Treetops Way', address: '91 Treetops Way, Auckland 0632, New Zealand', lat: -36.75, lon: 174.7, poi: null },
    { name: 'Seremban Putra Apartments', address: 'Jalan Putra, Seremban', lat: 2.72, lon: 101.95, poi: null },
    { name: 'Kedai Kopi Seng Huat', address: 'Jalan Dato Lee Fong Yee, Seremban', lat: 2.724, lon: 101.94, poi: 'Cafe' },
    { name: 'Jalan Tuanku Antah', address: 'Jalan Tuanku Antah, Seremban, Negeri Sembilan', lat: 2.72, lon: 101.94, poi: null },
    { name: 'Kopitiam KL', address: 'Bukit Bintang, Kuala Lumpur', lat: 3.146, lon: 101.711, poi: 'Cafe' },   // 52 km
  ];
  assert.deepEqual(nameSuggestions(rows, PIN).map((r) => r.name), ['Kedai Kopi Seng Huat']);
  assert.deepEqual(nameSuggestions(rows, null), [], 'no centre, no Apple suggestions');
  for (const n of ['Pangsapuri Seri Mawar', 'Residensi Lake', 'The Villas Seremban', 'Condo 8']) {
    assert.equal(nameSuggestions([{ name: n, address: 'Seremban', lat: 2.72, lon: 101.94, poi: 'Restaurant' }], PIN).length, 0, n);
  }
});

await t('W-96 wiring: places only from Apple for the name box, centred on the pin or the chosen city; filled only on a tap', () => {
  assert.match(html, /if \(placesOnly\) opts\.includeAddresses = false;/);
  assert.match(html, /nameSuggestions\(await searchApple\(q, \{ \.\.\.centre, span: SPAN_NEAR \}, \{ placesOnly: true \}\), centre\)/);
  assert.match(html, /const c = cap\.cityId && cities\.find\(\(x\) => x\.id === cap\.cityId\);/);
  // Two mentions: the function, and the one call, on the suggestion's own button.
  assert.equal(html.split('chooseNameMapResult(').length - 1, 2);
  assert.ok(html.includes('b.onclick = () => chooseNameMapResult(r);'));
});

await t('W-96 the update: the tap moves a waiting worker on, the page reloads once, a waiting worker shows at once', () => {
  const sw = readFileSync(new URL('./public/field-sw.js', import.meta.url), 'utf8');
  assert.match(sw, /event\.data\.type === 'SKIP_WAITING'\) \{ event\.waitUntil\(self\.skipWaiting\(\)\); return; \}/);
  assert.match(html, /w\.postMessage\(\{ type: 'SKIP_WAITING' \}\);/);
  assert.match(html, /sw\.addEventListener\('controllerchange', reloadOnce, \{ once: true \}\);/);
  assert.match(html, /if \(reloadingForUpdate\) return;/);
  assert.match(html, /swRegistration = reg;\s*showWaitingWorker\(reg\);/);
});

await t('W-369: the server\'s plain reason (why) is shown as it is; without one, the old lines stay', () => {
  const why = 'That link is a map view with no place in it. In Google Maps, open the place, tap Share and paste that link.';
  assert.equal(amDescribe(400, { error: 'not a Google Maps place link or place id', reason: 'map_view', why }).note, why);
  const pin = 'Google has no place within 50 m of that pin. Open the place itself in Google Maps, tap Share and paste that link.';
  assert.equal(amDescribe(404, { error: 'Google found no place for that link', why: pin }).note, pin);
  assert.equal(amDescribe(404, { error: 'Google found no place for that link', why: null }).note, 'Google found no place for that link.');
  assert.match(amDescribe(400, { error: 'not a Google Maps place link or place id' }).note, /^That is not a Google Maps link to a place\./);
});

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
