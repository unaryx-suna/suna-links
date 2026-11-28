// W-355 + W-354 look check (Ops - Design 29 Nov 02:2x, Brian 02:14 'the credit and licence shouldn't be mandatory').
// `node w355-look.test.mjs`
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const H = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const grab = (re) => { const m = H.match(re); assert.ok(m, 'missing ' + re); return m[0]; };
const fn = (name) => grab(new RegExp('function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}'));
const ctx = {};
vm.runInNewContext([grab(/function refLicence\(ref\) \{[^\n]+/), grab(/function provText\(p\) \{[^\n]+/), fn('creditList')].join('\n') + '\nObject.assign(this, { refLicence, provText, creditList });', ctx);
const { creditFor } = await import('./api/_preview.js');
const { mediaOf } = await import('./api/_placemedia.js');
let bad = 0;
const t = (n, f) => { try { f(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
const J = (x) => JSON.parse(JSON.stringify(x));

t('(1) Use this credit works with either or both empty', () => {
  assert.match(H, /function crValidate\(\) \{\s*\$\('cr-save'\)\.disabled = false;\s*return true;\s*\}/);
  assert.match(H, /return \{ source: 'other', ref: link \|\| licence \? link \+ ' · ' \+ licence : '', photographer: author \|\| null \};/);
});
t("(1) the licence is read only from after ' · ' (a bare link is never a licence); the text skips what's empty", () => {
  assert.deepEqual(['https://x.com/p · CC BY 2.0', 'commons:A.jpg · ', 'https://x.com/p', '', ' · CC0'].map(ctx.refLicence), ['CC BY 2.0', '', '', '', 'CC0']);
  assert.equal(ctx.provText({ photographer: 'Jane', ref: ' · CC BY 2.0' }), 'Jane, CC BY 2.0');
  assert.equal(ctx.provText({ photographer: null, ref: '' }), '');
  assert.equal(ctx.provText({ photographer: null, ref: 'https://x.com · CC0' }), 'CC0');
});
t("(1) the place page: no credit, no line (never 'Unknown' or a bare 'Photo:'); uncredited gallery photos still show", () => {
  assert.equal(creditFor({ photographer_name: null, cover_source: 'other', cover_source_ref: ' · CC BY 2.0' }), null);
  assert.equal(creditFor({ photographer_name: '', cover_source: 'other', cover_source_ref: '' }), null);
  const m = mediaOf({ gallery: [{ url: 'https://x.supabase.co/storage/v1/object/public/landmark-covers/a.jpg', credit: null, licence: '' }] });
  assert.equal(m.photos.length, 1); assert.equal(m.photos[0].credit, '');
});
t("(1) 'No credit' in grey: the gallery card, the video and beside the cover's Edit credit", () => {
  assert.match(H, /cr\.className = 'cr' \+ \(pmCredit\(g\) \? '' : ' none'\); cr\.textContent = pmCredit\(g\) \|\| 'No credit';/);
  assert.match(H, /<span class="credit-pair"><button class="ghost" id="cover-credit">Edit credit<\/button><span class="nocredit" id="cover-nocredit" hidden>No credit<\/span><\/span>/);
  assert.match(H, /\.cr\.none, \.nocredit \{ color: var\(--dim\); \}/);
});
t("(1) Needs a credit lists every uncredited cover, photo and video, one row per place", () => {
  const rows = ctx.creditList([
    { id: 'a', name: 'Bravo', cover_image_url: 'u', cover_source: 'user', photographer_name: 'admin' },
    { id: 'b', name: 'Alpha', cover_image_url: 'u', cover_source: 'other', photographer_name: null, gallery: [{ credit: null }, { credit: 'Jo' }, { credit: '' }] },
    { id: 'b', name: 'Alpha', cover_image_url: 'u', cover_source: 'other', photographer_name: null },
    { id: 'c', name: 'Charlie', cover_image_url: 'u', cover_source: 'commons', photographer_name: 'Renek78', video: { url: 'v', credit: null } },
    { id: 'd', name: 'Delta', cover_image_url: 'u', cover_source: 'google_places', photographer_name: null },
    { id: 'e', name: 'Echo', cover_image_url: 'u', cover_source: 'commons', photographer_name: 'Renek78' },
  ], ['admin']);
  assert.deepEqual(J(rows).map((r) => [r.name, r.what.join(', '), r.cover]), [
    ['Alpha', 'Cover, no credit, 2 photos, no credit', true], ['Bravo', 'Cover credited to admin', true], ['Charlie', 'Video, no credit', false]]);
  assert.match(H, /\.filter\('gallery', 'cs', '\[\{"credit":null\}\]'\)/);
  assert.match(H, /\.not\('video', 'is', null\)\.is\('video->>credit', null\)/);
});
t("(2) no hours set: no Clear all and no 'Set each day' line; Open 24 hours stays", () => {
  assert.match(H, /if \(\$\('hours-clear'\)\) \$\('hours-clear'\)\.hidden = noHours;/);
  assert.match(H, /if \(\$\('hours-help'\)\) \$\('hours-help'\)\.hidden = noHours;/);
  assert.doesNotMatch(H, /\$\('hours-24'\)\.hidden =/);
});
t("(4) 'Remove the video' is a small red text action, not a filled button", () => {
  assert.match(H, /rm\.className = 'linkish pm-rm'; rm\.textContent = 'Remove the video';/);
  assert.match(H, /\.pm-rm \{ color: var\(--danger\); font-size: 13px;/);
});
t("(5) the cover paste field says 'Or paste a photo link' (Pexels, Unsplash and Commons still work)", () => {
  assert.match(H, /placeholder="Or paste a photo link">/);
  assert.match(H, /'Not a Pexels, Unsplash or Wikimedia Commons link\.'/);
});
if (bad) { console.log(`\n${bad} failed`); process.exit(1); }
console.log('\nall passed');
