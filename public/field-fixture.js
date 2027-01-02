/* Panel fixture mode (Dex 7 Dec 10:4x (5)): `?fixture=1` on a preview host only (*.vercel.app, localhost),
 * never app.unaryx.com. The Panel draws every tab and editor from the fixture data below, signed in as a
 * fake admin. No data request leaves the page: every fetch is answered here; anything not known gets a 404.
 * Loaded by field.html before supabase-js, so the client and its fetch wrapper both use this fetch.
 *
 * Not a back door: the session is fake and unsigned, so the real database would refuse it; and this file
 * answers in place of the network, it never forwards. On app.unaryx.com the loader never runs.
 */
(function () {
  'use strict';
  var host = location.hostname;
  if (host === 'app.unaryx.com' || !(/\.vercel\.app$/.test(host) || /^(localhost|127\.0\.0\.1)$/.test(host))) return;
  if (!/[?&]fixture=1(&|$)/.test(location.search)) return;

  var NOW = Date.now(), H = 3600000, D = 86400000;
  var iso = function (ms) { return new Date(ms).toISOString(); };
  var ADMIN = { id: '00000000-0000-4000-8000-00000000f1f1', email: 'fixture-admin@example.test', role: 'authenticated', aud: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: iso(NOW - 90 * D) };
  // A fake, unsigned token (header.payload.sig) that supabase-js can read the expiry of. The database would refuse it.
  var b64 = function (o) { return btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); };
  var TOKEN = b64({ alg: 'none', typ: 'JWT' }) + '.' + b64({ sub: ADMIN.id, role: 'authenticated', exp: Math.floor(NOW / 1000) + 30 * 86400, email: ADMIN.email }) + '.fixture';
  var SESSION = { access_token: TOKEN, refresh_token: 'fixture-refresh', token_type: 'bearer', expires_in: 30 * 86400, expires_at: Math.floor(NOW / 1000) + 30 * 86400, user: ADMIN };
  // W-419: ?stale=1 opens with a session idle for 8 days (its access token long expired, the refresh token still good);
  // ?authfail=N makes the first N refreshes fail as a dropped connection; ?authgone=1 makes the server refuse the refresh token.
  var AQ = location.search, AFAIL = Number((/[?&]authfail=(\d+)/.exec(AQ) || [])[1] || 0), AGONE = /[?&]authgone=1/.test(AQ);
  var STORED = /[?&]stale=1/.test(AQ) ? Object.assign({}, SESSION, { access_token: b64({ alg: 'none', typ: 'JWT' }) + '.' + b64({ sub: ADMIN.id, role: 'authenticated', exp: Math.floor(NOW / 1000) - 8 * 86400, email: ADMIN.email }) + '.fixture', expires_at: Math.floor(NOW / 1000) - 8 * 86400 }) : SESSION;
  window.__authTries = 0;
  try { localStorage.setItem('sb-voogrbonwmvfwtgzzrxc-auth-token', JSON.stringify(STORED)); } catch (e) { /* private mode */ }

  // A small grey picture, so covers draw without a request.
  // A small stand-in photo (sky, hill, a building) so covers draw without a request; light, so it never reads as a missing photo.
  var PIC = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><rect width="640" height="420" fill="#BFD7EA"/><path d="M0,300 C160,230 360,280 640,220 L640,420 L0,420Z" fill="#8DB38B"/><rect x="250" y="190" width="150" height="130" fill="#E8D9C0"/><rect x="290" y="250" width="34" height="70" fill="#7A6A55"/></svg>');
  var KL = { lat: 3.1478, lng: 101.6953 };
  var id = function (n) { return 'f1f1f1f1-0000-4000-8000-' + String(n).padStart(12, '0'); };
  var CITY = { id: id(900), name: 'Kuala Lumpur', country_code: 'MY', latitude: KL.lat, longitude: KL.lng };

  var place = function (n, o) {
    return Object.assign({ id: id(n), name: 'Fixture place ' + n, latitude: KL.lat + n / 2000, longitude: KL.lng + n / 2000, city_id: CITY.id, cities: { name: 'Kuala Lumpur', country_code: 'MY' },
      address: n + ' Jalan Fixture, 50450 Kuala Lumpur', category: 'cafe', description: 'A quiet cafe for the fixture.', short_description: 'Quiet cafe.', cover_image_url: PIC,
      google_place_id: 'fixture-gp-' + n, opening_hours: { weekday_text: ['Monday: 9:00 AM – 6:00 PM'] }, hours_source_ref: null, is_hidden: false, tags: ['coffee'], created_at: iso(NOW - n * D), updated_at: iso(NOW - n * H),
      photo_credit: null, website: 'https://example.test', phone: '+60 3-0000 0000', price_level: 2, rating: 4.4, user_ratings_total: 120 }, o || {});
  };
  var event = function (n, o) {
    return Object.assign({ id: id(500 + n), name: 'Fixture event ' + n, status: 'approved', venue: 'Fixture Hall', latitude: KL.lat, longitude: KL.lng, image_url: n % 2 ? null : PIC,
      start_time: iso(NOW + n * D), end_time: iso(NOW + n * D + 3 * H), category: 'Music', description: 'A fixture event.', price_type: 'free', source_url: 'https://example.test/e' + n,
      organizer_name: 'Fixture Org', organiser_id: id(700), created_at: iso(NOW - D), submitted_email: 'org@example.test', kind: 'other', occasions: [], invite_only: false }, o || {});
  };

  var T = {
    home_cities: [['MY', 'Kuala Lumpur', 9], ['MY', 'Petaling Jaya', 8], ['MY', 'Ipoh', 7], ['SG', 'Singapore', 6], ['AU', 'Melbourne', 5], ['AU', 'Sydney', 6]].map(function (x) { return { country_code: x[0], name: x[1], population: x[2] }; }),
    profiles: [{ id: ADMIN.id, username: 'fixture-admin', is_admin: true, is_creator: false },
      { id: id(800), username: 'fixture-creator', is_admin: false, is_creator: true, creator_since: iso(NOW - 10 * D), avatar_url: PIC }],
    landmarks: [place(1), place(2, { cover_image_url: null, description: null }), place(3, { opening_hours: null }), place(4, { is_hidden: true, name: 'Hidden fixture place' }), place(5, { name: 'Merged fixture place', merged_into: id(1) }), place(6, { name: 'Village Park Restaurant', category: 'Culinary Spot' })],   // W-477: a food place outside the chip's first ids
    world_events: [event(1), event(2), event(3, { status: 'pending', name: 'Waiting fixture event' }), event(4, { status: 'cancelled', cancelled_at: iso(NOW - D) }),
      // Dex 7 Dec 23:4x: a listing missing info (no pin, no credit), far off, in the venue line's city.
      event(5, { status: 'pending', name: 'Fixture listing, no pin', latitude: null, longitude: null, image_url: PIC, image_credit: null, venue: 'Fixture Hall, Kuala Lumpur', start_time: iso(NOW + 60 * D), end_time: iso(NOW + 60 * D + 3 * H) })],
    cities: [CITY],
    countries: [{ code: 'MY', country_code: 'MY', name: 'Malaysia', hero_image_url: PIC, subtitle: 'Fixture subtitle', is_live: true }, { code: 'SG', name: 'Singapore' }, { code: 'AU', name: 'Australia' }, { code: 'ID', name: 'Indonesia' }],   // P-032: the last three
    country_foods: [{ id: id(950), country_code: 'MY', name: 'Nasi lemak', image_url: PIC, sort_order: 1 }],
    country_apps: [{ id: id(960), country_code: 'MY', app_id: id(961), sort_order: 1 }],
    app_catalog: [{ id: id(961), name: 'Grab', icon_url: PIC, category: 'Transport' }],
    landmark_media: [{ id: id(970), landmark_id: id(1), url: PIC, path: 'fixture/1.jpg', kind: 'photo', credit: null, created_at: iso(NOW - D) }],
    place_hints: [{ id: id(980), name: 'Fixture tip', note: 'A place someone tipped', status: 'new', created_at: iso(NOW - 2 * H), latitude: KL.lat, longitude: KL.lng }],
    feedback: [{ id: id(990), body: 'Fixture feedback: the map is great.', message: 'Fixture feedback: the map is great.', kind: 'idea', status: 'new', handled_at: null, created_at: iso(NOW - 3 * H), app_version: '3.2.9', platform: 'ios', user_id: id(800) }],
    organisers: [{ id: id(700), slug: 'fixture-org', name: 'Fixture Org', plan: 'listed', logo_path: null, email: 'org@example.test', created_at: iso(NOW - 20 * D) }],
    flagged_places: [{ id: id(1000), landmark_id: id(3), reason: 'Closed down?', created_at: iso(NOW - 5 * H), landmarks: { name: 'Fixture place 3' } }],
    reports: [],
    tags: [{ id: 'coffee', name: 'Coffee' }, { id: 'views', name: 'Views' }],
    public_itinerary_stops: [],
  };
  // W-402 Team: two people, this week's shifts, a request each, clock events. `&as=staff` signs the fixture in as
  // Aina (staff, not admin); `&state=before|in|ending|done` sets her day; `&clock=far` answers Clock in as off-site.
  var Q = location.search, AS_STAFF = /[?&]as=staff(&|$)/.test(Q), ST = (/[?&]state=([a-z]+)/.exec(Q) || [])[1] || 'before';
  var KLday = function (ms) { var d = new Date(ms + 8 * H); return d.toISOString().slice(0, 10); };
  var TODAY = KLday(NOW), AINA = AS_STAFF ? ADMIN.id : id(1500), MEI = id(1501);
  if (AS_STAFF) T.profiles[0].is_admin = false;
  T.profiles.push({ id: id(2311), username: 'aina.k' }, { id: id(2301), username: 'nadia.wanders' }, { id: id(2307), username: 'sam.lim' }, { id: id(2313), username: 'jun.wei' });   // W-429 OD-web-W429-3: members by @username
  var at = function (day, hh) { return new Date(Date.parse(day + 'T' + hh + ':00+08:00')).toISOString(); };
  var addDay = function (day, n) { return KLday(Date.parse(day + 'T12:00:00+08:00') + n * D); };
  var wd = new Date(Date.parse(TODAY + 'T12:00:00+08:00') + 8 * H).getUTCDay(), MON = addDay(TODAY, -((wd + 6) % 7));
  var aToday = { s: at(TODAY, '10:00'), e: at(TODAY, '16:00') };   // the tests pin the clock (before 09:45, in 12:00, ending 15:45)
  T.staff = [{ id: AINA, name: 'Aina', email: 'aina@example.test', active: true, start_date: '2026-12-14', link_ct: 'staff-aina', created_at: iso(NOW - 3 * D), seen_notice_at: /[?&]notice=1/.test(Q) ? null : '2026-12-31T00:00:00Z' },
    { id: MEI, name: 'Mei', email: 'mei@example.test', active: true, link_ct: 'staff-mei', created_at: iso(NOW - 2 * D), seen_notice_at: iso(NOW - D) }];
  // W-416: ?areas=on turns all four areas on (staff-areas.png frame 1); the default keeps the old switches (only Finish on).
  var AREAS_ON = /[?&]areas=on/.test(Q);
  T.app_config = [{ key: 'team_hours', value: { days: [1, 2, 3, 4, 5], start: '10:00', end: '18:00' } }, { key: 'earn_rm1', value: { enabled: false, terms_version: null, monthly_budget_sen: null } }, { key: 'event_social_push', value: false }];   // W-436   // W-423; W-428
  T.earn_venues = [{ id: id(2304), name: 'Kopi Kaki Collective', area: 'Bangsar', code: 'kopikaki2026', active: true, opens_at: null, closes_at: iso(NOW + 6 * H), first_sen: 100, bonus_sen: 50, max_scans: null, notify_nearby: true, campaign_id: null, landmark_id: id(2320), lat: 3.13, lng: 101.67, created_at: iso(NOW - D) },
    { id: id(2308), name: 'Tong Shin Hawker', area: 'Bukit Bintang', code: 'tongshin2026', active: true, opens_at: null, closes_at: at(addDay(TODAY, 1), '22:00'), first_sen: null, bonus_sen: null, max_scans: 20, notify_nearby: false, campaign_id: null, landmark_id: id(2321), lat: 3.14, lng: 101.71, created_at: iso(NOW - 2 * D) },
    { id: id(2309), name: 'Merchant’s Lane', area: 'Petaling Street', code: 'merchants2026', active: true, opens_at: at(addDay(TODAY, 3), '09:00'), closes_at: null, first_sen: 200, bonus_sen: 20, max_scans: null, notify_nearby: true, campaign_id: null, landmark_id: id(2322), lat: 3.14, lng: 101.69, created_at: iso(NOW - 3 * D) }];   // W-429
  T.earn_campaigns = [{ id: id(2330), name: 'Bangsar Friday drop', starts_at: at(addDay(TODAY, 4), '18:00'), ends_at: at(addDay(TODAY, 4), '22:00'), first_sen: 100, bonus_sen: 50, notify_nearby: true, line: null, status: 'scheduled', created_at: iso(NOW - H) }];
  T.earn_cashouts = [{ id: id(2340), user_id: id(2311), amount_sen: 1000, payout_method: 'bank', paid_to: 'Maybank •••• 8901', status: 'paid', reference: 'DN123', created_at: iso(NOW - 4 * D), paid_at: iso(NOW - 3 * D), failed_reason: null }];
  T.landmarks = (T.landmarks || []).concat([{ id: id(2350), name: 'Kopi Kaki Collective', latitude: 3.13, longitude: 101.67, address: 'Jalan Telawi, Bangsar' }, { id: id(2351), name: 'Ho Kow Hainam', latitude: 3.14, longitude: 101.7, address: 'Jalan Balai Polis' }]);
  T.staff_details = AS_STAFF ? [{ staff_id: AINA, full_name: 'AINA BINTI RAHMAN', phone: '012-345 6789', personal_email: null, addr_line1: null, addr_line2: null, postcode: null, city: null, state: null, race: null, race_other: null, ec_name: null, ec_relationship: null, ec_phone: null }] : [];   // W-425
  T.staff_docs = [{ staff_id: AINA, item: 'ic', choice: 'citizen', files: [{ path: AINA + '/ic/0f0f0f0f-0000-4000-8000-000000000001.jpg', name: 'ic-front.jpg', side: 'front', at: iso(NOW - H) }], sent_at: iso(NOW - H), checked_at: null },
    { staff_id: MEI, item: 'lindung', choice: 'opt_out', files: [], sent_at: iso(NOW - D), checked_at: null }];   // W-424; Dex 15:5x a choice-only item (Kevena's LINDUNG)
  // P-003: staff expenses (transport and tickets), with state; Aina's receipt photo is drawn by the test, the limit answers admins only.
  // P-007 places people add (I-843): three waiting, a tester's one that stays hidden, two not approved
  var npImg = function (a, b) { return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><rect width="640" height="420" fill="' + a + '"/><path d="M0 300L180 170L330 280L470 150L640 260V420H0Z" fill="' + b + '"/></svg>'); };
  T.landmarks = (T.landmarks || []).concat([
    { id: id(6101), name: 'Kasturi Walk', category: 'market', latitude: 3.1449, longitude: 101.6957, city_id: CITY.id, cover_image_url: npImg('#7b8f86', '#33443c') }, { id: id(6102), name: 'Central Market', category: 'market', latitude: 3.1457, longitude: 101.6953, city_id: CITY.id, cover_image_url: npImg('#7f9fb8', '#2f4b63') },
    { id: id(6103), name: 'Kopi Corner', category: 'cafe', latitude: 3.13, longitude: 101.67, city_id: CITY.id, cover_image_url: null }, { id: id(6104), name: 'My own balcony', category: 'viewpoint', latitude: 3.12, longitude: 101.66, city_id: CITY.id, cover_image_url: null }]);
  T.landmark_reviews = [{ landmark_id: id(6103), decision: 'duplicate', reason: 'Already on Suna', existing_landmark_id: id(6102), reviewed_at: iso(NOW - 30 * H) }, { landmark_id: id(6104), decision: 'not_approved', reason: 'Not a place to visit', existing_landmark_id: null, reviewed_at: iso(NOW - 50 * H) }];
  var NEWP = [
    { id: id(6111), name: 'Lorong Kopi Stall', photo_url: npImg('#b98f63', '#4a3a2c'), kind: 'cafe', her_words: null, address: 'Jalan Hang Kasturi', area: 'Kuala Lumpur', latitude: 3.1452, longitude: 101.6959, added_by: id(6121), added_by_username: 'aina', added_at: iso(NOW - 2 * H), nearby: [{ id: id(6101), name: 'Kasturi Walk', metres: 40, similarity: 0.41 }, { id: id(6102), name: 'Central Market', metres: 120, similarity: 0.33 }] },
    { id: id(6112), name: 'Bangsar Lake Deck', photo_url: npImg('#8fa36b', '#3e5236'), kind: 'other', her_words: 'Boardwalk', address: null, area: 'Kuala Lumpur', latitude: 3.13, longitude: 101.67, added_by: id(6122), added_by_username: 'mei', added_at: iso(NOW - 3 * H), nearby: [] },
    { id: id(6113), name: 'Rumah Batik Studio', photo_url: null, kind: 'museum', her_words: null, address: '8 Jalan Thambipillay', area: 'Kuala Lumpur', latitude: 3.129, longitude: 101.684, added_by: id(6123), added_by_username: 'nadia', added_at: iso(NOW - 26 * H), nearby: [] },
    { id: id(6114), name: '[QA] Test stall', photo_url: null, kind: 'cafe', her_words: null, address: null, area: null, latitude: 3.1, longitude: 101.6, added_by: id(6124), added_by_username: 'someone', added_at: iso(NOW - 30 * H), nearby: [] }];
  T.staff_expenses = [
    { id: id(6001), staff_id: AINA, what: 'Grab to the Pavilion shoot', kind: 'transport', amount_sen: 2450, spent_on: addDay(TODAY, -1), receipt_path: AINA + '/0a0a0a0a-0000-4000-8000-000000000001.jpg', status: 'waiting', reason: null, decided_at: null, paid_on: null, created_at: iso(NOW - 20 * H) },
    { id: id(6002), staff_id: MEI, what: 'Grab to the Mid Valley pop-up', kind: 'transport', amount_sen: 8000, spent_on: addDay(TODAY, -2), receipt_path: MEI + '/0a0a0a0a-0000-4000-8000-000000000002.jpg', status: 'waiting', reason: null, decided_at: null, paid_on: null, created_at: iso(NOW - 2 * D) },
    { id: id(6007), staff_id: MEI, what: 'Tickets to the Bukit Bintang night market', kind: 'ticket', amount_sen: 4000, spent_on: addDay(TODAY, -3), receipt_path: MEI + '/0a0a0a0a-0000-4000-8000-000000000007.jpg', status: 'waiting', reason: null, decided_at: null, paid_on: null, created_at: iso(NOW - 3 * D) },
    { id: id(6003), staff_id: AINA, what: 'Parking at Pavilion', kind: 'transport', amount_sen: 1800, spent_on: addDay(TODAY, -3), receipt_path: AINA + '/0a0a0a0a-0000-4000-8000-000000000003.jpg', status: 'not_approved', reason: 'The receipt is for a different day. Add the one from that day.', decided_at: iso(NOW - 2 * D), paid_on: null, created_at: iso(NOW - 3 * D) },
    { id: id(6004), staff_id: AINA, what: 'Grab to Sunway Pyramid', kind: 'transport', amount_sen: 2140, spent_on: addDay(TODAY, -5), receipt_path: AINA + '/0a0a0a0a-0000-4000-8000-000000000004.jpg', status: 'approved', reason: null, decided_at: iso(NOW - 4 * D), paid_on: null, created_at: iso(NOW - 5 * D) },
    { id: id(6005), staff_id: MEI, what: 'Train to Klang and back', kind: 'transport', amount_sen: 25000, spent_on: addDay(TODAY, -6), receipt_path: MEI + '/0a0a0a0a-0000-4000-8000-000000000005.pdf', status: 'approved', reason: null, decided_at: iso(NOW - 4 * D), paid_on: null, created_at: iso(NOW - 6 * D) },
    { id: id(6006), staff_id: AINA, what: 'Parking at Sunway', kind: 'transport', amount_sen: 1200, spent_on: addDay(TODAY, -40), receipt_path: AINA + '/0a0a0a0a-0000-4000-8000-000000000006.jpg', status: 'paid', reason: null, decided_at: iso(NOW - 38 * D), paid_on: addDay(TODAY, -17), created_at: iso(NOW - 40 * D) }];
  var XLIM = 30000;
  /* P-002: one order with drafts, on only when a test sets window.__p002; mirrors oneoff-order's drafts.ts. */
  var ORD = null;
  function scene(k) { return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="440">' + (k
    ? '<rect width="600" height="440" fill="#C9CED2"/><circle cx="300" cy="235" r="190" fill="#F4F1EA"/><ellipse cx="300" cy="280" rx="135" ry="95" fill="#D99A4E"/><circle cx="215" cy="130" r="58" fill="#B8541F"/><circle cx="375" cy="125" r="58" fill="#C9A227"/>'
    : '<rect width="600" height="440" fill="#8FC1E8"/><rect y="330" width="600" height="110" fill="#6B7178"/><rect x="60" y="150" width="480" height="190" fill="#4FA8C4"/><rect x="225" y="95" width="150" height="245" fill="#6CC0D8"/><rect x="265" y="230" width="70" height="110" fill="#2B4550"/>') + '</svg>'); }
  function orderDrafts(b) {
    if (!ORD) ORD = { session_id: 'cs_test_p002fixture1', email: 'aina@example.test', contact_name: 'Aina Rahman', business: 'Central Market', country: 'MY', currency: 'myr', amount_total: 15000, livemode: true, step: 'details_in', created_at: iso(NOW - 2 * D),
      items: [{ key: 'sponsored_post', qty: 1 }], event_date: null, ready_by: '2027-01-03', guarantee: false, rounds_used: 0, extra_rounds_paid: 0, round: { n: 1, of: 1 }, drafts_url: null, staff_note: '', change_note: null, checklist: [],
      drafts: [{ id: id(7001), kind: 'photo', name: 'Photo 1', url: scene(0), poster: null, seconds: null, round: 1, status: 'new', change_text: null }, { id: id(7002), kind: 'video', name: 'Video 1', url: 'https://example.test/v.mp4', poster: scene(1), seconds: 15, round: 1, status: 'new', change_text: null }] };
    window.__p002Order = ORD; (window.__p002Calls = window.__p002Calls || []).push(b);
    var fresh = ORD.drafts.filter(function (d) { return d.status === 'new'; });
    var swap = function () { var gone = fresh.map(function (d) { return d.replaces; }); ORD.drafts = ORD.drafts.filter(function (d) { return gone.indexOf(d.id) < 0; }); };
    if (b.action === 'list') return json({ due_today: 0, overdue_tasks: 0, orders: [ORD] });
    if (b.action === 'draft_add' || b.action === 'draft_link') {
      var link = b.action === 'draft_link', video = /\.(mp4|mov)$/.test(b.path || ''), old = ORD.drafts.filter(function (d) { return d.id === b.replaces; })[0], word = link ? 'Link' : video ? 'Video' : 'Photo';
      var at = old ? ORD.drafts.indexOf(old) + 1 : ORD.drafts.length;
      ORD.drafts.splice(at, 0, { id: id(7100 + ORD.drafts.length + (window.__p002Calls.length * 10)), kind: word.toLowerCase(), name: old ? old.name : word + ' ' + (ORD.drafts.filter(function (d) { return d.name.indexOf(word) === 0; }).length + 1),
        url: link ? b.url : video ? 'https://example.test/v.mp4' : scene(1), poster: b.poster_path ? scene(1) : null, seconds: b.seconds == null ? null : b.seconds, round: ORD.rounds_used + 1, status: 'new', change_text: null, replaces: b.replaces || null });
      return json({ ok: true });
    }
    if (b.action === 'draft_remove') { ORD.drafts = ORD.drafts.filter(function (d) { return d.id !== b.id; }); return json({ ok: true }); }
    if (b.action === 'drafts_send') {
      if (!fresh.length) return json({ error: 'no_drafts' }, 409);
      if (ORD.drafts.some(function (d) { return d.status === 'change' && !fresh.some(function (f) { return f.replaces === d.id; }); })) return json({ error: 'changes_left' }, 409);
      swap(); fresh.forEach(function (d) { d.status = 'sent'; }); ORD.step = 'drafts_sent'; return json({ ok: true });
    }
    if (b.action === 'delivered') { swap(); ORD.drafts.forEach(function (d) { d.status = 'approved'; }); ORD.step = 'delivered'; return json({ ok: true, files: ORD.drafts.length }); }
    return json({ ok: true, items: [] });
  }
  function expenseRpc(name, b) {
    window.__xeCalls = (window.__xeCalls || []).concat(name);
    var rows = T.staff_expenses, one = rows.filter(function (r) { return r.id === b.p_id; })[0], now = new Date().toISOString();
    if (/limit|usage|decide|mark_paid/.test(name) && AS_STAFF) return new Response(JSON.stringify({ code: '42501', message: 'not allowed' }), { status: 403, headers: { 'Content-Type': 'application/json' } });
    if (name === 'expense_send') { if (b.p_id && !(one && /^(waiting|not_approved)$/.test(one.status))) return json({ ok: false, reason: 'locked' });
      if (!one) { one = { id: id(6100 + rows.length), staff_id: AINA, paid_on: null, created_at: now }; rows.unshift(one); }
      if (b.p_kind !== 'transport' && b.p_kind !== 'ticket') return json({ ok: false, reason: 'kind' }); one.kind = b.p_kind; one.what = b.p_what; one.amount_sen = b.p_amount_sen; one.spent_on = b.p_spent_on; one.receipt_path = b.p_receipt_path; one.status = 'waiting'; one.reason = null; one.decided_at = null; return json({ ok: true, id: one.id }); }
    if (name === 'expense_delete') { T.staff_expenses = rows.filter(function (r) { return r !== one; }); return json({ ok: !!one }); }
    if (name === 'panel_expense_save') { if (window.__sxNo) return json({ ok: false, reason: window.__sxNo }); if (!one) { one = { id: id(6090), staff_id: b.p_staff, status: 'waiting', reason: null, decided_at: null, paid_on: null, created_at: now }; rows.unshift(one); } Object.assign(one, { kind: b.p_kind, what: b.p_what, amount_sen: b.p_amount_sen, spent_on: b.p_spent_on, receipt_path: b.p_receipt_path || one.receipt_path }); return json({ ok: true, id: one.id }); }
    if (name === 'panel_expense_delete') { if (window.__sxNo) return json({ ok: false, reason: window.__sxNo }); window.__sxDel = window.__sxDel || {}; if (b.p_on) { window.__sxDel[b.p_id] = one; T.staff_expenses = rows.filter(function (r) { return r !== one; }); } else T.staff_expenses = rows.concat([window.__sxDel[b.p_id]]); return json({ ok: true, id: b.p_id }); }
    if (name === 'expense_decide') { if (!b.p_approve && !String(b.p_reason || '').trim()) return json({ ok: false, reason: 'reason_needed' }); one.status = b.p_approve ? 'approved' : 'not_approved'; one.reason = b.p_approve ? null : b.p_reason; one.decided_at = now; return json({ ok: true }); }
    if (name === 'expense_mark_paid') { var n = 0; rows.forEach(function (r) { if (b.p_ids.indexOf(r.id) >= 0 && r.status === 'approved') { r.status = 'paid'; r.paid_on = b.p_paid_on || KLday(Date.now()); n++; } }); return json({ ok: true, paid: n }); }
    if (name === 'expense_limits_get') return json({ transport: XLIM });
    if (name === 'expense_limit_set') { XLIM = b.p_monthly_sen; return json({ ok: true }); }
    var mo = String(b.p_month || TODAY).slice(0, 7), by = {};
    rows.forEach(function (r) { if (r.status !== 'not_approved' && r.spent_on.slice(0, 7) === mo) { var k = r.staff_id + '|' + r.kind; by[k] = (by[k] || 0) + r.amount_sen; } });
    return json(Object.keys(by).map(function (s) { var k = s.split('|'), lim = k[1] === 'transport' ? XLIM : null; return { staff_id: k[0], kind: k[1], used_sen: by[s], limit_sen: lim, left_sen: lim == null ? null : lim - by[s] }; }));
  }
  T.staff_access = [{ staff_id: AINA, events: true, leads: true, finish: true, event_photos: AREAS_ON, claims: AREAS_ON, orders: AREAS_ON, stickers: AREAS_ON }];
  T.shifts = [];
  for (var i = -7; i < 14; i++) {
    var dd = addDay(MON, i), k = ((i % 7) + 7) % 7;
    if (dd === TODAY) T.shifts.push({ id: id(1600 + i + 7), staff_id: AINA, day: dd, starts_at: aToday.s, ends_at: aToday.e, published: true });
    else if (k < 5) T.shifts.push({ id: id(1600 + i + 7), staff_id: AINA, day: dd, starts_at: at(dd, '10:00'), ends_at: at(dd, '16:00'), published: i < 7 });
    if (k !== 1 && k !== 6) T.shifts.push({ id: id(1700 + i + 7), staff_id: MEI, day: dd, starts_at: at(dd, k === 5 ? '10:00' : '14:00'), ends_at: at(dd, k === 5 ? '16:00' : '20:00'), published: i < 7 });
  }
  // W-442: Thursday at a saved place (MSpace) for everyone, Saturday at a Suna event; &place=event puts today's shift at the event.
  var MSPACE = { id: id(4900), name: 'MSpace', address: 'Jalan Kemajuan, Petaling Jaya', lat: 3.1065, lng: 101.6413, radius_m: 150, created_at: iso(NOW - D), archived_at: null };
  var COFFEE = event(10, { name: 'Coffee for follows', start_time: at(addDay(MON, 5), '09:00'), end_time: at(addDay(MON, 5), '13:00'), venue: 'Bangsar Village, Jalan Telawi 1', latitude: 3.1306, longitude: 101.6715, gallery: [] });
  var OBJ = /[?&]obj=1/.test(Q), PLACE = (/[?&]place=(place|event)(&|$)/.exec(Q) || [])[1] || (OBJ && /[?&]as=staff/.test(Q) ? 'event' : null), PLACE_EV = PLACE === 'event';   // W-463: &obj=1 for staff is an event day with objectives (no tap counters)
  T.shifts.forEach(function (x) {
    if (x.day === TODAY && !PLACE) { x.place_kind = 'office'; x.count_kinds = []; return; }   // today stays at the office unless &place= says otherwise
    if (x.day === addDay(MON, 3) || x.day === addDay(MON, 10) || (PLACE === 'place' && x.day === TODAY)) { x.place_kind = 'place'; x.place_id = MSPACE.id; }
    if ((x.day === addDay(MON, 5) || x.day === addDay(MON, 12)) && x.day !== TODAY) { x.place_kind = 'event'; x.event_id = COFFEE.id; x.count_kinds = ['follows', 'downloads', 'coffees']; }
    if (PLACE_EV && x.day === TODAY) { x.place_kind = 'event'; x.event_id = COFFEE.id; x.count_kinds = OBJ ? [] : ['follows', 'downloads', 'coffees']; }
    if (!x.place_kind) { x.place_kind = 'office'; x.count_kinds = []; }
  });
  var aShift = T.shifts.filter(function (s) { return s.staff_id === AINA && s.day === TODAY; })[0];
  /* W-641, ?rf=1: a stop half way, one never ended, one by hand, one by hand that Stripe has said went, one finished, one just begun. */
  T.refund_records = []; T.staff_refunds = [];
  if (/[?&]rf=1/.test(location.search)) { var rfn = 0, rfr = function (k, ref, o, h) { T.staff_refunds.push(Object.assign({ id: ++rfn, kind: k, ref_id: id(ref), organiser_id: id(700), staff_id: id(1), amount: 0, currency: 'myr', livemode: true, done: [], error: null, created_at: iso(NOW - h * H) }, o)); };
    rfr('request', 8801, { amount: 1162000, error: 'started' }, 30); rfr('request', 8801, { amount: 162000, error: 'stripe', done: ['ended'] }, 30); rfr('claim', 8802, { error: 'started', livemode: false }, 20); rfr('claim', 8803, { error: 'started' }, 10); rfr('claim', 8803, { error: 'by_hand:extras' }, 10);
    rfr('request', 8804, { error: 'by_hand:extras' }, 50); T.refund_records = [{ kind: 'request', ref_id: id(8804), by_hand: true }]; rfr('request', 8805, { amount: 5000, error: 'started' }, 9); rfr('request', 8805, { amount: 5000, error: 'stripe' }, 9); rfr('request', 8806, { amount: 5000, error: 'started' }, 8); rfr('request', 8806, { amount: 5000 }, 8); rfr('request', 8807, { amount: 5000, error: 'started' }, 0); }
  T.clock_events = [];
  for (var j = 1; j <= 2; j++) { var pd = addDay(TODAY, -j), ps = T.shifts.filter(function (s) { return s.staff_id === AINA && s.day === pd; })[0];
    if (ps) T.clock_events.push({ staff_id: AINA, shift_id: ps.id, kind: 'in', at: iso(Date.parse(ps.starts_at) - 2 * 60000) }, { staff_id: AINA, shift_id: ps.id, kind: 'out', at: ps.ends_at }); }
  if (ST === 'in' || ST === 'ending' || ST === 'done') T.clock_events.push({ staff_id: AINA, shift_id: aShift.id, kind: 'in', at: at(TODAY, '09:58') });
  if (ST === 'done') T.clock_events.push({ staff_id: AINA, shift_id: aShift.id, kind: 'out', at: aShift.ends_at });
  if (/[?&]remin=1/.test(Q)) T.clock_events.forEach(function (e) { if (Date.parse(e.at) >= Date.parse(at(TODAY, '00:00'))) e.place_kind = 'remote'; });   // P-057
  if (/[?&]rem=\d/.test(Q)) T.staff.forEach(function (s) { s.remote_days = s.id === AINA ? 3 : 0; });
  T.clock_events.forEach(function (e, i) { e.id = id(2100 + i); });   // W-426: ids; the first row edited by Brian
  if (T.clock_events[0]) Object.assign(T.clock_events[0], { original_at: iso(Date.parse(T.clock_events[0].at) + 25 * 60000), edited_by: ADMIN.id, edited_at: iso(NOW - H), edit_reason: 'Set-up on day 1' });
  var thu = addDay(MON, 10);
  T.shift_requests = [{ id: id(1800), staff_id: AINA, shift_id: null, kind: 'time', for_day: thu, new_starts_at: at(thu, '12:00'), new_ends_at: at(thu, '18:00'), reason: 'Dentist in the morning', status: 'pending', created_at: iso(NOW - H) },
    { id: id(1801), staff_id: MEI, shift_id: null, kind: 'stay', for_day: TODAY, stay_minutes: 60, reason: 'The event runs late', status: 'pending', created_at: iso(NOW - 30 * 60000) }];
  // W-402 part 2: tasks on the board, one tied to an event, files sent for review.
  var EV1 = event(9, { start_time: at(TODAY, '19:00'), end_time: at(TODAY, '22:00'), name: 'Christmas Lights at Pavilion', venue: 'Pavilion KL', gallery: [] });
  T.world_events.push(EV1, COFFEE);
  // The staff email's link: a waiting run kept as ending at 12 AM on the Monday, the same one live, and a waiting one that's over.
  if (/[?&]evmid=1/.test(location.search)) { var RUN = { start_time: '2027-01-22T10:00:00Z', end_time: '2027-01-24T16:00:00Z', recurrence_type: 'period', daily_start_time: '18:00:00', daily_end_time: '00:00:00', image_url: PIC, hours_text: 'Fri 22 to Sun 24 Jan, 6pm–12am daily' };
    T.world_events.push(event(90, Object.assign({ status: 'pending', name: 'Riverside Night Market' }, RUN)), event(91, Object.assign({ name: 'Live Night Market' }, RUN)), event(92, { status: 'pending', name: 'Finished market', start_time: iso(NOW - 3 * D), end_time: iso(NOW - 2 * D) })); }
  T.staff_tasks = [
    { id: id(1900), title: 'Photograph 5 cafes on Jalan Petaling', assignee: AINA, status: 'todo', due_on: addDay(TODAY, 1), note: null, event_id: null, created_at: iso(NOW - 5 * H), created_by: AINA },   // PQA-11: one she made herself
    { id: id(1901), title: 'Shot list: the tree, the crowd, 3 stalls, one reel', assignee: AINA, status: 'todo', due_on: TODAY, note: 'Ask for Farah at the info desk.', event_id: EV1.id, remind_at: at(TODAY, '17:00'), reminder_sent_at: null, created_at: iso(NOW - 4 * H) },
    { id: id(1902), title: 'Call 3 venues about the business night', assignee: MEI, status: 'todo', due_on: TODAY, note: null, event_id: null, created_at: iso(NOW - 3 * H) },
    { id: id(1903), title: 'Write 3 story captions for Twinkle Pinkle', assignee: AINA, status: 'doing', due_on: addDay(TODAY, 3), note: null, event_id: null, created_at: iso(NOW - 2 * D) },
    { id: id(1904), title: 'Check hours for 12 places in Sentul', assignee: MEI, status: 'doing', due_on: addDay(TODAY, 1), note: null, event_id: null, created_at: iso(NOW - 2 * D) },
    { id: id(1905), title: 'Shoot the Angsana venue for the invite', assignee: AINA, status: 'done', due_on: addDay(TODAY, -2), note: null, event_id: null, done_at: iso(NOW - 2 * D), created_at: iso(NOW - 3 * D) }];
  T.staff_tasks.push({ id: id(1906), title: 'Send Mei the venue photos', assignee: AINA, created_by: MEI, status: 'todo', due_on: addDay(TODAY, 2), note: null, event_id: null, created_at: iso(NOW - H) },
    { id: id(1907), title: 'Book the Angsana meeting room', assignee: MEI, created_by: AINA, status: 'todo', due_on: addDay(TODAY, 1), note: 'Thursday 3 PM', event_id: null, created_at: iso(NOW - 2 * H) });   // W-422
  if (AS_STAFF) T.staff_tasks = T.staff_tasks.filter(function (x) { return x.assignee === AINA || x.created_by === AINA; });
  T.staff_event_joins = [{ event_id: id(1702), staff_id: AINA }, { event_id: id(1702), staff_id: MEI }, { event_id: EV1.id, staff_id: MEI }];
  // W-409: Aina has said 'I'm here' at the Pavilion task (&here=0: not yet).
  T.staff_checkins = /[?&]here=(0|far)/.test(Q) ? [] : [{ task_id: id(1901), near: true }];
  T.staff_task_files = [];
  var BEFORE = /[?&]here=(0|far)/.test(Q);   // W-409: before I'm here she has sent nothing; Brian's brief is there
  if (BEFORE) T.staff_task_files.push({ id: id(2090), task_id: id(1901), uploaded_by: id(1), kind: 'photo', storage_path: id(1901) + '/brief0.jpg', drive_url: null, name: 'Tree_angle.jpg', bytes: 900000, duration_s: null, brief: true, review: 'waiting', created_at: iso(NOW - D) },
    { id: id(2091), task_id: id(1901), uploaded_by: id(1), kind: 'photo', storage_path: id(1901) + '/brief1.jpg', drive_url: null, name: 'Stalls_map.jpg', bytes: 700000, duration_s: null, brief: true, review: 'waiting', created_at: iso(NOW - D) });
  for (var q = 0; q < (BEFORE ? 0 : 6); q++) T.staff_task_files.push({ id: id(2000 + q), task_id: id(1901), uploaded_by: AINA, kind: q === 2 ? 'video' : q === 5 ? 'drive' : 'photo', storage_path: q === 5 ? null : id(1901) + '/p' + q + '.jpg', drive_url: q === 5 ? 'https://drive.google.com/file/d/fixture/view' : null, name: 'IMG_' + (4100 + q) + '.jpg', bytes: q === 5 ? 2100000000 : 3200000, duration_s: q === 2 ? 42 : null, brief: false, review: 'waiting', created_at: iso(NOW - (60 - q) * 60000) });
  for (var r = 0; r < 4; r++) T.staff_task_files.push({ id: id(2100 + r), task_id: id(1905), uploaded_by: AINA, kind: 'photo', storage_path: id(1905) + '/w' + r + '.jpg', drive_url: null, name: 'Angsana_' + r + '.jpg', bytes: 2800000, duration_s: null, brief: false, review: 'content', created_at: iso(NOW - 2 * D) });
  // W-402 part 5: leads.
  T.staff_leads = [{ id: id(2200), created_by: AINA, business: 'Kopi Kaki Collective, Bangsar', who: 'Daniel, owner', contact: '012-000 0000', wants: ['list_events', 'partner'], note: 'Busy Sat mornings, 40 covers, live acoustic Fridays', photos: [id(2200) + '/a.jpg'], status: 'new', created_at: at(TODAY, '15:20') > iso(NOW) ? iso(NOW - H) : at(TODAY, '15:20') },
    { id: id(2201), created_by: MEI, business: 'Rooftop Jazz KL', who: null, contact: null, wants: ['partner'], note: null, photos: [], status: 'won', decided_at: iso(NOW - 2 * D), won_at: iso(NOW - D), created_at: iso(NOW - 2 * D) }];
  if (AS_STAFF) T.staff_leads = T.staff_leads.filter(function (x) { return x.created_by === AINA; });
  if (AS_STAFF) T.shift_requests = T.shift_requests.filter(function (r) { return r.staff_id === AINA; });
  // EXPLORE-1 (frames 5a-5c): one round, the frame's eight entrants. ?explore=closed shows it decided with a winner (5c).
  var XCLOSED = /[?&]explore=closed/.test(Q), XQ = id(3000), BRIAN = id(3090), KALLI = id(3091);
  T.quests = [{ id: XQ, slug: 'kuala-kubu-bharu', title: 'Explore Kuala Kubu Bharu', kind: 'competition', town_name: 'Kuala Kubu Bharu', prize_text: 'RM3,000', min_stops: 4,
    release_at: iso(NOW - (XCLOSED ? 30 : 6) * D), ends_at: iso(NOW + (XCLOSED ? -15 : 9) * D), judging: { photos: 40, captions: 40, completion: 20 }, decided_at: null }];
  var XSTOPS = ['Bukit Batu Pahat', 'Teng Wun Bakery', 'KKB Heritage Town', 'KKB Art Lane', 'Kuan Jin Kok Temple', 'Sungai Selangor Dam', 'KKB Hot Spring'];
  T.quest_stops = XSTOPS.map(function (nm, i) { return { quest_id: XQ, n: i + 1, unlock_radius_m: 150, landmarks: { name: nm } }; });
  var XCAP = ['Paragliders over the whole valley by 9 am.', 'Kaya buns still warm at 8 am.', 'The 1930s shophouses after the flood rebuild.', 'Murals of the old tin town, one per door.', 'Incense and quiet before the crowds.', 'The dam at sunrise, then the hot spring when the fog lifts.', 'Hot water, cold air, no one else.'];
  //        handle, stops done, sent (hours ago), flags, status, [photos avg, captions avg, judges], mine
  var XE = [['@aina.travels', 4, 52, [], 'valid', [8.5, 8.3], true], ['@rizal.goes', 6, 33, [], 'valid', [8.1, 7.9], false], ['@mei.weekends', 4, 28, ['new_device'], 'valid', [7.9, 7.5], true],
    ['@nadia.wanders', 7, 9, [], XCLOSED ? 'winner' : 'shortlisted', [9.25, 9.0], false], ['@daniel.eats', 4, 100, ['start_close', 'poor_gps'], 'valid', null, false], ['@kenji.kl', 5, 74, ['account_new'], 'valid', [6.5, 6.2], false],
    ['@sofia.trails', 4, 1, ['attest_failed'], 'valid', null, false], ['@farah.outdoors', 4, 120, ['staff'], 'disqualified', null, false], ['@yusof.rides', 2, null, [], 'in_progress', null, false]];
  T.explore_entries = []; T.explore_checkins = []; T.explore_scores = []; T.explore_leaderboard_admin = [];
  XE.forEach(function (x, i) {
    var eid = id(3100 + i), sent = x[2] === null ? null : iso(NOW - x[2] * H - (XCLOSED ? 16 * D : 0));
    T.explore_entries.push({ id: eid, quest_id: XQ, user_id: id(3200 + i), social_platform: 'instagram', social_handle: x[0], submitted_at: sent, status: x[4], flags: x[3],
      status_reason: x[4] === 'winner' ? 'Video call done 15 Feb. Travel proof: toll receipt 14 Feb.' : x[4] === 'disqualified' ? 'Staff can’t enter.' : null, paid_at: null, receipt_ref: null, accept_device_id: 'd' + i });
    for (var n = 1; n <= x[1]; n++) T.explore_checkins.push({ entry_id: eid, n: n, checked_at: iso(NOW - (x[2] || 1) * H - n * H), metres: 40 + n * 9, poor_gps: x[3].indexOf('poor_gps') >= 0 && n === 2,
      photo_path: eid + '/' + n + '.jpg', photo_ok: true, caption: XCAP[n - 1], device_id: i === 2 ? 'other' : 'd' + i });
    if (x[5]) {
      T.explore_scores.push({ entry_id: eid, judge_id: BRIAN, photos: Math.round(x[5][0]), captions: Math.round(x[5][1]) + (i === 3 ? 1 : 0), note: null });
      if (i === 3) T.explore_scores.push({ entry_id: eid, judge_id: KALLI, photos: 9, captions: 9, note: null });
      if (x[6]) T.explore_scores.push({ entry_id: eid, judge_id: ADMIN.id, photos: Math.round(x[5][0]), captions: Math.round(x[5][1]), note: 'Strong set.' });
      var comp = Math.min(10, 10 * x[1] / 7) * 2;
      T.explore_leaderboard_admin.push({ quest_id: XQ, entry_id: eid, user_id: id(3200 + i), social_handle: x[0], status: x[4], flags: x[3], stops_done: x[1], stops_total: 7,
        photos_avg: x[5][0], captions_avg: x[5][1], judges: i === 3 ? 2 : 1, total_score: Math.round((x[5][0] * 4 + x[5][1] * 4 + comp) * 10) / 10 });
    }
  });
  var RPC = {
    panel_hidden_places: [T.landmarks[3]],
    staff_week_overview: AS_STAFF ? [] : [{ staff_id: AINA, name: 'Aina', paid_min: 697, worked_min: 979, target_min: 1200, hit: false }, { staff_id: MEI, name: 'Mei', paid_min: 860, worked_min: 890, target_min: 2400, hit: false }],   // P-060: Aina's is what her Hours rows add up to
    staff_weekly_hours: [{ paid_min: 697, worked_min: 979, target_min: 1200, hit: false, is_current: true }],
    staff_clock_admin: { ok: true, kind: 'in' },   // W-420
    staff_team_events: [{ id: EV1.id, name: EV1.name, venue: EV1.venue, start_time: EV1.start_time, end_time: EV1.end_time, going: 1, my_start: null },
      { id: id(1702), name: 'Zero waste market', venue: 'APW Bangsar', start_time: at(addDay(TODAY, 2), '09:00'), end_time: at(addDay(TODAY, 2), '13:00'), going: 2, my_start: AS_STAFF ? at(addDay(TODAY, 2), '10:00') : null }],
    staff_event_join: { ok: true }, staff_event_leave: { ok: true },   // W-423
    team_proposals_view: [   // W-423 rules: Mei proposed Mon, Wed, Fri; Aina hasn't agreed (staff) / all agreed, waiting (admin); Aina + Mei agreed the market time
      { id: id(1801), kind: 'office', event_id: null, event_name: null, days: [1, 3, 5], start_time: '10:00:00', end_time: '18:00:00', starts_at: null, ends_at: null, status: AS_STAFF ? 'agreeing' : 'waiting', proposed_by_name: 'Mei', agreed: AS_STAFF ? ['Mei'] : ['Mei', 'Aina'], people: 2, i_agreed: !AS_STAFF, i_in: AS_STAFF, created_at: iso(NOW - 2 * H), decided_at: null },
      { id: id(1802), kind: 'event', event_id: id(1702), event_name: 'Zero waste market', days: null, start_time: null, end_time: null, starts_at: at(addDay(TODAY, 2), '10:00'), ends_at: at(addDay(TODAY, 2), '13:00'), status: 'waiting', proposed_by_name: 'Aina', agreed: ['Aina', 'Mei'], people: 2, i_agreed: true, i_in: AS_STAFF, created_at: iso(NOW - H), decided_at: null }],
    team_propose_office: { ok: true, id: id(1803) }, team_propose_event: { ok: true, id: id(1804) }, team_agree: { ok: true }, team_proposal_decide: { ok: true },
    staff_teammates: [{ id: AINA, name: 'Aina' }, { id: MEI, name: 'Mei' }], staff_task_create: { ok: true, id: id(1990) }, staff_task_update: { ok: true }, staff_task_delete: { ok: true },   // W-422
    is_docs_viewer: !AS_STAFF, staff_doc_save: { ok: true }, staff_doc_check: { ok: true },   // W-424
    staff_payroll_save: { ok: true },   // W-425
    staff_clock_edit: { ok: true }, staff_clock_add: { ok: true, id: id(2199) }, staff_clock_fix_day: { ok: true, changed: 4 }, staff_set_start_date: { ok: true },   // W-426
    event_social_set_push: true,   // W-436
    staff_leaderboard: [   // W-438
      { staff_id: MEI, name: 'Mei', link_ct: 'staff-mei', place: 1, signups: 14, opens: 62, opens_qr: 41, opens_link: 21, android: 5, iphone: 6, by_day: { [MON]: 3, [addDay(MON, 1)]: 5, [addDay(MON, 2)]: 9, [addDay(MON, 3)]: 2 }, week_start: MON, iphone_week: addDay(MON, -7) },
      { staff_id: AINA, name: 'Aina', link_ct: 'staff-aina', place: 2, signups: 5, opens: 37, opens_qr: 12, opens_link: 25, android: 1, iphone: 0, by_day: { [MON]: 7 }, week_start: MON, iphone_week: addDay(MON, -7) },
      { staff_id: id(4002), name: 'Nadia Rahman', link_ct: 'staff-nadia', place: null, signups: 0, opens: 0, opens_qr: 0, opens_link: 0, android: 0, iphone: 0, by_day: {}, week_start: MON, iphone_week: addDay(MON, -7) }],
    panel_leads_with_status: [   // W-440
      { kind: 'business_chat', id: 'b1', name: 'Mei Ling', org: 'Kopi Kaki Collective', role: 'Owner', email: 'mei@kopikaki.my', phone: '+60 12-345 6789', city: 'Kuala Lumpur', country: 'Malaysia', website: 'kopikaki.my', instagram: '@kopikaki.kl', what: 'Wants the event content kit for its Saturday market', status: null, source: 'Business chat on unaryx.com', created_at: iso(NOW - 2 * H), is_test: false, details: { chat: 'We run a Saturday market at the cafe. Could Suna film it and post it for us?' }, lead_status: null, lead_note: null, lead_status_at: null },
      { kind: 'event_submission', id: 's1', name: 'Daniel Tan', org: 'Lantern Studio', role: null, email: 'hello@lanternstudio.sg', phone: null, city: 'Singapore', country: 'Singapore', website: null, instagram: null, what: "Listed 'Paper lanterns workshop' on 9 Jan", status: 'pending', source: 'unaryx.com/events/list', created_at: iso(NOW - 4 * H), is_test: false, details: {}, lead_status: 'new', lead_note: null, lead_status_at: null },
      { kind: 'event_claim', id: 'c1', name: 'Priya Nair', org: 'Bangsar Makers Market', role: 'Organiser', email: 'priya@makers.my', phone: null, city: 'Kuala Lumpur', country: 'Malaysia', website: null, instagram: null, what: 'Says she runs Bangsar Makers Market', status: 'pending', source: 'Claim on the event page', created_at: iso(NOW - 26 * H), is_test: false, details: {}, lead_status: 'following_up', lead_note: null, lead_status_at: iso(NOW - H) },
      { kind: 'organiser', id: 'o1', name: null, org: 'Riverside Jazz Nights', role: null, email: null, phone: null, city: 'Melbourne', country: 'Australia', website: null, instagram: null, what: '12 events listed. Not on a plan', status: null, source: 'Organiser page', created_at: iso(NOW - 3 * D), is_test: false, details: {}, lead_status: 'live', lead_note: null, lead_status_at: null }],
    panel_lead_set_status: null,
    // P-011: panel_business (the approved picture's example numbers, not real ones). Maybank is 12 days old, so it and every total made from it is red.
    panel_business: { synced_at: iso(NOW - 5 * H), sheet_url: 'https://docs.google.com/spreadsheets/d/x/edit',
      feed: (function () { var f = {}, put = function (k, v, unit, ago, label, note) { f[k] = { value: v, unit: unit, as_of: addDay(TODAY, -ago), label: label || k, note: note || null }; }, G = 'https://drive.google.com/drive/folders/fixture-';
        put('cash_total', '38200', 'MYR', 7); put('cash_maybank', '31900', 'MYR', 12, '', 'estimate from known payments'); put('cash_airwallex', '6300', 'MYR', 7); put('burn_monthly', '9400', 'MYR', 5); put('runway_months', '4.1', 'months', 5); put('runway_months_with_lock', '6.2', 'months', 7); put('lock_savings_myr', '20000', 'MYR', 7);
        put('mau_current', '190', 'users', 14); put('mau_live', '212', 'users', 0); put('mau_target', '500', 'users', 7); put('paid_partners', '0', 'partners', 7); put('paid_partners_target', '5', 'partners', 7); put('headcount', '4', 'people', 7); put('payroll_monthly', '7200', 'MYR', 5); put('next_pay_date', '2027-01-05', 'date', 7); put('next_statutory_due', '2027-01-15', 'date', 7); put('owed_to_brian', '4150', 'MYR', 7); put('director_loans_total', '12000', 'MYR', 4);
        put('company_name', 'Example Sdn. Bhd.', 'text', 0); put('registration_number', '202601012345', 'text', 0); put('company_tin', 'C 1234567890', 'text', 0); put('employer_numbers', 'EPF 012345678 and SOCSO B1234', 'text', 0); put('duns_number', '12-345-6789', 'text', 0); put('incorporated_on', '2026-12-10', 'date', 0); put('company_secretary', 'Example Secretaries', 'text', 0); put('share_capital', '3000', 'MYR', 13); put('bank_accounts', 'Maybank (current account), Airwallex (business account)', 'text', 0); put('director', 'Example Person', 'text', 0);
        put('doc_bank', G + 'bank', 'link', 0, 'Bank account letters and statements'); put('doc_statutory_records', G + 'stat', 'link', 0, 'Certificate of incorporation, constitution, registers and resolutions, secretary agreement'); put('doc_registrations', G + 'reg', 'link', 0, 'PERKESO, KWSP and SSM letters'); put('doc_records_register', 'https://docs.google.com/document/d/fixture', 'link', 1, 'Company records register'); put('doc_bad', 'javascript:alert(1)', 'link', 0, 'Not a link'); return f; })(),
      live: { revenue_mtd_myr: 200, revenue_parts: { tickets: 0, content_orders: 200, partner_plans: 0 }, paid_partners: 1, comped_partners: 2 },
      spend_waiting: [{ row_no: 18, date_asked: '15 Dec', asked_by: 'Axel', what: 'Ads: Campaign C', cost_myr: '500', decision: 'Waiting on Brian', target: 'RM15 a sign-up' }],
      marketing: [{ line: 'Creator posts', channel: 'TikTok', budget_myr: 500, spent_myr: 663.73, remaining_myr: -163.73, status: 'Used up by the TikTok spend', target: 'RM15 a sign-up' }] },
    // HOST-1612: Suna events (the frame's examples)
    panel_hosted_events: [
      { id: '5e000001-0000-4000-8000-000000000001', name: 'Suna Sunset Walk: Bangsar Lake', start_time: '2027-01-09T10:00:00Z', end_time: '2027-01-09T12:00:00Z', venue: 'Bangsar Lake Park', image_url: null, status: 'approved', stripe_mode: 'live', is_test: false,
        ticket_price: 30, booking_fee: 2, direct_pay_discount: 2, capacity: 50, invite_only: false, on_sale_from: null, sold_out: false, sold: 38, held: 4, checked_in: 21, revenue_myr: 1140, latitude: 3.13, longitude: 101.67, sessions: [], page_url: 'https://unaryx.com/e/5e000001-0000-4000-8000-000000000001' },
      { id: '5e000002-0000-4000-8000-000000000002', name: 'Hawker Night with Suna', start_time: '2027-01-22T11:00:00Z', end_time: '2027-01-22T14:00:00Z', venue: 'Jalan Alor', image_url: null, status: 'approved', stripe_mode: 'live', is_test: false,
        ticket_price: 30, booking_fee: 2, direct_pay_discount: 0, capacity: 80, invite_only: false, on_sale_from: null, sold_out: true, sold: 80, held: 0, checked_in: 0, revenue_myr: 2400, latitude: 3.145, longitude: 101.709,
        sessions: [{ id: '5e00000a-0000-4000-8000-00000000000a', label: 'First seating', starts_at: '2027-01-22T11:00:00Z', ends_at: '2027-01-22T12:30:00Z', capacity: 40 }, { id: '5e00000b-0000-4000-8000-00000000000b', label: 'Second seating', starts_at: '2027-01-22T12:30:00Z', ends_at: '2027-01-22T14:00:00Z', capacity: 40 }], page_url: 'https://unaryx.com/e/5e000002-0000-4000-8000-000000000002' },
      { id: '5e000003-0000-4000-8000-000000000003', name: 'Little India Photo Walk', start_time: '2027-02-07T01:00:00Z', end_time: '2027-02-07T03:00:00Z', venue: null, image_url: null, status: 'pending', stripe_mode: 'live', is_test: false,
        ticket_price: 30, booking_fee: 2, direct_pay_discount: 2, capacity: 25, invite_only: false, on_sale_from: null, sold_out: false, sold: 0, held: 0, checked_in: 0, revenue_myr: 0, latitude: null, longitude: null, sessions: [], page_url: 'https://unaryx.com/e/5e000003-0000-4000-8000-000000000003' },
      { id: '5e000004-0000-4000-8000-000000000004', name: '[QA test] Rooftop Movie', start_time: '2027-01-30T12:00:00Z', end_time: '2027-01-30T14:30:00Z', venue: 'Rooftop', image_url: null, status: 'approved', stripe_mode: 'test', is_test: true,
        ticket_price: 10, booking_fee: 0, direct_pay_discount: 0, capacity: 20, invite_only: false, on_sale_from: null, sold_out: false, sold: 3, held: 0, checked_in: 0, revenue_myr: 30, latitude: 3.15, longitude: 101.71, sessions: [], page_url: 'https://unaryx.com/e/5e000004-0000-4000-8000-000000000004' }],
    panel_hosted_event_set_host: { ok: true },   // W-452d
    staff_event_hosts: [{ event_id: COFFEE.id, host_staff_id: null, host_name: /[?&]everyone=1/.test(Q) ? null : 'Mei Tan', host_everyone: /[?&]everyone=1/.test(Q) }],   // W-457: ?everyone=1   // W-454b
    panel_hosted_event_save: { id: '5e000003-0000-4000-8000-000000000003', status: 'approved', stripe_mode: 'live' },

    team_card_taps_summary: { taps: 18, ios: 11, android: 6, desktop: 1, last_at: iso(NOW - H) },   // W-438 Printed cards
    staff_leaderboard_me: [{ place: 2, signups: 9, opens: 48, android: 3, link_ct: 'staff-aina', next_name: 'Mei', next_gap: 5 }],
    shift_week_totals: [{ staff_id: AINA, target_min: 1200 }, { staff_id: MEI, target_min: 2400 }],   // W-430; Mei's 40 h target only so the fixture shows a short row
    staff_hours_totals: { week_min: 739, month_min: 1930, since_min: 1930, since: '2026-12-14', late_month: 1, open: false },   // W-426b
    staff_day_hours: (function () { var m = KLday(Date.parse(TODAY + 'T12:00:00+08:00') - ((new Date(TODAY + 'T12:00:00+08:00').getUTCDay() + 6) % 7) * D);
      return [{ day: m, shift_start: at(m, '10:00'), shift_end: at(m, '16:00'), in_id: id(2101), in_at: at(m, '10:23'), in_orig: at(m, '10:06'), in_by_admin: true, out_id: id(2102), out_at: at(m, '16:40'), out_orig: null, out_by_admin: false, open: false, worked_min: 377, late_min: 23, extra_min: 40, extra_from: at(m, '16:00'), extra_to: at(m, '16:40'), covered_min: 0, waiting_min: 40, approved_min: 0, not_approved_min: 0, paid_min: 337 },   // Dex 02:0x: only the time inside the shift (10:23 to 4:00)
        { day: addDay(m, 1), shift_start: at(addDay(m, 1), '10:00'), shift_end: at(addDay(m, 1), '16:00'), in_id: id(2103), in_at: at(addDay(m, 1), '09:58'), in_orig: null, in_by_admin: false, out_id: id(2104), out_at: at(addDay(m, 1), '16:00'), out_orig: null, out_by_admin: false, open: false, worked_min: 362, late_min: 0, extra_min: 0, extra_from: null, extra_to: null, covered_min: 0, waiting_min: 0, approved_min: 0, not_approved_min: 0, paid_min: 360 },
        { day: addDay(m, 2), shift_start: at(addDay(m, 2), '13:00'), shift_end: at(addDay(m, 2), '17:00'), in_id: id(2105), in_at: at(addDay(m, 2), '13:00'), in_orig: null, in_by_admin: false, out_id: null, out_at: null, out_orig: null, out_by_admin: false, open: true, worked_min: 240, late_min: 0, extra_min: 0, extra_from: null, extra_to: null, covered_min: 0, waiting_min: 0, approved_min: 0, not_approved_min: 0, paid_min: null }]; })(),
    staff_clock_places: [   // W-452b: where each clock in / out was checked
      { id: id(2101), kind: 'in', place_name: 'Studio Angsana', place_kind: 'office', at_place: true, distance_m: 40, source: 'admin', note: 'Set-up on day 1' },
      { id: id(2102), kind: 'out', place_name: 'Studio Angsana', place_kind: 'office', at_place: true, distance_m: 74, source: 'tap', note: null },
      { id: id(2103), kind: 'in', place_name: 'Rumah Cempaka', place_kind: 'place', at_place: false, distance_m: 1320, source: 'tap', note: null },
      { id: id(2104), kind: 'out', place_name: 'Rumah Cempaka', place_kind: 'place', at_place: true, distance_m: 12, source: 'auto', note: null },
      { id: id(2105), kind: 'in', place_name: 'Coffee for follows', place_kind: 'event', at_place: true, distance_m: 30, source: 'tap', note: 'Phone died, clocked in on Mei’s' }],
    staff_extra_waiting: AS_STAFF ? [] : [{ staff_id: MEI, name: 'Mei', day: addDay(TODAY, -1), waiting_min: 10, extra_from: at(addDay(TODAY, -1), '17:00'), extra_to: at(addDay(TODAY, -1), '17:10') }],
    staff_extra_decide: { ok: true, minutes: 40 }, staff_details_admin_save: { ok: true }, staff_payroll_confirm: { ok: true },   // W-427
    earn_ic_queue: AS_STAFF ? [] : [{ user_id: id(2301), full_name: 'NADIA BINTI ISMAIL', ic_masked: '••••••••4412', age: 25, paid_to: 'Touch ’n Go eWallet', account_name: null, ic_photo_path: id(2301) + '/ic.jpg', submitted_at: iso(NOW - 2 * H), hours_left: 10 }],   // W-428
    earn_place_queue: AS_STAFF ? [] : [{ submission_id: id(2302), user_id: id(2303), member_name: 'Farah Aziz', venue_id: id(2304), venue_name: 'Kopi Kaki Collective', media_paths: [id(2303) + '/a.jpg', id(2303) + '/b.jpg', id(2303) + '/c.jpg', id(2303) + '/d.mp4'], place_ref: 'place-123', note: 'Corner table by the window', submitted_at: iso(NOW - 3 * H) }],
    earn_member_ic: { ic_number: '010312-14-4412', dob: '2001-03-12', bank_account: null, tng_phone: '0123456789', account_name: null },
    earn_review_member: { status: 'approved' }, earn_review_place: { ok: true }, earn_mark_paid: { ok: true },
    earn_cashout_queue: [{ cashout_id: id(2305), user_id: id(2313), member_name: 'Jun Wei', amount_sen: 1240, paid_to: 'Touch ’n Go •••• 6789', created_at: iso(NOW - 3 * H) }, { cashout_id: id(2306), user_id: id(2307), member_name: 'Sam Lim', amount_sen: 1160, paid_to: 'CIMB •••• 4410', created_at: iso(NOW - D) }],
    earn_overview: { test_free: true, enabled: true, paused: false, terms_version: '1.0', monthly_budget_sen: 30000, budget_used_sen: 4630, ic_to_check: 3, places_to_check: 1, cashouts_to_pay: 2, cashouts_to_pay_sen: 2400, members: 41, venues_open: 6, scans_today: 9,
      ending_soon: [{ kind: 'venue', id: id(2304), name: 'Kopi Kaki Collective', ends_at: at(TODAY, '18:00') }, { kind: 'venue', id: id(2308), name: 'Tong Shin Hawker', ends_at: at(addDay(TODAY, 1), '22:00') }] },   // W-429
    earn_set_paused: { ok: true }, earn_campaign_schedule: { ok: true }, earn_venue_new_code: 'newcode2026x', earn_ban_member: { ok: true }, earn_unban_member: { ok: true }, earn_mark_cashout: { ok: true }, earn_update_settings: { ok: true }, earn_admin_edit_member: { ok: true },
    earn_settings: { enabled: true, monthly_budget_sen: 30000, first_sen: 100, bonus_sen: 0, daily_scan_cap: 5, bonus_day_max: 3, scan_radius_m: 200, claim_minutes: 120, cashout_min_sen: 1000, ic_review_hours: 12, terms_version: '1.0', pilot_cap_sen: 100000, pilot_start: '2027-01-01T00:00:00+08:00',
      welcome_first_sen: 500, welcome_second_sen: 0, welcome_days: 7, welcome_gift_sen: 500, saved_scan_hours: 24, weekly_sen: 200, weekly_venues: 3, weekly_max_weeks: 2, referral_sen: 200, referral_max: 5, soft_cap_sen: 80000,
      drop_push_on: false, drop_push_km: 3, drop_push_day_max: 1, drop_push_week_max: 3, id_ai_check: false, id_ai_model: 'gemini-3.8-flash', review_emails: ['brian@example.com', 'ops@example.com'] },   // W-471
    earn_pilot_report: { spent_sen: 42000, cap_sen: 100000, soft_cap_sen: 80000, paused: false, paused_by: null, by_kind: { welcome: 25000, weekly: 9000, referral: 4800, first: 3200 }, new_approved: 64,
      venues: [{ venue_id: id(2304), name: 'Kopi Kaki Collective', drops_on: true, scans: 41, scanners: 30, scans_in_drops: 12, scanners_in_drops: 10, drops: 4 }, { venue_id: id(2350), name: 'Merchant’s Lane', drops_on: false, scans: 33, scanners: 25, scans_in_drops: 9, scanners_in_drops: 8, drops: 3 },
        { venue_id: id(2351), name: 'Tong Shin Hawker', drops_on: false, scans: 28, scanners: 22, scans_in_drops: 7, scanners_in_drops: 6, drops: 2 }],
      members: [{ user_id: id(2311), status: 'approved', joined_at: iso(NOW - 2 * D), first_scan_at: iso(NOW - 2 * D), approved_at: iso(NOW - D), referred_by: id(2307), scans: 4, earned_sen: 710 },
        { user_id: id(2313), status: 'checking', joined_at: iso(NOW - D), first_scan_at: iso(NOW - D), approved_at: null, referred_by: null, scans: 1, earned_sen: 300 }] },
    earn_drop_slots_list: { drops_on: true, slots: [{ id: id(2360), dow: 2, starts: '15:00', ends: '17:00', active: true }, { id: id(2361), dow: 3, starts: '15:00', ends: '17:00', active: true }, { id: id(2362), dow: 6, starts: '10:00', ends: '12:00', active: true }],
      upcoming: [{ id: id(2363), opens_at: iso(NOW - H), closes_at: iso(NOW + H), first_taken: true, scans: 6 }, { id: id(2364), opens_at: iso(NOW + D), closes_at: iso(NOW + D + 2 * H), first_taken: false, scans: 0 }, { id: id(2365), opens_at: iso(NOW + 3 * D), closes_at: iso(NOW + 3 * D + 2 * H), first_taken: false, scans: 0 }] },
    earn_drop_slot_save: { ok: true }, earn_drop_slot_delete: { ok: true }, earn_venue_set_drops: { ok: true },
    earn_venue_scans: [{ scan_id: id(2310), user_id: id(2311), member_name: 'Aina Rahman', is_first: true, scanned_at: at(TODAY, '14:14'), submission_status: 'checking' }, { scan_id: id(2312), user_id: id(2313), member_name: 'Jun Wei', is_first: false, scanned_at: at(TODAY, '14:40'), submission_status: null }],
    earn_members_list: [{ user_id: id(2311), full_name: 'AINA BINTI RAHMAN', status: 'approved', ic_masked: '•••••••• 5678', age: 27, paid_to: 'Maybank •••• 8901', earned_sen: 710, scans: 4, submitted_at: iso(NOW - 2 * D), reviewed_at: iso(NOW - D), banned_at: null, reason: null },
      { user_id: id(2301), full_name: 'NADIA BINTI ISMAIL', status: 'checking', ic_masked: '•••••••• 4412', age: 25, paid_to: 'Touch ’n Go •••• 1234', earned_sen: 0, scans: 0, submitted_at: iso(NOW - 2 * H), reviewed_at: null, banned_at: null, reason: null },
      { user_id: id(2307), full_name: 'SAM LIM', status: 'approved', ic_masked: '•••••••• 0001', age: 30, paid_to: 'CIMB •••• 4410', earned_sen: 1160, scans: 9, submitted_at: iso(NOW - 6 * D), reviewed_at: iso(NOW - 5 * D), banned_at: null, reason: null }],
    earn_member_detail: { user_id: id(2307), full_name: 'SAM LIM', status: 'approved', reason: null, ic_masked: '•••••••• 0001', dob: '1996-02-01', age: 30, ic_photo_path: id(2307) + '/ic.jpg', payout_method: 'bank', account_name: 'SAM LIM', paid_to: 'CIMB •••• 4410', joined_at: iso(NOW - 5 * D), submitted_at: iso(NOW - 6 * D), reviewed_at: iso(NOW - 5 * D),
      earnings: [{ kind: 'first', amount_sen: 100, status: 'ready', venue_name: 'Village Park', at: iso(NOW - 2 * D) }, { kind: 'first', amount_sen: 960, status: 'ready', venue_name: 'Ho Kow Hainam', at: iso(NOW - 3 * D) }, { kind: 'first', amount_sen: 100, status: 'checking', venue_name: 'Kopi Kaki Collective', at: iso(NOW - H) }, { kind: 'adjust', amount_sen: -200, status: 'ready', reason: 'Sent to @aina', at: iso(NOW - 2 * H) }],
      scans: [{ venue_name: 'Kopi Kaki Collective', first: true, at: iso(NOW - H) }, { venue_name: 'Village Park', first: false, at: iso(NOW - 2 * D) }] },
    // W-456 Staff Payday: the 5th, for the month before (17 Dec -> Tue 5 Jan, covers December). ?pay=nobank / ?pay=wait / ?pay=today
    staff_payday_me: { payday: /[?&]pay=today/.test(Q) ? '2026-12-17' : '2027-01-05', nominal: '2027-01-05', covers_from: '2026-12-01', covers_to: '2026-12-31', mode: 'set_date', day_of_month: 5, anchor: null, today: '2026-12-17', paid_min: 1930, waiting_min: /[?&]pay=nowait/.test(Q) ? 0 : 40,
      bank: /[?&]pay=nobank/.test(Q) ? null : { bank_name: 'Maybank', last4: '8901', holder: 'AINA BINTI RAHMAN', checked: !/[?&]pay=wait/.test(Q) } },
    // W-458: events pay RM70 when the objective is met. Today (fixture) is 17 Dec: one met, one not met, one to decide, one later.
    // W-465: Places > Menus and claims
    panel_place_chip_counts: { food_drink: 2, no_menu_yet: 1, claims: 2, pin_checks: 1 },
    panel_place_claims: [
      { id: id(4650), landmark_id: id(1), place: 'Warung Mak Nadia', address: 'Jalan Telawi 3, Bangsar', category: 'Culinary Spot', kind: 'menu', name: 'Nadia Rahman', email: 'nadia@example.test', role: 'owner', method: 'licence', proof_path: 'c1/licence.jpg', proof_mime: 'image/jpeg', domain_match: false, website: null, phone: '+60 3-2201 1234', status: 'checking', ask_reason: null, checks: { licence_name: 'match' }, email_confirmed: true, created_at: iso(NOW - 2 * H), menu_waiting: true, menu_items: 4, owned: false, other_claims: 0 },
      { id: id(4651), landmark_id: id(2), place: 'Kopi Tepi Tasik', address: 'Taman Tasik Titiwangsa', category: 'Cafe', kind: 'menu', name: 'Hafiz Ismail', email: 'hafiz@kopitepitasik.my', role: 'manager', method: 'call', proof_path: null, domain_match: false, website: 'https://kopitepitasik.my', phone: '+60 12-345 6789', status: 'ask_more', ask_reason: 'Please send a photo of your shop sign.', checks: {}, email_confirmed: true, created_at: iso(NOW - 26 * H), menu_waiting: false, menu_items: 0, owned: false, other_claims: 1 }],
    panel_place_chip_ids: [id(1), id(3)],
    panel_place_highlights: { kind: 'menu', draft: { items: [{ id: 'd1', name: 'Nasi lemak ayam', price: 'RM 12', section: 'Rice', line: 'Coconut rice, fried chicken, sambal' }, { id: 'd2', name: 'Teh tarik', price: 'RM 3.50', section: 'Drinks', line: '' }], pages: [{ url: 'https://example.test/menu-1.jpg' }] }, published: { items: [] }, published_at: iso(NOW - 7 * D), hidden: false, updated_by: 'owner', owner: { organiser_id: id(700), name: 'Nadia Rahman', since: iso(NOW - 8 * D) } },
    panel_place_change_log: [{ id: 91, landmark_id: id(3), place: 'Fixture place 3', actor_kind: 'owner', actor: 'Nadia Rahman', field: 'location', before: { lat: 3.13, lng: 101.67 }, after: { lat: 3.134, lng: 101.672 }, status: 'pending', metres: 340, created_at: iso(NOW - 3 * H), can_undo: false },
      { id: 92, landmark_id: id(1), place: 'Fixture place 1', actor_kind: 'owner', actor: 'Nadia Rahman', field: 'story', status: 'applied', created_at: iso(NOW - 5 * H), can_undo: true }],
    panel_place_change_act: { ok: true },
    panel_place_claim_checks: null,
    panel_place_highlights_save: { ok: true },
    panel_event_pay_list: [
      { shift_id: id(2401), staff_id: AINA, staff_name: 'Aina', event_id: COFFEE.id, event_name: 'Coffee for follows', day: '2026-12-12', starts_at: '2026-12-12T10:00:00+08:00', ends_at: '2026-12-12T16:00:00+08:00', published: true, objective_met: true, amount_sen: 7000, note: null, decided_at: iso(NOW - 4 * D) },
      { shift_id: id(2402), staff_id: MEI, staff_name: 'Mei', event_id: COFFEE.id, event_name: 'Coffee for follows', day: '2026-12-12', starts_at: '2026-12-12T10:00:00+08:00', ends_at: '2026-12-12T16:00:00+08:00', published: true, objective_met: false, amount_sen: 0, note: null, decided_at: iso(NOW - 4 * D) },
      { shift_id: id(2403), staff_id: AINA, staff_name: 'Aina', event_id: COFFEE.id, event_name: 'Suna x The Coffee Jam PJ', day: '2026-12-16', starts_at: '2026-12-16T10:00:00+08:00', ends_at: '2026-12-16T16:00:00+08:00', published: true, objective_met: null, amount_sen: null, note: null, decided_at: null },
      { shift_id: id(2404), staff_id: MEI, staff_name: 'Mei', event_id: COFFEE.id, event_name: 'Suna x The Coffee Jam PJ', day: '2026-12-19', starts_at: '2026-12-19T10:00:00+08:00', ends_at: '2026-12-19T16:00:00+08:00', published: false, objective_met: null, amount_sen: null, note: null, decided_at: null }],
    panel_event_objective_set: { shift_id: id(2403), objective_met: true, amount_sen: 7000 },
    // W-463 event objectives (claude/w463/W463-CONTRACT.md)
    panel_objectives: { objectives: [{ id: id(4639), label: 'Get downloads', target: 20, proof_kind: 'photo', show_text: 'The sign-up count on the Suna screen', files_needed: 1 }], last: { event_id: COFFEE.id, event_name: 'Coffee for follows', day: '2026-12-12', objectives: [
      { id: id(4630), label: 'Get downloads', target: 40, proof_kind: 'photo', show_text: 'The sign-up count on the Suna screen', files_needed: 1 },
      { id: id(4631), label: 'Talk to the organiser', target: null, proof_kind: 'photo', show_text: 'You with the organiser at the stall', files_needed: 1 },
      { id: id(4632), label: 'Get follows', target: 30, proof_kind: 'screenshot', show_text: 'The follower count on @travelsunaofficial', files_needed: 2 }] } },
    panel_objectives_set: { ok: true },
    panel_objective_review: !/[?&]obj=1/.test(Q) ? [] : [
      { event_id: COFFEE.id, event_name: 'Coffee for follows', day: TODAY, accepted: 1, to_check: 1, waiting: 1, all_accepted: false,
        people: [{ staff_id: AINA, name: 'Aina', shift_id: id(2406), objective_met: false, amount_sen: 0, auto: false }, { staff_id: MEI, name: 'Mei', shift_id: id(2407), objective_met: false, amount_sen: 0, auto: false }],
        objectives: [
          { id: id(4640), label: 'Get downloads', target: 20, proof_kind: 'photo', show_text: 'The sign-up count on the Suna screen', files_needed: 1,
            proofs: [{ id: id(4650), staff_id: MEI, name: 'Mei', sent_at: TODAY + 'T14:14:00+08:00', paths: [MEI + '/' + id(4640) + '/a.jpg'], number: 23, status: 'accepted', reason: null }] },
          { id: id(4641), label: 'Get follows', target: 30, proof_kind: 'screenshot', show_text: 'The follower count on @travelsunaofficial', files_needed: 2,
            proofs: [{ id: id(4651), staff_id: AINA, name: 'Aina', sent_at: TODAY + 'T15:40:00+08:00', paths: [AINA + '/' + id(4641) + '/a.png', AINA + '/' + id(4641) + '/b.png'], number: 31, status: 'sent', reason: null }] },
          { id: id(4642), label: 'Photos for our socials', target: 5, proof_kind: 'photo', show_text: 'Our stand with people at it', files_needed: 5, proofs: [] }] }],
    panel_proof_decide: { ok: true, all_accepted: false },
    staff_objectives_today: !/[?&]obj=1/.test(Q) ? [] : [{ shift_id: id(2406), event_id: COFFEE.id, event_name: 'Coffee for follows', venue: 'Kopi Tepi Tasik, Bangsar', starts_at: TODAY + 'T10:00:00+08:00', ends_at: TODAY + 'T16:00:00+08:00',
      clocked_in: true, can_send: true, deadline: TODAY + 'T23:59:59+08:00', with_names: ['Mei'], objectives: [
        { id: id(4640), label: 'Get 20 downloads', target: 20, proof_kind: 'photo', show_text: 'Photo of the sign-up count', files_needed: 1, state: 'done', by_me: false, by_name: 'Mei', reason: null },
        { id: id(4641), label: 'Get 30 follows', target: 30, proof_kind: 'screenshot', show_text: 'Screenshot of the follower count', files_needed: 2, state: 'ask_again', by_me: true, by_name: 'Aina', reason: 'The end screenshot is cut off. Send the whole count.' },
        { id: id(4642), label: 'Photos for our socials', target: 5, proof_kind: 'photo', show_text: '5 photos of our stand with people at it', files_needed: 5, state: 'todo', by_me: false, by_name: null, reason: null }] }],
    staff_proof_send: { ok: true },
    staff_event_pay_me: [{ shift_id: id(2401), event_id: COFFEE.id, event_name: 'Coffee for follows', day: '2026-12-12', status: 'paid', amount_sen: 7000 }, { shift_id: id(2405), event_id: COFFEE.id, event_name: 'Coffee for follows', day: '2026-12-14', status: 'paid', amount_sen: 7000 },
      { shift_id: id(2403), event_id: COFFEE.id, event_name: 'Suna x The Coffee Jam PJ', day: '2026-12-16', status: 'waiting', amount_sen: 0 }],
    panel_pay_settings_get: { mode: 'set_date', day_of_month: 5, anchor: null, updated_at: iso(NOW - 2 * H), event_flat_sen: 7000, next: { payday: '2027-01-05', nominal: '2027-01-05', covers_from: '2026-12-01', covers_to: '2026-12-31', mode: 'set_date', day_of_month: 5, anchor: null } },
    earn_members_docs: [{ user_id: id(2307), doc_type: 'passport', nationality: 'SG', bank_country: 'SG', bank_swift: 'DBSSSGSG' }, { user_id: id(2311), doc_type: 'mykad', nationality: 'MY', bank_country: 'MY', bank_swift: null }],   // Dex 17:5x: the companion read
    earn_cashout_export: [{ cashout_id: id(2305), created_at: iso(NOW - 3 * H), full_name: 'JUN WEI', amount_sen: 1240, payout_method: 'tng', bank_name: null, bank_account: null, tng_phone: '0123456789', account_name: null }],
    staff_details_card: { staff: { name: 'Aina Rahman', email: 'aina@example.com', start: iso(NOW - 3 * D) }, details: { full_name: 'AINA BINTI RAHMAN', phone: '012-345 6789', personal_email: 'aina.r@example.com', addr_line1: '12 Jalan Contoh 3', addr_line2: null, postcode: '59100', city: 'Kuala Lumpur', state: 'Kuala Lumpur', race: 'malay', race_other: null, ec_name: 'Rahman Ali', ec_relationship: 'Father', ec_phone: '013-222 3333' }, payroll: { ic_name: 'AINA BINTI RAHMAN', ic_number: '990101-14-5678', bank_name: 'Maybank', bank_holder: 'AINA BINTI RAHMAN', bank_account: '512345678901', unconfirmed: ['ic_name', 'ic_number'], read_paths: [AINA + '/ic/0f0f0f0f-0000-4000-8000-000000000001.jpg'] }, choices: { ic: 'citizen' } },
    staff_doc_old: AS_STAFF ? [] : [{ name: AINA + '/ic/old-1.jpg', item: 'ic', size: 200000, created_at: iso(NOW - 3 * D) }, { name: AINA + '/bank/old-2.jpg', item: 'bank', size: 120000, created_at: iso(NOW - 2 * D) }],   // Dex 20:4x
    staff_clock: /[?&]clock=far/.test(Q) ? (PLACE ? { ok: false, reason: 'not_at_place', distance_m: 2380, place_name: 'MSpace', radius_m: 150 } : { ok: false, reason: 'not_at_office', distance_m: 2380, place_name: 'Studio Angsana', radius_m: 150 }) : { ok: true, kind: 'in', distance_m: 40 },
    staff_office: AS_STAFF ? { name: 'Studio Angsana', address: 'Jalan Angsana 5, Level 9', radius_m: 150 }
      : { name: 'Studio Angsana', address: 'Jalan Angsana 5, Level 9', radius_m: 150, lat: 3.1277608, lng: 101.6784637 },
    staff_office_set: { ok: true },
    // W-442
    panel_places: [MSPACE, { id: id(4901), name: 'Kopi Lane pop-up', address: '12 Jalan Telawi, Bangsar', lat: 3.1318, lng: 101.6712, radius_m: 100, created_at: iso(NOW - 2 * D), archived_at: null }],
    panel_place_save: Object.assign({}, MSPACE, { id: id(4902) }), panel_shift_set_place: { ok: true, updated: 2 },
    panel_event_team: { count_kinds: ['follows', 'downloads', 'coffees'], spend_myr: 211, total: null,
      rows: [{ staff_id: AINA, name: 'Aina', minutes: 242, follows: 23, downloads: 17, coffees: 31, qr_opens: 41 }, { staff_id: MEI, name: 'Mei', minutes: 238, follows: 19, downloads: 12, coffees: 26, qr_opens: 30 }] },
    staff_event_count_set: { ok: true },
    // W-443: staff event asks
    staff_event_search: [EV1, COFFEE, event(11, { name: 'Christmas at the Museum', start_time: at(addDay(TODAY, 3), '10:00'), end_time: at(addDay(TODAY, 3), '18:00'), venue: 'National Museum' })].map(function (e) { return { id: e.id, name: e.name, venue: e.venue, start_time: e.start_time, end_time: e.end_time, image_url: e.image_url }; }),
    staff_event_request_create: /[?&]ask=dup/.test(Q) ? { ok: false, reason: 'already_asked' } : { ok: true, id: id(5000) }, staff_event_request_withdraw: { ok: true },
    staff_event_requests_mine: [
      { id: id(5001), kind: 'attend', event_id: EV1.id, title: EV1.name, starts_at: at(TODAY, '19:00'), ends_at: at(TODAY, '21:00'), place_text: 'Pavilion KL', status: 'waiting', decision_note: null, created_at: iso(NOW - H) },
      { id: id(5002), kind: 'host', event_id: null, title: 'Coffee for follows', starts_at: at(addDay(MON, 5), '09:00'), ends_at: at(addDay(MON, 5), '13:00'), place_text: 'Bangsar Village', status: 'approved', decision_note: null, created_at: iso(NOW - D) },
      { id: id(5003), kind: 'attend', event_id: null, title: 'Night market at Taman Connaught', starts_at: at(addDay(TODAY, 6), '18:00'), ends_at: at(addDay(TODAY, 6), '20:00'), place_text: 'Jalan Cerdas, Cheras', status: 'not_now', decision_note: 'Too far for one hour. Try the Bangsar one.', created_at: iso(NOW - 2 * D) }],
    panel_event_requests: AS_STAFF || !/[?&]asks=1/.test(Q) ? [] : [
      { id: id(5011), kind: 'attend', staff_id: MEI, staff_name: 'Mei', event_id: EV1.id, title: EV1.name, starts_at: at(TODAY, '19:00'), ends_at: at(TODAY, '21:00'), place_text: 'Pavilion KL', link: null, why: 'Big crowd for the QR. Good for reels.', status: 'waiting', on_suna: true, event_image: PIC, others_going: 1, created_at: iso(NOW - 5 * 60000) },
      { id: id(5012), kind: 'host', staff_id: AINA, staff_name: 'Aina', event_id: null, title: 'Coffee for follows', starts_at: at(addDay(MON, 12), '09:00'), ends_at: at(addDay(MON, 12), '13:00'), place_text: 'Bangsar Village', link: null, why: 'Coffee for anyone who follows or downloads. Weekend crowd at the mall.', status: 'waiting', on_suna: false, event_image: null, others_going: 0, created_at: iso(NOW - 12 * 60000) }],
    panel_event_request_decide: { ok: true, status: 'approved', shift_id: id(5020), replaced_shift: true },
    // P-057: ?rem=2 (days left this week), &remday=1 (today is one already); &remin=1 = in remotely now
    staff_remote_mine: /[?&]rem=\d/.test(Q) ? { on: true, days: 3, left: Number(/[?&]rem=(\d)/.exec(Q)[1]), today: /[?&]rem(day|in)=1/.test(Q), in_now: /[?&]remin=1/.test(Q) } : { on: false, in_now: false },
    staff_clock_remote: { ok: true, kind: 'in', place_kind: 'remote', left: 1 }, staff_remote_set: { ok: true, days: 2 }, staff_remote_day: { ok: true, changed: 2 },
    staff_shift_today: { shift: aShift ? (!PLACE ? { id: aShift.id, starts_at: aShift.starts_at, ends_at: aShift.ends_at, place_kind: 'office', place_name: 'Studio Angsana', address: 'Jalan Angsana 5, Level 9', radius_m: 150, event_id: null, count_kinds: [], clocked_in_at: null, counts: {}, qr_opens_today: 0 } : PLACE_EV
      ? { id: aShift.id, starts_at: aShift.starts_at, ends_at: aShift.ends_at, place_kind: 'event', place_name: 'Coffee for follows', address: 'Bangsar Village, Jalan Telawi 1', radius_m: 300, event_id: COFFEE.id, count_kinds: OBJ ? [] : ['follows', 'downloads', 'coffees'],
          clocked_in_at: ST === 'in' || ST === 'ending' ? at(TODAY, '08:58') : null, counts: { follows: 23, downloads: 17, coffees: 31 }, qr_opens_today: 41 }
      : { id: aShift.id, starts_at: aShift.starts_at, ends_at: aShift.ends_at, place_kind: 'place', place_name: 'MSpace', address: 'Jalan Kemajuan, Petaling Jaya', radius_m: 150, event_id: null, count_kinds: [],
          clocked_in_at: null, counts: {}, qr_opens_today: 0 }) : null },
    staff_event_radius: 300,
    staff_event_radius_set: { ok: true, radius_m: 300 },
    staff_im_here: /[?&]here=far/.test(Q) ? { ok: false, reason: 'not_at_event', distance_m: 1240, radius_m: 300 } : { ok: true, distance_m: 120, radius_m: 300 },
    staff_decide_request: { ok: true },
    staff_task_move: { ok: true }, staff_task_delete: { ok: true },   // PQA-11
    staff_lead_photos: true,
    staff_link_stats: AS_STAFF ? [{ staff_id: AINA, opens: 142, by_source: { instagram: 87, qr: 40, whatsapp: 15 }, by_device: { ios: 91, android: 51 }, iphone_installs: 15, android_installs: 8, signups: 9 }]
      : [{ staff_id: AINA, opens: 142, by_source: { instagram: 87, qr: 40, whatsapp: 15 }, by_device: { ios: 91, android: 51 }, iphone_installs: 15, android_installs: 8, signups: 9 }, { staff_id: MEI, opens: 0, by_source: {}, by_device: {}, iphone_installs: 0, android_installs: 0, signups: 0 }],
    staff_notice_seen: null,
    // W-416 (staff-areas.png)
    staff_finish_places: [
      { id: id(4500), name: 'Kopi Lane Cafe', address: '12 Jalan Telawi, Bangsar, 59100 Kuala Lumpur', cover_image_url: null, missing: ['photo'], km: 0.6, near: 'the office', sent: false },
      { id: id(4501), name: 'Rumah Teh Ampang', address: '3 Jalan Ampang, Ampang, 68000 Ampang', cover_image_url: PIC, missing: ['hours'], km: 0.8, near: 'the office', sent: false },
      { id: id(4502), name: 'Galeri Seni Kecil', address: '8 Lorong Kurau, Bangsar, 59100 Kuala Lumpur', cover_image_url: PIC, missing: ['description'], km: 1.1, near: 'the office', sent: false },
      { id: id(4503), name: 'Taman Tasik Titiwangsa', address: 'Jalan Kuantan, Titiwangsa, 53200 Kuala Lumpur', cover_image_url: PIC, missing: ['description'], km: 0.4, near: 'Christmas Lights at Pavilion', sent: true }],
    staff_my_event_photos: [
      { id: id(4600), task_title: 'Shot list', event_name: 'Christmas Carols at Pavilion', event_start: iso(NOW - 1 * D), kind: 'photo', name: 'a.jpg', storage_path: id(1901) + '/a.jpg', review: 'used', created_at: iso(NOW - D) },
      { id: id(4601), task_title: 'Shot list', event_name: 'Christmas Carols at Pavilion', event_start: iso(NOW - 1 * D), kind: 'photo', name: 'b.jpg', storage_path: id(1901) + '/b.jpg', review: null, created_at: iso(NOW - D) },
      { id: id(4602), task_title: 'Shot list', event_name: 'Christmas Carols at Pavilion', event_start: iso(NOW - 1 * D), kind: 'photo', name: 'c.jpg', storage_path: id(1901) + '/c.jpg', review: 'not_used', created_at: iso(NOW - D) },
      { id: id(4603), task_title: 'Reel', event_name: 'ZERO Immersive Percussion', event_start: iso(NOW - 2 * D), kind: 'photo', name: 'd.jpg', storage_path: id(1905) + '/d.jpg', review: null, created_at: iso(NOW - 2 * D) },
      { id: id(4604), task_title: 'Reel', event_name: 'ZERO Immersive Percussion', event_start: iso(NOW - 2 * D), kind: 'photo', name: 'e.jpg', storage_path: id(1905) + '/e.jpg', review: null, created_at: iso(NOW - 2 * D) }],
    staff_event_claims: [
      { event_id: id(4700), event_name: 'Business owners night', start_time: iso(NOW + 30 * D), organiser: 'Emspaced', claim_name: 'Hana', claim_role: 'Organiser', claim_status: 'approved', claimed_at: iso(NOW - D) },
      { event_id: id(4701), event_name: 'Kopi and kaya morning market', start_time: iso(NOW + 2 * D), organiser: 'Kopi Lane Cafe', claim_name: 'Wei', claim_role: 'Owner', claim_status: 'waiting', claimed_at: iso(NOW - H) },
      { event_id: id(4702), event_name: 'Open studio weekend', start_time: iso(NOW + 9 * D), organiser: 'Sentul Arts Collective', claim_name: null, claim_role: null, claim_status: null, claimed_at: null }],
    staff_orders: [
      { session_ref: 'a1b2c3', business: 'Emspaced', items: [{ key: 'partner_plan_3_months', qty: 1 }], amount_total: 27000, currency: 'myr', step: 'delivered', created_at: iso(NOW - 3 * D), test: false },
      { session_ref: 'd4e5f6', business: 'Kopi Lane Cafe', items: [{ key: 'content_kit', qty: 1 }], amount_total: 18000, currency: 'myr', step: 'awaiting_payment', created_at: iso(NOW - D), test: false },
      { session_ref: 'g7h8i9', business: 'Sentul Arts Collective', items: [{ key: 'featured_event', qty: 1 }], amount_total: 9000, currency: 'myr', step: 'refunded', created_at: iso(NOW - 5 * D), test: false }],
    staff_place_fix_submit: id(4800),
    // W-415 (2): the frame's board (the staff fixture is Mei Ling's view)
    staff_link_leaderboard: [['Aina', 42, 118], ['Hafiz', 35, 96], ['Mei Ling', 28, 71, true], ['Daniel', 17, 40], ['Priya', 6, 6], ['Farah', 0, 0]].map(function (r, i) {
      return { rank: i + 1, first_name: r[0], me: !!r[3], opens_week: r[1], opens_all: r[2], signups_week: 0, signups_all: 0, installs_week: 0, installs_all: 0 }; }),
    explore_entry_scores: [{ judge_id: id(3090), judge: 'Lina', photos: 9, captions: 10, note: null }, { judge_id: id(3091), judge: 'Arif', photos: 9, captions: 9, note: null }],
    explore_score: null, explore_set_status: null,
    panel_hidden_place: T.landmarks[3],
    panel_finish_hidden_place: { id: id(4) },
    panel_waiting_reads: [],
    panel_home_inbox: { feedback: [{ id: id(990), at: iso(NOW - 3 * H), kind: 'idea', message: 'Fixture feedback: the map is great.', email: null, username: 'fixture-creator', is_test: false, screen: 'Home', city: 'Kuala Lumpur', app_version: '3.2.9', ios_version: '27.2', device: 'iPhone', status: 'new', about: null }], requests: [], seen: [] },   // P-010
    panel_home_seen: { ok: true }, panel_feedback_set: true, panel_feedback_hide: true, panel_post_remove: { ok: true },
    panel_place_matches: [],
    check_place_decisions: [],
    admin_place_use_counts: [{ landmark_id: id(1), uses: 12 }, { landmark_id: id(2), uses: 3 }],
    admin_event_tickets: [{ id: id(1100), event_id: id(501), event_name: 'Fixture event 1', status: 'pending', pay_ref: 'FIX-0001', buyer_name: 'Fixture Buyer', buyer_email: 'buyer@example.test', amount_due: 25, paid_via: null, seat_no: 'A1', created_at: iso(NOW - H) }],
  };
  // W-413: ?w413=1 adds a tester's report and post (TEST only), a real one of each, a report on a person, a parked
  // place check (never shown) and two uncredited listings, one gathered from Ticketmaster (no credit asked).
  if (/[?&]w413=1/.test(Q)) {
    T.profiles.push({ id: id(4001), username: 'suna_qa1', is_tester: true }, { id: id(4002), username: 'fixture-person', is_tester: false });
    T.reports = [
      { id: id(4100), created_at: iso(NOW - 3 * H), landmark_id: id(1), issue_type: 'wrong_hours', landmark_name: 'QA reported place', status: 'pending', user_id: id(4001) },
      { id: id(4101), created_at: iso(NOW - 3 * H), landmark_id: id(2), issue_type: /[?&]hlrep=1/.test(location.search) ? 'halal_label' : 'closed', landmark_name: 'Real reported place', status: 'pending', user_id: id(4002) },
      { id: id(4102), created_at: iso(NOW - 2 * H), landmark_id: null, issue_type: 'harassment', landmark_name: 'user:someone', status: 'pending', user_id: id(4002) }];
    T.flagged_places.push({ id: id(4200), place_id: id(2), status: 'parked', flag_reasons: ['closed'], suspected_problem: 'Parked fixture check', created_at: iso(NOW - 2 * H) });
    T.world_events.push(event(20, { status: 'pending', name: 'Ticketmaster fixture show', image_url: PIC, image_credit: null, gathered_by: 'ticketmaster', price_type: 'paid' }),
      event(21, { status: 'pending', name: 'Uncredited fixture show', image_url: PIC, image_credit: null, gathered_by: 'ops', price_type: 'paid' }));
    T.flagged_places.push({ id: id(4201), place_id: id(2), status: 'pending', flag_reasons: ['pin_mismatch'], suspected_problem: 'pin_mismatch', created_at: iso(NOW - 26 * H),
      original_latitude: 3.1500, original_longitude: 101.7000, suggested_latitude: 3.1500, suggested_longitude: 101.7126 });
    // W-417: a check at the same point (no map, the reason in words), raw suspected_problem text, and a gone saved place (never shows).
    T.flagged_places.push({ id: id(4202), place_id: id(3), source_table: 'landmarks', status: 'pending', flag_reasons: ['unresolved_location'], suspected_problem: 'Couldn\'t resolve "Fixture place 3" \u2014 verify name / address / location by hand', created_at: iso(NOW - 25 * H),
      original_latitude: 3.1500, original_longitude: 101.7000, suggested_latitude: 3.1500, suggested_longitude: 101.7000 },
      { id: id(4204), place_id: id(5), source_table: 'landmarks', status: 'pending', flag_reasons: ['geocode_mismatch'], created_at: iso(NOW - 23 * H) },
      { id: id(4203), place_id: id(4999), source_table: 'user_places', status: 'pending', flag_reasons: ['unresolved_location'], suspected_problem: 'Couldn\'t resolve "Mus\u00e9e de la Photographie" \u2014 verify', created_at: iso(NOW - 24 * H) });
    T.community_posts = [{ id: id(4301), photo_url: PIC, caption: 'Best satay on the street after 10 PM. Go hungry.', username: 'lina.eats' }];
    RPC.panel_post_reporters = [{ username: 'harith.k', reason: 'spam', at: iso(NOW - 4 * H) }];
    RPC.panel_decide_report = 1;
    RPC.panel_waiting_reads = [{ kind: 'post', id: id(4300), at: iso(NOW - 4 * H), title: 'QA reported post', detail: 'spam', ref_id: id(4001), reports: 1, test: true },
      { kind: 'post', id: id(4301), at: iso(NOW - 4 * H), title: 'Real reported post', detail: 'spam', ref_id: id(4002), reports: 2, test: false }];
  }
  // P-001 (Dex 20 Dec): ?p001=1 is the live Home as Brian saw it: a multi-day listing with everything but a photo, one missing a
  // price too, a reported person from a real user and one from a tester, a QA event, a QA staff row, QA venues and a tester
  // member, Leads with one organisation twice and a no-name row, Penny's payroll row in 'months', inbox rows with raw names.
  // P-012 Leads: the approved picture's businesses (claude/design/panel-home-2312/panel-leads.jpg), and a small stand-in for its five calls.
  var HANA = id(7001), ZUL = id(7002), ME12 = id(7000);
  var lead12 = function (n, name, kinds, people, status, ago, contact, next, o) { return Object.assign({ id: id(7100 + n), name: name, city: 'Kuala Lumpur', with: null, status: status, kinds: kinds, from: kinds[kinds.length - 1] || 'met', plan: null, notes: null, same: [], links: kinds.map(function (k) { return k + '-h' + n; }), last_contact_at: null,
    people: people.map(function (p) { return { id: null, src: 'e:' + (p[2] || p[0].toLowerCase() + '@' + name.toLowerCase().split(' ').slice(0, 2).join('') + '.example'), name: p[0] || null, role: p[1] || null, email: p[2] === undefined ? p[0].toLowerCase() + '@' + name.toLowerCase().split(' ').slice(0, 2).join('') + '.example' : p[2] || null, phone: p[3] === undefined ? '+60 12 555 01' + (10 + n) : p[3] || null }; }),
    first_at: iso(NOW - ago * H), at: iso(NOW - ago * H), contact: contact, next: next, history: kinds.map(function (k, i) { return { kind: k, id: 'h' + n, at: iso(NOW - (ago + i * 24) * H), by: 'Hana', said: k === 'staff_lead' ? 'Wants the prices.' : null }; }) }, o || {}); };
  var LEADS = [
    lead12(1, 'Kopi Kaki Collective', ['business_chat', 'event_submission', 'order', 'staff_lead'], [['Mei', 'Owner'], ['Daniel', '', undefined, '']], 'new', 48, { k: 'none', d: 2 }, { k: 'reply', to: 'business_chat' }, { from: 'business_chat', plan: null, same: [{ id: id(7109), name: 'Kopi Kaki', city: 'Kuala Lumpur' }], history: [
      { kind: 'business_chat', id: 'c1', at: iso(NOW - 48 * H), said: [{ role: 'visitor', text: 'Do you have a partner plan?' }, { role: 'suna', text: 'Yes. Here is what it includes.' }] }, { kind: 'event_submission', id: 's1', at: iso(NOW - 72 * H), ev_id: id(502), ev_name: 'Saturday Market', ev_status: 'approved' },
      { kind: 'order', id: 'o1', at: iso(NOW - 96 * H), amount: 26500, currency: 'myr', step: 'closed', items: [{ key: 'content_kit' }] }, { kind: 'staff_lead', id: 'l1', at: iso(NOW - 130 * H), by: 'Hana Aziz', said: null }] }),
    lead12(2, 'Lantern Studio', ['event_submission'], [['Daniel']], 'new', 30, { k: 'none', d: 1 }, { k: 'event', id: id(503), name: 'Paper lanterns' }, { with: HANA, city: 'Singapore' }),
    lead12(3, 'Rumah Batik Studio', ['staff_lead'], [['Nadia']], 'following_up', 200, { k: 'quiet', d: 5, late: true }, { k: 'follow' }, { with: HANA, last_contact_at: iso(NOW - 120 * H) }),
    lead12(4, 'Riverside Jazz Nights', ['contact_form'], [['Sam']], 'following_up', 3, { k: 'replied' }, { k: 'reply', to: 'contact_form' }, { with: ZUL, city: 'Melbourne', last_contact_at: iso(NOW - 60 * H) }),
    lead12(5, 'Sentul Arts Collective', ['order', 'organiser'], [['Aina']], 'paying', 100, { k: 'ok' }, { k: 'order', id: 'cs_fixture', step: 'details_in', due: addDay(TODAY, 2) }, { with: ZUL }),
    lead12(6, 'Pop-up Pasar', ['event_claim'], [['Hafiz']], 'not_now', 400, { k: 'closed' }, null, { with: HANA }),
    lead12(7, 'Batu Caves Night Market', ['organiser'], [], 'new', 168, { k: 'none', d: 7 }, { k: 'find' }),
    lead12(8, 'Imran', [], [['Imran', '', '']], 'new', 20, { k: 'none', d: 0 }, { k: 'hello' }, { from: 'met', city: null, history: [] }),
    lead12(9, 'Kopi Kaki', ['earn_venue'], [['Lina']], 'new', 500, { k: 'none', d: 20 }, { k: 'reply', to: 'earn_venue' })];
  // P-014: the kinds in one list, with state; the same rules as claude/sql/panel-2312-campaigns.sql.
  var CAMPS = null, CNAME = {}, CGONE = {}; function campAll() {
    CAMPS = CAMPS || [{ id: id(4761), title: 'Scan a venue. Earn RM1.', key_line: 'Three venues near you are live now', button_text: 'See how it works', link: 'https://unaryx.com/earn', photo_url: null, starts_at: at(addDay(TODAY, -22), '00:00'), ends_at: at(addDay(TODAY, 39), '23:59'), active: true },
      { id: id(4762), title: 'Founders Night', key_line: null, button_text: 'See the night', link: 'https://unaryx.com/events', photo_url: null, starts_at: null, ends_at: null, active: false }];
    var n = Date.now(), T4 = function (x) { return x ? Date.parse(x) : null; }, st = function (a, b) { return b && b <= n ? 'ended' : a && a > n ? 'coming' : 'live'; };
    return CAMPS.map(function (r) { return ['banner', r, r.title, r.starts_at, r.ends_at, T4(r.ends_at) && T4(r.ends_at) <= n ? 'ended' : !r.active ? 'draft' : st(T4(r.starts_at), T4(r.ends_at))]; })
      .concat((T.earn_campaigns || []).map(function (r) { return ['earn', r, r.name, r.starts_at, r.ends_at, r.status === 'scheduled' ? st(T4(r.starts_at), T4(r.ends_at)) : r.status]; }))
      .concat((T.quests || []).filter(function (r) { return r.kind === 'competition'; }).map(function (r) { return ['explore', r, r.town_name, r.release_at, r.ends_at, r.published === false ? 'draft' : st(T4(r.release_at), T4(r.ends_at))]; }))
      .map(function (x) { return { kind: x[0], r: x[1], title: x[2], starts: x[3], ends: x[4], status: CGONE[x[1].id] ? 'deleted' : x[5], was: x[5] }; }); }
  var SE = { cities: {}, info: {}, times: {} };   // P-015: venue contacts, live times and campaign cities
  function earnRpc(fn, b) {
    (window.__se = window.__se || []).push([fn, b]); if (window.__seFail) return { message: window.__seFail };
    var p = b.p || {}, V = T.earn_venues || (T.earn_venues = []), week = function (a, z, d) { return d.map(function (x) { return { dow: x, starts: a, ends: z }; }); };
    if (!SE.on) { SE.on = 1; if (/[?&]noplace=1/.test(location.search)) V.forEach(function (x) { if (x.id === id(2309)) { x.landmark_id = null; SE.info[x.id] = { opened: true }; } }); SE.cities[id(2330)] = 'Kuala Lumpur'; SE.times[id(2304)] = week('15:00', '18:00', [1, 2, 3, 4, 5]).concat([{ dow: 5, starts: '21:00', ends: '23:00' }]); SE.times[id(2308)] = week('14:00', '17:00', [1, 2, 3, 4, 5, 6, 7]); SE.times[id(2309)] = week('10:00', '13:00', [6, 7]); SE.info[id(2304)] = { contact: 'Mei', phone: '+60123456789', opened: true, tell: true }; }
    var v = V.find(function (x) { return x.id === b.p_id; }), I = function (x) { return SE.info[x] = SE.info[x] || {}; };
    if (fn === 'panel_earn_data') return { cities: SE.cities, wallets: (function () { var w = {}; w[id(2311)] = 750; w[id(2307)] = 1200; return w; })(), venues: V.map(function (x) { var f = I(x.id), l = (T.landmarks || []).find(function (q) { return q.id === x.landmark_id; }) || {}; return Object.assign({}, x, { address: l.address || null, contact: f.contact || null, phone: f.phone || null, tell: f.tell !== false, gone: !!f.gone, opened: !!f.opened || !!x.active, test: /^\[QA\]/.test(x.name), scans: x.id === id(2304) ? 4 : 0, times: SE.times[x.id] || [] }); }) };
    if (/^panel_venue_pin/.test(fn)) { if (!v) return null; if (window.__pinFail) return { message: 'x' }; if (fn === 'panel_venue_pin_set') { v.lat = b.p_lat; v.lng = b.p_lng; }   // P-036: one is 38 m away, one 1.2 km, one has no place
      var pp = { 2304: { name: 'Kopi Kaki Collective', lat: 3.12978, lng: 101.66974 }, 2308: { name: 'Tong Shin Hawker', lat: 3.1337, lng: 101.7011 } }[[2304, 2308].filter(function (n) { return id(n) === v.id; })[0]]; return { id: v.id, lat: v.lat, lng: v.lng, limit: 200, place: pp ? Object.assign({ id: v.landmark_id }, pp) : null, metres: null }; }
    if (fn === 'panel_venue_scans') return b.p_venue === id(2304) ? [[2311, 1, 100], [2313, 0, 50], [2307, 0, 50], [2311, 0, null]].map(function (x, i) { return { id: id(2370 + i), user_id: id(x[0]), is_first: !!x[1], scanned_at: iso(NOW - (i + 1) * 5 * H), amount_sen: x[2] }; }) : [];
    if (fn === 'panel_earn_save') { var q = Object.assign({}, p); delete q.settings; delete q.city; var r = campRpc('panel_campaign_save', { p_kind: 'earn', p_id: b.p_id, p: q }); if (r && r.message) return r; if ('city' in p) SE.cities[r] = p.city; Object.assign(RPC.earn_settings, p.settings || {}); if (p.settings && p.settings.pilot_cap_sen) RPC.earn_pilot_report.cap_sen = p.settings.pilot_cap_sen; return r; }
    if (fn === 'panel_venue_delete') { if (b.p_on) { I(b.p_id).was = v.active; v.active = false; } else v.active = I(b.p_id).was; I(b.p_id).gone = b.p_on; return true; }
    if (fn === 'panel_venue_save' && p.active && p.landmark_id === id(4791)) return { message: 'not_live' };
    if (fn === 'panel_venue_save') { if ((p.active === undefined ? v && v.active : p.active) && !p.landmark_id && !(v && (v.landmark_id || /^\[QA\]/.test(v.name)))) return { message: 'no_place' }; if (!v) { v = { id: id(2390 + V.length), code: 'newvenue2026', active: false, first_sen: null, bonus_sen: null, campaign_id: null, opens_at: null, closes_at: null }; V.push(v); }
      if (p.landmark_id && p.landmark_id !== v.landmark_id) { var l2 = (T.landmarks || []).find(function (q) { return q.id === p.landmark_id; }); v.landmark_id = p.landmark_id; if (!/^\[QA\]/.test(v.name || '')) { if (l2) v.name = l2.name; v.area = null; } } ['opens_at', 'closes_at', 'active'].forEach(function (k) { if (k in p) v[k] = p[k]; }); if (p.campaign_id && !v.campaign_id) v.campaign_id = p.campaign_id; if (p.campaign_amounts) { v.first_sen = null; v.bonus_sen = null; }
      if (v.active) I(v.id).opened = true; ['contact', 'phone', 'tell'].forEach(function (k) { if (k in p) I(v.id)[k] = p[k]; }); if (p.times) SE.times[v.id] = p.times; return v.id; }
    return null; }
  // P-008: organisers' changes: one waits (tickets sold), one is live, one was changed again, one is undone, one turned down.
  var oe8 = function (n, o) { return Object.assign({ id: id(7300 + n), event_id: id(501), event: 'Fixture event 1', event_status: 'approved', organiser: 'Kopi Kaki Collective', by: 'events@example.test', at: iso(NOW - n * 5 * H), status: 'applied', decided_at: null, note: null, fields: {}, before: {}, photos: 0, keep: [], can_undo: true, sold: 0 }, o); };
  var OE = [oe8(1, { event: 'Jazz on the Rooftop', status: 'pending', sold: 9, can_undo: false, keep: null, fields: { start_time: '2027-01-09T12:00:00Z', end_time: '2027-01-09T15:30:00Z', venue: 'The Row', latitude: 3.16, longitude: 101.7 }, before: { start_time: '2027-01-08T12:00:00Z', end_time: '2027-01-08T15:00:00Z', venue: 'Rooftop, KLCC', latitude: 3.15, longitude: 101.71 } }),
    oe8(2, { event: 'Saturday Market', fields: { name: 'Saturday Night Market', description: 'Forty stalls, live music and coffee until late.', start_time: '2027-01-16T10:00:00Z', gallery: [] }, before: { name: 'Saturday Market', description: 'Forty stalls and coffee.', start_time: '2027-01-16T02:00:00Z', gallery: null }, photos: 2, sold: 1 }),
    oe8(3, { event: 'Batik for Beginners', fields: { name: 'Batik for All', source_url: 'https://example.test/batik' }, before: { name: 'Batik', source_url: null }, keep: [{ part: 'name', why: 'later' }] }),
    oe8(4, { event: 'Night Pasar', fields: { start_time: '2027-01-20T10:00:00Z' }, before: { start_time: '2026-12-20T10:00:00Z' }, keep: [{ part: 'when', why: 'passed' }], can_undo: false }),
    oe8(5, { event: 'Sentul Book Swap', status: 'undone', fields: { venue: 'Sentul Depot', latitude: 3.18 }, before: { venue: 'Sentul Depot', latitude: 3.17 } }),
    oe8(6, { event: 'Kite Morning', status: 'turned_down', note: 'The new place is closed that day', fields: { venue: 'Titiwangsa' }, before: { venue: 'Metropolitan Park' } })];
  var idc = (/[?&]idc=([a-z]+)/.exec(location.search) || [])[1];   // P-054: the automatic ID check. ok, red, not, blur, none
  if (idc) {
    var IDC = { ok: {}, red: { screen_or_copy: true, name_match: false }, pass: { doc_type: 'passport' }, not: { is_id: false, readable: false, name_match: false, last4_match: false, dob_match: false }, blur: { readable: false, name_match: false, last4_match: false, dob_match: false } }[idc];
    IDC = IDC ? Object.assign({ is_id: true, doc_type: 'mykad', readable: true, screen_or_copy: false, name_match: true, last4_match: true, dob_match: true }, IDC) : null;
    RPC.earn_ic_queue = RPC.earn_ic_queue.map(function (m) { return Object.assign({}, m, { id_check: IDC }); });
    if (idc === 'pass') RPC.earn_members_docs = RPC.earn_members_docs.concat([{ user_id: id(2301), doc_type: 'passport', nationality: 'SG', bank_country: 'MY', bank_swift: null }]);
    RPC.earn_member_detail = Object.assign({}, RPC.earn_member_detail, { user_id: id(2301), full_name: 'NADIA BINTI ISMAIL', status: 'checking', ic_masked: '•••••••• 4412', dob: '2001-03-04', age: 25, ic_photo_path: id(2301) + '/ic.jpg', payout_method: 'tng', paid_to: 'Touch ’n Go •••• 1234', reviewed_at: null, earnings: [], scans: [], id_check: IDC });
  }
  if (/[?&]oehours=1/.test(location.search)) OE.unshift(oe8(11, { event: 'Riverside Night Market', status: 'pending', sold: 3, can_undo: false, keep: null, fields: { start_time: '2027-01-29T10:00:00Z', end_time: '2027-01-30T17:00:00Z', daily_start_time: null, daily_end_time: null, day_hours: [{ date: '2027-01-29', start: '18:00', end: '22:00' }, { date: '2027-01-30', start: '11:00', end: '01:00' }], hours_text: 'Fri 29 Jan 6–10pm, Sat 30 Jan 11am–1am' }, before: { start_time: '2027-01-22T10:00:00Z', end_time: '2027-01-24T14:00:00Z', daily_start_time: '18:00:00', daily_end_time: '22:00:00', day_hours: null, hours_text: 'Fri 22 to Sun 24 Jan, 6pm to 10pm daily. RM100 to RM500' } }),
    oe8(12, { event: 'Lantern Walk', status: 'pending', sold: 1, can_undo: false, keep: null, fields: { start_time: '2027-02-05T10:00:00Z', day_hours: null, hours_text: null }, before: { start_time: '2027-01-29T10:00:00Z', day_hours: [{ date: '2027-01-29', start: '18:00', end: '22:00' }, { date: '2027-01-30', start: '17:00', end: '23:59', late: true }], hours_text: null } }));
  var PZ = null;   // P-016 Places: the server part is the Mac session's; this is what it should answer
  var DRAWN = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 64 64"><path d="M8 56h48v4H8zM12 30h40v24h-6V42a6 6 0 0 0-12 0v12h-4V42a6 6 0 0 0-12 0v12h-6zM10 28 32 8l22 20z"/></svg>'), STAMPS = {}; STAMPS[id(2502)] = DRAWN;   // P-018
  /* ?ord=1: four delivered orders, two of them new, and one closed that cost nothing */
  var OR4 = [['cs_live_read1', 'sponsored_post', 'Kopi Bukit Sdn. Bhd.', 10, 0, 15000], ['cs_live_read2', 'content_kit', 'Seni Studio', 13, 1, 26500], ['cs_live_read3', 'sponsored_reel', 'Roti House Enterprise', 19, 9, 30000], ['cs_live_read4', 'sponsored_post', 'Laksa Lab', 26, 17, 15000]], ORR = { cs_live_read3: 1, cs_live_read4: 1 };
  function ORD4() { return OR4.map(function (r) { return { session_id: r[0], email: 'buyer@example.test', business: r[2], country: 'MY', currency: 'myr', amount_total: r[5], livemode: true, step: 'delivered', created_at: iso(NOW - r[3] * D), items: [{ key: r[1], qty: 1 }], checklist: [], staff_note: '' }; }).concat([{ session_id: 'cs_live_free1', email: 'buyer@example.test', business: 'Free Order Trading', country: 'MY', currency: 'myr', amount_total: 0, livemode: true, step: 'closed', created_at: iso(NOW - 7 * D), items: [{ key: 'content_kit', qty: 1 }], checklist: [], staff_note: '' }]); }
  var HL = [{ id: id(4831), place_id: id(2502), place: 'Kedai Kopi Aina', kind: 'halal', issuer: 'JAKIM', number: '1-234-05/2025', ends_on: '2027-12-31', sent_at: iso(NOW - 90 * 60000), file_type: 'image', renews: false, cert_name: 'Kedai Kopi Aina Sdn Bhd', cert_address: '12 Jalan Telawi, Bangsar', place_address: '12 Jalan Telawi, Bangsar', sent_by: 'Kedai Kopi Aina', manages: !/[?&]hlno=1/.test(location.search), hold: /[?&]hlhold=1/.test(location.search) ? { why: 'The directory is down', at: iso(NOW - 40 * 60000) } : null }];
  if (/[?&]lab=1/.test(location.search)) HL = [{ id: id(4852), place_id: id(2502), event_id: null, place: 'Central Market', kind: 'dairy_free', ends_on: null, sent_at: iso(NOW - 3 * H), file_type: 'image', again: !/[?&]first=1/.test(location.search), manages: true, sent_by: 'Central Market' }];
  var LBS = { on: [{ id: id(4851), kind: 'vegan', ends_on: null, hidden: false, again: false }, { id: id(4852), kind: 'dairy_free', ends_on: null, hidden: true, again: true }, { id: id(4853), kind: 'organic', ends_on: '2027-06-30', hidden: false, again: false }], log: [{ at: iso(NOW - 3 * H), kind: 'dairy_free', by: 'system', who: null, did: 'check again', why: 'The menu changed' }, { at: iso(NOW - 9 * D), kind: 'vegan', by: 'staff', who: 'brian', did: 'approved', why: null }] };   // P-056, ?lab=1: on Central Market and on event 502
  var HLB = { st: (/[?&]hlab=(\w+)/.exec(location.search) || [])[1] || '', log: [] }; if (HLB.st) HLB.log = HLB.st === 'none' ? [] : [{ at: iso(NOW - 20 * D), by: 'staff', who: 'brian', did: 'approved', why: 'Found, current, same address' }]; if (HLB.st === 'hidden') HLB.log.unshift({ at: iso(NOW - D), by: 'system', who: null, did: 'hide', why: 'The address changed' });   // ?hlab=on, ends, hidden or none, on Central Market   // P-053, ?halal=1 or pdf
  if (/[?&]halal=7/.test(location.search)) HL = ['halal', 'vegan', 'vegetarian', 'dairy_free', 'gluten_free', 'organic', 'gmo_free'].map(function (k, i) { var m = /^(vegan|vegetarian|dairy_free)$/.test(k); return { id: id(4831 + i), place_id: i === 6 ? null : id(2502), event_id: i === 6 ? id(3001) : null, place: i === 6 ? 'Coffee Fair' : 'Kedai Kopi Aina', kind: k, issuer: i ? null : 'JAKIM', number: i ? null : '1-234-05/2025', ends_on: m ? null : '2027-12-31', sent_at: iso(NOW - 90 * 60000), file_type: 'image', renews: false }; });   // the seven
  var HC = [{ id: id(4821), landmark_id: id(2502), place: 'Central Market', address: 'Jalan Hang Kasturi, Kuala Lumpur', name: 'Mei Tan', email: 'mei@example.test', role: 'owner', method: 'licence', proof_path: 'c1/licence.jpg', proof_mime: 'image/jpeg', status: 'human_check', email_confirmed: false, checks: { human_check: {} }, created_at: iso(NOW - 40 * 60000) }];   // W-584, ?robot=1
  var r590 = (/[?&]su=(on|new|wait|again|theirs|other)/.exec(location.search) || [])[1] || '';   // W-590
  function suRow(r) { return !r590 ? {} : { 'for': /[?&]su=new/.test(location.search) ? null : id(2502), person: 'Mei Tan', role: 'owner', owner: /[?&]su=new/.test(location.search) ? null : r590 === 'theirs' || r590 === 'other' ? r590 : 'none', proof_path: r590 !== 'wait' && r590 !== 'again' ? 'requests/' + r.id + '/a.jpg' : null, proof_mime: 'image/jpeg', proof_at: iso(NOW - H), unreadable_at: r590 === 'again' ? iso(NOW - H) : null }; }
  function placesRpc(fn, b) {
    (window.__pz = window.__pz || []).push([fn, b]); if (window.__pzFail) return { message: 'x' };
    var wk = function (a, z, d) { return d.map(function (x) { return { open: { day: x, hour: a, minute: 0 }, close: { day: z <= a ? (x + 1) % 7 : x, hour: z, minute: 0 } }; }); }, wd = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], all = [1, 2, 3, 4, 5, 6, 0];
    var hrs = function (a, z, d) { return { periods: wk(a, z, d), weekdayDescriptions: wd.map(function (n, i) { return n + ': ' + (d.indexOf((i + 1) % 7) < 0 ? 'Closed' : 'x'); }) }; };
    if (!PZ) { var mk = function (n, name, kind, area, o) { return Object.assign({ id: id(2500 + n), name: name, category: kind, kind: kind, area: area, city_id: CITY.id, address: 'Jalan Hang Kasturi, Kuala Lumpur', about: 'Covered street market beside Central Market', hidden: false, photo: PIC, photos: [PIC, PIC + '#2'], hours: hrs(10, 22, all), changes: [], lat: 3.1457, lng: 101.6953, hours_ref: 'https://centralmarket.example.test/visit', credit: { source: 'commons', ref: 'commons:Central Market KL.jpg · CC BY-SA 4.0', name: 'Mei Tan' }, tips: [{ kind: 'order', body: 'The nasi lemak stall by the back door opens first.' }, { kind: 'time', body: 'Come before 11 AM for a table.' }] }, o || {}); };
      PZ = { p: [mk(1, 'Kasturi Walk', 'Market & Bazaar', 'Chinatown', { photos: [PIC, PIC + '#2', PIC + '#3', PIC + '#4'], changes: [{ id: 91, at: iso(NOW - 3 * H), field: 'hours', by: 'auto', can_undo: true }, { id: 92, at: iso(NOW - 4 * D), field: 'photos', by: 'auto', n: 2, can_undo: true }, { id: 93, at: iso(NOW - 21 * D), field: 'merge', by: 'auto', can_undo: true }, { id: 94, at: iso(NOW - 30 * D), field: 'address', by: 'admin', can_undo: false }] }), mk(2, 'Central Market', 'Market & Bazaar', 'Chinatown'), mk(3, 'Kasturi Kopitiam', 'Cafe & Workspace', 'Chinatown', { hidden: true, photo: null, photos: [] }),
        mk(4, 'Lorong Kopi Stall', 'Culinary Spot', 'Chinatown', { id: /[?&]pznp=1/.test(location.search) ? id(6111) : id(2504), hours: hrs(18, 2, [5, 6]) }), mk(5, 'Muzium Telekom', 'Museum', 'Kuala Lumpur', { hours: null }), mk(6, 'Taman Tasik Bangsar', 'Nature & Parks', 'Bangsar', { hours: { periods: [{ open: { day: 0, hour: 0, minute: 0 } }] } }), mk(7, 'Kopi Lorong', 'Cafe & Workspace', 'Kuala Lumpur', { hidden: true, can_back: false, photo: null, photos: [], pend: true }), mk(8, 'Rumah Teh', 'Cafe & Workspace', 'Kuala Lumpur', { hidden: true, can_back: false, pend: true })],
        need: [['added', 4, 'Aina added it', 'Looks like Kasturi Walk'], ['closed', 2, '3 people say it has closed', 'Still in this month’s place data'], ['hours', 5, 'Mei says the hours are wrong', 'Suna found 9 AM to 5 PM'], ['copy', 6, 'Suna is not sure', 'Two places share this spot']].map(function (x) { return { key: x[0] + ':' + x[1], kind: x[0], at: iso(NOW), pid: x[1] === 4 && /[?&]pznp=1/.test(location.search) ? id(6111) : id(2500 + x[1]), why: x[2], found: x[3] }; }).concat(/[?&]fin=1/.test(location.search) ? [{ key: 'setup:' + id(2508), kind: 'setup', at: iso(NOW - 2 * H), pid: id(2508), why: 'Needs a pin', found: 'Everything else is in' }, { key: 'setup:' + id(2507), kind: 'setup', at: iso(NOW - 3 * H), pid: id(2507), why: 'Needs an area', found: 'Everything else is in' }] : []),
        fixed: { copies: 412, hours: 388, photos: 301, pins: 56 }, undone: {} }; }
    if (!PZ.un) PZ.un = /[?&]unop=1/.test(location.search) ? [{ kind: 'request', id: id(4801), name: 'Kopi Corner', address: 'Jalan Telawi 3, Kuala Lumpur', email: 'mei@example.test', landmark_id: null, sent_at: '2026-12-28T01:00:00Z', again: false }, { kind: 'claim', id: id(4802), name: 'Laksa Lab', address: 'Jalan Alor, Kuala Lumpur', email: 'aina@example.test', landmark_id: id(2502), sent_at: '2026-12-27T08:20:00Z', again: true }] : [];   // Email not opened, ?unop=1
    if (fn === 'panel_places_off_phones') return /[?&]poff=1/.test(location.search) && b.p_ids.indexOf(id(2501)) >= 0 ? [id(2501)] : [];
    if (fn === 'panel_certificates') return /[?&](halal=[17]|lab=1)/.test(location.search) ? HL : /[?&]halal=pdf/.test(location.search) ? HL.map(function (c) { return Object.assign({}, c, { file_type: 'pdf' }); }) : [];
    if (fn === 'panel_label_menu') return window.__mnBad ? { message: 'x' } : window.__mnNone || !/[?&]lab=1/.test(location.search) ? { menu: null, print: null } : { print: window.__mnV || 'p1', menu: { items: [{ name: 'Nasi lemak  ayam', line: 'Coconut rice, fried chicken, sambal', section: 'Rice' }], list: [{ name: 'Nasi Lemak Ayam', section: 'Rice', price: 'RM 12' }, { name: 'Nasi goreng kampung', section: 'Rice' }, { name: 'Teh tarik', section: 'Drinks' }, { name: 'Kopi O <b>', section: 'Drinks' }].concat(window.__mnV ? [{ name: 'Teh ais susu', section: 'Drinks' }] : []), pages: [{ path: 'x/1.jpg' }], link: null } };
    if (fn === 'panel_labels') return !/[?&]lab=1/.test(location.search) ? { message: 'no function' } : b.p_landmark_id === id(2502) || b.p_event_id === id(502) ? LBS : { on: [], log: [] };
    if (fn === 'panel_label_off') { if (window.__hlBad) return { message: window.__hlBad }; var lx = LBS.on.find(function (x) { return x.id === b.p_id; }); LBS = { on: LBS.on.filter(function (x) { return x !== lx; }), log: [{ at: iso(NOW), kind: lx.kind, by: 'staff', who: 'brian', did: 'off', why: b.p_why }].concat(LBS.log) }; return true; }
    if (fn === 'panel_certificate_history') return /[?&](halal|hlab)=/.test(location.search) ? { label: b.p_landmark_id !== id(2502) || !HLB.st || /none|gone/.test(HLB.st) ? null : HLB.st === 'hidden' ? 'hidden' : 'on', log: b.p_landmark_id === id(2502) ? HLB.log : [] } : { message: 'no function' };
    if (fn === 'panel_certificate_todo') { var hp = { place_id: id(2502), place: 'Central Market' }; return !HLB.st ? { message: 'no function' } : { ends: HLB.st === 'ends' ? [Object.assign({ ends_on: KLday(NOW + 12 * D), days_left: 12 }, hp)] : [], hidden: HLB.st === 'hidden' ? [Object.assign({ since: iso(NOW - D), why: (HLB.log.find(function (g) { return g.did === 'hide'; }) || {}).why }, hp)] : [], no_certificate: HLB.st === 'none' ? [hp] : [] }; }
    if (fn === 'place_marks') return b.p_landmark_id === id(2502) && /^(on|ends)$/.test(HLB.st) ? [{ kind: 'halal', checked_on: KLday(NOW - 20 * D), ends_on: HLB.st === 'ends' ? KLday(NOW + 12 * D) : '2027-12-31' }] : [];
    if (fn === 'panel_certificate_label') { if (window.__hlBad) return { message: window.__hlBad }; HLB.st = { hide: 'hidden', show: 'on', checked: 'on', off: 'gone' }[b.p_do]; HLB.log.unshift({ at: iso(NOW), by: 'staff', who: 'brian', did: b.p_do, why: b.p_why || b.p_directory }); return { ok: true }; }
    if (fn === 'panel_certificate_do' && b.p_do === 'hold' && !window.__hlBad) { HL = HL.map(function (c) { return c.id === b.p_id ? Object.assign({}, c, { hold: { why: b.p_reason, at: iso(NOW) } }) : c; }); return { ok: true }; }
    if (fn === 'panel_certificate_do' && b.p_do === 'approve' && /[?&]lab=1/.test(location.search) && !window.__mnNone && (b.p_checks || {}).menu !== (window.__mnV || 'p1')) return { message: 'changed' };
    if (fn === 'panel_certificate_do') { if (window.__hlBad) return { message: window.__hlBad }; HL = HL.filter(function (c) { return c.id !== b.p_id; }); return { ok: true }; }
    if (fn === 'panel_unopened') return PZ.un;
    if (fn === 'panel_unopened_delete') { if (window.__unBad) return { message: window.__unBad }; PZ.un = PZ.un.filter(function (r) { return r.id !== b.p_id; }); return true; }
    var get = function (i) { return PZ.p.find(function (x) { return x.id === i; }); }, small = function (x) { return { id: x.id, name: x.name, area: x.area, photo: x.photo, kind: x.kind, hidden: x.hidden, can_back: x.can_back }; }, x = get(b.p_id || b.p_landmark_id), log = function (f, o) { x.changes.unshift(Object.assign({ id: 900 + Math.floor(Math.random() * 1e6), at: iso(NOW), field: f, by: 'admin', can_undo: false }, o || {})); };
    if (/^panel_(biz_places|place_request_more|place_owners|place_owner_set|place_request_link|place_request_unlink|place_links_open|place_request_refuse|place_request_unreadable|place_request_back|place_requests_refused)$/.test(fn)) {   // W-520's Panel parts, ?biz=1
      var on = /[?&]biz=1/.test(location.search); if (!PZ.biz) PZ.biz = { own: {}, gone: {}, req: on ? [{ id: id(2601), name: r590 && !/[?&]su=new/.test(location.search) ? 'Central Market' : 'Warung Kak Ros', address: r590 && !/[?&]su=new/.test(location.search) ? 'Jalan Hang Kasturi, Kuala Lumpur' : 'Lorong Haji Taib 2, Kuala Lumpur', maps_link: null, email: 'ros@example.test', by: 'Warung Kak Ros', at: iso(NOW - 2 * H) }] : [] }; if (on && !PZ.biz.set) { PZ.biz.set = 1; PZ.biz.own[id(2507)] = [{ organiser_id: id(2701), name: 'Kopi Lorong Group', role: 'owner', since: iso(NOW - D), email: 'hello@example.test' }]; PZ.biz.own[id(2501)] = [{ organiser_id: id(2702), name: 'Kasturi Traders', role: 'owner', since: iso(NOW - 9 * D), email: 'team@example.test' }]; }
      if (fn === 'panel_biz_places') return { places: on ? [[2507, 'photo', 'Kopi Lorong Group', 1], [2501, 'live', 'Kasturi Traders', 9], [2503, 'hidden', 'Kopitiam Kasturi', 12]].map(function (r) { var q = PZ.p.find(function (z) { return z.id === id(r[0]); }); return { id: q.id, name: q.name, address: q.address, photo: q.photo, at: iso(NOW - r[3] * D), state: r[1], by: r[2] }; }) : [], requests: PZ.biz.req };
      if (fn === 'panel_place_request_more') return PZ.biz.req.map(function (r) { return Object.assign({ id: r.id, located: true }, /[?&]bizd=1/.test(location.search) ? { located: false, setup: { kind: 'menu', photos: 3, story: true, items: 4 }, photo_path: 'requests/' + r.id + '/a.jpg', details: { category: 'Cafe & Workspace', phone: '+60 3 0000 0000', photo_by: 'Ros', hours: { periods: [1, 2, 3, 4, 5, 6].map(function (d) { return { open: { day: d, hour: 8, minute: 0 }, close: { day: d, hour: 17, minute: 0 } }; }) } } } : {}, /[?&]nopin=1/.test(location.search) ? { located: false } : {}, /[?&]bizp=/.test(location.search) ? { located: true, pin: Object.assign({ lat: 3.1577, lng: 101.7005, source: 'owner' }, /[?&]bizp=far/.test(location.search) ? { far_km: 14 } : /[?&]bizp=wild/.test(location.search) ? { lat: 1.2, lng: 110.3 } : {}) } : {}, /[?&]bizg=1/.test(location.search) ? { google_name: 'Plaza Bukit' } : {}, suRow(r)); });   // P-039
      if (fn === 'panel_place_request_unreadable') { if (window.__unBad) return { message: 'x' }; r590 = 'again'; return true; }
      if (fn === 'panel_place_owners') return PZ.biz.own[b.p_id] || [];
      if (!PZ.biz.no) PZ.biz.no = []; if (fn === 'panel_place_requests_refused') return PZ.biz.no;   // P-034
      if (fn === 'panel_place_request_refuse') { if (window.__pzNoBad) return { message: 'x' }; var n34 = PZ.biz.req.find(function (r) { return r.id === b.p_request; }); PZ.biz.req = PZ.biz.req.filter(function (r) { return r !== n34; }); PZ.biz.no.unshift(Object.assign({}, n34, { sent: n34.at, at: iso(NOW), reason: b.p_reason, admin: 'panel.admin' })); return true; }
      if (fn === 'panel_place_request_back') { var k34 = PZ.biz.no.find(function (r) { return r.id === b.p_request; }); PZ.biz.no = PZ.biz.no.filter(function (r) { return r !== k34; }); PZ.biz.req.unshift(Object.assign({}, k34, { at: k34.sent })); return true; }
      if (fn === 'panel_place_links_open') return PZ.biz.late || (/[?&]late=1/.test(location.search) ? (PZ.biz.late = [{ id: id(2609), place: id(2502), name: 'Central Market', address: 'Jalan Hang Kasturi, Kuala Lumpur', by: 'Pasar Trading', at: iso(NOW - 3 * H) }]) : []);
      if (fn === 'panel_place_request_unlink') { if (window.__pzUnBad) return { message: window.__pzUnBad }; PZ.biz.req = [PZ.biz.was]; PZ.biz.late = []; PZ.biz.own[b.p_id] = []; return true; }
      if (window.__pzOwned) return { message: 'owned' };
      if (fn === 'panel_place_owner_set') { var l27 = PZ.biz.own[b.p_id] || []; if (b.p_on) PZ.biz.own[b.p_id] = l27.concat(PZ.biz.gone[b.p_organiser]); else { PZ.biz.gone[b.p_organiser] = l27.find(function (o) { return o.organiser_id === b.p_organiser; }); PZ.biz.own[b.p_id] = l27.filter(function (o) { return o.organiser_id !== b.p_organiser; }); } return true; }
      var q27 = PZ.biz.req.find(function (r) { return r.id === b.p_request; }); if (!q27) return { message: 'answered' }; PZ.biz.was = q27; PZ.biz.late = [{ id: q27.id, place: b.p_id, name: 'Central Market', address: 'Jalan Hang Kasturi, Kuala Lumpur', by: q27.by, at: iso(NOW) }]; PZ.biz.req = []; PZ.biz.own[b.p_id] = [{ organiser_id: id(2703), name: q27.by, role: 'owner', since: iso(NOW), email: q27.email }]; return true; }
    if (fn === 'panel_places_home') return { need: PZ.need.map(function (r) { return Object.assign({}, r, { place: small(get(r.pid)) }); }), fixed: PZ.fixed, total: 252228 };
    if (fn === 'panel_places_settle') { var r = PZ.need.find(function (n) { return n.key === b.p_key; }); PZ.need = PZ.need.filter(function (n) { return n !== r; }); PZ.last = r; return { ok: true, change: r.kind === 'copy' || r.kind === 'hours' ? 777 : null }; }
    if (fn === 'panel_places_find') { var w = String(b.p_q || '').toLowerCase(); return PZ.p.filter(function (q) { return w ? (q.name + ' ' + q.area).toLowerCase().indexOf(w) >= 0 : q.id === id(2502); }).map(small); }
    if (fn === 'panel_place_get' && x && /[?&]old59=1/.test(location.search)) { var o59 = Object.assign({}, x); ['lat', 'lng', 'hours_ref', 'credit', 'tips'].forEach(function (k) { delete o59[k]; }); return o59; }   // before P-059's SQL
    if (fn === 'panel_place_get' && x && window.__pzImg) { x.photos = window.__pzImg.photos.slice(); x.photo = x.photos[0]; x.point = window.__pzImg.point; window.__pzImg = null; }   // v323's tests: a real image to move
    if (fn === 'panel_place_get') return x && !x.photo ? Object.assign({}, x, { credit: null }) : x || { message: 'not found' };
    var tw = /[?&]twin=(1|far)/.exec(location.search);   // P-064: 'Central Market' stands once already in this city
    if (fn === 'panel_place_matches') { var c64 = get(id(2502)), n64 = String(b.p_name || '').toLowerCase(); return tw && n64 === 'central market' ? [{ id: c64.id, name: c64.name, latitude: tw[1] === 'far' ? c64.lat + 0.02 : c64.lat + 0.0001, longitude: c64.lng, cover_image_url: PIC, is_hidden: false, km: null, same_name: true }] : []; }
    if (fn === 'panel_place_branch') { if (window.__twBad) return { message: 'x' }; if (x) { x.branch = b.p_on; log('branch'); } return true; }
    if (fn === 'merge_landmarks') { if (window.__twBad) return { message: 'x' }; get(b.p_dupe).hidden = true; return { keep: b.p_keep, dupe: b.p_dupe, was_hidden: false, moved: {} }; }
    if (fn === 'unmerge_landmark') { get(b.p_dupe).hidden = b.p_hidden; return { ok: true, hidden: b.p_hidden }; }
    if (fn === 'panel_place_update' && tw && x && !x.branch && x.id !== id(2502) && b.p.name === 'Central Market') return { message: 'name_taken' };
    // P-071, ?diet=1: nothing picked; ?diet=veg: Vegetarian, with no source yet
    if (/^panel_place_diet/.test(fn)) { var dq = /[?&]diet=(1|veg)/.exec(location.search); if (!dq) return { message: 'no function' }; if (window.__dtBad && fn === 'panel_place_diet_set') return { message: 'x' }; PZ.diet = PZ.diet || { diet: dq[1] === 'veg' ? 'vegetarian' : null, food: true, ref: null }; if (fn === 'panel_place_diet_set') PZ.diet = { diet: b.p_diet, food: true, ref: b.p_ref }; return Object.assign({}, PZ.diet); }
    // P-062, ?ins=1: Mid Valley and The Gardens stand near; ?ins=mall: the open place is the mall
    if (/^panel_inside/.test(fn)) { if (!/[?&]ins=/.test(location.search)) return { message: 'no function' }; if (window.__inBad && fn === 'panel_inside_set') return { message: window.__inBad };
      var im = /ins=mall/.test(location.search), IM = [{ id: id(2502), name: 'Central Market', kind: 'Mall', area: 'Chinatown', m: 40 }, { id: id(2505), name: 'Muzium Telekom', kind: 'Museum', area: 'Kuala Lumpur', m: 900 }], IN = PZ.ins = PZ.ins || (im ? { shops: [['Aina Batik', 'Level 1, 12'], ['Kopi Lorong', ''], ['Mei Books', 'G 4']].map(function (s, i) { return { id: id(5601 + i), name: s[0], kind: 'Culinary Spot', unit: s[1] || null, photo: null }; }), near: [['Kasturi Kaya', 20, null], ['Pasar Dim Sum', 60, 'Sunway Pyramid'], ['Lorong Kopi Stall', 110, null]].map(function (s, i) { return { id: id(5611 + i), name: s[0], kind: 'Culinary Spot', m: s[1], in: s[2] }; }) } : {});
      if (fn === 'panel_inside') return im ? { name: null, unit: null, mall: null, places: IN.shops.map(function (s) { return Object.assign({}, s); }), holds: true } : { name: IN.name || null, unit: IN.unit || null, mall: IN.mall || null, places: [], holds: false };
      if (fn === 'panel_inside_find') { var iq = String(b.p_q || '').toLowerCase(); return IM.filter(function (s) { return s.id !== b.p_not && s.name.toLowerCase().indexOf(iq) >= 0; }); }
      if (fn === 'panel_inside_near') { var nq = String(b.p_q || '').toLowerCase(); return IN.near.filter(function (s) { return s.name.toLowerCase().indexOf(nq) >= 0; }); }
      if (im) { if (b.p_mall) { IN.near.filter(function (s) { return b.p_ids.indexOf(s.id) >= 0; }).forEach(function (s) { IN.shops.push({ id: s.id, name: s.name, kind: s.kind, unit: b.p_unit || null }); }); IN.near = IN.near.filter(function (s) { return b.p_ids.indexOf(s.id) < 0; }); if (IN.gone && b.p_ids[0] === IN.gone.id) IN.shops.push(IN.gone); } else { IN.gone = IN.shops.find(function (s) { return s.id === b.p_ids[0]; }); IN.shops = IN.shops.filter(function (s) { return s !== IN.gone; }); } return b.p_ids.length; }
      var ih = IM.find(function (s) { return s.id === b.p_mall; }); IN.name = ih ? ih.name : null; IN.mall = ih ? ih.id : null; IN.unit = ih ? (b.p_unit == null ? IN.unit : b.p_unit) || null : null; return 1; }
    // P-061, ?hub=1: no area yet; ?hub=drawn: one is drawn. window.__hubBad = the server's refusal
    if (/^panel_place_(hub|area|transport)$/.test(fn)) { if (!/[?&]hub=/.test(location.search)) return { message: 'no function' }; if (window.__hubBad && fn !== 'panel_place_hub') return { message: window.__hubBad };
      var HUB1 = PZ.hub = PZ.hub || { area: /hub=drawn/.test(location.search) ? { type: 'Polygon', coordinates: [[[101.6945, 3.1449], [101.6962, 3.1449], [101.6962, 3.1464], [101.6945, 3.1464], [101.6945, 3.1449]]] } : null, word: null };
      if (fn === 'panel_place_area') HUB1.area = JSON.parse(b.p_geojson); if (fn === 'panel_place_transport') HUB1.word = b.p_word || null; return { area: HUB1.area, word: HUB1.word }; }
    if (fn === 'panel_place_update') { var q = b.p; if (window.__pzUpBad) return { message: window.__pzUpBad }; if (q.pin) { x.lat = q.pin.lat; x.lng = q.pin.lng; log('location', { can_undo: true }); } ['name', 'address', 'city_id', 'about', 'hours'].forEach(function (k) { if (k in q) { x[k] = q[k]; log({ about: 'story', city_id: 'area' }[k] || k); } }); if (q.category) { x.category = x.kind = q.category; log('category'); } if (q.hours && !('hours_ref' in q)) x.hours_ref = 'Panel'; if ('hours_ref' in q) { x.hours_ref = q.hours_ref || null; log('hours_source', { can_undo: true }); } if (q.credit) { x.credit = q.credit; log('photo_credit', { can_undo: true }); } if (q.tip) { x.tips = x.tips.concat([q.tip]); log('tip', { can_undo: true }); } if (q.photos_add) { x.photos = x.photos.concat(q.photos_add); x.photo = x.photos[0]; log('photos', { n: q.photos_add.length }); } return x.id; }
    if (fn === 'panel_image_point') { if (window.__pzPtBad) return { error: 'image' }; if (x.photos.indexOf(b.p_image) < 0) return { error: 'image' }; if (b.p_image === x.photos[0]) x.point = b.p_point; log('image_point'); return { ok: true }; }
    if (fn === 'panel_place_photo_swap') { if (window.__pzSwBad) return { error: window.__pzSwBad }; if (x.photos[0] !== b.p_url) return { error: 'photo' }; var wasS = x.photos.slice(); x.photos = [b.p_new].concat(wasS.slice(1)); x.photo = b.p_new; x.point = null; x.credit = b.p_credit; log('photos', { off: true, swap: true, can_undo: true, was: wasS }); return { ok: true }; }
    if (fn === 'panel_place_photo_remove') { if (window.__pzRmBad) return window.__pzRmBad; var at = x.photos.indexOf(b.p_url); if (at < 0) return { error: 'photo' }; if (x.photos.length < 2) return { error: 'last' }; var was = x.photos.slice(); x.photos = was.filter(function (u) { return u !== b.p_url; }); x.photo = x.photos[0]; log('photos', { off: true, n: 0, can_undo: true, was: was }); return { ok: true }; }
    if (fn === 'panel_place_hide' && b.p_on && window.__pzHold && !(b.p_reason === 'hidden_plan' && /^partner/.test(window.__pzHold))) return { message: window.__pzHold };
    if (fn === 'panel_hidden_place') return x && x.hidden && x.pend ? { id: x.id, name: x.name, category: x.category, city_id: x.city_id, latitude: 3.1, longitude: 101.7, cover_image_url: x.photo } : null;
    if (fn === 'panel_finish_hidden_place') { x.cred = b.p_patch; if (x.photos.length && !window.__pzKeep) { x.hidden = false; x.pend = false; x.can_back = true; return { ok: true, live: true, row: x }; } return { ok: true, live: false, row: x }; }
    if (fn === 'panel_places_deleted') return PZ.p.filter(function (q) { return q.gone && (!b.p_ids || b.p_ids.indexOf(q.id) >= 0); }).map(function (q) { return Object.assign(small(q), { at: q.gone, admin: 'panel.admin' }); });   // P-035
    if (fn === 'panel_place_hide') { x.gone = b.p_on && b.p_reason === 'deleted' ? iso(NOW) : null; x.hidden = b.p_on || !!x.pend; log(b.p_on ? 'place_hidden' : 'place_shown', { after: b.p_reason === 'hidden_plan' ? 'hidden' : b.p_reason }); return true; }
    if (fn === 'panel_places_fixed') return PZ.p.slice(0, 3).map(function (q, i) { return { id: 800 + i, at: iso(NOW - i * D), place: small(q), found: { hours: '10 AM to 10 PM', pins: 'Moved ' + (40 + i * 25) + ' m', copies: 'Kasturi Walk Market', photos: '2 photos' }[b.p_kind], undone: !!PZ.undone[800 + i] }; });
    return null; }
  // P-049 shop offers near a campus, ?offers=1 (claude/i934/server.sql)
  var OFR = {}, OFG = null, ofBase = function (o) { return Object.assign({ small: 'your bill', days: [1, 2, 3, 4, 5], from_time: '09:00:00', to_time: '21:00:00', starts_on: iso(NOW - 5 * D).slice(0, 10), ends_on: iso(NOW + 25 * D).slice(0, 10), each_person: 'day', students_only: false, testers_only: false, is_on: true }, o); };
  OFR[id(2501)] = ofBase({ big: '10% off' }); OFR[id(2502)] = ofBase({ big: 'Free kopi', small: 'with any toast', testers_only: true }); OFR[id(2503)] = ofBase({ big: 'RM2 off', small: '', is_on: false });
  function offerRpc(fn, b) {
    if (window.__ofBad && window.__ofBad === fn) return { code: window.__ofCode || 'XX000', message: 'x' }; placesRpc('panel_places_home', {}); var P = function (i) { return PZ.p.find(function (x) { return x.id === i; }) || {}; }, L = b.p_landmark, used = function (i) { return OFR[i] && i === id(2501) ? [46, 212] : [0, 0]; };
    if (!OFG) OFG = { places_for_a_gift: 20, gifts: [['Aina', 20, 'Subang Jaya', '47500', '12 Jalan SS15/4'], ['Mei', 20, 'Petaling Jaya', '46000', '8 Jalan Gasing'], ['Nadia', 21, 'Shah Alam', '40000', '3 Jalan Plumbum <b>7</b>']].map(function (x, i) { return { user_id: id(7700 + i), places: x[1], name: x[0], phone: '+60 12 555 010' + i, address: x[4], postcode: x[3], city: x[2], asked_at: iso(NOW - (3 - i) * 864e5), sent_at: null }; }).concat([{ user_id: id(7709), places: 20, name: null, phone: null, address: null, postcode: null, city: null, asked_at: iso(NOW - 60 * 864e5), sent_at: iso(NOW - 40 * 864e5) }]) };
    if (fn === 'panel_offers') return Object.keys(OFR).map(function (i) { var p = P(i), u = used(i); return Object.assign({ id: i, name: p.name, area: p.area, photo: p.photo, used_today: u[0], used_all: u[1] }, OFR[i]); });
    if (fn === 'panel_offer_save') OFR[L] = { big: b.p_big, small: b.p_small, days: b.p_days, from_time: b.p_from + ':00', to_time: b.p_to + ':00', starts_on: b.p_starts, ends_on: b.p_ends, each_person: b.p_each, students_only: b.p_students, testers_only: b.p_testers, is_on: b.p_on };
    if (fn === 'panel_offer_get' || fn === 'panel_offer_save') { var u = used(L); return { offer: OFR[L] || null, used_today: u[0], used_all: u[1] }; }
    if (fn === 'panel_offer_delete') { delete OFR[L]; return true; } if (fn === 'panel_orientation') return { joined: 128, check_ins: 340, offers_used: 95 }; if (fn === 'panel_gifts') return OFG; if (fn === 'panel_gift_places') { OFG.places_for_a_gift = b.p_n; return true; }
    OFG.gifts.forEach(function (g) { if (g.user_id === b.p_user) g.sent_at = b.p_sent === false ? null : iso(NOW); }); return true; }
  function placeUndo(i) { if (!PZ) return false; if (window.__pzFail) return { message: 'x' }; if (window.__pzSince) return { error: 'changed_since' }; if (i === 777 && PZ.last) { PZ.need.unshift(PZ.last); return { ok: true }; } if (i >= 800 && i < 900) { PZ.undone[i] = 1; return { ok: true }; } var hit = PZ.p.reduce(function (a, q) { return a || q.changes.find(function (c) { return c.id === i; }); }, null); if (hit) { hit.undone = true; if (hit.was) PZ.p.forEach(function (q) { if (q.changes.indexOf(hit) >= 0) { q.photos = hit.was; q.photo = q.photos[0]; } }); return { ok: true }; } return false; }
  function campRpc(fn, b) {
    (window.__cm = window.__cm || []).push([fn, b]); if (window.__cmFail) return { message: window.__cmFail };
    var all = campAll(), c = all.find(function (x) { return x.kind === b.p_kind && x.r.id === b.p_id; }), p = b.p || {}, r = c && c.r, k = b.p_kind;
    if (fn === 'panel_campaigns_list') return all.map(function (x) { return { id: x.r.id, kind: x.kind, title: x.title, name: CNAME[x.r.id] || null, starts: x.starts, ends: x.ends, status: x.status, test: false, joined: x.kind === 'explore' ? (T.explore_entries || []).filter(function (e) { return e.quest_id === x.r.id; }).length : null }; }).sort(function (x, y) { var o = ['live', 'coming', 'draft', 'ended', 'deleted']; return o.indexOf(x.status) - o.indexOf(y.status); });
    if (fn === 'panel_campaign_get') return c ? Object.assign({}, r, { kind: k, panel_name: CNAME[r.id] || null, status: c.status, joined: k === 'explore' ? (T.explore_entries || []).filter(function (e) { return e.quest_id === r.id; }).length : undefined, sent: k === 'explore' ? (T.explore_entries || []).filter(function (e) { return e.quest_id === r.id && e.submitted_at; }).length : undefined, venues: k === 'earn' ? (T.earn_venues || []).filter(function (v) { return v.campaign_id === r.id; }).map(function (v) { return v.id; }) : undefined }) : null;
    if (fn === 'panel_campaign_delete') { CGONE[b.p_id] = !!b.p_on; return true; }
    if (fn === 'panel_campaign_end') { var jn = k === 'explore' ? (T.explore_entries || []).filter(function (e) { return e.quest_id === r.id; }).length : 0; if (jn && c.status === 'coming') return { message: 'has_entries' }; if (jn && !b.p_yes) return { message: 'joined_' + jn }; var now = new Date().toISOString(); if (c.status === 'live') r.ends_at = now; else if (k === 'banner') r.active = false; else if (k === 'earn') r.status = 'draft'; else r.published = false; return 'ended'; }
    if (!r) { r = { id: id(4800 + all.length), active: false, status: 'draft', published: false, kind: k === 'explore' ? 'competition' : undefined }; (k === 'banner' ? CAMPS : k === 'earn' ? T.earn_campaigns : T.quests).push(r); }
    if (k === 'explore' && p.live) return { message: 'needs_stops' };
    for (var f in p) if (f !== 'name' && f !== 'live' && f !== 'venues') r[k === 'earn' && f === 'title' ? 'name' : f] = p[f] === '' ? null : p[f];
    if (p.live != null) { if (k === 'banner') { if (p.live) CAMPS.forEach(function (o) { if (o !== r) o.active = false; }); r.active = p.live; } else if (k === 'earn') r.status = p.live ? 'scheduled' : 'draft'; else r.published = p.live; }
    if ('name' in p) CNAME[r.id] = p.name || null; return r.id; }
  // P-068 Other countries: the approved picture's five businesses; &robots=1 adds two likely robots, &nobody=1 none. Made-up people.
  var OTHER = /[?&]nobody=1/.test(Q) ? [] : [['US', 'Austin', 'Sunny Side Bakery', 'Nadia', 'nadia', 0, 0], ['NZ', 'Auckland', 'Harbour Kopi', 'Dan', 'dan', 0.1, 0], ['GB', 'London', 'Little Lantern', 'Mei', 'mei', 1, 0], ['ID', 'Jakarta', 'Warung Senja', 'Sara', 'sara', 2, 1], ['US', 'Austin', 'Corner Books', 'Jun', 'jun', 3, 1]].map(function (x, i) {
    return { id: id(7600 + i), country: x[0], city: x[1], business: x[2], name: x[3], email: x[4] + '@example.test', phone: i === 2 ? '+44 20 5550 0142' : null, at: iso(NOW - x[5] * 864e5), contacted_at: x[6] ? iso(NOW) : null, bot: false }; });
  if (/[?&]robots=1/.test(Q)) OTHER.push({ id: id(7610), country: 'FR', city: 'Paris', business: 'Best <b>deals</b>', name: 'zz', email: 'zz@example.test', phone: null, at: iso(NOW), contacted_at: null, bot: true }, { id: id(7611), country: 'DE', city: 'Berlin', business: 'Cheap links', name: 'yy', email: 'yy@example.test', phone: null, at: iso(NOW), contacted_at: null, bot: true });
  function otherRpc(fn, b) {
    if (fn === 'panel_other_contacts') return OTHER;
    if (fn === 'panel_other_contact_restore') { OTHER.unshift(b.p); return true; }
    var r = OTHER.find(function (x) { return x.id === b.p_id; }), p = b.p || {};
    if (fn === 'panel_other_contact_delete') { OTHER = OTHER.filter(function (x) { return x !== r; }); return r || null; }
    if (!r) return 'gone';
    if (['business', 'city', 'country', 'name', 'email'].some(function (k) { return k in p && !p[k]; })) return 'empty';
    if (/^(MY|SG|AU)$/.test(p.country)) return 'open_here';
    if (OTHER.some(function (x) { return x !== r && x.email === (p.email || r.email) && x.business === (p.business || r.business); })) return 'same';
    if ('email' in p && p.email.indexOf('@') < 1) return 'wrong';
    ['business', 'city', 'country', 'name', 'email', 'phone'].forEach(function (k) { if (k in p) r[k] = p[k] || null; });
    if ('contacted' in p) r.contacted_at = p.contacted ? iso(NOW) : null; return 'ok';
  }
  var LEADS_OUT = {}, leadList = function (r) { var c = Object.assign({}, r); c.n_people = r.people.length; delete c.notes; delete c.same; delete c.history; return c; };
  function leadsRpc(fn, b) {
    var p = b.p || {}, r = LEADS.find(function (x) { return x.id === (b.p_id || b.p_business || b.p_keep); });
    if (fn === 'panel_leads_list') return { me: ME12, team: [{ id: HANA, name: 'Hana Aziz' }, { id: ZUL, name: 'Zul' }], rows: LEADS.map(leadList) };
    if (fn === 'panel_lead_page') return r ? Object.assign({}, r, { n_people: r.people.length }) : null;
    if (fn === 'panel_lead_save') {
      if (!b.p_id) { var np = p.person || {}; r = lead12(50 + LEADS.length, p.name || np.name, [], [], 'new', 0, { k: 'none', d: 0 }, { k: np.email || np.phone ? 'hello' : 'find' }, { from: p.from, city: p.city || null, with: p.with || null, history: [] }); if (np.name || np.email || np.phone) r.people.push({ id: id(7300 + LEADS.length), src: null, name: np.name || null, role: np.role || null, email: np.email || null, phone: np.phone || null }); LEADS.unshift(r); return r.id; }
      if (p.archived === true) { LEADS_OUT[b.p_id] = r; LEADS = LEADS.filter(function (x) { return x !== r; }); return b.p_id; }
      if (p.archived === false) { LEADS.unshift(LEADS_OUT[b.p_id]); return b.p_id; }
      if (p.contacted) { r._c = r.contact; r._n = r.next; r.last_contact_at = iso(NOW); r.contact = { k: 'ok' }; r.next = null; if (r.status === 'new') r.status = 'following_up'; }
      ['name', 'city', 'with', 'status', 'notes', 'last_contact_at'].forEach(function (k) { if (k in p) r[k] = p[k] || null; });
      if ('last_contact_at' in p && r._c) { r.contact = r._c; r.next = r._n; }
      if (p.status === 'not_now') r.contact = { k: 'closed' }; return r.id;
    }
    if (fn === 'panel_lead_person') {
      var i = r.people.findIndex(function (x) { return (p.id && x.id === p.id) || (p.src && x.src === p.src); }), v = { id: p.id || id(7400 + r.people.length), src: p.src || null, name: p.name || null, role: p.role || null, email: p.email || null, phone: p.phone || null };
      if (p.removed) r.people.splice(i, 1); else if (i >= 0) r.people[i] = v; else r.people.push(v); return v.id;
    }
    if (b.p_do === 'no') { r.same = []; return true; }
    if (b.p_do === 'join') { var o = LEADS.find(function (x) { return x.id === b.p_other; }); LEADS_OUT[o.id] = [o, r.people, r.same]; r.people = r.people.concat(o.people); r.same = []; LEADS = LEADS.filter(function (x) { return x !== o; }); return true; }
    var u = LEADS_OUT[b.p_other]; LEADS.push(u[0]); r.people = u[1]; r.same = u[2]; return true;
  }
  if (/[?&]owned=/.test(Q)) RPC.panel_place_claims.forEach(function (x) { x.owned = true; });   // v290
  // P-038 Flagged posts: three public posts somebody reported, one of them reported by a tester. Made-up people.
  if (/[?&]fp=1/.test(Q)) {
    T.landmarks[0].name = 'Kasturi Walk'; T.landmarks[1].name = 'Central Market'; T.landmarks[2].name = 'Kopi Lorong';
    T.community_posts = [['7101', 1, 'aina.travels', 'Mornings here are quiet.'], ['7102', 2, 'mei.weekends', 'Batik on the first floor <b>and up</b>'], ['7103', 3, 'rizal.goes', ''], ['7104', null, 'daniel.eats', 'No place on this one'], ['7105', 1, 'someone.else', 'From a tester']].map(function (x) { return { id: id(Number(x[0])), landmark_id: x[1] ? id(x[1]) : null, username: x[2], user_id: id(5002), photo_url: x[0] === '7103' ? null : PIC, caption: x[3] }; });
    var fpNow = new Date(NOW + 8 * H), fpAgo = function (h) { return iso(NOW - Math.min(h, fpNow.getUTCHours() * 0.4 + 0.01 * h) * H); };
    RPC.panel_waiting_reads = [{ kind: 'post', id: id(7101), at: fpAgo(2), title: 'Mornings here are quiet.', detail: 'spam', reports: 1, test: false }, { kind: 'post', id: id(7102), at: fpAgo(3), title: 'Batik', detail: 'not this place, spam', reports: 2, test: false }, { kind: 'post', id: id(7103), at: iso(NOW - 50 * H), title: 'A post by @rizal.goes', detail: '', reports: 1, test: false }, { kind: 'post', id: id(7104), at: iso(NOW - 80 * H), title: 'No place', detail: 'spam', reports: 1, test: false }, { kind: 'post', id: id(7105), at: fpAgo(1), title: 'From a tester', detail: 'spam', reports: 1, test: true }, { kind: 'edit', id: id(6201), at: iso(NOW - 6 * H), title: 'Bangsar Makers Market', detail: 'its time', ref_id: id(501) }];
    if (/[?&]fp0=1/.test(Q)) RPC.panel_waiting_reads = []; RPC.panel_decide_report = 1; RPC.panel_post_reporters = [{ username: 'harith.k', reason: 'spam', at: iso(NOW - 2 * H) }];
  }
  // P-010 Home: the approved picture's rows (claude/design/panel-home-2312/panel-home-priorities.jpg). Made-up people and businesses.
  if (/[?&]p010=1/.test(Q)) {
    NEWP = [];   // P-007's places have their own sample; the approved Home picture has none
    LEADS = [lead12(1, 'Kopi Kaki Collective', ['partner'], [['Mei']], 'new', 2, { k: 'none', d: 0 }, { k: 'hello' }), lead12(2, 'Lantern Studio', ['business_chat'], [['Daniel']], 'new', 5, { k: 'none', d: 0 }, { k: 'reply', to: 'business_chat' }), lead12(3, 'Rumah Batik Studio', ['staff_lead'], [['Nadia']], 'new', 26, { k: 'none', d: 1 }, { k: 'hello' }), lead12(4, 'Sentul Arts Collective', ['organiser'], [['Sam']], 'new', 30, { k: 'none', d: 1 }, { k: 'hello' })];
    var ev10 = function (n, name, org, days, o) { return event(n, Object.assign({ status: 'pending', name: name, organiser_id: id(org === 'Rumah Batik Studio' ? 7401 : 7400), organiser: { name: org }, image_url: PIC + '%3C!--' + n + '--%3E', price_type: 'free', start_time: iso(NOW + days * D), end_time: iso(NOW + days * D + 3 * H), created_at: iso(NOW - n * 60000) }, o || {})); };
    T.world_events = T.world_events.filter(function (e) { return e.status !== 'pending'; }).concat([ev10(60, 'Saturday Market', 'Kopi Kaki Collective', 3), ev10(61, 'Jazz on the Rooftop', 'Riverside Jazz Nights', 8), ev10(62, 'Batik for Beginners', 'Rumah Batik Studio', 12, { latitude: null, longitude: null }), ev10(63, 'Night Pasar', 'Sentul Arts Collective', 15)]);
    T.community_posts = [{ id: id(6200), username: 'lina.eats', user_id: id(5002), landmark_id: id(1), photo_url: PIC, caption: 'Best kopi in town' }];
    T.landmarks[0].name = 'Kasturi Walk';
    T.reports = [{ id: id(6100), created_at: iso(NOW - 5 * H), landmark_id: null, issue_type: 'user_spam', landmark_name: 'user:nightowl', status: null, user_id: id(5002) }];
    RPC.panel_waiting_reads = [{ kind: 'post', id: id(6200), at: iso(NOW - 3 * H), title: 'A post', detail: 'not this place', ref_id: id(1), reports: 1, test: false }, { kind: 'edit', id: id(6201), at: iso(NOW - 6 * H), title: 'Bangsar Makers Market', detail: 'its time', ref_id: id(501) }];
    RPC.earn_ic_queue = []; RPC.earn_place_queue = []; RPC.panel_event_requests = []; RPC.team_proposals_view = []; RPC.staff_team_events = []; T.flagged_places = [];
    RPC.admin_event_tickets = [{ id: id(1100), event_id: id(501), event_name: 'Fixture event 1', status: 'pending', pay_ref: 'FIX-0001', buyer_name: 'Hana', buyer_email: 'hana@example.test', amount_due: 25, claimed_paid_at: iso(NOW - 9 * H), paid_via: null, created_at: iso(NOW - 10 * H) }];
    window.__p001Inbox = [
      { id: id(6300), kind: 'partner_joined', title: 'Kedai Kopi Aina', detail: { plan: 'yearly', slug: 'kedai-kopi-aina', country: 'MY', outlets: '3' }, created_at: iso(NOW - 4 * H), read_at: null, test: false },
      { id: id(6301), kind: 'payment_received', title: 'kedai-kopi-aina', detail: { slug: 'kedai-kopi-aina', amount: 'MYR 11620.00' }, created_at: iso(NOW - 4 * H), read_at: null, test: false },
      { id: id(6302), kind: 'payment_failed', title: 'Riverside Jazz Nights', detail: { amount: 'AUD 39.00', reason: 'The card was declined' }, created_at: iso(NOW - 7 * H), read_at: null, test: false },
      { id: id(6303), kind: 'price_mismatch', title: 'Stripe TEST prices don’t match', detail: { mode: 'test' }, created_at: iso(NOW - 7 * H), read_at: null, test: false },
      { id: id(6304), kind: 'post_reported', title: 'Post', detail: { post: id(6200), reason: 'Not this place' }, created_at: iso(NOW - 3 * H), read_at: null, test: false },
      { id: id(6305), kind: 'organiser_set_up', title: 'Sentul Arts Collective', detail: {}, created_at: iso(NOW - 6 * H), read_at: null, test: false }];
    if (/[?&]plans=1/.test(Q)) [['pay_email_failed', 'kopi-kaki', { email: 'copy', invoice: 'FIX-0007' }], ['pending_plan_stuck', 'Plan f1f1f1f1', { attempts: 3, check: 'Stripe: is there a subscription for this customer?' }], ['pending_plan_dropped', 'Kopi Kaki Collective', { reason: 'venue_taken', place: 'Kasturi Walk' }], ['charge_record_missing', 'Plan f1f1f1f2', { invoice: 'FIX-0008', place: 'Kasturi Walk', check: 'Her plan is on. Only the note on Stripe’s invoice is missing.' }], ['plan_change_stuck', 'Lantern Studio', {}], ['plan_change_shape', 'Rumah Batik Studio', {}], ['plan_change_renewed', 'Sentul Arts Collective', {}], ['pay_email_failed', 'our-own-test', { email: 'copy' }], ['order_not_saved', 'lantern-studio', { items: 'content_kit:1,qr_kit:2', event_date: '2027-01-30' }, 'cs_test_FIXa1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6'], ['kit_not_charged', 'Rumah Batik Studio', { reason: 'We approved her place under 21 days before her event. She has been emailed.' }], ['job_failed', 'Renewals not paid', { runs: 'every 15 minutes', see: 'partner-checkout logs' }]]
      .forEach(function (a, i) { window.__p001Inbox.push({ id: id(6310 + i), kind: a[0], title: a[1], detail: a[2], ref: a[3] || '', created_at: iso(NOW - (8 + i) * H), read_at: null, test: i === 7 }); });
    if (/[?&]invites=1/.test(Q) && !/[?&]noused=1/.test(Q)) RPC.earn_pilot_report = Object.assign({}, RPC.earn_pilot_report, { invite_cap_sen: 50000, invite_spent_sen: 50800 });
    if (/[?&]invites=1/.test(Q)) T.profiles.push({ id: id(5001), username: 'suna_qa', is_tester: true });
    if (/[?&]mails=1/.test(Q)) [['email_count', '70 of today\'s 100 emails are used', {}, 'email-70-2026-12-30'], ['email_refused', 'An email was refused today', { first_reason: 429 }, 'email-refused-2026-12-30']].forEach(function (a, i) { window.__p001Inbox.push({ id: id(6350 + i), kind: a[0], title: a[1], detail: a[2], ref: a[3], created_at: iso(NOW - (1 + i) * H), read_at: null, test: false }); });   // W-605b
    if (/[?&]invites=1/.test(Q)) [['invite_budget_80', '80% of the money for invites is used', { budget_sen: 50000 }, 'invites 80 50000'], ['invite_budget_full', 'The money for invites is used up', { what: 'Invites go on and are still paid' }, 'invites full 50000'], ['invite_many_friends', 'Someone has invited more than 10 approved friends', {}, id(2307)], ['invite_many_friends', 'Someone has invited more than 10 approved friends', {}, id(5001)]]
      .forEach(function (a, i) { window.__p001Inbox.push({ id: id(6340 + i), kind: a[0], title: a[1], detail: a[2], ref: a[3], created_at: iso(NOW - (2 + i) * H), read_at: null, test: false }); });
    var fb10 = [['idea', 'Let me save a whole weekend as one plan.', 'mei.w', 5], ['broken', 'The map goes grey when I turn the phone sideways.', null, 26], ['wrong_info', 'The bakery on Jalan Telawi closes at 6 PM, not 9 PM.', 'jun.wei', 50], ['idea', 'Dark map please.', 'nadia.wanders', 70], ['other', 'Love the app.', 'sam.lim', 90]];
    RPC.panel_home_inbox = { feedback: fb10.map(function (f, i) { return { id: id(6400 + i), at: iso(NOW - f[3] * H), kind: f[0], message: f[1], email: i === 1 ? 'hana@example.test' : null, username: f[2], is_test: false, screen: 'Map', city: 'Kuala Lumpur', app_version: '3.2.9', ios_version: '27.2', device: 'iPhone', status: i === 4 ? 'done' : 'new', about: null }; })
        .concat(/[?&]unsub=1/.test(Q) ? [['mei.w', 'Not near me\nToo many emails\nI stopped using Suna\nThe events are all in KL.\nI live in Ipoh.', { events: false, news: true }], ['jun.wei', 'Too many emails', { events: false, news: false }], ['sam.lim', 'Only on Fridays please.', { events: true, news: true }], [null, 'Something else', undefined]].map(function (u, i) { return { id: id(6420 + i), at: iso(NOW - (2 + i) * H), kind: 'other', message: u[1], email: null, username: u[0], is_test: false, screen: 'Unsubscribe page', emails: u[2], status: 'new' }; }) : [])
        .concat([{ id: id(6410), at: iso(NOW - H), kind: 'other', message: 'QA test message', email: null, username: 'suna_qa', is_test: true, status: 'new' }]),
      requests: [{ key: 'del:' + id(6500), kind: 'delete_account', username: 'mei.w', at: iso(NOW - 30 * H), is_test: false }], seen: [] };
    var st7 = (/[?&]stopped=(\d+),(\d+)/.exec(Q) || []); if (st7[0]) RPC.panel_home_inbox.stopped = { events: Number(st7[1]), news: Number(st7[2]) };
    var jy = /[?&]joy=(\d+),(\d+),(\d+),(\d+),(\d+),(\d+)/.exec(Q); if (jy) RPC.panel_home_inbox.enjoying = { recent: { loving_it: +jy[1], okay: +jy[2], not_really: +jy[3] }, before: { loving_it: +jy[4], okay: +jy[5], not_really: +jy[6] } };   // P-067
    if (/[?&]pipi=1/.test(Q)) RPC.panel_home_inbox.feedback.unshift({ id: id(6430), at: iso(NOW - H / 2), kind: 'idea', message: 'I keep seeing the same cafes.', email: null, username: 'mei.w', is_test: false, screen: 'Home', city: 'Kuala Lumpur', status: 'new', about: null, pipi: true });
    if (/[?&]nofb=1/.test(Q)) RPC.panel_home_inbox.feedback = [];
  }
  if (/[?&]p001=1/.test(Q)) {
    T.profiles.push({ id: id(5001), username: 'suna_qa', is_tester: true }, { id: id(5002), username: 'fixture-person', is_tester: false }, { id: id(5003), username: 'booak55', is_tester: true });
    T.world_events.push(
      event(30, { status: 'pending', name: 'Le Petit fixture wine tasting', image_url: null, price_type: 'paid', price_amount: 15, venue: '50 Tagore Lane, Singapore 787494', latitude: 1.3935, longitude: 103.8295,
        start_time: '2026-12-04T08:00:00.000Z', end_time: '2027-02-12T10:00:00.000Z', created_at: iso(NOW - 6 * D) }),
      event(31, { status: 'pending', name: 'Ikebana fixture workshop', image_url: null, price_type: null, created_at: iso(NOW - 6 * D) }),
      event(32, { status: 'pending', name: 'QA ticket test (Android QA) - not a real event', image_url: PIC, created_at: iso(NOW - 2 * D) }),
      // P-005: real cricket names with the word Test show and count; names that start with QA, and a tester's own listing, stay hidden
      event(33, { status: 'pending', name: 'NRMA Insurance Pink Test Day 2 - Australia v New Zealand', image_url: PIC, created_at: iso(NOW - D) }),
      event(34, { status: 'pending', name: 'NRMA Insurance Pink Test Day 3 - Australia v New Zealand', image_url: PIC, created_at: iso(NOW - D) }),
      event(35, { status: 'pending', name: 'QA TEST 4 by Suna Ops - please ignore', image_url: PIC, created_at: iso(NOW - D) }),
      event(36, { status: 'pending', name: 'Fixture listing by a tester', user_id: id(5001), image_url: PIC, created_at: iso(NOW - D) }));
    T.reports = [
      { id: id(5100), created_at: iso(NOW - 5 * H), landmark_id: null, issue_type: 'user_spam', landmark_name: 'user:fixture-person', status: null, user_id: id(5002) },
      { id: id(5101), created_at: iso(NOW - 4 * H), landmark_id: null, issue_type: 'user_spam', landmark_name: 'user:booak55', status: null, user_id: id(5001) }];
    T.community_posts = [{ id: id(5200), username: 'lina.eats', user_id: id(5002), landmark_id: id(1), photo_url: PIC, caption: 'Fixture post' }];
    T.staff = (T.staff || []).concat([{ id: id(5300), name: 'Suna QA', email: 'qa@example.test', active: true, start_date: '2026-12-01', link_ct: 'staff-suna', created_at: iso(NOW - 9 * D) }]);
    T.earn_venues = (T.earn_venues || []).concat([{ id: id(5400), name: '[QA] Suna test venue', area: 'Test', code: 'qatest1', active: true, opens_at: null, closes_at: null, first_sen: 100, bonus_sen: 0, max_scans: 10, created_at: iso(NOW - 3 * D) }]);
    RPC.earn_members_list = (RPC.earn_members_list || []).concat([{ user_id: id(5001), full_name: 'SUNA QA', status: 'approved', ic_masked: '•••• 0000', age: 30, paid_to: 'Test', earned_sen: 20, scans: 1, submitted_at: iso(NOW - 3 * D), reviewed_at: iso(NOW - 3 * D) }]);
    RPC.earn_pilot_report.venues = RPC.earn_pilot_report.venues.concat([{ venue_id: id(5400), name: '[QA] Suna test venue', drops_on: false, scans: 1, scanners: 1, scans_in_drops: 0, scanners_in_drops: 0, drops: 0 }]);
    RPC.panel_hosted_events = (RPC.panel_hosted_events || []).concat([{ id: id(5500), name: 'QA ticket test (Android QA) - not a real event', status: 'approved', is_test: true, start_time: iso(NOW + 3 * D), end_time: iso(NOW + 3 * D + 3 * H), capacity: 20, sold: 2, sessions: [] }]);
    LEADS.push(lead12(20, 'Fixture Library Board', ['organiser', 'event_submission'], [['Wei', '', 'library@example.test']], 'new', 24, { k: 'none', d: 1 }, { k: 'hello' }), lead12(21, 'noname@example.test', ['contact_form'], [['', '', 'noname@example.test']], 'new', 3, { k: 'none', d: 0 }, { k: 'reply', to: 'contact_form' }));
    RPC.panel_business.feed.payroll_monthly = { value: '8.9', unit: 'months', as_of: '2026-12-16' };
    window.__p001Inbox = [
      { id: id(5600), kind: 'post_reported', title: 'Post ' + id(5200).slice(0, 8), detail: { post: id(5200), reason: 'Not this place' }, created_at: iso(NOW - 3 * H), read_at: null, test: false },
      { id: id(5601), kind: 'place_reported', title: 'user:booak55', detail: { issue: 'user_spam' }, created_at: iso(NOW - 4 * H), read_at: null, test: false },
      { id: id(5602), kind: 'place_reported', title: 'User fixture-person', detail: { issue: 'user_spam' }, created_at: iso(NOW - 5 * H), read_at: null, test: false },
      { id: id(5603), kind: 'organiser_setup', title: 'Fixture Library Board', created_at: iso(NOW - 6 * H), read_at: null, test: false }];
  }
  var FN = {
    'place-owner': function (b) { (window.__po = window.__po || []).push(b);
      /* W-641: window.__paid = { total, currency } (or { by_hand, ends }) has paid; __rfStop = how often Stripe stops. */
      var pq = window.__paid, no = b && (b.action === 'panel_request_refuse' || b.action === 'panel_request_no' || (b.action === 'panel_decide' && b.decision === 'no')), rf = null;
      if (b && b.action === 'panel_refund_quote') return { quote: pq ? Object.assign({ paid: true }, pq) : { paid: false } };
      if (b && b.action === 'panel_refund') { if (window.__rfStop > 0) { window.__rfStop--; return { error: 'stripe', ok: false }; } if (b.refund_cents !== pq.total) return { error: 'amount_changed' }; window.__paid = null; return { ok: true, refunded: pq.total, currency: pq.currency, emailed: true }; }
      if (no && pq) { var q = Object.assign({ paid: true }, pq); if (pq.by_hand) { if (b.by_hand !== true) return { error: 'refund_by_hand', message: 'x', quote: q }; rf = { ok: true, refunded: 0, currency: 'myr', emailed: false, by_hand: pq.by_hand }; }
        else if (b.refund_cents !== pq.total) return { error: 'refund_confirm', message: 'x', quote: q }; else if (window.__rfStop > 0) { window.__rfStop--; rf = { ok: false, status: 502, error: 'stripe', done: ['ended'] }; } else { rf = { ok: true, refunded: pq.total, currency: pq.currency, emailed: true }; window.__paid = null; } }
      if (b && b.action === 'panel_request_refuse') { if (window.__pzNoBad) return { error: 'unavailable' }; var n34 = PZ.biz.req.find(function (r) { return r.id === b.request_id; }); PZ.biz.req = PZ.biz.req.filter(function (r) { return r !== n34; }); PZ.biz.no.unshift(Object.assign({}, n34, { sent: n34.at, at: iso(NOW), reason: b.reason, admin: 'panel.admin' })); return rf ? { ok: true, refund: rf } : { ok: true }; }
      if (rf && b.action === 'panel_decide') return { ok: true, refund: rf }; if (rf) { PZ.biz.req = PZ.biz.req.filter(function (x) { return x.id !== b.request_id; }); return { ok: true, emailed: true, refund: rf }; } if (b && b.action === 'panel_certificate_file') return window.__hlNoFile ? { error: 'x' } : { url: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#EEEAFF"/><text x="300" y="400" text-anchor="middle" font-size="36" fill="#5A44C8">Made-up certificate</text></svg>') }; if (b && b.action === 'panel_human_check') { if (window.__hcBad) return { error: 'claim' }; HC = HC.filter(function (c) { return c.id !== b.claim_id; }); return { ok: true, status: b.person ? 'waiting_email' : 'declined', again: !!window.__hcAgain, emailed: !!b.person && !window.__hcNoMail }; } if (b && b.action === 'panel_request_no') { if (window.__noBad) return { error: 'x' }; if (window.__noAgain) return { ok: true, again: true }; PZ.biz.req = PZ.biz.req.filter(function (x) { return x.id !== b.request_id; }); return { ok: true, emailed: !window.__noMail }; } if (b && b.action === 'panel_setup_copy' && !window.__pzCopyBad && PZ.biz && PZ.biz.late) PZ.biz.late = PZ.biz.late.filter(function (x) { return x.id !== b.request_id; }); if (b && b.action === 'panel_setup_copy') return window.__pzCopyBad ? { error: 'copy' } : { ok: true, live: false, went_live: false, needs: ['photos'] }; if (b && b.action === 'panel_request_live') return window.__pzMailBad ? { error: 'email', message: 'The email didn\'t send. Try again.' } : { ok: true, emailed: true }; return b && b.action === 'panel_proof_url' ? { url: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22300%22 height=%22400%22%3E%3Crect width=%22300%22 height=%22400%22 fill=%22%23F6EED8%22/%3E%3Ctext x=%2220%22 y=%2260%22 font-size=%2222%22%3ELESEN PREMIS%3C/text%3E%3C/svg%3E' } : { ok: true }; },   // W-465
    'organiser-link': function (b) { (window.__ol = window.__ol || []).push(b); if (window.__olBad) return { error: window.__olBad }; var r = PZ && PZ.un.find(function (x) { return x.id === (b.request_id || b.claim_id); }); if (r) { r.again = true; r.sent_at = '2026-12-28T10:40:00Z'; } return { ok: true, sent: true, to: 'm***@example.test' }; },
    'staff-add': function (b) { return { ok: true, id: id(1502), link_ct: 'staff-' + String((b && b.name) || 'x').toLowerCase().split(' ')[0] }; },
    'admin-add-place': function (b) { return b && b.action === 'check' ? { ok: true, exists: false } : { ok: true, place: place(99, { name: 'Fixture added place' }) }; },
    'event-claim': function (b) {
      if (b && /_edit$/.test(b.action)) { var w8 = OE.find(function (x) { return x.id === b.id; }); if (w8) { w8.status = b.action === 'approve_edit' ? 'approved' : 'turned_down'; w8.note = b.reason || null; w8.can_undo = w8.status === 'approved'; w8.keep = w8.can_undo ? [] : null; } return { ok: true }; }   // P-008
      var ev = { id: id(501), name: 'Fixture event 1', city: 'Kuala Lumpur', start_time: iso(NOW + D), organiser: null };
      return { ok: true,
        claims: [{ id: id(1200), event: ev, name: 'Fixture Claimer', role: 'Organiser', email: 'c***@example.test', email_full: 'claim@example.test', domain_match: false, proof: 'https://example.test/proof', message: 'This is our event.', status: 'pending', created_at: iso(NOW - 2 * H) }],
        approved: [{ id: id(1201), event: Object.assign({}, ev, { name: 'Fixture event 2' }), name: 'Earlier Claimer', email_full: 'old@example.test', status: 'approved', decided_at: iso(NOW - 3 * D), created_at: iso(NOW - 4 * D) }] };
    },
  };

  var log = function (u, why) { try { (window.__fixtureMisses = window.__fixtureMisses || []).push(why + ' ' + u); } catch (e) { /* */ } };
  var json = function (body, status, headers) { return new Response(body === undefined ? '' : JSON.stringify(body), { status: status || 200, headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}) }); };

  /** PostgREST, roughly: eq/is/in filters, order skipped, limit kept, .single() via the Accept header. */
  function rest(url, init, table) {
    var method = (init && init.method || 'GET').toUpperCase();
    var rows = T[table];
    if (!rows) { log(url.href, 'TABLE'); rows = []; }
    if (method === 'POST' || method === 'PATCH' || method === 'PUT') {
      var b = null; try { b = JSON.parse(init.body); } catch (e) { b = {}; }
      if (table === 'staff_leads' && !AS_STAFF) { if (window.__ldNo) return json({ message: 'x' }, 400); var wl = (url.searchParams.get('id') || '').replace('eq.', ''), ol = rows.find(function (r) { return r.id === wl; }); if (ol) Object.assign(ol, b); else { ol = Object.assign({ id: id(Math.floor(Math.random() * 1e6)), photos: [], status: 'new', created_at: iso(NOW) }, b); rows.unshift(ol); } return single(init) ? json(ol) : json([ol]); }
      var out = (Array.isArray(b) ? b : [b]).map(function (r) { return Object.assign({}, rows[0] || {}, { id: id(Math.floor(Math.random() * 1e6)) }, r); });   // a new row gets its own id
      return single(init) ? json(out[0]) : json(out, method === 'POST' ? 201 : 200);
    }
    if (table === 'staff_leads' && method === 'DELETE') { var dl = (url.searchParams.get('id') || '').replace('eq.', ''), gone = rows.filter(function (r) { return r.id === dl; }); if (window.__ldNo) return json({ message: 'x' }, 400); T[table] = rows.filter(function (r) { return r.id !== dl; }); return json(gone, 200); }
    if (method === 'DELETE') return json([], 200);
    var list = rows.slice();
    url.searchParams.forEach(function (v, k) {
      if (['select', 'order', 'limit', 'offset', 'or', 'and', 'on_conflict', 'columns'].indexOf(k) >= 0) return;
      var m = /^(eq|is|in|neq|ilike)\.(.*)$/.exec(v); if (!m) return;
      var want = m[2];
      list = list.filter(function (r) {
        if (!(k in r)) return true;   // a filter on a column the fixture doesn't have: keep the row
        var have = r[k] == null ? 'null' : String(r[k]);
        if (m[1] === 'eq' || m[1] === 'is') return have === want;
        if (m[1] === 'neq') return have !== want;
        if (m[1] === 'ilike') return ['landmarks', 'organisers', 'profiles'].indexOf(table) < 0 || new RegExp('^' + want.split('%').map(function (x) { return x.replace(/\\(.)/g, '$1').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('.*') + '$', 'i').test(have);   // W-477: landmarks only (other tables keep every row, as their tests expect)
        return want.replace(/^\(|\)$/g, '').split(',').map(function (s) { return s.replace(/^"|"$/g, ''); }).indexOf(have) >= 0;
      });
    });
    var lim = Number(url.searchParams.get('limit')); if (lim) list = list.slice(0, lim);
    var headers = { 'Content-Range': '0-' + Math.max(0, list.length - 1) + '/' + list.length };
    if (method === 'HEAD') return new Response(null, { status: 200, headers: headers });
    if (single(init)) return list.length ? json(list[0], 200, headers) : json({ code: 'PGRST116', message: 'no rows' }, 406);
    return json(list, 200, headers);
  }
  function single(init) {
    var h = init && init.headers; var a = '';
    if (h && typeof h.get === 'function') a = h.get('Accept') || h.get('accept') || '';
    else if (h) a = h.Accept || h.accept || '';
    return /vnd\.pgrst\.object/.test(a);
  }

  function answer(input, init) {
    var raw = String((input && input.url) || input);
    var url; try { url = new URL(raw, location.href); } catch (e) { return json({}, 404); }
    if (!init && input && input.method) init = { method: input.method, headers: input.headers };
    var p = url.pathname;
    var m;
    if (p === '/rest/v1/place_stamps') { if (/[?&]nost=1/.test(location.search)) return json({ code: 'PGRST205', message: 'no table' }, 404); var st1 = STAMPS[(url.searchParams.get('landmark_id') || '').replace('eq.', '')]; return json(st1 ? [{ drawing_url: st1 }] : []); }   // P-018
    if (/^\/storage\/v1\/object\/place-stamps\//.test(p)) { (window.__up = window.__up || []).push(p); return window.__upNo ? json({ message: 'no' }, 500) : json({ Id: '1', Key: p.slice(19) }); }
    if ((m = /^\/rest\/v1\/rpc\/(panel_(?:offers|offer_get|offer_save|offer_delete|orientation|gifts|gift_sent|gift_places))$/.exec(p))) { if (!/[?&]offers=1/.test(location.search)) return json({ code: 'PGRST202', message: 'no function' }, 404); var b49 = {}; try { b49 = JSON.parse(init && init.body) || {}; } catch (e) { /* none */ } var r49 = offerRpc(m[1], b49); return r49 && r49.code ? json(r49, 400) : json(r49); }   // P-049
    if ((m = /^\/rest\/v1\/rpc\/(panel_place_stamps?_(?:set|list))$/.exec(p))) { if (/[?&]nost=1/.test(location.search) || window.__stNo) return json({ code: 'PGRST202', message: 'no function' }, 404); placesRpc('panel_places_home', {}); if (m[1] === 'panel_place_stamps_list') return json(PZ.p.filter(function (x) { return STAMPS[x.id]; }).map(function (x) { return Object.assign({}, x, { stamp: STAMPS[x.id] }); }));
      var st2 = JSON.parse(init.body); if (st2.p_path) STAMPS[st2.p_id] = DRAWN; else delete STAMPS[st2.p_id]; return json({ ok: true, drawing_url: st2.p_path ? DRAWN : null }); }
    if (raw === 'https://unaryx.com/api/cache-clear') { (window.__web = window.__web || []).push(JSON.parse(init.body)); return json(window.__webNo ? { error: 'clear' } : { ok: true }, window.__webNo || 200); }   // W-540
    if ((m = /^\/rest\/v1\/rpc\/([a-z0-9_]+)$/.exec(p))) {   // W-446: names with digits (panel_leads_v2)
      if (m[1] === 'staff_doc_check') { var cb = {}; try { cb = JSON.parse(init && init.body) || {}; } catch (e) { cb = {}; }   // Dex 15:5x: Mark checked sticks, so the count clears
        T.staff_docs.forEach(function (r) { if (r.staff_id === cb.p_staff && r.item === cb.p_item) r.checked_at = cb.p_checked ? new Date().toISOString() : null; }); }
      if (/^panel_(earn_data|earn_save|venue_save|venue_delete|venue_scans|venue_pin|venue_pin_set)$/.test(m[1])) { var c15 = {}; try { c15 = JSON.parse(init && init.body) || {}; } catch (e) { c15 = {}; } var o15 = earnRpc(m[1], c15); return o15 && o15.message ? json(o15, 400) : json(o15); }   // P-015
      if (/^panel_(countries_list|country_facts_(get|save|undo))$/.test(m[1])) {   // P-053: the same answers as the live file, kept in the page
        var cb53 = JSON.parse((init && init.body) || '{}') || {}; (window.__cy = window.__cy || []).push([m[1], cb53]); if (window.__cyFail) return json({ message: 'x' }, 400);
        var CY = window.__cyDb = window.__cyDb || (function () {
          var pic = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#9DBF9A"/><circle cx="4" cy="4" r="2.4" fill="#F3EAD2"/></svg>'), dish = function (n, name, o) { return Object.assign({ id: id(9100 + n), name: name, note: null, image_url: null, image_credit: null, is_active: true, sort_order: n, created_at: iso(NOW - 9 * D) }, o || {}); }, none = function () { return { known_for: null, fun_facts: null, animals: null, official_languages: null, languages_spoken: null, currency_code: null, currency_name: null, currency_symbol: null, foods: [] }; };
          var L = 'Afrikaans,Arabic,English,French,German,Hokkien,Iban,Japanese,Malay,Malayalam,Maltese,Mandarin,Maori,Marathi,Spanish,Tamil,Thai'.split(','), db = {}, my = { known_for: 'Malaysia is known for its mix of cultures, and for food that borrows from all of them. It has some of the world’s oldest rainforests, and the Petronas Twin Towers in Kuala Lumpur.', fun_facts: ['The Petronas Twin Towers were the tallest buildings in the world from 1998 to 2004.', 'The king is chosen every five years from the rulers of nine states.', 'Rafflesia, the world’s largest single flower, blooms in its rainforests.'], animals: [{ name: 'Malayan tiger', note: 'Found only in the peninsula and southern Thailand.' }, { name: 'Bornean orangutan', note: 'Lives only on Borneo.' }, { name: 'Hornbill' }], official_languages: ['Malay'], languages_spoken: ['Malay', 'English', 'Mandarin', 'Tamil'], currency_code: 'MYR', currency_name: 'Malaysian ringgit', currency_symbol: 'RM',
            foods: [dish(0, 'Nasi lemak', { image_url: pic, image_credit: 'Photo: Suna', note: 'Rice in coconut milk.' }), dish(1, 'Char kway teow', { image_url: pic, image_credit: 'Photo: Suna' }), dish(2, 'Roti canai'), dish(3, 'Cendol', { is_active: false })] };
          'AU Australia,CI Côte d’Ivoire,FR France,JP Japan,MY Malaysia,MV Maldives,ML Mali,MT Malta,MH Marshall Islands,SG Singapore,TH Thailand'.split(',').forEach(function (x) { db[x.slice(0, 2)] = { name: x.slice(3), s: x.slice(0, 2) === 'MY' ? my : x.slice(0, 2) === 'MH' ? none() : Object.assign(none(), { known_for: x.slice(3) + ' is known for its food.', currency_code: 'EUR', currency_name: 'Euro', currency_symbol: '€' }), at: 0 }; });
          var was = JSON.parse(JSON.stringify(my)); was.foods.push(dish(4, 'Satay')); return { db: db, langs: L, curs: [{ code: 'AUD', name: 'Australian dollar', symbol: 'A$' }, { code: 'EUR', name: 'Euro', symbol: '€' }, { code: 'MYR', name: 'Malaysian ringgit', symbol: 'RM' }, { code: 'USD', name: 'US dollar', symbol: '$' }], log: [{ id: 1, code: 'MY', who: 'Mei', at: iso(NOW - 24 * 3600000), before: { fun_facts: ['An old one.'].concat(my.fun_facts.slice(1)) }, after: { fun_facts: my.fun_facts } }, { id: 2, code: 'MY', who: 'Aina', at: iso(NOW - 60000), before: { foods: was.foods }, after: { foods: my.foods } }] };
        })(), J53 = JSON.stringify, c53 = CY.db[cb53.p_code];
        if (m[1] === 'panel_countries_list') return json(Object.keys(CY.db).map(function (k) { return { code: k, name: CY.db[k].name, facts: !!CY.db[k].s.known_for, dishes: 0 }; }));
        if (m[1] === 'panel_country_facts_undo') { var g53 = CY.log.find(function (x) { return x.id === cb53.p_id; }), s53 = CY.db[g53.code].s; if (Object.keys(g53.after).some(function (k) { return J53(s53[k]) !== J53(g53.after[k]); })) return json({ error: 'changed_since' }); Object.assign(s53, JSON.parse(J53(g53.before))); g53.undone = true; return json({ ok: true }); }
        if (!c53) return json(m[1] === 'panel_country_facts_get' ? null : { error: 'country' }); var rev53 = J53(c53.s);
        if (m[1] === 'panel_country_facts_get') return json(Object.assign({}, c53.s, { code: cb53.p_code, name: c53.name, rev: rev53, languages: CY.langs, currencies: CY.curs, changes: CY.log.filter(function (x) { return x.code === cb53.p_code; }).sort(function (a, b) { return b.id - a.id; }).map(function (x) { return Object.assign({ undone: false, can_undo: !x.undone && Object.keys(x.after).every(function (k) { return J53(c53.s[k]) === J53(x.after[k]); }) }, x); }) }));
        if (cb53.p_rev !== rev53) return json({ error: 'changed', who: window.__cyWho === undefined ? 'Mei' : window.__cyWho }); if (window.__cyNo) return json({ error: window.__cyNo });
        var b53 = {}, a53 = {}; Object.keys(cb53.p_patch).forEach(function (k) { b53[k] = c53.s[k]; a53[k] = k === 'foods' ? cb53.p_patch.foods.map(function (x, i) { return Object.assign({ created_at: iso(NOW) }, x, { sort_order: i }); }) : cb53.p_patch[k]; }); Object.assign(c53.s, a53); CY.log.push({ id: CY.log.length + 1, code: cb53.p_code, who: 'Aina', at: new Date().toISOString(), before: b53, after: JSON.parse(J53(a53)) }); return json({ ok: true }); }
      if (m[1] === 'panel_country_list' || m[1] === 'panel_country_page') { var b28 = JSON.parse(init.body), old28 = b28.p_to <= TODAY; (window.__bc = window.__bc || []).push([m[1], b28]); if (window.__bcFail) return json(window.__bcFail, 400);   // P-028
        var L28 = [['MY', 98, 124], ['SG', 21, 38], ['AU', 14, 22], ['ID', 9, 11], ['TH', 6, 8], ['CI', 5, 0], ['MV', 2, 1], ['ML', 1, 0]].map(function (x) { return { code: x[0], accounts: x[1] - (old28 ? 1 : 0), active: x[2] }; }).filter(function (x) { return x.accounts; }), add28 = function (k) { return L28.reduce(function (n, x) { return n + x[k]; }, 0); };
        if (m[1] === 'panel_country_list') return json({ accounts: add28('accounts') + 2, active: add28('active'), since: '2026-12-01', none: { accounts: 2, active: 0 }, countries: L28 });
        if (b28.p_code === 'SG') return json({ accounts: 21, 'new': 2, months: [['2026-11-01', 0], ['2026-12-01', 30], ['2027-01-01', 38]].map(function (x) { return { month: x[0], n: x[1] }; }), saved: 0, check_ins: 0, going: 0, no_city: 0, cities: [['Singapore', 21]].map(function (x) { return { name: x[0], n: x[1] }; }) });
        if (b28.p_code !== 'MY') return json({ accounts: b28.p_code === 'ML' ? 1 : 0, 'new': 0, months: [], saved: 0, check_ins: 0, going: 0, no_city: b28.p_code === 'ML' ? 1 : 0, cities: [] });
        return json({ accounts: 98, 'new': old28 ? 3 : 14, months: [['2026-08-01', 38], ['2026-09-01', 46], ['2026-10-01', 61], ['2026-11-01', 83], ['2026-12-01', 118], ['2027-01-01', 124]].map(function (x) { return { month: x[0], n: x[1] }; }), saved: 310, check_ins: 86, going: old28 ? 0 : 27, no_city: 1, cities: [['Kuala Lumpur', 52], ['Petaling Jaya', 17], ['George Town', 11], ['Johor <b>Bahru</b>', 8], ['Ipoh', 3], ['Melaka', 3], ['Shah Alam', 2], ['Kuching', 1]].map(function (x) { return { name: x[0], n: x[1] }; }) }); }
      if (m[1] === 'panel_people' || m[1] === 'panel_reported_posts') { var c49 = JSON.parse(init.body); (window.__pp = window.__pp || []).push([m[1], c49]); if (/[?&]nopp=1/.test(location.search)) return json({ code: 'PGRST202', message: 'no function' }, 404);   // P-049: before its SQL, the straight read
        if (m[1] === 'panel_reported_posts') return json((T.community_posts || []).filter(function (x) { return c49.p_ids.indexOf(x.id) >= 0; }));
        return json(T.profiles.concat(window.__hidden || []).filter(function (x) { return c49.p_what === 'ids' ? c49.p_ids.indexOf(x.id) >= 0 : c49.p_what === 'testers' ? x.is_tester : c49.p_what === 'creators' ? x.is_creator : String(x.username).indexOf(c49.p_q) >= 0; })); }
      if (m[1] === 'panel_organiser_card') { var c8 = JSON.parse(init.body).p_id; return json(c8 === id(7401) ? { id: c8, business: 'Batik for All', email: 'typed@example.test', confirmed: false, events: 0 } : { id: c8, business: 'Kopi Kaki Collective', person: 'Mei Tan', phone: '+60123456789', email: 'events@example.test', confirmed: true, instagram: '@kopikaki', website: 'https://www.example.test/', events: 3 }); }
      if (/^(panel_users_list|panel_user_detail|set_creator|panel_user_edit|panel_user_suspend|panel_user_changes|panel_users_deleted_by_us)$/.test(m[1])) { var c29 = {}; try { c29 = JSON.parse(init && init.body) || {}; } catch (e) { c29 = {}; } (window.__us = window.__us || []).push([m[1], c29]); if (window.__usFail) return json({ message: 'x' }, 400);   // P-029
        var US = window.__users = window.__users || [['aina.travels', 'Aina Yusof', 'Kuala Lumpur', 0, 0.1, { creator: true, earn: true }], ['mei.weekends', 'Mei Tan', 'Petaling Jaya', 1, 0.3, { earn: true, paused: /[?&]paused=1/.test(location.search) }], ['nadia.wanders', 'Nadia Rahman', 'Singapore', 3, 2, {}], ['rizal.goes', 'Rizal Hakim', 'Johor Bahru', 5, 5, { leaving: true }], ['daniel.eats', 'Daniel Lim', 'Kuala Lumpur', 6, 1, { tester: true }], ['farah.outdoors', 'Farah Aziz', 'Melbourne', 12, 10, { suspended: true }], ['kenji.kl', 'Kenji Mori', 'Kuala Lumpur', 21, 4, { pro: true }]]
          .concat(Array.from({ length: 53 }, function (_, i) { return ['walker' + (i + 1), i % 3 ? 'Walker ' + (i + 1) : null, 'Kuala Lumpur', 30 + i, i % 2 ? null : 20, {}]; })).map(function (x, i) { return Object.assign({ id: id(8800 + i), username: x[0], name: x[1], photo: i === 1 ? PIC : null, city: x[2], joined: iso(NOW - x[3] * D - H), active: x[4] == null ? null : iso(NOW - x[4] * D), creator: false, pro: false, earn: false, tester: false, leaving: false, suspended: false }, x[5]); });
        if (m[1] === 'panel_users_deleted_by_us') return json(US.filter(function (x) { return x.ours && x.leaving && c29.p_ids.indexOf(x.id) >= 0; }).map(function (x) { return x.id; }));
        if (m[1] === 'set_creator') { US.find(function (x) { return x.id === c29.p_profile_id; }).creator = c29.p_on; return json(null); }
        if (/^panel_user_(edit|suspend|changes)$/.test(m[1])) { var x32 = US.find(function (x) { return x.id === c29.p_user; }), L32 = window.__uslog = window.__uslog || [{ user: id(8805), field: 'suspended', before: 'false', after: 'true', at: iso(NOW - 2 * D) }];   // P-032
          if (m[1] === 'panel_user_changes') return json(L32.filter(function (l) { return l.user === c29.p_user; }));
          if (m[1] === 'panel_user_suspend') { x32.suspended = c29.p_on; L32.unshift({ user: x32.id, field: 'suspended', before: String(!c29.p_on), after: String(c29.p_on), at: iso(Date.now()) }); return json(c29.p_on); }
          if (window.__usEdNo === c29.p_field) return json({ message: 'x' }, 400); if (c29.p_field === 'username' && US.some(function (x) { return x !== x32 && x.username === c29.p_value; })) return json({ message: 'taken' }, 400);
          x32[{ home_city: 'city', home_country: 'country' }[c29.p_field] || c29.p_field] = c29.p_field === 'tester' ? c29.p_value === 'true' : c29.p_value; return json(c29.p_value); }
        if (m[1] === 'panel_users_list') { var w29 = String(c29.p_q || '').toLowerCase().replace(/^@/, ''), f29 = w29.length === 1 ? [] : US.filter(function (x) { return !w29 || (x.username + ' ' + (x.name || '')).toLowerCase().indexOf(w29) >= 0; }); return json({ n: f29.length, rows: f29.slice(c29.p_skip, c29.p_skip + c29.p_limit) }); }
        var u29 = US.find(function (x) { return x.id === c29.p_user_id; }), a29 = u29 === US[0]; if (!u29) return json(null);
        return json(Object.assign({}, u29, { email: u29.username + '@example.test', country: u29.country || 'MY', phones: ['ios'], leaving: u29.leaving ? iso(NOW - D) : null, banned: u29.suspended, admin: !!u29.admin, staff: false, saved: a29 ? 42 : 3, visited: a29 ? 18 : 0, posts: a29 ? 6 : 0, going: a29 ? 2 : 0, earn: u29.earn ? { status: 'approved', joined: iso(NOW - 4 * D) } : null, businesses: a29 ? [{ id: id(7801), name: 'Kedai Kopi Aina', slug: 'kedai-kopi-aina' }] : [] })); }
      if (/^panel_(event_delete|event_restore|events_deleted)$/.test(m[1])) { var c30 = {}; try { c30 = JSON.parse(init && init.body) || {}; } catch (e) { c30 = {}; } (window.__evd = window.__evd || []).push([m[1], c30]);   // P-030
        var gone = window.__evGone = window.__evGone || {}, e30 = T.world_events.concat(RPC.panel_hosted_events || []).find(function (x) { return x.id === c30.p_id; });
        if (m[1] === 'panel_events_deleted') return json(Object.keys(gone).map(function (k) { var x = T.world_events.find(function (y) { return y.id === k; }); return { id: x.id, name: x.name, venue: x.venue, image_url: x.image_url, start_time: x.start_time, end_time: x.end_time, was: gone[k].was, deleted_at: gone[k].at, by: 'aina' }; }));
        if (window.__evHold) return json({ message: window.__evHold }, 400);
        if (m[1] === 'panel_event_delete') { gone[e30.id] = { was: e30.status, at: new Date().toISOString() }; e30.status = 'deleted'; return json({ id: e30.id, deleted: true, going: 0 }); }
        e30.status = gone[e30.id].was; delete gone[e30.id]; return json({ id: e30.id, status: e30.status }); }
      if (/^panel_event_edit/.test(m[1])) { if (m[1] === 'panel_event_edits') return json(OE); var u8 = OE.find(function (x) { return x.id === JSON.parse(init.body).p_id; }); if (!u8 || (u8.status !== 'applied' && u8.status !== 'approved')) return json({ message: 'done' }, 400); u8.status = 'undone'; return json({ put: {}, keep: [] }); }   // P-008
      if (m[1] === 'panel_order_reads_list') return window.__orOld ? json({ message: 'none' }, 404) : json(/[?&]ord=1/.test(location.search) ? OR4.map(function (r) { return { id: r[0], at: iso(NOW - r[4] * D), read: !!ORR[r[0]] }; }) : []);
      if (m[1] === 'panel_order_read') { var orb = JSON.parse(init.body); (window.__orRead = window.__orRead || []).push(orb.p_ids); if (window.__orBad) return json({ message: 'x' }, 400); orb.p_ids.forEach(function (i) { ORR[i] = 1; }); return json(orb.p_ids.length); }
      if (m[1] === 'place_marks' && !/[?&]hlab=/.test(location.search)) return json([]); if (m[1] === 'place_marks' || m[1] === 'panel_label_menu' || m[1] === 'panel_place_matches' || /^panel_inside/.test(m[1]) || /^panel_place_(hub|area|transport)$/.test(m[1]) || m[1] === 'panel_place_branch' || /^panel_place_diet/.test(m[1]) || (/[?&]twin=/.test(location.search) && /^(un)?merge_landmarks?$/.test(m[1])) || /^panel_(labels|label_off|certificates|certificate_(?:do|label|history|todo)|image_point$|places?_(photo_swap|home|settle|find|get|update|hide|fixed|deleted|photo_remove)|biz_places|place_request_more|place_owners|place_owner_set|place_request_link|place_request_unlink|place_links_open|place_request_refuse|place_request_unreadable|place_request_back|place_requests_refused|unopened|unopened_delete)$/.test(m[1]) || m[1] === 'panel_places_off_phones') { var b16 = {}; try { b16 = JSON.parse(init && init.body) || {}; } catch (e) { b16 = {}; } var o16 = placesRpc(m[1], b16); return o16 && o16.message ? json(o16, 400) : json(o16); }   // P-016
      if ((m[1] === 'panel_hidden_place' || m[1] === 'panel_finish_hidden_place') && PZ) { var b21 = {}; try { b21 = JSON.parse(init && init.body) || {}; } catch (e) { b21 = {}; } if (PZ.p.some(function (q) { return q.id === b21.p_id; })) return json(placesRpc(m[1], b21)); }   // P-021
      if (m[1] === 'panel_place_change_act') { var u16 = {}; try { u16 = JSON.parse(init && init.body) || {}; } catch (e) { u16 = {}; } var r16 = placeUndo(u16.p_id); if (r16) { (window.__pz = window.__pz || []).push([m[1], u16]); return r16.message ? json(r16, 400) : json(r16); } }
      if (m[1] === 'panel_venue_profile') { var vp = {}; try { vp = JSON.parse(init && init.body) || {}; } catch (e) { vp = {}; } (window.__vp = window.__vp || []).push(vp); if (window.__vpFail || AS_STAFF) return json({ message: 'x' }, 400); return json(vp.p_venue === id(2304) ? { owner: 'Mei Tan', business: 'Kopi Kaki Sdn Bhd', email: 'mei@example.test', plan: 'yearly', plan_paused: false } : vp.p_venue === id(2308) ? { owner: 'Aina Rahman', business: null, email: 'aina@example.test', plan: 'monthly', plan_paused: true } : {}); }   // P-051
      if (/^(panel_stickers_list|panel_sticker_(get|venues|set|find|place)|panel_venue_stickers)$/.test(m[1])) {   // QR stickers: the same rules as claude/sql/panel-2812-qr-stickers.sql
        var cs = {}; try { cs = JSON.parse(init && init.body) || {}; } catch (e) { cs = {}; } (window.__stk = window.__stk || []).push([m[1], cs]); if (window.__stkFail) return json({ message: window.__stkFail }, 400);
        var SV = window.__stkV = window.__stkV || [['Kopi Corner', 'Petaling Jaya'], ['Roti House', 'Bangsar'], ['Bangsar Books', 'Bangsar'], ['Teh Tarik Lane', 'Kuala Lumpur'], ['Laksa Lab', 'Bangsar']].map(function (x, i) { return { id: id(9400 + i), name: x[0], area: x[1] }; }).concat((T.earn_venues || []).filter(function (x) { return !/^\[QA\]/.test(x.name); }).map(function (x) { return { id: x.id, name: x.name, area: x.area || 'Kuala Lumpur' }; }));
        var AB = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', SK = window.__stkR = window.__stkR || [['98X9WD', 0], ['U9AXS4', 1], ['AWAMPC', 0], ['7DDRP2', 2], ['SGUE5Y', 3], ['CHKPT2', 'checkpoint'], ['QDCEZB'], ['NGPUF4'], ['HMJGQN'], ['WGVPRM'], ['24U5YE']].concat(Array.from({ length: 493 }, function (_, i) { var n = i * 7919 + 1048576, s = ''; for (var k = 0; k < 6; k++) { s += AB[n % 32]; n = Math.floor(n / 32) + i; } return [s]; })).map(function (x) { return { code: x[0], v: typeof x[1] === 'number' ? id(9400 + x[1]) : null, what: typeof x[1] === 'string' ? x[1] : null, at: x[1] === undefined ? null : iso(NOW - 2 * D), by: x[1] === undefined || typeof x[1] === 'string' ? null : 'Aina' }; });
        var one = function (x) { var v = SV.find(function (y) { return y.id === x.v; }) || {}; return { code: x.code, test: false, state: x.v ? 'venue' : x.what ? 'other' : 'unused', what: x.what, venue_id: x.v, venue: v.name || null, area: v.area || null, gone: false, added_at: x.at, added_by: x.by }; }, no = String(cs.p_code || '').toUpperCase(), hit = SK.find(function (x) { return x.code === no; }), qq = String(cs.p_q || '').toLowerCase();
        if (m[1] === 'panel_sticker_get') return json(hit ? one(hit) : { code: no, state: no === 'CARD22' ? 'card' : 'none' });
        if (m[1] === 'panel_sticker_venues') return json(SV.filter(function (v) { return (v.name + ' ' + v.area).toLowerCase().indexOf(qq) >= 0; }).slice(0, 8));
        var SP = window.__stkP = window.__stkP || [{ place: id(9500), name: 'Ricebar', area: 'Petaling Jaya', address: '12 Jalan SS 2/24, Petaling Jaya' }, { place: id(9501), name: 'Roti Canai Corner', area: 'Bangsar', address: '8 Jalan Telawi, Bangsar' }], fq = function (x) { var n = (x.name + ' ' + (x.area || '')).toLowerCase().replace(/[^a-z0-9]/g, ''); return n.indexOf(qq.replace(/[^a-z0-9]/g, '')) >= 0; };   // P-051: claude/sql/panel-2912-venue-profile.sql
        if (m[1] === 'panel_sticker_find') return json(SV.filter(fq).map(function (v) { var r = (T.earn_venues || []).find(function (x) { return x.id === v.id; }); return { id: v.id, place: null, name: v.name, area: v.area, address: null, state: v.fresh || (r && !r.active) ? 'new' : 'on' }; }).concat(qq ? SP.filter(fq).map(function (x) { return Object.assign({ id: null, state: 'new' }, x); }) : []).slice(0, 8));
        if (m[1] === 'panel_sticker_place') { if (hit.v) return json({ message: AS_STAFF ? 'used' : 'changed' }, 400); var sp = SP.find(function (x) { return x.place === cs.p_place; }); if (!sp) return json({ message: 'venue' }, 400); var nv = { id: id(9450 + SV.length), name: sp.name, area: sp.area, fresh: 1 }; SV.push(nv); SP.splice(SP.indexOf(sp), 1); (T.earn_venues = T.earn_venues || []).push({ id: nv.id, name: sp.name, area: sp.area, code: 'fresh2026', active: false, landmark_id: sp.place, first_sen: null, bonus_sen: null, campaign_id: null, opens_at: null, closes_at: null, lat: 3.1176, lng: 101.6214 }); hit.v = nv.id; hit.at = new Date().toISOString(); hit.by = 'aina'; return json(one(hit)); }
        if (m[1] === 'panel_venue_stickers') return json(SK.filter(function (x) { return x.v === cs.p_venue; }).map(one));
        if (m[1] === 'panel_sticker_set') { if (hit.v && AS_STAFF) return json({ message: 'used' }, 400); if ((hit.v || null) !== (cs.p_was || null)) return json({ message: 'changed' }, 400); hit.v = cs.p_venue; hit.at = cs.p_venue ? new Date().toISOString() : null; hit.by = cs.p_venue ? 'aina' : null; return json(one(hit)); }
        var us = function (x) { return !!(x.v || x.what); }, ff = SK.map(one).filter(function (x) { return (cs.p_state === 'all' || (cs.p_state === 'used') === (x.state !== 'unused')) && (x.code + ' ' + (x.venue || '')).toLowerCase().indexOf(qq) >= 0; }).sort(function (a, b) { return (a.state === 'unused') - (b.state === 'unused'); });
        return json({ all: SK.length, unused: SK.filter(function (x) { return !us(x); }).length, used: SK.filter(us).length, found: ff.length, rows: ff.slice(cs.p_offset, cs.p_offset + cs.p_limit) }); }
      if (/^panel_campaigns?_(list|get|save|end|delete)$/.test(m[1])) { var c14 = {}; try { c14 = JSON.parse(init && init.body) || {}; } catch (e) { c14 = {}; } var o14 = campRpc(m[1], c14); return o14 && o14.message ? json(o14, 400) : json(o14); }   // P-014
      if (/^panel_other_contact/.test(m[1])) { var oc = {}; try { oc = JSON.parse(init && init.body) || {}; } catch (e) { oc = {}; } return json(otherRpc(m[1], oc)); }   // P-068
      if (/^panel_leads?_(list|page|save|person|join)$/.test(m[1])) { var l12 = {}; try { l12 = JSON.parse(init && init.body) || {}; } catch (e) { l12 = {}; } return json(leadsRpc(m[1], l12)); }   // P-012
      if (m[1] === 'staff_payday_calc' || m[1] === 'panel_pay_settings_save') { var pb = {}; try { pb = JSON.parse(init && init.body) || {}; } catch (e) { pb = {}; }   // W-456: answers follow the choice
        var nx = pb.p_mode === 'last_working' ? { payday: '2026-12-31', covers_from: '2026-12-01', covers_to: '2026-12-31' }
          : pb.p_mode === 'every_2_weeks' ? { payday: '2026-12-18', covers_from: '2026-12-04', covers_to: '2026-12-17' }
          : { payday: '2027-01-' + String(pb.p_day || 5).padStart(2, '0'), covers_from: '2026-12-01', covers_to: '2026-12-31' };
        nx.mode = pb.p_mode; nx.day_of_month = pb.p_day; nx.anchor = pb.p_anchor || null;
        if (m[1] === 'staff_payday_calc') return json(nx);
        RPC.panel_pay_settings_get = { mode: pb.p_mode, day_of_month: pb.p_day || RPC.panel_pay_settings_get.day_of_month, anchor: pb.p_anchor || null, updated_at: new Date().toISOString(), next: nx };
        return json(RPC.panel_pay_settings_get); }
      // v280, ?ereq=1: Scan and Earn requests on Home, and a business's own place that isn't live yet (4791 has a pin, 4792 has none)
      if (/^panel_(earn_requests|place_no_pin|place_pin_add)$/.test(m[1]) || (m[1] === 'panel_place_search' && /[?&]ereq=1/.test(location.search))) {
        var eb = {}; try { eb = JSON.parse(init && init.body) || {}; } catch (e) { eb = {}; } var eOn = /[?&]ereq=1/.test(location.search), eP = window.__ePin = window.__ePin || {}; (window.__er280 = window.__er280 || []).push([m[1], eb]);
        if (m[1] === 'panel_place_search') { var eq = String(eb.p_q || '').toLowerCase(); return json([{ id: id(4791), name: 'Kopi Corner', city: 'Bangsar', latitude: 3.13, longitude: 101.67, is_hidden: true, not_live: true }, { id: id(4792), name: 'Roti House', city: null, latitude: eP[id(4792)] ? 3.13 : null, longitude: null, is_hidden: true, not_live: true }, { id: id(4793), name: 'Kopi Office', city: 'Bangsar', latitude: 3.13, longitude: 101.67, is_hidden: true, not_live: false }, { id: id(2501), name: 'Kopi Public', city: 'Bangsar', latitude: 3.13, longitude: 101.67, is_hidden: false, not_live: false }].filter(function (r) { return r.name.toLowerCase().indexOf(eq) >= 0; })); }
        if (m[1] === 'panel_place_no_pin') return json(!!(window.__noPin && !eP[eb.p_id]));
        if (m[1] === 'panel_place_pin_add') { if (window.__pinBad) return json({ message: window.__pinBad }, 400); eP[eb.p_id] = [eb.p_lat, eb.p_lng]; return json(true); }
        if (!eOn) return json([]); var eV = window.__vreqs = window.__vreqs || [
          { id: id(4771), status: 'new', created_at: new Date(NOW - 50 * 60000).toISOString(), landmark_id: null, place_name: 'Kopi Corner', place_address: 'Jalan Telawi 3, Kuala Lumpur', contact_name: 'Mei', whatsapp: '012 345 6789', email: 'mei@example.test', busy_hours: ['weekday_afternoon'], own: { id: id(4791), name: 'Kopi Corner', not_live: true, pin: true }, area: 'Bangsar' },
          { id: id(4772), status: 'new', created_at: new Date(NOW - 26 * H).toISOString(), landmark_id: null, place_name: 'Roti House', place_address: '5 Jalan Tun Sambanthan', contact_name: 'Aina', whatsapp: '+60 13 222 3344', email: 'aina@example.test', busy_hours: ['weekend'], own: { id: id(4792), name: 'Roti House', not_live: true, pin: false }, area: 'Brickfields' }];
        return json(eV.filter(function (r) { return r.status === 'new'; }).map(function (r) { return { id: r.id, place: r.place_name, who: r.contact_name, area: r.area || null, at: r.created_at, own: r.own ? Object.assign({}, r.own, { pin: r.own.pin || !!eP[r.own.id] }) : null }; })); }
      if (m[1] === 'panel_earn_request_delete') { var rb = {}; try { rb = JSON.parse(init && init.body) || {}; } catch (e) { rb = {}; } if (window.__delBad) return json({ message: 'x' }, 400); window.__vreqs = (window.__vreqs || []).filter(function (r) { return r.id !== rb.p_id; }); return json(true); }
      if (m[1] === 'panel_owner_pins') return json(/[?&]opin=1/.test(location.search) ? [{ id: id(2501), place: 'Kasturi Walk', far: '640 m', at: new Date(NOW - 20 * 60000).toISOString() }] : []);   // v284
      if (m[1] === 'panel_earn_request_times') { var qt = {}; try { qt = JSON.parse(init && init.body) || {}; } catch (e) { qt = {}; } return json(/[?&]vtimes=1/.test(location.search) && qt.p_id === id(4771) ? [{ dow: 1, starts: '14:00', ends: '17:00' }, { dow: 3, starts: '09:00', ends: '11:30' }, { dow: 3, starts: '20:00', ends: '23:59' }] : []); }   // v283
      // W-476: the site's campaigns (Panel > Campaigns) and Scan and Earn venue requests, with state.
      if (/^earn_venue_request(s_list|_mark)$/.test(m[1])) {
        var cb = {}; try { cb = JSON.parse(init && init.body) || {}; } catch (e) { cb = {}; }
        var VR = window.__vreqs = window.__vreqs || [
          { id: id(4771), status: 'new', created_at: new Date(NOW - 50 * 60000).toISOString(), landmark_id: id(4781), place_name: 'Kopi Pagi Bangsar', place_address: '12 Jalan Telawi 3, 59100 Kuala Lumpur', lat: 3.1319, lng: 101.6706, contact_name: 'Mei Ling Tan', whatsapp: '012 345 6789', email: 'hello@kopipagi.my', busy_hours: ['weekday_afternoon'] },
          { id: id(4772), status: 'new', created_at: new Date(NOW - 26 * H).toISOString(), landmark_id: null, place_name: 'Roti Bakar Kampung', place_address: '5 Jalan Kampung Baru, 50300', lat: null, lng: null, contact_name: 'Hafiz Rahman', whatsapp: '+60 13 222 3344', email: 'hafiz@example.test', busy_hours: ['weekend'] }];
        if (m[1] === 'earn_venue_requests_list') return json(VR.filter(function (r) { return cb.p_status == null || r.status === cb.p_status; }));
        if (m[1] === 'earn_venue_request_mark') { VR.forEach(function (r) { if (r.id === cb.p_id) { r.status = cb.p_status; r.venue_id = cb.p_venue || null; } }); return json({ id: cb.p_id, status: cb.p_status }); }
      }
      if (/^(panel_expense_(save|delete)|expense_(send|delete|decide|mark_paid|limits_get|limit_set|usage))$/.test(m[1])) { var xe = {}; try { xe = JSON.parse(init && init.body) || {}; } catch (e) { xe = {}; } return expenseRpc(m[1], xe); }   // P-003
      if (m[1] === 'panel_new_place_detail') return /[?&]nonewp=1/.test(location.search) ? json({ code: 'PGRST202', message: 'no function' }, 404) : json(NEWP);   // P-007
      if (m[1] === 'landmark_review') { var lb = {}; try { lb = JSON.parse(init && init.body) || {}; } catch (e) { lb = {}; } (window.__np = window.__np || []).push(lb); if (window.__npFail) return json({ code: '22023', message: 'no' }, 400);
        NEWP = NEWP.filter(function (r) { return r.id !== lb.p_id; }); if (PZ) PZ.need = PZ.need.filter(function (r) { return r.pid !== lb.p_id; }); return json(null); }
      if (m[1] === 'panel_home_seen' || m[1] === 'panel_feedback_set') { var hb = {}; try { hb = JSON.parse(init && init.body) || {}; } catch (e) { hb = {}; }   // P-010: what was read and done sticks
        if (hb.p_keys) RPC.panel_home_inbox.seen = RPC.panel_home_inbox.seen.concat(hb.p_keys); else RPC.panel_home_inbox.feedback.forEach(function (f) { if (f.id === hb.p_id) f.status = hb.p_status; }); }
      if (/^explore_(score|set_status|pay|unpay)$/.test(m[1])) { var xb = {}; try { xb = JSON.parse(init && init.body) || {}; } catch (e) { xb = {}; } if (window.__xpFail) return json({ message: 'x' }, 400);   // P-023
        var xe = T.explore_entries.find(function (r) { return r.id === xb.p_entry_id; }), xl = T.explore_leaderboard_admin.find(function (r) { return r.entry_id === xb.p_entry_id; });
        if (m[1] === 'explore_set_status') { xe.status = xb.p_status; xe.status_reason = xb.p_reason; if (xl) xl.status = xb.p_status; return json(null); }
        if (m[1] === 'explore_pay') { xe.paid_at = xb.p_day + 'T04:00:00Z'; xe.receipt_ref = xb.p_ref; return json({ ok: true }); } if (m[1] === 'explore_unpay') { xe.paid_at = null; xe.receipt_ref = null; return json({ ok: true }); }
        T.explore_scores = T.explore_scores.filter(function (r) { return !(r.entry_id === xb.p_entry_id && r.judge_id === ADMIN.id); }); T.explore_scores.push({ entry_id: xb.p_entry_id, judge_id: ADMIN.id, photos: xb.p_photos, captions: xb.p_captions, note: xb.p_note });
        if (!xl) T.explore_leaderboard_admin.push({ quest_id: xe.quest_id, entry_id: xe.id, social_handle: xe.social_handle, status: xe.status, flags: xe.flags, photos_avg: xb.p_photos, captions_avg: xb.p_captions, judges: 1, total_score: Math.round((xb.p_photos * 4 + xb.p_captions * 4 + 80 / 7) * 10) / 10 }); return json(null); }
      if (m[1] === 'panel_claim_owner' || m[1] === 'panel_claim_close') { var ob = JSON.parse(init.body);   // v290
        if (/[?&]owned=nosql/.test(location.search)) return json({ code: 'PGRST202', message: 'no function' }, 404); if (m[1] === 'panel_claim_owner') return json(ob.p_claim === id(4650) ? 'theirs' : 'other');
        if (window.__closeBad) return json({ message: 'x' }, 400); RPC.panel_place_claims = RPC.panel_place_claims.filter(function (x) { return x.id !== ob.p_claim; }); return json(true); }
      if (m[1] === 'panel_place_claims') { var hb = {}; try { hb = JSON.parse(init && init.body) || {}; } catch (e) { hb = {}; } if (hb.p_status === 'human_check') return json(/[?&]robot=1/.test(location.search) ? HC : []); }   // W-584
      if (m[1] in RPC) return json(RPC[m[1]]);
      log(raw, 'RPC'); return json(null);
    }
    if ((m = /^\/rest\/v1\/([a-z_]+)$/.exec(p))) return rest(url, init, m[1]);
    if ((m = /^\/functions\/v1\/([a-z-]+)$/.exec(p))) {
      var b = null; try { b = JSON.parse(init && init.body); } catch (e) { b = null; }
      if (FN[m[1]]) return json(FN[m[1]](b));
      log(raw, 'FN'); return json({ ok: true, items: [], rows: [], orders: [] });
    }
    if (/^\/auth\/v1\/user/.test(p)) return json(ADMIN);
    if (/^\/auth\/v1\/token/.test(p)) {
      window.__authTries++;
      if (window.__authTries <= AFAIL) return Promise.reject(new TypeError('Load failed'));
      if (AGONE) return new Response(JSON.stringify({ code: 'refresh_token_not_found', error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
      return json(SESSION);
    }
    if (/^\/auth\/v1\/logout/.test(p)) return new Response(null, { status: 204 });
    if (p === '/storage/v1/object/sign/explore-entries') { var xb = null; try { xb = JSON.parse(init && init.body); } catch (e) { xb = {}; } return json(((xb && xb.paths) || []).map(function (x) { return { path: x, signedURL: '/object/sign/explore-entries/' + x + '?token=fixture', error: null }; })); }
    if (p === '/storage/v1/object/sign/staff-uploads') { var sb = null; try { sb = JSON.parse(init && init.body); } catch (e) { sb = {}; } return json(((sb && sb.paths) || []).map(function (x) { return { path: x, signedURL: '/object/sign/staff-uploads/' + x + '?token=fixture', error: null }; })); }   // W-402
    if (p === '/storage/v1/object/sign/staff-receipts') { var rb = null; try { rb = JSON.parse(init && init.body); } catch (e) { rb = {}; } return json(((rb && rb.paths) || []).map(function (x) { return { path: x, signedURL: '/object/sign/staff-receipts/' + x + '?token=fixture', error: null }; })); }   // P-003
    if (p.indexOf('/storage/v1/object/sign/staff-receipts/') === 0) return new Response('fixture receipt', { status: 200 });
    if (p.indexOf('/storage/v1/object/sign/objective-proofs/') === 0) return json({ signedURL: p.replace('/storage/v1', '') + '?token=fixture' });   // W-463
    if (/^\/storage\/v1\/object\/sign\//.test(p)) return json({ signedURL: PIC });
    if (/^\/storage\/v1\/object\/list\//.test(p)) return json([]);
    if (window.__p002 && /^\/storage\/v1\/object\/order-drafts\//.test(p)) (window.__p002Puts = window.__p002Puts || []).push(p.split('/order-drafts/')[1]);   // P-002
    if (/^\/storage\/v1\//.test(p)) return json({ Key: p.replace(/^\/storage\/v1\/object\//, ''), Id: id(1300) });
    if (p === '/api/panel-order') {
      var ob = null; try { ob = JSON.parse(init && init.body); } catch (e) { ob = {}; }
      if (ob && window.__p002 && !/^inbox/.test(ob.action)) return orderDrafts(ob);   // P-002
      if (ob && ob.action === 'inbox_read' && window.__p001Inbox) { window.__p001Inbox.forEach(function (x) { if (x.id === ob.id) x.read_at = new Date().toISOString(); }); return json({ ok: true }); }   // P-010
      if (ob && ob.action === 'inbox_list' && window.__p001Inbox) return json({ ok: true, items: window.__p001Inbox });   // P-001
      if (ob && ob.action === 'inbox_list') return json({ ok: true, items: [
        { id: id(1400), kind: 'event_listed', title: 'Waiting fixture event', created_at: iso(NOW - 40 * 60000), read_at: null, test: false },
        { id: id(1401), kind: 'payment_received', title: 'RM200 from Fixture Org', created_at: iso(NOW - 5 * H), read_at: iso(NOW - 4 * H), test: false, amount_total: 20000, currency: 'myr' },
        { id: id(1402), kind: 'partner_joined', title: 'Fixture Org joined', created_at: iso(NOW - 26 * H), read_at: null, test: true },
        { id: id(1403), kind: 'event_live', title: 'Lantern Studio’s Paper lanterns workshop is live', created_at: iso(NOW - 2 * H), read_at: null, test: false },   // W-446: information items
        { id: id(1404), kind: 'claim_approved', title: 'Priya Nair now runs Bangsar Makers Market’s page', created_at: iso(NOW - 3 * H), read_at: null, test: false }] });
      if (ob && ob.action === 'delete_test') { if (window.__delFails || !/^cs_test_/.test(ob.session_id)) return json({ error: 'live_order' }, 409); window.__orGone = true; return json({ ok: true }); }   // a test order, for good
      if (ob && ob.action === 'list' && ob.test === true && window.__orGone) return json({ ok: true, due_today: 0, orders: [] });
      if (ob && ob.action === 'list' && ob.test === true) return json({ ok: true, due_today: 0, orders: [{ session_id: 'cs_test_fixture2712', email: 'qa@example.test', business: 'QA Kit 2712 - delete me', country: 'MY', currency: 'myr', amount_total: 26500, livemode: false, step: window.__or2712 || 'details_in', created_at: iso(NOW - H),
        items: [{ key: 'content_kit', qty: 1 }], ready_by: iso(NOW + 6 * D).slice(0, 10), guarantee: false, rounds_used: 0, extra_rounds_paid: 0, drafts_url: null, staff_note: '', checklist: [],
        contact_name: 'QA Tester', venue_name: 'QA Kit Night - delete me', venue_address: 'Central Market, Kuala Lumpur', event_date: iso(NOW + 58 * D).slice(0, 10), event_details: 'Doors open at 6 PM.\nLion dance at 8 PM.', brand_links: ['https://www.instagram.com/qakit/', 'javascript:alert(1)'], detail_photos: ['a', 'b'] }] });   // test orders, only when asked
      if (ob && ob.action === 'list') return json({ ok: true, due_today: 1, orders: (/[?&]ord=1/.test(location.search) ? ORD4() : []).concat([
        { session_id: 'cs_live_fixture0001', event_or_venue_id: (T.world_events[0] || {}).id, email: 'org@example.test', country: 'MY', currency: 'myr', amount_total: 20000, livemode: true, step: 'details_in',
          items: [{ key: 'content_kit', qty: 1 }], event_date: iso(NOW + 20 * D).slice(0, 10), ready_by: iso(NOW).slice(0, 10), guarantee: false, rounds_used: 0, extra_rounds_paid: 0,
          drafts_url: null, staff_note: '', checklist: [{ key: 'brief', label: 'Brief read', done: true, due: iso(NOW - D) }, { key: 'drafts', label: 'Drafts sent', done: false, due: iso(NOW + 2 * D) }] }]) });
      return json({ ok: true, items: [], orders: [], payments: [] });
    }
    if (p === '/api/place-search') return json({ results: [] });
    if (url.origin === location.origin && /^\/(field|icons|fonts|vendor|field-[a-z.]+)/.test(p)) return null;   // the page's own files
    log(raw, 'BLOCKED'); return json({ error: 'fixture mode: no network' }, 404);
  }

  var real = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var r = answer(input, init);
    return r === null ? real(input, init) : Promise.resolve(r);
  };
  // Pictures load past fetch, so a made-up file's link must not be on the live storage (Dex 28 Dec 11:04): here storage lives on this page's own address.
  var lib; Object.defineProperty(window, 'supabase', { configurable: true, get: function () { return lib; }, set: function (v) {
    lib = v; if (!v || !v.createClient) return; var make = v.createClient;
    lib = Object.assign({}, v, { createClient: function () { var c = make.apply(v, arguments), s = c.storage; s.url = location.origin + '/storage/v1'; Object.defineProperty(c, 'storage', { configurable: true, writable: true, value: s }); return c; } });
  } });
  window.__SUNA_FIXTURE__ = true;
  document.documentElement.setAttribute('data-fixture', '1');
})();
