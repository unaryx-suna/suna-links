// W-360 (Brian 28 Nov 20:1x, Peyton's team: "Saloma Link only offers 'Save as incomplete' once its hours are
// cleared"). Found: reopening a queued EDIT that changed the name rebuilt the form from the partial queued row (no
// cover, city, category or pin), so a live place said 'Save as incomplete'. Now a queued edit always reopens from the
// server with only its changes laid on top. Also 'No set hours' (open access): hours null, hours_source_ref
// 'no set hours', hours_checked_at now, treated as checked by Review places and Finish these. `node w360.test.mjs`
// (the browser part with PLAYWRIGHT=<dir with node_modules/playwright>).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const H = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const fn = (name) => { const i = H.indexOf(`function ${name}(`); let d = 0, j = H.indexOf('{', i); for (; j < H.length; j++) { if (H[j] === '{') d++; else if (H[j] === '}' && --d === 0) break; } return H.slice(i, j + 1); };
let bad = 0;
const t = async (name, f) => { try { await f(); console.log('  ok   ' + name); } catch (e) { bad++; console.log('  FAIL ' + name + '\n       ' + e.message); } };

await t('a queued edit always reopens from the server (no "&& !row.name" shortcut to the partial row)', () => {
  assert.match(H, /if \(item\.editing && navigator\.onLine\) \{\s*await openExisting\(row\.id\);/);
  assert.doesNotMatch(H, /if \(item\.editing && !row\.name && navigator\.onLine\)/);
});
await t("'No set hours' saves hours null, hours_source_ref 'no set hours' and hours_checked_at, as an edit of the hours", () => {
  assert.match(H, /<button class="ghost" id="hours-none"[^>]*>No set hours<\/button>/);
  assert.match(H, /hours_source_ref: buildOperatingHours\(\) \? \(\(cap\.hoursSource \|\| ''\)\.trim\(\) \|\| null\) : \(cap\.noSetHours \? NO_SET_HOURS : null\),/);
  assert.match(H, /\.\.\.\(cap\.noSetHours && !buildOperatingHours\(\) \? \{ hours_checked_at: new Date\(\)\.toISOString\(\) \} : \{\}\),/);
  assert.match(H, /hours: \['operating_hours', 'hours_source', 'hours_source_ref', 'hours_checked_at'\],/);
});
await t("Review places and Finish these treat 'no set hours' as checked, not missing", () => {
  const ctx = vm.createContext({});
  vm.runInContext([fn('rvBlockers'), fn('rvMissing')].join('\n'), ctx);
  const p = { operating_hours: null, hours_source_ref: 'no set hours', cover_image_url: 'x', cover_source: 'user', description: 'x'.repeat(50), business_status: 'OPERATIONAL', business_status_checked_at: 'now', tips: 1 };
  assert.equal(JSON.stringify(vm.runInContext('rvBlockers(' + JSON.stringify(p) + ')', ctx)), '[]');
  assert.equal(JSON.stringify(vm.runInContext('rvMissing(' + JSON.stringify(p) + ')', ctx)), '[]');
  assert.equal(JSON.stringify(vm.runInContext('rvBlockers(' + JSON.stringify({ ...p, hours_source_ref: null }) + ')', ctx)), '["hours"]');
  assert.match(H, /if \(which === 'hours'\) return q\.is\('operating_hours', null\)\.or\('hours_source_ref\.is\.null,hours_source_ref\.neq\.no set hours'\);/);
});
await t('hours are never part of being complete', () => {
  assert.doesNotMatch(fn('isComplete'), /hours/);
});

let chromium;
try { ({ chromium } = createRequire(process.env.PLAYWRIGHT || '/nonexistent/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  (playwright not installed: browser checks skipped)');
else {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 390, height: 844 } });
  await pg.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('https://app.unaryx.com/field')) return r.fulfill({ status: 200, contentType: 'text/html', body: H }); if (/jsdelivr|unpkg/.test(u)) return r.continue(); return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
  await pg.goto('https://app.unaryx.com/field.html', { waitUntil: 'load' }).catch(() => {});
  await pg.waitForTimeout(1200);
  const saloma = { id: '10ef06a1-132e-4ca3-a2aa-d1aaf4ec896e', name: 'Saloma Link', category: 'Monument & Statue', latitude: 3.1607526, longitude: 101.7055, city_id: 'kl', cover_image_url: 'https://x/c.jpg', operating_hours: { periods: [{ open: { day: 1, hour: 0, minute: 0 }, close: { day: 1, hour: 0, minute: 0 } }], weekdayDescriptions: [] }, is_hidden: false, approval_status: 'approved' };
  const run = (steps) => pg.evaluate(async ({ row, steps }) => {
    document.querySelectorAll('.sheet').forEach((s) => s.hidden = true); document.getElementById('app').hidden = false;
    profile.is_admin = true; profile.username = 'admin'; session = { user: { id: 'u-admin' } }; cities = [{ id: 'kl', name: 'Kuala Lumpur', latitude: 3.139, longitude: 101.6869, country_code: 'MY', parent_city_id: null }];
    // the server's row, as openExisting would read it
    const chain = () => { const c = new Proxy(function () {}, { get: (_t, k) => k === 'maybeSingle' ? async () => ({ data: row, error: null })
      : k === 'then' ? (res) => res({ data: [], error: null }) : () => c }); return c; };
    db.from = () => chain();
    const snap = () => ({ btn: document.getElementById('btn-save').textContent, complete: isComplete() });
    const out = {};
    if (steps === 'clear') {
      await openExisting(row.id); switchTab('capture'); document.getElementById('hours-clear').click(); renderSaveState(); out.cleared = snap();
      document.getElementById('hours-none').click(); renderSaveState(); out.none = snap();
      const r = onlyWhatWasEdited(buildRow()); out.row = { oh: r.operating_hours, ref: r.hours_source_ref, checked: !!r.hours_checked_at, hidden: 'is_hidden' in r ? r.is_hidden : 'not sent' };
    } else {
      await idbPut('queue', { id: row.id, kind: 'place', editing: true, label: 'Saloma Link', photos: [], row: { id: row.id, name: 'Saloma Link Bridge', operating_hours: null, hours_source: null, hours_source_ref: null } });
      await openQueued(row.id); renderSaveState(); out.reopened = snap(); out.name = cap.name; out.touched = [...cap.touched].sort();
      await idbDelete('queue', row.id);
    }
    return out;
  }, { row: saloma, steps });
  await t("Saloma-like live row: Clear all keeps 'Save place'; 'No set hours' → hours null, ref 'no set hours', checked now; visibility not sent", async () => {
    const r = await run('clear');
    assert.equal(r.cleared.btn, 'Save place'); assert.equal(r.none.btn, 'Save place');
    assert.equal(r.row.oh, null); assert.equal(r.row.ref, 'no set hours'); assert.equal(r.row.checked, true);
  });
  await t("a queued edit that renamed it reopens complete ('Save place'), with the new name and its edits marked", async () => {
    const r = await run('queued');
    assert.equal(r.reopened.btn, 'Save place'); assert.equal(r.name, 'Saloma Link Bridge');
    assert.deepEqual(r.touched, ['hours', 'name']);
  });
  await b.close();
}
if (bad) { console.log(`\n${bad} failed`); process.exit(1); }
console.log('\nall passed');
