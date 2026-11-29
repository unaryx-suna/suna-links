// W-362 (Peyton's team, Brian: 'make the bug fix a high priority'): Panel fixes (a)-(j). `node w362.test.mjs`
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const grab = (re) => { const m = html.match(re); assert.ok(m, 'missing ' + re); return m[0]; };
const fn = (name) => grab(new RegExp('function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}'));
const ctx = { URL };
vm.runInNewContext([
  fn('queueOrder'), 'const CITIES_TTL_MS = 10 * 60e3;', fn('citiesStale'), fn('mergeLine'), fn('unmergeLine'), 'async ' + fn('unmergeSteps'), grab(/const pmCredit = [\s\S]*?\};/),
  fn('commonsFileFromLink'), fn('commonsLicence'), grab(/const CR_LICENCES = [^\n]+/), fn('normTime'), grab(/const shownTime = [^\n]+/),
].join('\n') + '\nObject.assign(this, { queueOrder, citiesStale, mergeLine, unmergeLine, unmergeSteps, pmCredit, commonsFileFromLink, commonsLicence, CR_LICENCES, normTime, shownTime });', ctx);
const { creditLine } = await import('./api/_placemedia.js');
let bad = 0;
const t = (n, f) => { try { f(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
const J = (x) => JSON.parse(JSON.stringify(x));

t('(a) a drain sends places first, then other work, then tips; otherwise the stored order', () => {
  const q = [{ id: 1, kind: 'place_hint' }, { id: 2, kind: 'country_food' }, { id: 3 }, { id: 4, kind: 'place' }, { id: 5, kind: 'place_hint' }];
  assert.deepEqual(J(ctx.queueOrder(q)).map((x) => x.id), [3, 4, 2, 1, 5]);
});
t('(a) a tip whose place is not on the server yet waits (no attempt spent), on the fkey error only', () => {
  assert.match(html, /if \(error && \/place_hints_landmark_id_fkey\/\.test\(error\.message \|\| ''\)\) \{ const e = new Error\('Waiting for its place to save first\.'\); e\.hold = true; throw e; \}/);
  assert.match(html, /if \(e\.hold\) \{ item\.state = 'pending'; item\.lastError = message; await idbPut\('queue', item\); queueNotify\(item\.id, 'pending', message\); continue; \}/);
  assert.match(html, /const items = queueOrder\(await idbAll\('queue'\)\);/);
});
t('(b) the city list is refetched after 10 minutes, or when the Panel build changes', () => {
  const now = 1e12;
  assert.equal(ctx.citiesStale(null, now, 'field-v81'), true);
  assert.equal(ctx.citiesStale({ at: now - 5 * 60e3, build: 'field-v81' }, now, 'field-v81'), false);
  assert.equal(ctx.citiesStale({ at: now - 11 * 60e3, build: 'field-v81' }, now, 'field-v81'), true);
  assert.equal(ctx.citiesStale({ at: now - 60e3, build: 'field-v78' }, now, 'field-v81'), true);
  assert.match(html, /async function cacheSet\(key, value\) \{ await idbPut\('cache', \{ key, value, at: Date\.now\(\), build:/);
});
t('(c) every Panel place filter by city is by id (Finish these, Review places), never by name', () => {
  assert.match(html, /if \(scope\.startsWith\('city:'\)\)\s+return q\.eq\('city_id', scope\.slice\(5\)\);/);
  assert.match(html, /\.eq\('city_id', cityId\)\.eq\('is_hidden', false\)/);
  assert.doesNotMatch(html, /from\('landmarks'\)[^;]*\.(eq|ilike)\('city(_name)?',/);
});
t('(d) admins merge with merge_landmarks after a 6 s Undo; Unmerge clears merged_into only where it still points there', () => {
  assert.match(ctx.mergeLine({ name: 'Botanic Gardens of Sydney' }, { name: 'Royal Botanic Garden Sydney' }), /^Merge “Botanic Gardens of Sydney” into “Royal Botanic Garden Sydney”\? .*6 seconds to undo\.$/);
  assert.match(html, /db\.rpc\('merge_landmarks', \{ p_keep: keep\.id, p_dupe: dupe\.id \}\)/);
  assert.match(html, /const MERGE_UNDO_MS = 6000;/);
  assert.match(html, /update\(fields\)\.eq\('id', dupe\.id\)\.eq\('merged_into', keep\.id\)/);
  assert.doesNotMatch(html, /is_hidden: false \}\)\.eq\('id', dupe\.id\)/);
  // Dex 11:1x: the duplicate's is_hidden is read BEFORE merge_landmarks (which hides it) and kept for Unmerge.
  const dm = html.slice(html.indexOf('async function doMerge('), html.indexOf('function unmergeLine('));
  assert.ok(dm.indexOf("select('is_hidden')") > 0 && dm.indexOf("select('is_hidden')") < dm.indexOf("rpc('merge_landmarks'"));
  assert.match(dm, /confirmUnmerge\(dupe, keep, wasHidden\)/);
  assert.match(html, /if \(!profile \|\| !profile\.is_admin\) \{/);
});
t('(e) the video credit says the licence once (Panel and place page)', () => {
  for (const f of [ctx.pmCredit.bind(null), (g) => creditLine(g.credit, g.licence)]) {
    assert.equal(f({ credit: 'Video: Anass Sedrati / Wikimedia Commons, CC BY-SA 4.0', licence: 'CC BY-SA 4.0' }).replace(/^Video: /, ''), 'Anass Sedrati / Wikimedia Commons, CC BY-SA 4.0');
    assert.equal(f({ credit: 'Jane Tan', licence: 'CC BY 2.0' }), 'Jane Tan, CC BY 2.0');
    assert.equal(f({ credit: 'Jane Tan', licence: '' }), 'Jane Tan');
  }
  assert.match(readFileSync(new URL('./api/_placemedia.js', import.meta.url), 'utf8'), /credit: creditLine\(bare\(v\.credit\), v\.licence\)/);
});
t('(f) Replace poster: an image upload next to the video; the video and credit kept', () => {
  assert.match(html, /<input id="in-pm-poster" type="file" accept="image\/\*" hidden>/);
  assert.match(html, /pb\.textContent = 'Replace poster';/);
  assert.match(html, /pmSave\(\{ video: \{ \.\.\.cap\.video, poster_url: url, poster_path: pp \} \}, 'Poster replaced\.'\)/);
});
t('(g) a city picked while Review places is loading is loaded next, and stale results are dropped', () => {
  assert.match(html, /if \(rvBusy\) \{ rvAgain = true; return; \}/);
  assert.match(html, /if \(\$\('rv-city'\)\.value !== cityId\) \{ rvAgain = true; return; \}/);
  assert.match(html, /finally \{ rvBusy = false; if \(rvAgain\) \{ rvAgain = false; loadReview\(\); \} \}/);
});
t('(h) licences: CC BY 2.5, CC BY 3.0, CC BY-SA 2.0 and Public domain in the list and the menu', () => {
  for (const l of ['CC BY 2.5', 'CC BY 3.0', 'CC BY-SA 2.0', 'Public domain']) { assert.ok(ctx.CR_LICENCES.includes(l), l); assert.ok(html.includes('<option>' + l + '</option>'), 'menu ' + l); }
});
t('(i) Commons links: file page, mobile, upload, thumb, transcoded video, index.php?title=, #/media/ (encoded)', () => {
  const f = ctx.commonsFileFromLink;
  assert.equal(f('https://commons.wikimedia.org/wiki/File:Singapore-Sentosa_Cable_Car_in_2023_03.jpg'), 'Singapore-Sentosa Cable Car in 2023 03.jpg');
  assert.equal(f('https://upload.wikimedia.org/wikipedia/commons/4/4d/Singapore-Sentosa_Cable_Car_in_2023_03.jpg'), 'Singapore-Sentosa Cable Car in 2023 03.jpg');
  assert.equal(f('https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/A_b.jpg/320px-A_b.jpg'), 'A b.jpg');
  assert.equal(f('https://upload.wikimedia.org/wikipedia/commons/transcoded/a/ab/Clip.webm/Clip.webm.720p.vp9.webm'), 'Clip.webm');
  assert.equal(f('https://commons.m.wikimedia.org/wiki/File:Merlion_Park.jpg'), 'Merlion Park.jpg');
  assert.equal(f('https://commons.wikimedia.org/w/index.php?title=File:Foo_bar.jpg'), 'Foo bar.jpg');
  assert.equal(f('https://en.wikipedia.org/wiki/X#/media/File:Caf%C3%A9_x.jpg'), 'Café x.jpg');
  assert.equal(f('https://example.com/File:x.jpg'), null);
});
t("(i) Commons licences map onto the menu ('CC BY-SA 2.0', 'CC0', 'Public domain'); anything else as given", () => {
  assert.deepEqual(['CC BY-SA 2.0', 'cc-by-sa-4.0', 'CC BY 2.5', 'CC0', 'Public domain', 'PD-self', 'CC BY 3.0 AU', 'GFDL'].map(ctx.commonsLicence),
    ['CC BY-SA 2.0', 'CC BY-SA 4.0', 'CC BY 2.5', 'CC0', 'Public domain', 'Public domain', 'CC BY 3.0 AU', 'GFDL']);
});
t('(j) hours: 24:00 closes at midnight (stored 00:00, shown 24:00); not as an opening time; typed forms accepted', () => {
  assert.equal(ctx.normTime('24:00', true), '00:00'); assert.equal(ctx.normTime('24:00', false), null);
  assert.equal(ctx.shownTime('00:00', true), '24:00'); assert.equal(ctx.shownTime('00:00', false), '00:00');
  assert.deepEqual(['9', '9:30', '0930', '18.00', '23:59', '25:00', '12:60', 'x'].map((v) => ctx.normTime(v, true)), ['09:00', '09:30', '09:30', '18:00', '23:59', null, null, null]);
  assert.match(html, /const overnight = \(c\.hour \* 60 \+ c\.minute\) <= \(o\.hour \* 60 \+ o\.minute\);/);   // 00:00 = the next day
});
// Dex 29 Nov 11:1x: Unmerge restores the duplicate as it was; a Google id clash is said plainly; the confirm says what stays.
{
  const dupe = { id: 'd', name: 'Botanic Gardens of Sydney' }, keep = { id: 'k', name: 'Royal Botanic Garden Sydney' };
  const fake = (...answers) => { const calls = []; return { calls, write: async (f) => { calls.push(J(f)); return answers.shift(); } }; };
  const at = async (n, f) => { try { await f(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
  await at('(d) a duplicate that was VISIBLE before the merge shows again on Unmerge', async () => {
    const w = fake({ data: [{ id: 'd' }], error: null });
    const r = await ctx.unmergeSteps(w.write, dupe, keep, false);
    assert.deepEqual(w.calls, [{ merged_into: null, is_hidden: false }]);
    assert.equal(r.ok, true); assert.match(r.msg, /shows again\. Saves, visits, photos and tips that moved stay with “Royal Botanic Garden Sydney”\.$/);
  });
  await at('(d) a duplicate that was HIDDEN before the merge stays hidden on Unmerge', async () => {
    const w = fake({ data: [{ id: 'd' }], error: null });
    const r = await ctx.unmergeSteps(w.write, dupe, keep, true);
    assert.deepEqual(w.calls, [{ merged_into: null, is_hidden: true }]);
    assert.equal(r.ok, true); assert.match(r.msg, /is back as it was, hidden\./);
  });
  await at('(d) the kept place took its Google id: unmerged but kept hidden, in plain words, no raw error', async () => {
    const w = fake({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "landmarks_google_place_id_unique"' } }, { data: [{ id: 'd' }], error: null });
    const r = await ctx.unmergeSteps(w.write, dupe, keep, false);
    assert.deepEqual(w.calls, [{ merged_into: null, is_hidden: false }, { merged_into: null, is_hidden: true }]);
    assert.equal(r.ok, true); assert.doesNotMatch(r.msg, /duplicate key|constraint|23505/);
    assert.match(r.msg, /^Unmerged, but “Botanic Gardens of Sydney” stays hidden: “Royal Botanic Garden Sydney” now has the same Google place/);
  });
  await at('(d) no longer merged there: nothing written twice, says so', async () => {
    const w = fake({ data: [], error: null });
    const r = await ctx.unmergeSteps(w.write, dupe, keep, false);
    assert.equal(w.calls.length, 1); assert.equal(r.ok, false); assert.match(r.msg, /no longer merged into that place/);
  });
  await at('(d) the Unmerge confirm says what happens and that moved saves, visits, photos and tips stay', async () => {
    assert.match(ctx.unmergeLine(dupe, keep, false), /^Unmerge “Botanic Gardens of Sydney”\? It shows again\. Saves, visits, photos and tips that moved stay with “Royal Botanic Garden Sydney”\. $/);
    assert.match(ctx.unmergeLine(dupe, keep, true), /It goes back to how it was: hidden\./);
  });
}
if (bad) { console.log(`\n${bad} failed`); process.exit(1); }
console.log('\nall passed');
