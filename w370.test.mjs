// W-370 (Peyton's team, 6 Dec: places saved without a cover vanished; Panel said 'Saved') and W-371 ('Invalid Refresh
// Token: Already Used' sign-outs). One case per item, run against the Panel's own functions; where the database matters,
// against a fake db that behaves like `landmarks`' RLS (a select or update never sees an is_hidden row, admins
// included) and like the three W-370 server functions (claude/sql/20261207100000_w370_panel_hidden_places.sql).
// `node w370.test.mjs`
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
const block = (tag) => { const m = H.match(new RegExp('// ' + tag + ' logic begin[^\\n]*\\n([\\s\\S]*?)// ' + tag + ' logic end')); assert.ok(m, 'missing ' + tag + ' logic block'); return m[1]; };
let bad = 0;
const t = async (name, f) => { try { await f(); console.log('  ok   ' + name); } catch (e) { bad++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); } };
const J = (x) => JSON.parse(JSON.stringify(x));
const logic = () => { try { return block('W-370'); } catch { return ''; } };

/** The RLS-like fake: `rows` by id. select/update only ever see is_hidden = false rows; the three server functions
 *  see everything, as SECURITY DEFINER does, and publish the way panel_finish_hidden_place does. */
function fakeDb(rows, opts = {}) {
  const calls = [];
  const vis = (r) => r && r.is_hidden === false;
  const q = (table) => { const f = []; let upd = null, ins = null, ups = null; const b = {
    select() { return b; }, update(x) { upd = x; return b; }, insert(x) { ins = x; return b; }, upsert(x) { ups = x; return b; },
    eq(k, v) { f.push([k, v]); return b; }, is() { return b; }, maybeSingle() { b.single = true; return b; },
    then(res, rej) {
      calls.push({ table, upd, ins, ups, f });
      if (table === 'place_hints' && ins) {
        const err = opts.hintError ? opts.hintError(ins) : (rows[ins.landmark_id] ? null : { code: '23503', message: 'insert or update on table "place_hints" violates foreign key constraint "place_hints_landmark_id_fkey"' });
        return Promise.resolve({ data: null, error: err }).then(res, rej);
      }
      if (table === 'landmarks' && ups) {
        const clash = Object.values(rows).find((r) => r.id !== ups.id && r.name === ups.name && r.latitude === ups.latitude && r.longitude === ups.longitude);
        if (clash) return Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "unique_landmark_location"' } }).then(res, rej);
        rows[ups.id] = { ...(rows[ups.id] || {}), ...ups }; return Promise.resolve({ data: null, error: null }).then(res, rej);
      }
      const hit = Object.values(rows).filter((r) => vis(r) && f.every(([k, v]) => r[k] === v));
      if (upd) hit.forEach((r) => Object.assign(r, upd));
      const data = hit.map((r) => ({ ...r }));
      return Promise.resolve({ data: b.single ? (data[0] || null) : data, error: null }).then(res, rej);
    } }; return b; };
  const COLS = ['name', 'category', 'latitude', 'longitude', 'coordinate_source', 'coordinate_verified_at', 'city_id', 'description', 'address',
    'building_name', 'operating_hours', 'hours_source', 'hours_source_ref', 'hours_checked_at', 'last_verified_at', 'cover_image_url',
    'cover_source', 'cover_source_ref', 'photographer_name'];
  const unfinished = (r) => r && r.is_hidden && r.approval_status === 'pending' && !r.held_reason && !r.merged_into;
  return { rows, calls,
    from: (table) => q(table),
    storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: (p) => ({ data: { publicUrl: 'https://x.supabase.co/storage/v1/object/public/landmark-covers/' + p } }) }) },
    rpc: async (name, a) => {
      calls.push({ rpc: name, a: J(a) });
      if (opts.noRpc) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name } };
      if (name === 'panel_hidden_place') { const r = rows[a.p_id]; return { data: unfinished(r) ? { ...r } : null, error: null }; }
      if (name === 'panel_hidden_places') return { data: Object.values(rows).filter(unfinished).map((r) => ({ ...r, missing: [!r.cover_image_url && 'cover', !r.city_id && 'city'].filter(Boolean) })), error: null };
      if (name === 'panel_finish_hidden_place') {
        const extra = Object.keys(a.p_patch).filter((k) => !COLS.includes(k)); if (extra.length) return { data: { ok: false, reason: 'columns' }, error: null };
        const r = rows[a.p_id]; if (!r) return { data: { ok: false, reason: 'not_found' }, error: null };
        if (!r.is_hidden) return { data: { ok: false, reason: 'not_hidden' }, error: null };
        if (!unfinished(r)) return { data: { ok: false, reason: 'held' }, error: null };
        const ref = a.p_patch.hours_source_ref;
        if (ref != null && (ref.length < 3 || ref.length > 300)) return { data: null, error: { code: '23514', message: 'new row for relation "landmarks" violates check constraint "landmarks_hours_source_ref_check"' } };
        Object.assign(r, a.p_patch);
        let live = false;
        if (r.cover_image_url && r.name && r.category && r.city_id && r.latitude != null) { r.is_hidden = false; r.approval_status = 'approved'; live = true; }
        return { data: { ok: true, live, row: { ...r } }, error: null };
      }
      return { data: null, error: { message: 'no such function ' + name } };
    } };
}
const hiddenPlace = (extra) => ({ id: 'scrappy', name: 'Scrappy Dough', category: 'Culinary Spot', latitude: 1.30, longitude: 103.83, city_id: 'sg',
  description: 'Sourdough doughnuts.', cover_image_url: null, is_hidden: true, approval_status: 'pending', held_reason: null, merged_into: null,
  submitted_by: 'admin', origin: 'user', hours_source: 'admin', hours_source_ref: null, ...extra });

