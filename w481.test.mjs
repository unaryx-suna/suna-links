// W-481 / W-482 (OPS-441 (4), (5), (12)): Add a place. 'Already in Suna' matches say city and distance and only one
// within about 300 m opens on a tap (branches share names); typed / linked / searched pins keep their unverified source
// although admin-add-place stamps manual_entry_verified; OpenStreetMap hours are a hint with their source. `node w481.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const H = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const fn = (name) => { const i = H.indexOf('function ' + name + '('); assert.ok(i > 0, name); let d = 0, j = H.indexOf('{', i); for (; j < H.length; j++) { if (H[j] === '{') d++; else if (H[j] === '}' && !--d) break; } return H.slice(i, j + 1); };
const { knownPlaceWhere, knownPlaceNear, afterAddPatch } = new Function(fn('knownPlaceWhere') + fn('knownPlaceNear') + fn('afterAddPatch') + '\nreturn { knownPlaceWhere, knownPlaceNear, afterAddPatch };')();
let bad = 0;
const t = (n, f) => { try { f(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
const CITIES = [{ id: 'kl', name: 'Kuala Lumpur' }, { id: 'sj', name: 'Subang Jaya' }];
t('W-481: where = city and distance; unknown distance said so; no city, distance only', () => {
  assert.equal(knownPlaceWhere({ city_id: 'sj', km: 0.12 }, CITIES), 'Subang Jaya, 120 m away');
  assert.equal(knownPlaceWhere({ city_id: 'kl', km: 18.43 }, CITIES), 'Kuala Lumpur, 18.4 km away');
  assert.equal(knownPlaceWhere({ city_id: 'kl', km: null }, CITIES), 'Kuala Lumpur, distance unknown');
  assert.equal(knownPlaceWhere({ city_id: 'x', km: 2 }, CITIES), '2.0 km away');
});
t('W-481: only within 300 m is the same place; unknown distance is not', () => {
  assert.equal(knownPlaceNear({ km: 0.3 }), true); assert.equal(knownPlaceNear({ km: 0.31 }), false);
  assert.equal(knownPlaceNear({ km: 18 }), false); assert.equal(knownPlaceNear({ km: null }), false);
});
t('W-481: far rows are not buttons; they say "Same name in Suna" and carry their own "Open that one"', () => {
  const r = fn('renderNameResults');
  assert.match(r, /if \(!picking && !knownPlaceNear\(r\)\)/);
  assert.match(r, /f\.className = 'opt far'/); assert.match(r, /Same name in Suna/); assert.match(r, /Open that one/);
  assert.match(r, /Already in Suna<\/strong>, open it instead: /);
  assert.doesNotMatch(r, /—/, 'no em dash in the copy');
});
t('W-482: a typed, linked or searched pin is put back after admin-add-place; a verified one and nothing else leave it', () => {
  assert.deepEqual(afterAddPatch({ coordinate_source: 'manual_entry_unverified' }), { coordinate_source: 'manual_entry_unverified', coordinate_verified_at: null });
  assert.deepEqual(afterAddPatch({ coordinate_source: 'osm_nominatim', hours_source_ref: 'https://x.my' }), { hours_source_ref: 'https://x.my', coordinate_source: 'osm_nominatim', coordinate_verified_at: null });
  assert.equal(afterAddPatch({ coordinate_source: 'manual_entry_verified' }), null);
  assert.equal(afterAddPatch({}), null);
  assert.match(H, /const fix = afterAddPatch\(row\);\s*if \(fix && !made\.existing\)/);
  assert.match(H, /panel_finish_hidden_place', \{ p_id: row\.id, p_patch: fix \}/);
});
t("W-481 (12): OpenStreetMap hours are a hint naming the source, with 'Copy into the hours', never 'use it'", () => {
  assert.match(H, /<p class="sub osm-hint" id="osm-hours" hidden><span id="osm-hours-t"><\/span> <button type="button" class="linkish" id="osm-hours-fill">Copy into the hours<\/button><\/p>/);
  assert.match(H, /'OpenStreetMap lists ' \+ raw \+ '\. It’s often out of date, so check with the place first\.'/);
  assert.doesNotMatch(H, /OSM says/);
});
t('W-484: tip examples only from the same category, as a list to read (no button that fills the box); none without a category', () => {
  const f = fn('loadHintStarters');
  assert.match(f, /navigator\.onLine && cap\.category\)/);
  assert.match(f, /select\('body,landmarks!inner\(category\)'\)[\s\S]*\.eq\('landmarks\.category', cap\.category\)/);
  assert.doesNotMatch(f, /createElement\('button'\)|hint-body'\)\.value = /);
  assert.match(f, /'For example, at other ' \+ cap\.category\.toLowerCase\(\) \+ ' places:'/);
  assert.match(H, /renderSaveState\(\);\s*loadHintStarters\(\);   \/\/ W-484: examples follow the category/);
});
t('W-484: tips added before Save are listed with Remove; Remove takes it out of what Save queues', () => {
  const f = fn('renderPendingHints');
  assert.match(f, /cap\.pendingHints \|\| \[\]\)\.forEach/); assert.match(f, /' \(saves with the place\)'/); assert.match(f, /cap\.pendingHints\.splice\(i, 1\); renderPendingHints\(\)/);
  assert.match(H, /hintNote\('Tip added\. It saves with the place\.'\); clearBody\(\); renderPendingHints\(\); return;/);
  // run it on a tiny DOM stand-in
  const made = []; const el = (tag) => { const o = { tag, children: [], className: '', textContent: '', attrs: {}, append(...c) { this.children.push(...c); }, appendChild(c) { this.children.push(c); }, setAttribute(k, v) { this.attrs[k] = v; }, remove() { list.children = list.children.filter((x) => x !== o); } }; made.push(o); return o; };
  const list = { children: [], querySelectorAll() { return this.children.filter((x) => x.className.includes('hint-pending')); }, appendChild(c) { this.children.push(c); } };
  const cap = { pendingHints: [{ kind: 'order', body: 'Get the ayam gepuk' }, { kind: 'order', body: 'Cash only' }] };
  const notes = [];
  const run = new Function('cap', '$', 'document', 'HINT_KINDS', 'hintNote', fn('renderPendingHints') + '\nreturn renderPendingHints;')(cap, () => list, { createElement: el }, [{ kind: 'order', label: 'What to order' }], (m) => notes.push(m));
  run();
  assert.deepEqual(list.children.map((d) => d.children[1].textContent), ['Get the ayam gepuk', 'Cash only']);
  assert.equal(list.children[0].children[0].textContent, 'What to order (saves with the place)');
  list.children[0].children[2].onclick();
  assert.deepEqual(cap.pendingHints.map((h) => h.body), ['Cash only']);
  assert.deepEqual(list.children.map((d) => d.children[1].textContent), ['Cash only']); assert.deepEqual(notes, ['Removed.']);
});
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
