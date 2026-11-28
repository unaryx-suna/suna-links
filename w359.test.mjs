// W-359 (Brian 28 Nov 18:3x: "Go live when complete"): an edit that completes a place hidden ONLY because it was
// unfinished (is_hidden, pending, no held_reason, not merged, not closed for good, nothing in the admin ledger)
// publishes it in the same targeted update, read back, and says 'Saved. It's live now.' Never one hidden on purpose.
// The Panel's own functions with a fake table and ledger: `node w359.test.mjs`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const H = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const fn = (name) => { let i = H.indexOf(`async function ${name}(`); if (i < 0) i = H.indexOf(`function ${name}(`); assert.ok(i >= 0, name); let d = 0, j = H.indexOf('{', i); for (; j < H.length; j++) { if (H[j] === '{') d++; else if (H[j] === '}' && --d === 0) break; } return H.slice(i, j + 1); };
const block = (start, end) => H.slice(H.indexOf(start), H.indexOf(end, H.indexOf(start)) + end.length);
let bad = 0;
const t = async (name, f) => { try { await f(); console.log('  ok   ' + name); } catch (e) { bad++; console.log('  FAIL ' + name + '\n       ' + e.message); } };

const table = new Map(); let ledger = []; let sent = [];
const db = {
  rpc: async () => ({ data: ledger, error: null }),
  from: () => ({ update: (patch) => ({ eq: (_c, id) => ({ select: async (cols) => {
    sent.push(patch); const row = Object.assign(table.get(id), JSON.parse(JSON.stringify(patch)));
    return { data: [cols.split(',').reduce((o, c) => { o[c] = row[c]; return o; }, {})], error: null };
  } }) }) }),
};
const ctx = vm.createContext({ db, console, JSON, Object, Math, Set, Error, Date, Number });
vm.runInContext([block('const EDIT_NEVER = new Set([', ']);'), fn('editPatch'), fn('sameValue'), fn('ledgerClear'), fn('writeEditedColumns'), fn('looksLikeAuthFailure'), "const SIGNED_OUT_MESSAGE = 'x';"].join('\n'), ctx);
const place = (extra) => table.set('p', { id: 'p', name: 'Kedai Kopi', is_hidden: true, approval_status: 'pending', held_reason: null, merged_into: null, operating_hours: null, ...extra });
const edit = { id: 'p', last_verified_at: '2026-11-28T10:00:00Z', operating_hours: { periods: [], weekdayDescriptions: ['Monday: Hours not listed'] }, hours_source: 'admin', hours_source_ref: 'https://x' };
const pub = { _publish: { gpid: '', name: 'Kedai Kopi', city_id: 'c1', lat: 3.1, lon: 101.7 } };
const run = (row) => vm.runInContext('writeEditedColumns(' + JSON.stringify(row) + ')', ctx);

await t("an unfinished hidden place completed: live (is_hidden false, approved) in the same update, read back, 'live now'", async () => {
  place(); ledger = []; sent = [];
  const out = await run({ ...edit, ...pub });
  assert.equal(table.get('p').is_hidden, false); assert.equal(table.get('p').approval_status, 'approved');
  assert.equal(sent.length, 1); assert.equal(out.liveNow, true);
});
await t('a place the admin ledger decided (hidden / rejected / merged): stays hidden', async () => {
  place(); ledger = [{ input_index: 1, decision: 'hidden' }];
  const out = await run({ ...edit, ...pub });
  assert.equal(table.get('p').is_hidden, true); assert.equal(out, null);
});
await t('the publish is only asked for when the place is hidden ONLY because it was unfinished (the queue decides with the hold facts)', () => {
  assert.match(H, /if \(cap\.editing && isComplete\(\) && cap\.wasHidden === true && cap\.wasApproval === 'pending' && !cap\.heldReason && !cap\.mergedInto\s*&& cap\.businessStatus !== 'CLOSED_PERMANENTLY'\) \{\s*queuedRow\._publish = /);
});
await t('a VENUE-ONLY or merged place, or an edit without _publish: never un-hidden', async () => {
  place({ held_reason: 'VENUE-ONLY (Ops 26 Nov, DEX-153)' }); ledger = []; sent = [];
  await run({ ...edit });   // the queue never adds _publish for a held_reason
  assert.equal(table.get('p').is_hidden, true);
  assert.ok(!('is_hidden' in sent[0]));
});
await t('an already-live place: unchanged visibility', async () => {
  place({ is_hidden: false, approval_status: 'approved' }); sent = [];
  await run({ ...edit });
  assert.equal(table.get('p').is_hidden, false); assert.ok(!('approval_status' in sent[0]));
});
await t('a photo alone that completes it still publishes (no other column changed)', async () => {
  place(); ledger = []; sent = [];
  const out = await run({ id: 'p', last_verified_at: '2026-11-28T10:00:00Z', ...pub });
  assert.equal(table.get('p').is_hidden, false); assert.equal(out.liveNow, true);
  assert.deepEqual(Object.keys(sent[0]).sort(), ['approval_status', 'is_hidden', 'last_verified_at']);
});
await t("the queue shows 'Saved. It’s live now.'", () => {
  assert.match(H, /if \(made && made\.liveNow\) \{[^}]*saved\. It’s live now\./);
});
if (bad) { console.log(`\n${bad} failed`); process.exit(1); }
console.log('\nall passed');