/** The Panel's upload path in a context: uploadOne and what it calls, with the network and the page stubbed. */
function uploader(db, { admin = true, placeQueued = false } = {}) {
  const ctx = { db, profile: { is_admin: admin, username: 'admin' }, session: { user: { id: 'admin' } }, console, URL, Promise, Date,
    cap: {}, fetch: async () => ({ ok: true }), placeInQueue: async () => !!placeQueued, queuedPlace: async () => (placeQueued ? (placeQueued === true ? { id: 'q', state: 'pending' } : placeQueued) : null),
    addManualPlace: async (item, row) => { db.rows[row.id] = { ...row, submitted_by: 'admin' }; return { ok: true, existing: false }; } };
  const names = ['uploadOne', 'uploadCountryWork', 'editPatch', 'writeEditedColumns', 'uploadPhotosToExistingPlace', 'coverAlreadyLanded', 'looksLikeAuthFailure', 'sameValue', 'ledgerClear',
    'finishHiddenPlace', 'addToMediaStrip'].filter((n) => H.search(new RegExp('function ' + n + '\\(')) >= 0);
  vm.runInNewContext([logic(), H.match(/const EDIT_NEVER = new Set\([\s\S]*?\]\);/)[0], ...names.map(fn),
    'Object.assign(this, { uploadOne, uploadCountryWork });'].join('\n'), ctx);
  return ctx;
}
const catchErr = async (p) => { try { await p; return null; } catch (e) { return e; } };

