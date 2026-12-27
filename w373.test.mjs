// W-373 (Ops - Design frame C, Brian 7 Dec 00:18): the Panel's Add an event / edit page and the CSV import.
// The Panel's own functions (the 'W-373 logic' block, plus wtLocal / wtIso / wtPinFrom / EV_CITIES) in a vm; the database
// is a fake that behaves like world_events: admins insert and update any status, a non-admin's select sees approved rows
// only, and approved needs a pin (world_events_approved_needs_coords). `node w373.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const H = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const fn = (name) => {
  const i = H.search(new RegExp('(?:async )?function ' + name + '\\('));
  assert.ok(i >= 0, 'missing function ' + name);
  let d = 0, j = H.indexOf('{', H.indexOf(')', i)); for (; j < H.length; j++) { if (H[j] === '{') d++; else if (H[j] === '}' && --d === 0) break; }
  return H.slice(i, j + 1);
};
let bad = 0;
const t = async (name, f) => { try { await f(); console.log('  ok   ' + name); } catch (e) { bad++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); } };
const J = (x) => JSON.parse(JSON.stringify(x));
function load() {
  const m = H.match(/\/\/ W-373 logic begin[^\n]*\n([\s\S]*?)\/\/ W-373 logic end/);
  assert.ok(m, 'missing the W-373 logic block');
  const ctx = { console, Date, JSON, Intl, Number, String, Math, Set, Map, Promise };
  vm.runInNewContext([H.match(/const EV_CITIES = \[[\s\S]*?\];/)[0], fn('wtLocal'), fn('wtLate'), fn('wtOpens'), fn('wtLastDay'), fn('wtIso'), fn('parseCoordsFromText'), fn('wtPinFrom'), m[1],
    'Object.assign(this, { EV_CITIES, ED_KINDS, CSV_COLS, edBlank, edDates, edSchedule, edValidate, edRow, edInsertRow, edPatch, edFromRow, edCard, edHoursText, edWrite, csvParse, csvTemplate, csvRead, csvDate, csvTime, csvHours, csvPrice, csvRowEd, csvCheck, csvExisting, csvSummary, csvAddDrafts, csvWhen });'].join('\n'), ctx);
  return ctx;
}
let L; try { L = load(); } catch (e) { L = null; console.log('  FAIL the W-373 logic block loads\n       ' + e.message); bad++; }
const need = () => { if (!L) throw new Error('no W-373 logic block'); return L; };

