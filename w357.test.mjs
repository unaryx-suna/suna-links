// W-357 (Thalia via Brian, 28 Nov: "deleting a tip says it worked and the tip comes back"): the Panel's tip Delete
// only ever matched the author's own tips (place_hints_delete_own), so anyone else's matched 0 rows, no error, and it
// came back. Remove now hides it (status 'hidden', place_hints_update_admin, which exists), can be restored from a
// 'Removed (n)' fold, and says so when nothing changed. Every other Panel write that can match 0 rows checks for it.
// The Panel's own loadPlaceHints with a fake table: `node w357.test.mjs`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const H = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const fn = (name) => { const i = H.indexOf(`async function ${name}(`) >= 0 ? H.indexOf(`async function ${name}(`) : H.indexOf(`function ${name}(`); let d = 0, j = H.indexOf('{', i); for (; j < H.length; j++) { if (H[j] === '{') d++; else if (H[j] === '}' && --d === 0) break; } return H.slice(i, j + 1); };
let bad = 0;
const t = async (name, f) => { try { await f(); console.log('  ok   ' + name); } catch (e) { bad++; console.log('  FAIL ' + name + '\n       ' + e.message); } };

// a tiny DOM and a fake place_hints table (an admin may update anyone's; a non-admin only their own)
class El { constructor(tag) { this.tag = tag; this.children = []; this.textContent = ''; this.style = {}; } appendChild(c) { this.children.push(c); return c; } append(...c) { this.children.push(...c); } set innerHTML(v) { this.children = []; } get all() { return [this, ...this.children.flatMap((c) => (c.all || [c]))]; } }
const list = new El('div'), err = { textContent: '', hidden: true };
let rows, admin = true, me = 'ops';
const db = { from: () => ({
  select: () => ({ eq: (_c, lm) => ({ order: async () => ({ data: rows.filter((r) => r.landmark_id === lm).map((r) => ({ ...r })) }) }) }),
  update: (patch) => ({ eq: (_c, id) => ({ select: async () => {
    const r = rows.find((x) => x.id === id);
    if (!r || !(admin || r.author_id === me)) return { data: [], error: null };
    Object.assign(r, patch); return { data: [{ id: r.id, status: r.status }], error: null };
  } }) }),
}) };
const ctx = vm.createContext({ db, cap: { id: 'L1' }, navigator: { onLine: true }, placeHints: [], HINT_KINDS: [{ kind: 'do', label: 'Do' }],
  document: { createElement: (t) => new El(t) }, $: (id) => (id === 'hint-list' ? list : err), authedWrite: (f) => f(), console });
vm.runInContext([fn('loadPlaceHints'), 'function hintError(m){ $("hint-error").textContent = m; $("hint-error").hidden = false; }', 'function hintNote(m){ hintError(m); }'].join('\n'), ctx);
const buttons = () => list.all.filter((e) => e.tag === 'button');
const seed = () => { rows = [{ id: 't1', landmark_id: 'L1', kind: 'do', body: 'Go at sunset.', status: 'published', author_id: 'someone-else' },
  { id: 't2', landmark_id: 'L1', kind: 'do', body: 'Generated tip.', status: 'published', author_id: null }]; };

await t("an admin removes another author's tip: it is hidden (not deleted), gone from the list, in 'Removed (1)'", async () => {
  seed(); admin = true;
  await vm.runInContext('loadPlaceHints()', ctx);
  assert.deepEqual(buttons().map((b) => b.textContent), ['Remove', 'Remove']);
  await buttons()[0].onclick();
  assert.equal(rows.find((r) => r.id === 't1').status, 'hidden');
  assert.equal(rows.length, 2, 'nothing deleted');
  assert.deepEqual(buttons().map((b) => b.textContent), ['Remove', 'Restore']);
  assert.ok(list.all.some((e) => e.textContent === 'Removed (1)'));
  assert.match(err.textContent, /Removed\. It no longer shows/);
});
await t('Restore brings it back', async () => {
  const restore = buttons().find((b) => b.textContent === 'Restore');
  await restore.onclick();
  assert.equal(rows.find((r) => r.id === 't1').status, 'published');
  assert.deepEqual(buttons().map((b) => b.textContent), ['Remove', 'Remove']);
});
await t("when the database changes nothing (0 rows), it says so instead of pretending", async () => {
  seed(); admin = false;
  await vm.runInContext('loadPlaceHints()', ctx);
  await buttons()[0].onclick();
  assert.equal(rows.find((r) => r.id === 't1').status, 'published');
  assert.match(err.textContent, /Only its author can change this tip for now\. Nothing was changed\./);
  admin = true;
});
await t("the apps and the place page only ever read published tips, so a removed one never shows", () => {
  const sm = readFileSync(new URL('./api/sitemap.js', import.meta.url), 'utf8');
  assert.match(sm, /export const PUBLISHED_TIPS = 'status=eq\.published';/);
  assert.doesNotMatch(H, /from\('place_hints'\)\.delete\(\)/);
});
await t('every other Panel write that could match 0 rows now asks for the rows back', () => {
  for (const re of [/db\.from\('landmark_media'\)\.delete\(\)\.eq\('id', entry\.id\)\.select\('id'\)/, /featured_landmark_ids: \[\.\.\.ids, row\.id\] \}\)\.eq\('code', code\)\.select\('code'\)/,
    /hero_image_url: url \+ '\?v=' \+ Date\.now\(\) \}\)\.eq\('code', code\)\.select\('code'\)/, /\.update\(\{ description: c\.description \}\)\.eq\('code', code\)\.select\('code'\)/,
    /\.eq\('id', cap\.id\)\.select\('id'\)\);\s*if \(error \|\| !nRows/, /db\.from\('landmark_media'\)\.update\(patch\)\.eq\('id', entry\.id\)\.select\('id'\)/,
    /\.update\(\{ description \}\)\.eq\('code', country\.code\)\.select\('code'\)/]) assert.match(H, re);
});
if (bad) { console.log(`\n${bad} failed`); process.exit(1); }
console.log('\nall passed');