// ── (1) ──────────────────────────────────────────────────────────────────────────────────────────────────────────
await t('(1) before saving a place with no cover: “Add a cover photo (with its credit and source link) or this place stays hidden.”', () => {
  const els = {}; const $ = (id) => (els[id] = els[id] || { textContent: '', hidden: true, disabled: false });
  const ctx = { $, liveFix: { lat: 1 }, FAR_CITY_KM: 25, buildOperatingHours: () => null, photoMode: () => false,
    cap: { name: 'Scrappy Dough', lat: 1.3, lon: 103.8, category: 'Culinary Spot', cityId: 'sg', photos: [], hadCover: false, touched: new Set(), editing: false } };
  vm.runInNewContext([logic(), fn('isComplete'), fn('renderSaveState'), H.includes('function renderHiddenLine(') ? fn('renderHiddenLine') : ''].join('\n'), ctx);
  ctx.renderSaveState();
  assert.equal(els['save-why'].textContent, 'Add a cover photo (with its credit and source link) or this place stays hidden.');
  assert.equal(els['btn-save'].textContent, 'Save hidden');
  ctx.cap.photos = [{}]; ctx.renderSaveState();
  assert.equal(els['save-why'].textContent, 'Goes live straight away'); assert.equal(els['btn-save'].textContent, 'Save place');
  ctx.cap.photos = []; ctx.cap.cityId = null; ctx.cap.onServer = true; ctx.renderSaveState();
  assert.match(els['save-why'].textContent, /^Add a cover photo \(with its credit and source link\) or this place stays hidden\. It also needs a city/);
});
await t('(1) after saving, never a plain “Saved” for a hidden place: the line says it is hidden and what it needs', async () => {
  assert.match(H, /p\.textContent = hiddenLine\(savedMissing\); p\.hidden = false;/);
  assert.match(H, /savedNext \? p\.name \+ ' is saved' : ''/);
  // and when the queue lands it, the drain says it again
  const db = fakeDb({}); const u = uploader(db);
  const row = { ...hiddenPlace(), id: 'new1', name: 'Moonchild' };
  const made = await u.uploadOne({ id: 'new1', kind: 'place', editing: false, row, photos: [] });
  assert.deepEqual(J(made.stillHidden), ['cover']);
  assert.match(H, /if \(made && made\.stillHidden\) \{ const p = \$\('save-cityline'\); p\.textContent = \(item\.label \|\| 'That place'\) \+ ' is saved, but hidden\. ' \+ hiddenLine\(made\.stillHidden\);/);
});

// ── (2) ──────────────────────────────────────────────────────────────────────────────────────────────────────────
await t('(2) RLS-like db: a hidden place opens again in the editor (a plain select sees nothing)', async () => {
  const db = fakeDb({ scrappy: hiddenPlace() });
  const out = {};
  const noop = () => {}; const el = () => ({ value: '', textContent: '', hidden: true, setAttribute: noop, removeAttribute: noop, focus: noop });
  const ctx = { db, cities: [], blank: () => ({ photos: [], touched: new Set() }), locFromSource: () => 'manual', hoursFromOperating: () => ({}),
    NO_SET_HOURS: 'no set hours', $: el, document: { querySelectorAll: () => [] }, window: { scrollTo: noop },
    showSaveError: (m) => { out.err = m; }, pickNearestCity: noop, haversineKm: () => 0, flagResult: noop, clearNameResults: noop,
    renderCoverInfo: noop, renderLeaveEditing: noop, loadStoredMedia: async () => {}, renderThumbs: noop, renderHours: noop, renderHintKinds: noop,
    loadPlaceHints: async () => {}, renderLocation: noop, renderSticker: noop, switchTab: noop, nameSearchSettled: '', dupePickTarget: null, leaveArmed: false, cap: null };
  vm.runInNewContext([logic(), fn('openExisting')].join('\n'), ctx);
  await ctx.openExisting('scrappy');
  assert.equal(out.err, undefined, 'said: ' + out.err);
  assert.equal(ctx.cap.name, 'Scrappy Dough'); assert.equal(ctx.cap.wasHidden, true); assert.equal(ctx.cap.editing, true);
  assert.ok(db.calls.some((c) => c.rpc === 'panel_hidden_place'));
});
await t('(2) a reopened hidden place says what is missing in one line', () => {
  const els = {}; const $ = (id) => (els[id] = els[id] || { textContent: '', hidden: true });
  const ctx = { $, cap: { editing: true, wasHidden: true, coverURL: null, photos: [], name: 'Scrappy Dough', category: 'Culinary Spot', cityId: 'sg', lat: 1, lon: 1 } };
  vm.runInNewContext([logic(), fn('renderHiddenLine')].join('\n'), ctx);
  ctx.renderHiddenLine();
  assert.equal(els['hidden-line'].hidden, false); assert.equal(els['hidden-line'].textContent, 'Hidden until it has a cover photo.');
  assert.match(H, /<p class="err" id="hidden-line" role="status" hidden><\/p>/);
  assert.equal(vm.runInNewContext(logic() + '\nhiddenLine(["cover", "city"])', {}), 'Hidden until it has a cover photo and a city.');
});
await t('(2) RLS-like db: its owner attaches a cover after saving and that publishes it (a plain update would match 0 rows)', async () => {
  const db = fakeDb({ scrappy: hiddenPlace() });
  const u = uploader(db);
  const row = { id: 'scrappy', last_verified_at: '2026-12-07T00:00:00.000Z', cover_source: 'other', cover_source_ref: 'https://scrappydough.sg · CC BY 4.0', photographer_name: 'Scrappy Dough', _hadCover: false };
  const made = await u.uploadOne({ id: 'scrappy', kind: 'place', editing: true, wasHidden: true, row, photos: [{ photoId: 'p1', blob: {}, width: 1, height: 1 }] });
  assert.deepEqual(J(made), { liveNow: true });
  const r = db.rows.scrappy;
  assert.equal(r.is_hidden, false); assert.equal(r.approval_status, 'approved');
  assert.match(r.cover_image_url, /landmark-covers\/scrappy\/cover\.jpg$/);
  assert.deepEqual([r.cover_source, r.cover_source_ref, r.photographer_name], ['other', 'https://scrappydough.sg · CC BY 4.0', 'Scrappy Dough']);
  assert.ok(!db.calls.some((c) => c.table === 'landmarks' && c.upd), 'no plain update on a hidden row');
});
await t('(2) before the server functions are applied it says so, instead of “Saved”', async () => {
  const db = fakeDb({ scrappy: hiddenPlace() }, { noRpc: true });
  const u = uploader(db);
  const e = await catchErr(u.uploadOne({ id: 'scrappy', kind: 'place', editing: true, wasHidden: true, row: { id: 'scrappy', description: 'New words here.' }, photos: [] }));
  assert.ok(e, 'it threw'); assert.match(e.message, /^Didn’t save: The server can’t open hidden places yet/); assert.equal(e.final, true);
});

// ── (3) ──────────────────────────────────────────────────────────────────────────────────────────────────────────
await t("(3) Review places lists hidden places under 'Hidden: needs a cover', and a tap opens the editor", () => {
  assert.match(H, /<button class="chip" type="button" data-w="5" aria-pressed="false">Hidden: needs a cover<\/button>/);
  const ctx = {}; vm.runInNewContext([logic(), fn('rvUse'), fn('rvMissing'), fn('rvWhen'), fn('rvWave'), fn('rvLine')].join('\n'), ctx);
  const p = { hidden: true, missing: ['cover'], name: 'Bar Lira' };
  assert.equal(ctx.rvWave(p), 5); assert.equal(ctx.rvLine(p), 'Hidden until it has a cover photo.');
  assert.match(H, /const hidP = db\.rpc\('panel_hidden_places', \{ p_limit: 1000 \}\)/); assert.match(H, /const hid = await hidP;/);   // P-001 (14): started with the first read
  assert.match(H, /\.filter\(\(h\) => \(h\.missing \|\| \[\]\)\.includes\('cover'\)/);
  assert.match(H, /if \(p\.hidden\) \{ switchTab\('capture'\); openExisting\(p\.id\); return; \}/);
  assert.match(H, /const counts = \[1, 2, 3, 4, 5\]/);
});

// ── (4) ──────────────────────────────────────────────────────────────────────────────────────────────────────────
await t('(4) the credit sheet says a credited photo needs its source link', () => {
  assert.match(H, /<label for="cr-source" style="margin-top:10px">Source link<\/label>/);
  assert.match(H, /<p class="note" id="cr-source-note"[^>]*hidden>A credited photo needs its source link\.<\/p>/);
  const f = vm.runInNewContext(logic() + '\ncreditNeedsLink', {});
  assert.equal(f(true, 'Jane Tan', 'CC BY 2.0', '', false), true);
  assert.equal(f(true, 'Jane Tan', '', 'https://flickr.com/x', false), false);
  assert.equal(f(true, '', '', '', false), false);          // no credit at all: fine (listed in Needs a credit)
  assert.equal(f(true, 'Jane', 'CC BY 2.0', '', true), false);  // a Commons file is its own link
  assert.equal(f(false, 'admin', '', '', false), false);
});
await t('(4) a credited cover keeps its ref on create (landmarks_cover_source_has_ref): never dropped to null', () => {
  const { manualBody } = new Function(block('W-88') + '\nreturn { manualBody };')();
  const b = manualBody({ id: 'x', name: 'A', category: 'Other', latitude: 1, longitude: 2, cover_image_url: 'u', cover_source: 'other', cover_source_ref: '' }, false);
  assert.equal(b.manual.cover_source_ref, '');
  assert.ok(!('cover_source_ref' in manualBody({ id: 'x', name: 'A', category: 'Other', latitude: 1, longitude: 2, cover_source: 'user', cover_source_ref: null }, false).manual));
});
await t('(4) the hours source typed on create is kept (admin-add-place drops it, so the Panel writes it after)', async () => {
  const { manualBody } = new Function(block('W-88') + '\nreturn { manualBody };')();
  assert.equal(manualBody({ id: 'x', name: 'A', category: 'Other', latitude: 1, longitude: 2, hours_source_ref: 'https://a.sg/hours' }, false).manual.hours_source_ref, 'https://a.sg/hours');
  for (const hidden of [true, false]) {
    const db = fakeDb({}); const u = uploader(db);
    const row = { ...hiddenPlace(), id: 'n' + hidden, is_hidden: hidden, cover_image_url: hidden ? null : 'https://c', approval_status: hidden ? 'pending' : 'approved',
      operating_hours: { periods: [] }, hours_source: 'admin', hours_source_ref: 'https://tunglok.com/hours' };
    const made = await u.uploadOne({ id: row.id, kind: 'place', editing: false, row, photos: [] });
    assert.equal(made.note, undefined, made.note);
    assert.equal(db.rows[row.id].hours_source_ref, 'https://tunglok.com/hours', 'hidden ' + hidden);
  }
});
await t('(4)/(8) re-editing a hidden place’s hours source goes through the server function, trimmed, and never as ""', async () => {
  const db = fakeDb({ scrappy: hiddenPlace() }); const u = uploader(db);
  await u.uploadOne({ id: 'scrappy', kind: 'place', editing: true, wasHidden: true, row: { id: 'scrappy', hours_source_ref: '  https://scrappydough.sg  ', operating_hours: { periods: [] } }, photos: [] });
  assert.equal(db.rows.scrappy.hours_source_ref, 'https://scrappydough.sg');
  await u.uploadOne({ id: 'scrappy', kind: 'place', editing: true, wasHidden: true, row: { id: 'scrappy', hours_source_ref: '' }, photos: [] });
  assert.equal(db.rows.scrappy.hours_source_ref, null);
});

// ── (5) ──────────────────────────────────────────────────────────────────────────────────────────────────────────
await t('(5) a tip goes in only once its place row exists: held with an unsaved capture, queued behind a queued one', () => {
  const route = vm.runInNewContext(logic() + '\nhintRoute', {});
  assert.equal(route(false, false), 'hold'); assert.equal(route(false, true), 'queue'); assert.equal(route(true, true), 'queue'); assert.equal(route(true, false), 'insert');
  assert.match(H, /cap\.pendingHints = \(cap\.pendingHints \|\| \[\]\)\.concat\(\[row\]\);/);
  assert.match(H, /for \(const h of \(cap\.pendingHints \|\| \[\]\)\) await queueCountryWork\(\{ kind: 'place_hint', code: null, row: h \}, savedName\);/);
});
await t('(5) a refused tip insert is shown, not silently queued as “Hint queued.”', () => {
  assert.match(H, /if \(error\) \{ hintError\('Tip not saved: ' \+ \(error\.message \|\| 'the server said no'\) \+ '\.'\); return; \}/);
  assert.doesNotMatch(H, /hintNote\('Hint queued\.'\)/);
});

// ── (6) ──────────────────────────────────────────────────────────────────────────────────────────────────────────
await t('(6) RLS-like db: a queued place already there (409 / 23505) leaves the queue and says so', async () => {
  const db = fakeDb({ cfob: { id: 'cfob', name: 'Chock Full Of Beans', latitude: 1.3, longitude: 103.8, is_hidden: false } });
  const u = uploader(db, { admin: false });
  const e = await catchErr(u.uploadOne({ id: 'old', kind: 'place', editing: false, row: { id: 'old', name: 'Chock Full Of Beans', latitude: 1.3, longitude: 103.8, category: 'Cafe & Workspace' }, photos: [] }));
  assert.ok(e && e.drop, 'dropped'); assert.equal(e.message, 'Already in Suna. Removed from the queue.');
  assert.match(H, /if \(e\.drop\) \{ await idbDelete\('queue', item\.id\); queueDropped\(item\.label, message\); queueNotify\(item\.id, 'dropped', message\); continue; \}/);
  assert.match(H, /<p class="note" id="queue-dropped" role="status" hidden><\/p>/);
});
await t('(6) a queued tip whose place is not in Suna (409 / 23503) stops, and stays in the list with its text (P-055)', async () => {
  const db = fakeDb({}); const u = uploader(db, { placeQueued: false });
  const e = await catchErr(u.uploadCountryWork({ kind: 'place_hint', country: { row: { landmark_id: 'gone', body: 'Order the burnt cheesecake.', kind: 'order' } } }));
  assert.ok(e && e.final && e.gone && !e.drop && !e.hold, 'stopped, not dropped or held: ' + (e && e.message));
  assert.equal(e.message, 'Its place isn’t on Suna any more');
  // while its place is still in the queue it waits, spending nothing
  const u2 = uploader(fakeDb({}), { placeQueued: true });
  const e2 = await catchErr(u2.uploadCountryWork({ kind: 'place_hint', country: { row: { landmark_id: 'queued', body: 'x'.repeat(20) } } }));
  assert.ok(e2 && e2.hold && !e2.drop);
  // a tip that is already there (23505) leaves too
  const u3 = uploader(fakeDb({ p: { id: 'p', is_hidden: false } }, { hintError: () => ({ code: '23505', message: 'duplicate key value' }) }));
  const e3 = await catchErr(u3.uploadCountryWork({ kind: 'place_hint', country: { row: { landmark_id: 'p', body: 'x'.repeat(20) } } }));
  assert.ok(e3 && e3.drop); assert.equal(e3.message, 'This tip is already there. Removed from the queue.');
});

// ── (7) ──────────────────────────────────────────────────────────────────────────────────────────────────────────
await t('(7) location search never hangs: Apple that never answers gives way to OSM, and an OSM refusal or timeout is said', async () => {
  const ctx = { searchTrace: () => {}, APPLE_SEARCH_MS: 30, OSM_SEARCH_MS: 30, setTimeout, clearTimeout, Promise, encodeURIComponent };
  vm.runInNewContext([fn('withTimeout'), fn('searchBoth'), fn('searchOSM'), fn('searchFailLine')].join('\n'), ctx);
  ctx.searchApple = () => new Promise(() => {});                       // MapKit's callback never fires
  ctx.fetch = async () => ({ ok: false, status: 502 });
  const t0 = Date.now(); const e = await catchErr(ctx.searchBoth('Thalia cafe', null));
  assert.ok(Date.now() - t0 < 1000, 'answered quickly'); assert.equal(e && e.message, 'Search failed (502).');
  assert.equal(ctx.searchFailLine(e), 'Search failed (502). Paste a Maps link or use your location instead.');
  ctx.fetch = async () => ({ ok: false, status: 429 }); assert.equal((await catchErr(ctx.searchBoth('x', null))).message, 'Search is busy. Try again in a minute.');
  ctx.fetch = () => new Promise(() => {}); assert.equal((await catchErr(ctx.searchBoth('x', null))).message, 'Search didn’t answer in 10 seconds.');
  ctx.fetch = async () => ({ ok: true, json: async () => [{ name: 'A' }] }); assert.equal((await ctx.searchBoth('x', null)).length, 1);
  assert.match(H, /const guard = setTimeout\(\(\) => \{ searchTrace\('apple search timed out'\); resolve\(\[\]\); \}, APPLE_SEARCH_MS\);/);
  assert.match(H, /withTimeout\(fetch\('\/api\/mapkit-token'\), 6000, 'mapkit token timed out'\)/);
});

// ── (8) ──────────────────────────────────────────────────────────────────────────────────────────────────────────
await t('(8) the hours source: empty goes as NULL, trimmed, and over 300 (or under 3) is said plainly', () => {
  const f = vm.runInNewContext(logic() + '\nhoursRefValue', {});
  assert.deepEqual(J(f('')), { value: null, error: null }); assert.deepEqual(J(f('   ')), { value: null, error: null }); assert.deepEqual(J(f(null)), { value: null, error: null });
  assert.deepEqual(J(f('  https://a.sg  ')), { value: 'https://a.sg', error: null });
  assert.equal(f('x'.repeat(301)).error, 'The hours source is 301 characters. Keep it to 300.');
  assert.equal(f('ab').error, 'The hours source needs at least 3 characters.');
  assert.match(H, /const canSave = [\s\S]{0,200}&& !hoursRefBad;/);
});
await t('(8) RLS-like db: an item queued with an empty hours source (Chock Full Of Beans) saves it as NULL', async () => {
  const db = fakeDb({}); const u = uploader(db, { admin: false });
  await u.uploadOne({ id: 'c2', kind: 'place', editing: false, row: { id: 'c2', name: 'Chock Full Of Beans 2', latitude: 1.31, longitude: 103.81, category: 'Cafe & Workspace', hours_source_ref: '' }, photos: [] });
  const ups = db.calls.find((c) => c.ups); assert.equal(ups.ups.hours_source_ref, null);
  const e = await catchErr(u.uploadOne({ id: 'c3', kind: 'place', editing: false, row: { id: 'c3', name: 'C3', latitude: 1, longitude: 1, category: 'Other', hours_source_ref: 'y'.repeat(320) }, photos: [] }));
  assert.equal(e && e.message, 'Didn’t save: The hours source is 320 characters. Keep it to 300.'); assert.equal(e.final, true);
});

// ── W-371 ────────────────────────────────────────────────────────────────────────────────────────────────────────
const w371 = () => {
  const store = {};
  const ctx = { localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    sessionStorage: { setItem() {}, getItem: () => null, removeItem() {} }, JSON, String, session: null, store };
  let src; try { src = block('W-371'); } catch { src = ''; }
  vm.runInNewContext([src, 'let refreshUsedToken = null; let signedOutElsewhere = false;', (H.match(/const authStorage = \{[\s\S]*?\n\};/) || [''])[0],
    H.includes('function recoverNewerSession(') ? fn('recoverNewerSession') : '',
    'this.set = (u) => { refreshUsedToken = u; }; this.get = () => ({ refreshUsedToken, signedOutElsewhere, session });',
    'Object.assign(this, { authStorage: typeof authStorage === "undefined" ? null : authStorage, AUTH_KEY: typeof AUTH_KEY === "undefined" ? null : AUTH_KEY, SIGNED_OUT_ELSEWHERE: typeof SIGNED_OUT_ELSEWHERE === "undefined" ? null : SIGNED_OUT_ELSEWHERE });'].join('\n'), ctx);
  return ctx;
};
await t("W-371 an 'Already Used' refresh is recognised (message or code), and nothing else is", () => {
  const ctx = w371();
  assert.equal(typeof ctx.isAlreadyUsed, 'function');
  assert.equal(ctx.isAlreadyUsed(400, { code: 'refresh_token_already_used', msg: 'Invalid Refresh Token: Already Used' }), true);
  assert.equal(ctx.isAlreadyUsed(400, { error_description: 'Invalid Refresh Token: Already Used' }), true);
  assert.equal(ctx.isAlreadyUsed(400, { msg: 'Invalid Refresh Token: Refresh Token Not Found' }), false);
  assert.equal(ctx.isAlreadyUsed(500, { msg: 'Already Used' }), false);
  assert.match(H, /createClient\(SUPABASE_URL, SUPABASE_ANON_KEY,[\s\S]{0,200}?\{ auth: \{ storage: authStorage, storageKey: AUTH_KEY(, persistSession: true, autoRefreshToken: true)? \}, global: \{ fetch: authFetch \} \}\)/);
});
await t('W-371 before signing out it reads the newer session from storage once, and uses it', async () => {
  const ctx = w371();
  const key = ctx.AUTH_KEY; assert.equal(key, 'sb-voogrbonwmvfwtgzzrxc-auth-token');
  ctx.store[key] = JSON.stringify({ access_token: 'a2', refresh_token: 'r2', expires_at: 9e9 });
  ctx.set('r1');
  ctx.authStorage.removeItem(key);                    // supabase-js signing out after the refusal
  assert.ok(ctx.store[key], 'the newer session (r2) is kept');
  let sent = null;
  ctx.db = { auth: { setSession: async (s) => { sent = s; return { data: { session: { access_token: s.access_token } }, error: null }; } } };
  assert.equal(await ctx.recoverNewerSession(), true);
  assert.deepEqual(J(sent), { access_token: 'a2', refresh_token: 'r2' });
  assert.equal(ctx.get().signedOutElsewhere, false);
  assert.equal(await ctx.recoverNewerSession(), false, 'once');
});
await t("W-371 no newer session: signed out with 'You were signed out because this account signed in somewhere else'", async () => {
  const ctx = w371();
  ctx.store[ctx.AUTH_KEY] = JSON.stringify({ access_token: 'a1', refresh_token: 'r1' });
  ctx.set('r1');
  ctx.authStorage.removeItem(ctx.AUTH_KEY);
  assert.equal(ctx.store[ctx.AUTH_KEY], undefined, 'the used session is removed as before');
  ctx.db = { auth: { setSession: async () => assert.fail('nothing to set') } };
  assert.equal(await ctx.recoverNewerSession(), false);
  assert.equal(ctx.get().signedOutElsewhere, true);
  assert.equal(ctx.SIGNED_OUT_ELSEWHERE, 'You were signed out because this account signed in somewhere else');
  assert.match(H, /\$\('login-error'\)\.textContent = SIGNED_OUT_ELSEWHERE;/);
  assert.match(H, /bar\.textContent = signedOutElsewhere \? SIGNED_OUT_ELSEWHERE : SIGNED_OUT_MESSAGE;/);
  assert.match(H, /if \(refreshUsedToken && await recoverNewerSession\(\)\) return true;/);
});
await t('the versions agree (field.html BUILD and field-sw.js CACHE_VERSION)', () => {
  assert.match(H, /const BUILD = 'field-v\d+';/);
  assert.equal((readFileSync(new URL('./public/field-sw.js', import.meta.url), 'utf8').match(/CACHE_VERSION = '([^']+)'/) || [])[1], (readFileSync(new URL('./public/field.html', import.meta.url), 'utf8').match(/const BUILD = '([^']+)'/) || [])[1]);
});

if (bad) { console.log(`\n${bad} failed`); process.exit(1); }
console.log('\nall passed');
