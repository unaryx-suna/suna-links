// W-513 (Dex 23 Dec 23:50; claude/MAINTENANCE-MODE.md): app.unaryx.com/status.json. Every fetch stubbed:
// `node status.test.mjs`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let reply = null, fail = false, asked = [];
globalThis.fetch = async (url, opts = {}) => {
  asked.push({ url: String(url), key: opts.headers && opts.headers.apikey });
  if (fail) throw new Error('timeout');
  return { ok: true, status: 200, json: async () => reply };
};
const { default: handler, answer } = await import('./api/status.js');
async function call(method = 'GET') {
  let body = '', code = 200; const h = {};
  await handler({ method, url: '/status.json', headers: { host: 'app.unaryx.com' } },
    { status(c) { code = c; return this; }, setHeader(k, v) { h[k.toLowerCase()] = v; return this; }, send(b) { body = b; return this; } });
  return { code, h, body, json: body ? JSON.parse(body || 'null') : null };
}
let bad = 0;
async function t(name, fn) { try { await fn(); console.log('  ok   ' + name); } catch (e) { bad++; console.log('  FAIL ' + name + '\n       ' + e.message); } }
const H = 3600000, NOW = Date.parse('2026-12-24T19:00:00Z'), iso = (ms) => new Date(ms).toISOString();
const ALL = ['ios', 'android', 'web'];