/** world_events with its RLS: admin = 'Admins have full access'; anyone else selects approved rows only. */
function fakeDb(rows, { admin = true } = {}) {
  const calls = [];
  const q = (table) => { const f = []; let upd = null, ins = null; const b = {
    select() { return b; }, update(x) { upd = x; return b; }, insert(x) { ins = x; return b; }, limit() { return b; }, maybeSingle() { b.single = true; return b; },
    eq(k, v) { f.push((r) => r[k] === v); return b; }, gte(k, v) { f.push((r) => r[k] >= v); return b; }, lte(k, v) { f.push((r) => r[k] <= v); return b; },
    then(res, rej) {
      calls.push({ table, upd: upd && J(upd), ins: ins && J(ins) });
      const vis = (r) => admin || r.status === 'approved';
      if (ins) {
        const list = Array.isArray(ins) ? ins : [ins];
        for (const r of list) if (r.status === 'approved' && (r.latitude == null || r.longitude == null)) return Promise.resolve({ data: null, error: { code: '23514', message: 'new row for relation "world_events" violates check constraint "world_events_approved_needs_coords"' } }).then(res, rej);
        const out = list.map((r) => { const row = { id: r.id || 'new-' + (Object.keys(rows).length + 1), ...r, status: admin ? r.status : 'pending' }; rows[row.id] = row; return row; });
        return Promise.resolve({ data: out.map((r) => ({ id: r.id, status: r.status })), error: null }).then(res, rej);
      }
      const hit = Object.values(rows).filter((r) => vis(r) && f.every((g) => g(r)));
      if (upd) {
        for (const r of hit) { const n = { ...r, ...upd }; if (n.status === 'approved' && (n.latitude == null || n.longitude == null)) return Promise.resolve({ data: null, error: { code: '23514', message: 'violates check constraint "world_events_approved_needs_coords"' } }).then(res, rej); }
        hit.forEach((r) => Object.assign(r, upd));
      }
      const data = hit.map((r) => ({ ...r }));
      return Promise.resolve({ data: b.single ? (data[0] || null) : data, error: null }).then(res, rej);
    } }; return b; };
  return { rows, calls, from: (table) => q(table) };
}
const filled = (x = {}) => Object.assign(need().edBlank('kuala-lumpur'), {
  title: 'Ultimate Music Crawl II with The klpac Symphonic Band', area: 'Sentul', kind: 'Music', start: '2026-12-12', end: '2026-12-13', same: false,
  days: { '2026-12-12': { open: '15:00', close: '18:00', closed: false }, '2026-12-13': { open: '15:00', close: 'late', closed: false } },
  venue: 'Pentas 1, klpac', lat: 3.1829, lng: 101.6884, price: 'paid', amount: '60', link: 'https://klpac.org/crawl', organiser: 'The klpac Symphonic Band',
  description: 'A walking concert through klpac.', credit: 'klpac', source: 'https://instagram.com/klpac' }, x);

