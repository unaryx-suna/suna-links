// Dex 7 Dec 23:4x (1)(2): Turn down on every listing; the queue draws as soon as its own reads land (row-shaped
// loading rows until then); the pin map draws the listing's city before a pin is set; Events has Pending and a
// server search. Browser checks: claude/qa/web/panel-fixture/turndown.mjs and queue-first-paint.mjs. `node panel-turndown.test.mjs`
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const H = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const { mapParams, snapshotPath } = await import('./api/map.js');
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
const fnSrc = (name) => { const i = H.indexOf('function ' + name + '('); let d = 0, j = H.indexOf('{', H.indexOf(')', i)); for (let k = j; k < H.length; k++) { if (H[k] === '{') d++; else if (H[k] === '}' && --d === 0) return H.slice(i, k + 1); } };
const wtCityFor = new Function(fnSrc('wtCityFor') + '; return wtCityFor;')();
const C = [{ id: 1, name: 'Kuala Lumpur', latitude: 3.14, longitude: 101.69 }, { id: 2, name: 'Singapore', latitude: 1.35, longitude: 103.82 },
  { id: 3, name: 'Petaling Jaya', latitude: 3.1, longitude: 101.6 }, { id: 4, name: 'Melbourne', latitude: -37.8, longitude: 144.96 }, { id: 5, name: 'Ipoh', latitude: null, longitude: null }];

await t('(1) every listing with an event row has Turn down in its pane, complete or not; the reason box is always drawn', () => {
  // P-001 (2), (3): every listing (ready or missing info) has Turn down, Fix it myself and Approve in its footer.
  assert.match(H, /if \(it\.kind === 'ready' \|\| it\.kind === 'fix'\) actions = [^\n]*data-wt-do="down" data-wt="' \+ k \+ '">Turn down<\/button>' \+ fixBtn/);
  assert.match(H, /'<div id="wt-why-box" hidden><textarea class="wt-why" id="wt-why"/);
  assert.match(H, /else if \(p\.what === 'down'\) r = await db\.from\('world_events'\)\.update\(\{ status: 'rejected', review_note: p\.why \}\)\.eq\('id', p\.it\.e\.id\)\.eq\('status', 'pending'\)/);
});
await t('(2) the queue: claims, orders and panel_waiting_reads start with the reads, the queue draws once, then on each', () => {
  const lw = fnSrc('loadWait');
  assert.ok(lw.indexOf('const sidePs = [') < lw.indexOf('await Promise.all(['), 'side reads start first');
  assert.match(lw, /draw\(false\);\n\s*sidePs\.forEach\(\(p\) => p\.then\(\(\) => draw\(true\)\)\);\n\s*await Promise\.all\(sidePs\);/);
  assert.doesNotMatch(lw, /await loadClaims\(false\)|await loadOrders\(false\)/);
  assert.match(lw, /return wtPending \? kept\.filter\(\(x\) => x\.key !== wtPending\.it\.key\) : kept;/, 'a decision in its Undo window stays off');
  assert.match(H, /if \(keepDetail && wtSel && \$\('wt-detail'\)\.contains\(document\.activeElement\)\)/, 'a late read never redraws the pane being typed in');
  assert.match(H, /else \{ wtSkel\('wt-need'\); wtSkel\('wt-ai'\); \} loadWait\(true\);/);
  assert.match(fnSrc('wtSkel'), /wt-row wt-sk[\s\S]*wt-th[\s\S]*<i><\/i><i><\/i><i><\/i>/);
});
await t('(2) pin map with no pin: the city named in the venue line (longest wins), else the Panel\'s city, else KL; never a city without coordinates', () => {
  assert.equal(wtCityFor({ venue: 'Zepp, Singapore' }, C, null).id, 2);
  assert.equal(wtCityFor({ venue: 'Atria Mall, Petaling Jaya, Kuala Lumpur' }, C, null).id, 3);
  assert.equal(wtCityFor({ venue: 'Some hall' }, C, 4).id, 4);
  assert.equal(wtCityFor({ venue: 'Some hall' }, C, null).id, 1);
  assert.equal(wtCityFor({ venue: 'Ipoh old town' }, C, null).id, 1, 'Ipoh has no coordinates');
  assert.equal(wtCityFor({ venue: 'Singaporean food fair' }, C, null).id, 1, 'whole words only');
  assert.equal(wtCityFor({ venue: 'x' }, [], null), null);
  assert.match(H, /: town \? wtMapSlot\(town\.latitude, town\.longitude, false, town\.name \+ ' on a map, no pin yet'\)/);   // P-001 (6): the live map, the snapshot only as fallback
  assert.match(H, /'&w=560&h=180' \+ \(pin === '1' \? '' : '&pin=0'\)/);
});
await t('(2) /api/map?pin=0: a city view (zoom 11) with no pin; without it, the pin at zoom 15 as before', () => {
  const a = mapParams('/api/map?lat=3.14&lng=101.69&w=560&h=180&pin=0'); assert.equal(a.pin, false);
  const pa = snapshotPath(a, 'T', 'K'); assert.match(pa, /z=11/); assert.doesNotMatch(pa, /annotations/);
  const b = mapParams('/api/map?lat=3.14&lng=101.69&w=560&h=180'); assert.equal(b.pin, undefined);
  const pb = snapshotPath(b, 'T', 'K'); assert.match(pb, /z=15/); assert.match(pb, /annotations/);
  assert.equal(mapParams('/api/map?lat=3.14&lng=101.69&pin=1').pin, undefined, 'only pin=0 turns it off');
});
await t('(2) Events: a Pending chip, every upcoming pending listing loaded, and a server name search past the loaded rows', () => {
  assert.match(H, /<button class="chip" id="ev-filter-pending" aria-pressed="false">Pending<\/button>/);
  assert.match(H, /if \(evFilter === 'pending'\) rows = rows\.filter\(\(r\) => r\.status === 'pending'\);/);
  assert.match(fnSrc('loadEventList'), /\.eq\('status', 'pending'\)[\s\S]*\.limit\(300\)/);
  assert.match(fnSrc('evSearch'), /\.ilike\('name', pat\)/);
  assert.match(H, /\$\('ev-search'\)\.oninput = \(\) => \{ renderEventList\(\); evSearch\(\); \};/);
  const evMerge = new Function(fnSrc('evMerge') + '; return evMerge;')();
  assert.deepEqual(evMerge([{ id: 1, start_time: '2027-01-02' }], [{ id: 1, start_time: '2027-01-02' }, { id: 2, start_time: '2027-01-01' }]).map((r) => r.id), [2, 1]);
});
await t('HOTFIX field-v90: a draw asked for while the boot\'s badge-only load runs is kept, so the queue never sits on loading rows', () => {
  const lw = fnSrc('loadWait');
  assert.match(lw, /if \(render\) wtWantRender = true;\n\s*if \(wtBusy\) return;/);
  assert.match(lw, /if \(render \|\| wtWantRender\) renderWait\(late\);/);
  assert.match(lw, /if \(render \|\| wtWantRender\) renderWait\(true\);\n\s*wtWantRender = false;/);
});
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
