// W-362 (Peyton's team, Brian: 'make the bug fix a high priority'): Panel fixes (a)-(j). `node w362.test.mjs`
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const grab = (re) => { const m = html.match(re); assert.ok(m, 'missing ' + re); return m[0]; };
const fn = (name) => grab(new RegExp('function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}'));
const ctx = { URL };
vm.runInNewContext([
  fn('queueOrder'), 'const CITIES_TTL_MS = 10 * 60e3;', fn('citiesStale'), fn('mergeLine'), fn('unmergeLine'), grab(/const pmCredit = [\s\S]*?\};/),
  fn('commonsFileFromLink'), fn('commonsLicence'), grab(/const CR_LICENCES = [^\n]+/), fn('normTime'), grab(/const shownTime = [^\n]+/),
].join('\n') + '\nObject.assign(this, { queueOrder, citiesStale, mergeLine, unmergeLine, pmCredit, commonsFileFromLink, commonsLicence, CR_LICENCES, normTime, shownTime });', ctx);
const { creditLine } = await import('./api/_placemedia.js');
let bad = 0;
const t = (n, f) => { try { f(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
const J = (x) => JSON.parse(JSON.stringify(x));

t('(a) a drain sends places first, then other work, then tips; otherwise the stored order', () => {
  const q = [{ id: 1, kind: 'place_hint' }, { id: 2, kind: 'country_food' }, { id: 3 }, { id: 4, kind: 'place' }, { id: 5, kind: 'place_hint' }];
  assert.deepEqual(J(ctx.queueOrder(q)).map((x) => x.id), [3, 4, 2, 1, 5]);
});
t('(a) a tip whose place is not on the server yet waits (no attempt spent), on the fkey error only', () => {
  // W-370 (6): the wait is now decided by queueRefusal (only while its place is still queued; tested in w370.test.mjs).
  // P-055: and it is decided before anything is sent.
  assert.match(html, /const waits = tipWaits\(await queuedPlace\(hint\.landmark_id\)\);\s*if \(waits\) \{ const e = new Error\(waits\); e\.hold = true; throw e; \}\s*const \{ error, status \} = await db\.from\('place_hints'\)\.insert\(hint\);/);
  assert.match(html, /if \(e\.hold\) \{ item\.state = 'pending'; item\.lastError = message; await idbPut\('queue', item\); queueNotify\(item\.id, 'pending', message\); continue; \}/);
  assert.match(html, /const items = queueOrder\(await idbAll\('queue'\)\);/);
});
t('(b) the city list is refetched after 10 minutes, or when the Panel build changes', () => {
  const now = 1e12;
  assert.equal(ctx.citiesStale(null, now, 'field-v90'), true);
  assert.equal(ctx.citiesStale({ at: now - 5 * 60e3, build: 'field-v90' }, now, 'field-v90'), false);
  assert.equal(ctx.citiesStale({ at: now - 11 * 60e3, build: 'field-v90' }, now, 'field-v90'), true);
  assert.equal(ctx.citiesStale({ at: now - 60e3, build: 'field-v78' }, now, 'field-v90'), true);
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
  assert.match(html, /confirmUnmerge\(dupe, keep, wasHidden\)/);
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
// Dex 12:0x: Unmerge restores the duplicate as it was, run end to end through the Panel's own doMerge / confirmUnmerge /
// unmerge against a fake db that behaves like landmarks' RLS (select and update never see a hidden row, admins
// included) and like the two security definer RPCs. A plain update or a pre-read can't pass here.
{
  const fakeDb = (rows) => {
    const vis = (r) => r && r.is_hidden === false;
    const q = () => { const f = []; let upd = null; const b = {
      select() { return b; }, update(x) { upd = x; return b; }, eq(k, v) { f.push([k, v]); return b; }, maybeSingle() { return b; },
      then(res) { const hit = Object.values(rows).filter((r) => vis(r) && f.every(([k, v]) => r[k] === v)); if (upd) hit.forEach((r) => Object.assign(r, upd)); res({ data: hit.map((r) => ({ ...r })), error: null }); } }; return b; };
    return { rows, from: () => q(), rpc: async (name, a) => {
      if (name === 'merge_landmarks') { const d = rows[a.p_dupe], k = rows[a.p_keep]; const was = d.is_hidden; Object.assign(d, { merged_into: k.id, is_hidden: true }); if (!k.gpid && d.gpid) k.gpid = d.gpid; return { data: { moved: { visits: 2 }, was_hidden: was }, error: null }; }
      if (name === 'unmerge_landmark') { const d = rows[a.p_dupe]; if (!d || d.merged_into !== a.p_keep) return { data: { ok: false, reason: 'not_merged' }, error: null };
        if (!a.p_hidden && d.gpid && Object.values(rows).some((r) => r !== d && r.is_hidden === false && r.gpid === d.gpid)) { Object.assign(d, { merged_into: null, is_hidden: true }); return { data: { ok: true, hidden: true, reason: 'google_place_id' }, error: null }; }
        Object.assign(d, { merged_into: null, is_hidden: !!a.p_hidden }); return { data: { ok: true, hidden: !!a.p_hidden }, error: null }; }
      return { data: null, error: { message: 'no such function' } }; } };
  };
  const panel = (db) => {
    const out = { msgs: [], buttons: [] };
    const el = { append: (...xs) => xs.forEach((x) => x && x.textContent && out.buttons.push(x)), set textContent(v) { out.msgs.push(v); } };
    const c = { db, out, authedWrite: (f) => f(), $: () => el, flagResult: (m) => { out.msgs.push(m); out.buttons.length = 0; },
      document: { createElement: () => ({ style: {} }) } };
    vm.runInNewContext(['async ' + fn('doMerge'), fn('unmergeLine'), fn('confirmUnmerge'), 'async ' + fn('unmergeSteps'), 'async ' + fn('unmerge'),
      'Object.assign(this, { doMerge });'].join('\n'), c);
    c.click = async (label) => { const b = out.buttons.find((x) => x.textContent === label); assert.ok(b, 'no ' + label + ' button in ' + JSON.stringify(out.msgs.at(-1))); await b.onclick(); };
    return c;
  };
  const at = async (n, f) => { try { await f(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
  const pair = (dupe) => ({ d: { id: 'd', name: 'Botanic Gardens of Sydney', is_hidden: false, merged_into: null, gpid: null, ...dupe }, k: { id: 'k', name: 'Royal Botanic Garden Sydney', is_hidden: false, merged_into: null, gpid: null } });
  const run = async (dupe) => { const db = fakeDb(pair(dupe)); const p = panel(db); await p.doMerge(db.rows.d, db.rows.k);
    assert.equal(db.rows.d.merged_into, 'k'); assert.equal(db.rows.d.is_hidden, true);
    await p.click('Unmerge'); const confirm = p.out.msgs.at(-1); await p.click('Yes, unmerge'); return { db, confirm, msg: p.out.msgs.at(-1) }; };
  await at('(d) RLS-like db: a VISIBLE duplicate is merged, then Unmerge shows it again', async () => {
    const { db, confirm, msg } = await run({});
    assert.match(confirm, /It shows again\. Saves, visits, photos and tips that moved stay with “Royal Botanic Garden Sydney”\./);
    assert.deepEqual([db.rows.d.merged_into, db.rows.d.is_hidden], [null, false]); assert.match(msg, /^Unmerged: “Botanic Gardens of Sydney” shows again\./);
  });
  await at('(d) RLS-like db: a duplicate HIDDEN before (e.g. unfinished) can be merged, and Unmerge keeps it hidden', async () => {
    const { db, confirm, msg } = await run({ is_hidden: true });
    assert.match(confirm, /It goes back to how it was: hidden\./);
    assert.deepEqual([db.rows.d.merged_into, db.rows.d.is_hidden], [null, true]); assert.match(msg, /is back as it was, hidden\./);
  });
  await at('(d) RLS-like db: the kept place took its Google id, so it stays hidden, said plainly', async () => {
    const { db, msg } = await run({ gpid: 'ChIJ-sydney' });
    assert.equal(db.rows.k.gpid, 'ChIJ-sydney'); assert.deepEqual([db.rows.d.merged_into, db.rows.d.is_hidden], [null, true]);
    assert.match(msg, /^Unmerged, but “Botanic Gardens of Sydney” stays hidden: “Royal Botanic Garden Sydney” now has the same Google place/);
    assert.doesNotMatch(msg, /duplicate key|constraint|23505/);
  });
  await at('(d) RLS-like db: no longer merged there (someone else unmerged it), it says so and changes nothing', async () => {
    const db = fakeDb(pair({})); const p = panel(db); await p.doMerge(db.rows.d, db.rows.k);
    db.rows.d.merged_into = null; await p.click('Unmerge'); await p.click('Yes, unmerge');
    assert.match(p.out.msgs.at(-1), /no longer merged into that place/);
  });
  await at('(d) the Panel never reads or updates the merged row directly (RLS hides it)', async () => {
    const dm = html.slice(html.indexOf('async function doMerge('), html.indexOf('\n\n\n/* ═', html.indexOf('async function doMerge(')));
    assert.doesNotMatch(dm, /from\('landmarks'\)/); assert.match(dm, /db\.rpc\('unmerge_landmark', args\)/);
    assert.match(dm, /p_dupe: dupe\.id, p_keep: keep\.id, p_hidden: !!wasHidden/); assert.match(dm, /data\.was_hidden === true/);
  });
}
if (bad) { console.log(`\n${bad} failed`); process.exit(1); }
console.log('\nall passed');