// ── the form → world_events ──────────────────────────────────────────────────────────────────────────────────────
await t('each day\'s hours: day_hours per open day, Till late = 23:59 + late, period, KL times, currency from Malaysia', () => {
  const r = need().edRow(filled(), true);
  assert.deepEqual(J(r.day_hours), [{ date: '2026-12-12', start: '15:00', end: '18:00' }, { date: '2026-12-13', start: '15:00', end: '23:59', late: true }]);
  assert.equal(r.daily_start_time, null); assert.equal(r.daily_end_time, null);
  assert.equal(r.recurrence_type, 'period');
  assert.equal(r.start_time, '2026-12-12T07:00:00.000Z'); assert.equal(r.end_time, '2026-12-13T15:59:00.000Z');
  assert.equal(r.hours_text, 'Sat 12 Dec 3–6pm, Sun 13 Dec 3pm till late');
  assert.equal(r.price_type, 'paid'); assert.equal(r.price_amount, 60); assert.equal(r.price_currency, 'MYR');
  assert.equal(r.venue, 'Pentas 1, klpac, Sentul'); assert.equal(r.name, 'Ultimate Music Crawl II with The klpac Symphonic Band');
  assert.equal(r.source_url, 'https://klpac.org/crawl'); assert.equal(r.organizer_name, 'The klpac Symphonic Band'); assert.equal(r.image_credit, 'klpac');
  assert.equal(r.category, 'Music'); assert.equal('image_source_url' in r, false, 'no image_source_url until the column exists');
  assert.equal(need().edRow(filled(), true, { sourceCol: true }).image_source_url, 'https://instagram.com/klpac');
});
await t('a Closed day has no day_hours entry and says "closed"; the last open day ends the event', () => {
  const ed = filled({ end: '2026-12-14', days: { '2026-12-12': { open: '15:00', close: '18:00' }, '2026-12-13': { open: '', close: '', closed: true }, '2026-12-14': { open: '10:00', close: '12:00' } } });
  const r = need().edRow(ed, false);
  assert.deepEqual(J(r.day_hours).map((d) => d.date), ['2026-12-12', '2026-12-14']);
  assert.equal(r.hours_text, 'Sat 12 Dec 3–6pm, Sun 13 Dec closed, Mon 14 Dec 10am–12pm');
  assert.equal(r.end_time, '2026-12-14T04:00:00.000Z');
});
await t('same hours every day: daily_start/end_time; Till late leaves daily_end_time empty and says so in hours_text', () => {
  const r = need().edRow(filled({ same: true, open: '17:00', close: '22:00' }), true);
  assert.equal(r.daily_start_time, '17:00'); assert.equal(r.daily_end_time, '22:00'); assert.equal(r.day_hours, null);
  assert.equal(r.hours_text, 'Sat 12 to Sun 13 Dec, 5–10pm daily');
  const late = need().edRow(filled({ same: true, open: '17:00', close: 'late' }), true);
  assert.equal(late.daily_start_time, '17:00'); assert.equal(late.daily_end_time, null);
  assert.equal(late.hours_text, 'Sat 12 to Sun 13 Dec, 5pm till late daily'); assert.equal(late.end_time, '2026-12-13T15:59:00.000Z');
});
await t('one day: once, no daily window; no close = three hours (as Ops enters them); Singapore in SGD', () => {
  const r = need().edRow(filled({ city: 'singapore', start: '2026-12-05', end: '2026-12-05', same: true, open: '19:00', close: '', days: {} }), false);
  assert.equal(r.recurrence_type, 'once'); assert.equal(r.daily_start_time, null); assert.equal(r.day_hours, null);
  assert.equal(r.start_time, '2026-12-05T11:00:00.000Z'); assert.equal(r.end_time, '2026-12-05T14:00:00.000Z');
  assert.equal(r.hours_text, 'Sat 5 Dec, 7pm'); assert.equal(r.price_currency, 'SGD');
});
await t('price: Free → free, no amount; Not stated → unknown; Paid → the number', () => {
  const free = need().edRow(filled({ price: 'free', amount: '60' }), true);
  assert.equal(free.price_type, 'free'); assert.equal(free.price_amount, null);
  const ns = need().edRow(filled({ price: 'unknown', amount: '' }), true);
  assert.equal(need().edRow(filled({ entry: 'walk_in' }), true).entry_type, 'walk_in', 'W-410: the entry tag'); assert.equal(need().edRow(filled({ entry: '' }), true).entry_type, null, 'W-410: Not sure is null');
  assert.equal(ns.price_type, 'unknown'); assert.equal(ns.price_amount, null); assert.equal(ns.price_currency, 'MYR');
  assert.equal(need().edRow(filled({ city: 'melbourne', price: 'paid', amount: '25.50' }), true).price_currency, 'AUD');
});
await t('Publish = approved; Save as draft = pending; a new row says gathered_by ops', () => {
  assert.equal(need().edRow(filled(), true).status, 'approved');
  assert.equal(need().edRow(filled(), false).status, 'pending');
  assert.equal(need().edInsertRow(filled(), false).gathered_by, 'ops');
});

