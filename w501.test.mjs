// W-501 (with iOS I-843): a new place is private until Suna approves it, but its shared link opens it.
// The page reads it through place_by_link(id), shows it as normal, says noindex, and never 301s to unaryx.com.
// Plain node, every fetch stubbed: `node w501.test.mjs`.
import assert from 'node:assert/strict';

const PRIV = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
let rpc = null, rpcCalls = [];
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  const ok = (body) => ({ ok: true, status: 200, text: async () => JSON.stringify(body), json: async () => body });
  if (u.includes('/rest/v1/landmarks')) return ok([]);   // RLS: the private row isn't readable here
  if (u.includes('/rpc/place_by_link')) { rpcCalls.push(JSON.parse(opts.body)); return rpc ? ok(rpc) : { ok: false, status: 404, json: async () => ({}) }; }
  if (u.includes('/rest/v1/cities')) return ok([{ name: 'Kuala Lumpur', country_code: 'MY' }]);
  if (opts.method === 'HEAD') return { ok: true };
  if (u.includes('/rpc/')) return ok([]);
  if (u.includes('/rest/v1/')) return ok([]);
  return { ok: false, json: async () => [] };
};
const { default: handler } = await import('./api/place.js');
async function render(path) {
  let body = '', code = 200; const h = {};
  await handler({ url: path, headers: { host: 'app.unaryx.com' } },
    { status(c) { code = c; return this; }, set statusCode(c) { code = c; }, get statusCode() { return code; }, setHeader(k, v) { h[k.toLowerCase()] = v; return this; }, send(b) { body = b; return this; }, end(b) { if (b) body = b; } });
  return { code, body, h };
}
let bad = 0, n = 0;
async function t(name, fn) { try { await fn(); n++; console.log('  ok   ' + name); } catch (e) { bad++; console.log('  FAIL ' + name + '\n       ' + e.message); } }

const row = { id: PRIV, name: 'Kedai Kopi Aina', category: 'Culinary Spot', description: 'A corner kopitiam with kaya toast and half-boiled eggs, open from seven every morning.'.repeat(2),
  address: 'Jalan Telawi 3, Bangsar', city_id: 'c1', latitude: 3.13, longitude: 101.67, is_private_until_review: true, is_mine: false };

await t('a place waiting for review opens by its link: its name and address, noindex, no 301 to unaryx.com', async () => {
  rpc = row; rpcCalls = [];
  const r = await render(`/place/${PRIV}`);
  assert.equal(r.code, 200); assert.ok(!r.h.location, 'no redirect');
  assert.match(r.body, /Kedai Kopi Aina/); assert.match(r.body, /Jalan Telawi 3/);
  assert.match(r.body, /<meta name="robots" content="noindex,follow">/);
  assert.deepEqual(rpcCalls, [{ p_id: PRIV }]);
});
await t('only by the exact id: a short id never asks place_by_link', async () => {
  rpc = row; rpcCalls = [];
  await render(`/place/${PRIV.slice(0, 8)}`);
  assert.equal(rpcCalls.length, 0);
});
await t('before I-843 is applied (no function) or for a place she can\'t see (null): the not-found page, as today', async () => {
  rpc = null;
  const a = await render(`/place/${PRIV}`);
  assert.doesNotMatch(a.body, /Kedai Kopi Aina/);
  rpc = {}; const b = await render(`/place/${PRIV}`);
  assert.doesNotMatch(b.body, /Kedai Kopi Aina/);
});
await t('once approved (is_private_until_review false) the same row is a normal page again: indexable when it has content', async () => {
  rpc = { ...row, is_private_until_review: false };
  const r = await render(`/place/${PRIV}`);
  assert.match(r.body, /Kedai Kopi Aina/);
  assert.doesNotMatch(r.body, /noindex/);
});
console.log(bad ? `${bad} failed` : `all passed (${n})`);
process.exit(bad ? 1 : 0);