await t('the address is /status.json, routed to the function', () => {
  const v = JSON.parse(readFileSync('./vercel.json', 'utf8'));
  assert.ok(v.rewrites.some((r) => r.source === '/status.json' && r.destination === '/api/status'));
});
await t('no record, or the old row switched off: open, the full shape', () => {
  for (const row of [null, { id: true, is_active: false, message: 'x' }]) {
    assert.deepEqual(answer(row, NOW), { mode: 'open', starts_at: null, ends_at: null, bar_from: null, message: null, apps: ALL });
  }
});
await t("the old row switched on (before I-878's columns): 'notice', never closed", () => {
  assert.deepEqual(answer({ is_active: true, message: ' We are updating Suna ' }, NOW), { mode: 'notice', starts_at: null, ends_at: null, bar_from: null, message: 'We are updating Suna', apps: ALL });
});
await t('closed, inside its window: closed, with its times, message and apps', () => {
  const r = answer({ mode: 'closed', starts_at: iso(NOW - H), ends_at: iso(NOW + H), bar_from: iso(NOW - 5 * H), message: 'Back at 5 AM', apps: ['ios', 'android'], is_active: false }, NOW);
  assert.deepEqual(r, { mode: 'closed', starts_at: iso(NOW - H), ends_at: iso(NOW + H), bar_from: iso(NOW - 5 * H), message: 'Back at 5 AM', apps: ['ios', 'android'] });
});
await t('closed past its ends_at answers open (it opens again by itself)', () => {
  assert.equal(answer({ mode: 'closed', starts_at: iso(NOW - 3 * H), ends_at: iso(NOW - 1) }, NOW).mode, 'open');
  assert.equal(answer({ mode: 'closed', ends_at: iso(NOW) }, NOW).mode, 'open');
});
await t('before starts_at: notice only once bar_from has passed, else open; never closed early; a notice past its end is open', () => {
  assert.equal(answer({ mode: 'closed', starts_at: iso(NOW + H), ends_at: iso(NOW + 2 * H), bar_from: iso(NOW - 1) }, NOW).mode, 'notice');
  assert.equal(answer({ mode: 'closed', starts_at: iso(NOW + H), ends_at: iso(NOW + 2 * H), bar_from: iso(NOW + 1) }, NOW).mode, 'open', 'bar_from still ahead');
  assert.equal(answer({ mode: 'closed', starts_at: iso(NOW + H), ends_at: iso(NOW + 2 * H), bar_from: null }, NOW).mode, 'open', 'no bar_from = no bar before it closes');
  assert.equal(answer({ mode: 'notice', starts_at: iso(NOW + H), ends_at: iso(NOW + 2 * H) }, NOW).mode, 'open');
  assert.equal(answer({ mode: 'notice', starts_at: iso(NOW + H), ends_at: iso(NOW - 1) }, NOW).mode, 'open');
});
await t('unknown apps are dropped, none left means all three; bad dates are null; long messages cut to 500', () => {
  const r = answer({ mode: 'notice', apps: ['ios', 'watch'], starts_at: 'soon', message: 'x'.repeat(900) }, NOW);
  assert.deepEqual(r.apps, ['ios']); assert.equal(r.starts_at, null); assert.equal(r.message.length, 500);
  assert.deepEqual(answer({ mode: 'notice', apps: ['watch'] }, NOW).apps, ALL);
  assert.equal(answer({ mode: 'maybe', is_active: false }, NOW).mode, 'open');
});
await t('only the six fields go out (nothing else from the row: no ids, no who-changed-it)', () => {
  const r = answer({ mode: 'notice', updated_by: 'someone', id: true, updated_at: iso(NOW) }, NOW);
  assert.deepEqual(Object.keys(r).sort(), ['apps', 'bar_from', 'ends_at', 'message', 'mode', 'starts_at']);
});
await t('the database failing before any good answer: 503, never cached', async () => {
  fail = true;
  const r = await call();
  assert.equal(r.code, 503); assert.equal(r.h['cache-control'], 'no-store'); assert.equal(r.h['access-control-allow-origin'], '*');
});
await t('a good answer: 200 JSON, CORS open, at most 60 s old at the CDN, kept when the database fails', async () => {
  fail = false; reply = [{ id: true, is_active: true, message: 'Update at 3 AM' }];
  const r = await call();
  assert.equal(r.code, 200); assert.equal(r.json.mode, 'notice'); assert.equal(r.json.message, 'Update at 3 AM');
  assert.match(r.h['content-type'], /application\/json/);
  assert.equal(r.h['access-control-allow-origin'], '*');
  assert.match(r.h['cache-control'], /s-maxage=30, stale-while-revalidate=30/);
  assert.match(r.h['cache-control'], /stale-if-error/);
  assert.match(asked.at(-1).url, /\/rest\/v1\/maintenance_status\?select=\*&limit=1$/);
  assert.match(asked.at(-1).key, /^sb_publishable_/, 'the publishable key, never the service key');
  fail = true;
  const k = await call();
  assert.equal(k.code, 200); assert.equal(k.json.message, 'Update at 3 AM', 'the last good answer');
  fail = false;
});
await t("Dex 00:56: closed, the database down, the clock past ends_at: open (the last good record is judged again now); the CDN's fallback lasts 5 minutes", async () => {
  const realNow = Date.now;
  try {
    const end = Date.now() + 60000;
    fail = false; reply = [{ mode: 'closed', starts_at: iso(Date.now() - H), ends_at: iso(end), message: 'Back at 5 AM' }];
    assert.equal((await call()).json.mode, 'closed');
    fail = true; Date.now = () => end + 1000;
    const r = await call();
    assert.equal(r.code, 200); assert.equal(r.json.mode, 'open');
    assert.match(r.h['cache-control'], /stale-if-error=300(,|$)/);
  } finally { Date.now = realNow; fail = false; }
});
await t('an empty table answers open; OPTIONS answers 204 for any origin', async () => {
  reply = [];
  assert.equal((await call()).json.mode, 'open');
  const o = await call('OPTIONS');
  assert.equal(o.code, 204); assert.equal(o.h['access-control-allow-origin'], '*'); assert.match(o.h['access-control-allow-methods'], /GET/);
});
await t('the function never reads the service key', () => {
  assert.doesNotMatch(readFileSync('./api/status.js', 'utf8'), /SERVICE_ROLE/);
});
process.exit(bad ? 1 : 0);