// ── validation ───────────────────────────────────────────────────────────────────────────────────────────────────
await t('validation lines, in the fewest words', () => {
  const v = (x, p = false) => J(need().edValidate(filled(x), p).map((m) => m[1]));
  assert.deepEqual(v({}), []);
  assert.deepEqual(v({ title: ' ' }), ['No title']);
  assert.deepEqual(v({ city: 'perth' }), ['Unknown city']);
  assert.deepEqual(v({ start: '', end: '' }), ['No start date']);
  assert.deepEqual(v({ end: '2026-12-01' }), ['Ends before it starts']);
  assert.deepEqual(v({ price: 'paid', amount: 'sixty' }), ['Price not a number']);
  assert.deepEqual(v({ link: 'http://klpac.org' }), ['Link must start with https://']);
  assert.deepEqual(v({ days: { '2026-12-12': { open: '18:00', close: '15:00' }, '2026-12-13': { open: '15:00', close: 'late' } } }), ['Closes before it opens']);
  assert.deepEqual(v({ days: { '2026-12-12': { closed: true }, '2026-12-13': { closed: true } } }), ['Every day is closed']);
  assert.deepEqual(v({ lat: null, lng: null }), []);
  assert.deepEqual(v({ lat: null, lng: null }, true), ['No address'], 'Publish needs the pin (world_events_approved_needs_coords)');
});
await t('description: 300 characters, and the count', () => {
  assert.deepEqual(J(need().edValidate(filled({ description: 'x'.repeat(300) }), false)), []);
  assert.deepEqual(J(need().edValidate(filled({ description: 'x'.repeat(301) }), false)), [['description', 'Over 300 characters']]);
  assert.match(H, /\$\('ed-count'\)\.textContent = n \+ ' \/ ' \+ ED_DESC_MAX;/);
  assert.match(H, /const ED_DESC_MAX = 300;/);
});
await t('a credited photo needs its source link too', () => {
  assert.deepEqual(J(need().edValidate(filled({ source: '' }), false)), [['source', 'A credited photo needs its source link too.']]);
  assert.deepEqual(J(need().edValidate(filled({ source: 'instagram.com/klpac' }), false)), [['source', 'Source link must start with https://']]);
  assert.deepEqual(J(need().edValidate(filled({ credit: '', source: '' }), false)), []);
  assert.match(H, /<p class="ed-full ed-note" id="ed-credit-note">A credited photo needs its source link too\.<\/p>/);
});

// ── editing an existing event ────────────────────────────────────────────────────────────────────────────────────
const live = () => ({ id: 'ev1', name: 'Founders Night', description: 'A night for founders.', category: 'Culture', latitude: 3.15, longitude: 101.71, image_url: 'https://x/event-photos/events/ev1.jpg',
  storage_path: 'events/ev1.jpg', image_credit: 'Suna', start_time: '2026-12-05T11:00:00Z', end_time: '2026-12-05T14:00:00Z', status: 'approved', daily_start_time: null, daily_end_time: null,
  recurrence_type: 'once', price_type: 'paid', price_amount: 20, price_currency: 'MYR', venue: 'Common Ground, Bukit Bintang', organizer_name: 'Common Ground', source_url: 'https://cg.com',
  hours_text: 'Sat 5 Dec, 7pm. Doors 6.30pm, RSVP', day_hours: null });
