// OD-web-Q8-8 (organiser edits shown to no one) + OD-web-Q8-9 (reported posts with no screen), High, WEB-QA-ISSUES-2411.
// Waiting on you reads both through the admin-only panel_waiting_reads() (claude/sql/20261129030000) and lists them
// under Needs you. `node q8-reads.test.mjs`
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const sql = readFileSync(new URL('../../claude/sql/20261129030000_q8_panel_waiting_reads.sql', import.meta.url), 'utf8');
const grab = (re) => { const m = html.match(re); assert.ok(m, 'missing ' + re); return m[0]; };
const ctx = {};
vm.runInNewContext([grab(/const wtWord = [^\n]+/), grab(/const WT_KIND = [^\n]+/), grab(/const wtGroup = [^\n]+/), grab(/const OE_WORD = [^\n]+/), grab(/const oeWords = [^\n]+/), grab(/function wtServerItems\(rows\) \{[\s\S]*?\n\}/)].join('\n') + '\nthis.wtServerItems = wtServerItems; this.wtGroup = wtGroup;', ctx);
let bad = 0;
const t = (n, f) => { try { f(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
const rows = [
  { kind: 'edit', id: 'e1', at: '2026-11-28T10:00:00Z', title: 'Night Market', detail: 'description, start_time, photos', ref_id: 'ev1', reports: null },
  { kind: 'post', id: 'p1', at: '2026-11-27T10:00:00Z', title: 'Sunset at the jetty', detail: 'spam, harassment', ref_id: 'u1', reports: 3 },
  { kind: 'post', id: 'p2', at: '2026-11-28T11:00:00Z', title: 'A post by @mira', detail: 'no_reason', ref_id: 'u2', reports: 1 },
  { kind: 'other', id: 'x' },
];
const it = JSON.parse(JSON.stringify(ctx.wtServerItems(rows)));
t('an edit and two reported posts, all Needs you (the badge counts them); unknown kinds skipped', () => {
  assert.deepEqual(it.map((x) => [x.key, x.part, x.kind]), [['ed:e1', 'need', 'edit'], ['po:p1', 'need', 'post'], ['po:p2', 'need', 'post']]);
});
t('the edit says what changed; it sits under the Edits chip', () => {
  assert.equal(it[0].label, 'Organiser edit'); assert.equal(it[0].sub, 'Changed about, date and time, photos'); assert.equal(ctx.wtGroup(it[0]), 'edits');
});
t('a post reported 3 times says so; posts sit under Reported', () => {
  assert.equal(it[1].label, 'Reported post'); assert.match(it[1].sub, /^3 reports\. /);   // PQA-6: the count moves to the line under assert.equal(it[2].label, 'Reported post'); assert.equal(ctx.wtGroup(it[1]), 'reported');
});
t('loadWait calls panel_waiting_reads and still loads when it is missing (try, no throw)', () => {
  // Dex 7 Dec 23:4x (2): started with the other reads, caught, and the queue redraws when it lands.
  assert.match(html, /Promise\.resolve\(\)\.then\(\(\) => db\.rpc\('panel_waiting_reads'\)\)\.then\(\(r\) => \{ if \(!r\.error\) reads = r\.data \|\| \[\]; \}\)\.catch\(/);
  assert.match(html, /sidePs\.forEach\(\(p\) => p\.then\(\(\) => draw\(true\)\)\);/);
  assert.match(html, /for \(const x of wtServerItems\(reads\)\) items\.push\(x\);/);
});
t('SQL: admin-only security definer, read-only, pending edits and still-visible reported posts; anon has no execute', () => {
  assert.match(sql, /security definer/); assert.match(sql, /pr\.is_admin/); assert.match(sql, /raise exception 'admin only'/);
  assert.match(sql, /coalesce\(x\.status, 'pending'\) = 'pending'/); assert.match(sql, /p\.status = 'visible'/);
  assert.match(sql, /revoke all on function public\.panel_waiting_reads\(\) from public, anon/);
  assert.doesNotMatch(sql, /\b(insert|update|delete|alter table|create policy)\b/i);
});
if (bad) { console.log(`\n${bad} failed`); process.exit(1); }
console.log('\nall passed');
