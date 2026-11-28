// W-355 follow-up (Dex 28 Nov 19:4x): every cover saved as 'someone else's' failed with landmarks_cover_source_valid,
// because the database's check didn't allow 'other' (Dex widened it, migration w355_cover_source_other). This test
// collects every cover_source the Panel can send and checks each against the check's list.
// THE LIST below is the live constraint as read on 28 Nov 2026 19:5x MYT:
//   select pg_get_constraintdef(oid) from pg_constraint where conname = 'landmarks_cover_source_valid';
// When the Panel learns a new source, this fails until the database allows it (and this list is re-read).
// `node cover-source.test.mjs`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const ALLOWED = ['pexels', 'unsplash', 'user', 'google_places', 'commons', 'business', 'other'];
const H = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const sent = new Set();
// Only the code that sets a cover's source: ownProvenance / crProvenance (the credit sheet), parseStockLink (pasted
// Pexels / Unsplash links), and every literal `cover_source: '<x>'` in a write.
const fnBody = (name) => { const i = H.indexOf(`function ${name}(`); assert.ok(i >= 0, name); let d = 0, j = H.indexOf('{', i); for (; j < H.length; j++) { if (H[j] === '{') d++; else if (H[j] === '}' && --d === 0) break; } return H.slice(i, j + 1); };
for (const name of ['ownProvenance', 'crProvenance']) for (const m of fnBody(name).matchAll(/\bsource: '([a-z_]+)'/g)) sent.add(m[1]);
for (const m of fnBody('parseStockLink').matchAll(/provider: '([a-z_]+)'/g)) sent.add(m[1]);
for (const m of H.matchAll(/\bcover_source: '([a-z_]+)'/g)) sent.add(m[1]);
let bad = 0;
for (const s of sent) if (!ALLOWED.includes(s)) { bad++; console.log(`  FAIL the Panel can send cover_source '${s}', which landmarks_cover_source_valid refuses`); }
assert.ok(sent.has('user') && sent.has('commons') && sent.has('other') && sent.has('pexels') && sent.has('unsplash'), `found: ${[...sent].join(', ')}`);
if (bad) process.exit(1);
console.log(`  ok   every cover_source the Panel can send is allowed: ${[...sent].sort().join(', ')}\n\nall passed`);