await t('an existing event opens as the form (city from its pin, KL time, area from the venue)', () => {
  const ed = need().edFromRow(live());
  assert.equal(ed.id, 'ev1'); assert.equal(ed.city, 'kuala-lumpur'); assert.equal(ed.start, '2026-12-05'); assert.equal(ed.end, '2026-12-05');
  assert.equal(ed.same, true); assert.equal(ed.open, '19:00'); assert.equal(ed.close, '22:00');
  assert.equal(ed.venue, 'Common Ground'); assert.equal(ed.area, 'Bukit Bintang'); assert.equal(ed.price, 'paid'); assert.equal(ed.amount, '20');
  assert.equal(ed.title, 'Founders Night'); assert.equal(ed.kind, 'Culture'); assert.equal(ed.link, 'https://cg.com'); assert.equal(ed.status, 'approved');
  const dh = need().edFromRow({ ...live(), start_time: '2026-12-06T07:00:00Z', end_time: '2026-12-08T04:00:00Z', day_hours: [{ date: '2026-12-06', start: '15:00', end: '18:00' }, { date: '2026-12-08', start: '10:00', end: '23:59', late: true }] });
  assert.equal(dh.same, false); assert.deepEqual(J(dh.days), { '2026-12-06': { open: '15:00', close: '18:00', closed: false }, '2026-12-07': { open: '', close: '', closed: true }, '2026-12-08': { open: '10:00', close: 'late', closed: false } });
});
await t('RLS-like db: an edit saves only what changed (Ops\'s own hours_text stays), as an admin', async () => {
  const db = fakeDb({ ev1: live() });
  const orig = need().edFromRow(db.rows.ev1), ed = J(orig);
  ed.price = 'unknown'; ed.amount = ''; ed.title = 'Founders Night KL';
  const r = await need().edWrite(db, ed, orig, true, {}, null);
  assert.equal(r.id, 'ev1');
  const upd = db.calls.find((c) => c.upd).upd;
  assert.deepEqual(Object.keys(upd).sort(), ['name', 'price_amount', 'price_type']);
  assert.equal(db.rows.ev1.price_type, 'unknown'); assert.equal(db.rows.ev1.hours_text, 'Sat 5 Dec, 7pm. Doors 6.30pm, RSVP'); assert.equal(db.rows.ev1.status, 'approved');
  // nothing changed: nothing sent
  const again = await need().edWrite(db, need().edFromRow(db.rows.ev1), need().edFromRow(db.rows.ev1), true, {}, null);
  assert.equal(again.same, true);
  // Save as draft on a live event takes it back to pending; and a change of hours rewrites the hours columns
  const o2 = need().edFromRow(db.rows.ev1), e2 = J(o2); e2.close = 'late';
  await need().edWrite(db, e2, o2, false, {}, null);
  assert.equal(db.rows.ev1.status, 'pending'); assert.equal(db.rows.ev1.hours_text, 'Sat 5 Dec, 7pm till late'); assert.equal(db.rows.ev1.end_time, '2026-12-05T15:59:00.000Z');
  // and it opens again from pending (admins see every status)
  const back = need().edFromRow(db.rows.ev1); assert.equal(back.close, 'late');
});
await t('RLS-like db: an update that matches no row is a failure, never "Saved"; Publish with no pin is refused before the db', async () => {
  const db = fakeDb({ ev1: { ...live(), status: 'pending' } }, { admin: false });
  const orig = need().edFromRow({ ...live(), status: 'pending' }), ed = J(orig); ed.title = 'X';
  await assert.rejects(need().edWrite(db, ed, orig, false, {}, null), /Not saved: not found, or not allowed/);
  assert.deepEqual(need().edValidate(need().edBlank(), true).map((m) => m[0]).includes('address'), true);
});
await t('RLS-like db: a new event is one insert with its own id, status by the button', async () => {
  const db = fakeDb({});
  const r = await need().edWrite(db, filled(), null, false, {}, 'new-id');
  assert.equal(r.id, 'new-id'); assert.equal(db.rows['new-id'].status, 'pending'); assert.equal(db.rows['new-id'].gathered_by, 'ops');
  const p = await need().edWrite(db, filled({ title: 'Other' }), null, true, {}, 'id2');
  assert.equal(p.status, 'approved');
  assert.equal(db.calls.filter((c) => c.ins).length, 2);
});
await t('the app card on the right uses the same data', () => {
  assert.deepEqual(J(need().edCard(filled())), { when: 'SAT 12 DEC, 3 PM', title: 'Ultimate Music Crawl II with The klpac Symphonic Band', at: 'At Pentas 1, klpac', price: 'From RM60' });
  assert.equal(need().edCard(filled({ price: 'free' })).price, 'Free');
  assert.equal(need().edCard(filled({ price: 'unknown' })).price, '');
});

// ── CSV ──────────────────────────────────────────────────────────────────────────────────────────────────────────
await t('CSV parsing: quoted commas, "" quotes, line breaks in quotes, CRLF, a BOM, blank lines', () => {
  const rows = need().csvParse('﻿title,venue,description\r\n"Jazz, Live","The ""Bee""","Line one\r\nline two"\r\n\r\nPlain,Bar,ok\n');
  assert.deepEqual(J(rows), [['title', 'venue', 'description'], ['Jazz, Live', 'The "Bee"', 'Line one\r\nline two'], ['Plain', 'Bar', 'ok']]);
  assert.deepEqual(J(need().csvParse('a,b\rc,d')), [['a', 'b'], ['c', 'd']]);
  assert.deepEqual(J(need().csvParse('a,,c')), [['a', '', 'c']]);
});
await t('the template has the 16 columns (kind added, Dex 7 Dec 03:3x), and it reads back as one ready row', () => {
  const tpl = need().csvTemplate();
  assert.equal(tpl.split('\r\n')[0], 'title,kind,city,area,start,end,hours,venue,address,price,link,organiser,description,photo URL,credit,source link');
  const r = need().csvRead(tpl); assert.equal(r.rows.length, 1);
  const c = need().csvCheck(r.rows, [], Date.parse('2026-12-07T00:00:00Z'));
  assert.equal(c[0].verdict, 'ready', c[0].why);
  assert.match(H, /<a id="csv-template" href="#" download="suna-events-template\.csv">Download the template<\/a>/);
  assert.deepEqual(J(need().csvRead('name,when\nx,y')), { error: 'Not the template: use Download the template' });
});
await t("kind: one of the Panel's kinds in any case; empty is Other; anything else is 'Unknown kind'", () => {
  const now = Date.parse('2026-12-07T00:00:00Z');
  const row = (kind) => need().csvRowEd({ title: 'Jazz Night', kind, city: 'Kuala Lumpur', start: '2026-12-12', end: '2026-12-12', hours: '8 PM to 11 PM', venue: 'Bar', price: 'Free' }, now);
  assert.equal(row('music').ed.kind, 'Music'); assert.ok(!row('Music').why);
  assert.equal(row('').ed.kind, need().edBlank().kind);
  assert.equal(row('Opera').why, 'Unknown kind');
});
await t('dates, times, hours and prices as people type them', () => {
  const now = Date.parse('2026-12-07T00:00:00Z');
  assert.equal(need().csvDate('2026-12-09', now), '2026-12-09'); assert.equal(need().csvDate('9/12/2026', now), '2026-12-09');
  assert.equal(need().csvDate('Wed 9 Dec 2026', now), '2026-12-09'); assert.equal(need().csvDate('9 December', now), '2026-12-09');
  assert.equal(need().csvDate('5 Jan', now), '2027-01-05'); assert.equal(need().csvDate('31/2/2026', now), null); assert.equal(need().csvDate('soon', now), null);
  assert.deepEqual(J(need().csvHours('5 PM till late')), { open: '17:00', close: 'late' });
  assert.deepEqual(J(need().csvHours('9:30 AM to 11 AM')), { open: '09:30', close: '11:00' });
  assert.deepEqual(J(need().csvHours('10:00-22:00')), { open: '10:00', close: '22:00' });
  assert.deepEqual(J(need().csvHours('7 PM')), { open: '19:00', close: '' });
  assert.equal(need().csvHours('evening'), null);
  assert.deepEqual(J(need().csvPrice('Free')), { price: 'free', amount: '' }); assert.deepEqual(J(need().csvPrice('')), { price: 'unknown', amount: '' });
  assert.deepEqual(J(need().csvPrice('Not stated')), { price: 'unknown', amount: '' }); assert.deepEqual(J(need().csvPrice('RM 20')), { price: 'paid', amount: '20' });
  assert.deepEqual(J(need().csvPrice('From S$15.50')), { price: 'paid', amount: '15.5' }); assert.equal(need().csvPrice('twenty'), null);
});
const CSV = [
  'title,city,area,start,end,hours,venue,address,price,link,organiser,description,photo URL,credit,source link',
  'Taman Connaught Night Market,Kuala Lumpur,Cheras,2026-12-09,,5 PM till late,Jalan Cerdas,,Free,,,,,,',
  'Little Librarian at the IAMM,Kuala Lumpur,,2026-12-09,,9:30 AM to 11 AM,IAMM,"3.1417, 101.6903",Free,,,,,,',
  'Explore and Squish at IAMM,KL,,8 Dec 2026,,10 AM to 12 PM,IAMM,,RM 20,,,,,,',
  'Christmas Jazz Night,Kuala Lumpur,,,,,,,Not stated,,,,,,',
  'Founders Night,Kuala Lumpur,,5 Dec 2026,,7 PM,Common Ground,,RM 20,,,,,,',
  'Perth Fair,Perth,,2026-12-10,,,,,,,,,,,',
  'Paid Thing,Singapore,,2026-12-10,,,,,twenty,,,,,,',
  'Bad Link,Singapore,,2026-12-10,,,,,,http://x.com,,,,,',
  'Long One,Singapore,,2026-12-10,,,,,,,,' + '"' + 'x'.repeat(301) + '"' + ',,,',
  'Credited,Singapore,,2026-12-10,,,,,,,,,https://p.com/a.jpg,Someone,',
  'Taman Connaught Night Market,Kuala Lumpur,,2026-12-09,,,,,,,,,,,',
].join('\r\n');
const existing = [{ id: 'old', name: 'founders night', start_time: '2026-12-05T11:00:00Z', latitude: 3.15, longitude: 101.71, status: 'approved' }];
await t('each row\'s verdict: Ready / what to fix / Already on Suna, skipped', () => {
  const c = need().csvCheck(need().csvRead(CSV).rows, existing, Date.parse('2026-12-07T00:00:00Z'));
  assert.deepEqual(J(c.map((x) => x.why)), ['Ready', 'Ready', 'Ready', 'No start date', 'Already on Suna, skipped', 'Unknown city', 'Price not a number',
    'Link must start with https://', 'Over 300 characters', 'A credited photo needs its source link too.', 'Same as row 1']);
  assert.deepEqual(J(c.map((x) => x.verdict)), ['ready', 'ready', 'ready', 'fix', 'dup', 'fix', 'fix', 'fix', 'fix', 'fix', 'fix']);
  assert.equal(c[1].ed.lat, 3.1417, 'an address that is a pin sets the pin');
  assert.equal(need().csvWhen(c[0].ed), 'Wed 9 Dec, 5 PM till late'); assert.equal(need().csvWhen(c[1].ed), 'Wed 9 Dec, 9:30 AM to 11 AM');
  assert.equal(need().csvWhen(c[2].ed), 'Tue 8 Dec, 10 AM to 12 PM');
  const s = need().csvSummary(c);
  assert.equal(s.button, 'Add 3 events as drafts'); assert.equal(s.line, '7 need fixing, 1 already listed.');
  assert.equal(need().csvSummary(c.slice(3, 5)).line, '1 needs fixing, 1 already listed.');
  assert.equal(need().csvSummary(c.slice(0, 1)).button, 'Add 1 event as a draft');
});
await t('RLS-like db: the duplicate check reads existing events with one select (any status, for an admin)', async () => {
  const db = fakeDb({ old: { ...existing[0], status: 'pending' }, far: { id: 'far', name: 'Founders Night', start_time: '2027-03-01T00:00:00Z', latitude: 3.15, longitude: 101.71, status: 'approved' } });
  const first = need().csvCheck(need().csvRead(CSV).rows, [], Date.parse('2026-12-07T00:00:00Z'));
  const ex = await need().csvExisting(db, first);
  assert.deepEqual(J(ex.map((r) => r.id)), ['old']);
  assert.equal(need().csvCheck(need().csvRead(CSV).rows, ex, Date.parse('2026-12-07T00:00:00Z'))[4].verdict, 'dup');
});
await t('RLS-like db: Add N as drafts inserts only the ready rows, as pending, once; each row says how it went', async () => {
  const db = fakeDb({});
  const c = need().csvCheck(need().csvRead(CSV).rows, existing, Date.parse('2026-12-07T00:00:00Z'));
  const n = await need().csvAddDrafts(db, c, {});
  assert.equal(n, 3);
  const ins = db.calls.filter((x) => x.ins).map((x) => x.ins);
  assert.deepEqual(J(ins.map((r) => r.name)), ['Taman Connaught Night Market', 'Little Librarian at the IAMM', 'Explore and Squish at IAMM']);
  assert.ok(ins.every((r) => r.status === 'pending' && r.gathered_by === 'ops'));
  assert.equal(ins[0].price_type, 'free'); assert.equal(ins[2].price_amount, 20); assert.equal(ins[2].price_currency, 'MYR'); assert.equal(ins[0].hours_text, 'Wed 9 Dec, 5pm till late');
  assert.deepEqual(J(c.map((x) => x.result || '')), ['Added', 'Added', 'Added', '', '', '', '', '', '', '', '']);
  assert.equal(await need().csvAddDrafts(db, c, {}), 0, 'a second press sends nothing');
  assert.equal(db.calls.filter((x) => x.ins).length, 3);
});
await t('a refused row says so and the others still land', async () => {
  const db = fakeDb({}); const orig = db.from; let k = 0;
  db.from = (tb) => { const b = orig(tb); const ins = b.insert; b.insert = (x) => { if (k++ === 1) { b.then = (res) => Promise.resolve({ data: null, error: { message: 'permission denied' } }).then(res); } return ins(x); }; return b; };
  const c = need().csvCheck(need().csvRead(CSV).rows, existing, Date.parse('2026-12-07T00:00:00Z'));
  assert.equal(await need().csvAddDrafts(db, c, {}), 2);
  assert.equal(c[1].result, 'Didn’t save: permission denied');
});
await t('the page: Add an event + Import from a CSV in Events, an Edit on every row, busy states, no double send', () => {
  assert.match(H, /<button class="ghost" type="button" id="ev-add">Add an event<\/button><button class="ghost" type="button" id="ev-csv">Import from a CSV<\/button>/);
  assert.match(H, /edit\.onclick = \(\) => openEventEditor\(row\.id\);/);
  assert.match(H, /'<div class="ed-acts"><button class="primary" type="button" id="ed-pub">Publish<\/button><button class="ghost" type="button" id="ed-draft">Save as draft<\/button>' \+ \(ed\.id && EV_DEL \? '<button class="ghost" type="button" id="ed-del">Delete<\/button>' : ''\) \+ '<\/div>'/);
  assert.match(H, /if \(edBusy \|\| !ed\) return;/); assert.match(H, /btn\.textContent = 'One moment…';/);
  assert.match(H, /if \(csvBusy \|\| !csvRows\.some\(\(x\) => x\.verdict === 'ready' && !x\.added\)\) return;\n  csvBusy = true; const b = \$\('csv-add'\); b\.disabled = true; b\.textContent = 'One moment…';/);
  assert.match(H, /<h1 id="csv-h">Import events from a CSV<\/h1>/);
  assert.match(H, /'<p class="og-sec">How it looks in the app<\/p>'|<p class="og-sec">How it looks in the app<\/p>/);
  assert.match(H, /\$\('ev-edit-screen'\)\.hidden = which !== 'edit';/);
  // the photo goes where the Panel's event photos go: event-photos, events\/<id>-<ms>.jpg
  assert.match(H, /const path = 'events\/' \+ newId \+ '-' \+ Date\.now\(\) \+ '\.jpg';\n      const \{ error \} = await db\.storage\.from\('event-photos'\)\.upload\(path, edPhoto, \{ contentType: 'image\/jpeg', upsert: false \}\);/);
});
await t('the versions agree (field.html BUILD and field-sw.js CACHE_VERSION)', () => {
  assert.match(H, /const BUILD = 'field-v\d+';/);
  assert.equal((readFileSync(new URL('./public/field-sw.js', import.meta.url), 'utf8').match(/CACHE_VERSION = '([^']+)'/) || [])[1], (readFileSync(new URL('./public/field.html', import.meta.url), 'utf8').match(/const BUILD = '([^']+)'/) || [])[1]);
});

console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
