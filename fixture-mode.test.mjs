// Panel fixture mode (Dex 7 Dec 10:4x (5)): `?fixture=1` on a preview host only (*.vercel.app, localhost), never
// app.unaryx.com, and never a back door: on the real host the file does nothing, and it only ever answers in place of
// the network (a fake, unsigned session the database would refuse). `node fixture-mode.test.mjs`
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const SRC = readFileSync(new URL('./public/field-fixture.js', import.meta.url), 'utf8');
const HTML = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };

function run(hostname, search) {
  const store = {}, realFetch = () => Promise.resolve('REAL');
  const win = { location: { hostname, search, href: `https://${hostname}/field${search}`, origin: `https://${hostname}` }, fetch: realFetch,
    localStorage: { setItem: (k, v) => { store[k] = v; }, getItem: (k) => store[k] ?? null }, btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    document: { documentElement: { setAttribute() {} } }, Response, URL, JSON, Promise, Date, Math, Object, String, Number };
  win.window = win;
  vm.runInNewContext(SRC, win);
  return { win, store, realFetch };
}
console.log('fixture-mode');
await t('never on app.unaryx.com, whatever the address says: fetch untouched, no session written', () => {
  for (const s of ['?fixture=1', '?x=1&fixture=1']) { const r = run('app.unaryx.com', s); assert.equal(r.win.fetch, r.realFetch); assert.deepEqual(r.store, {}); assert.equal(r.win.__SUNA_FIXTURE__, undefined); }
});
await t('never on any other host (unaryx.com, a look-alike), nor without ?fixture=1', () => {
  for (const [h, s] of [['unaryx.com', '?fixture=1'], ['app.unaryx.com.evil.test', '?fixture=1'], ['vercel.app.evil.test', '?fixture=1'], ['suna-links-abc.vercel.app', ''], ['localhost', '?fixture=10']]) {
    const r = run(h, s); assert.equal(r.win.fetch, r.realFetch, h + s); assert.deepEqual(r.store, {}, h + s);
  }
});
await t('on a preview host or localhost with ?fixture=1: a fake admin session, and every request answered in the page', async () => {
  for (const h of ['suna-links-git-x-unaryx.vercel.app', 'localhost', '127.0.0.1']) {
    const r = run(h, '?fixture=1');
    assert.notEqual(r.win.fetch, r.realFetch, h); assert.equal(r.win.__SUNA_FIXTURE__, true);
    const s = JSON.parse(r.store['sb-voogrbonwmvfwtgzzrxc-auth-token']); assert.match(s.access_token, /\.fixture$/, 'unsigned');
    const prof = await (await r.win.fetch('https://voogrbonwmvfwtgzzrxc.supabase.co/rest/v1/profiles?select=username,is_admin&id=eq.' + s.user.id, { headers: { Accept: 'application/vnd.pgrst.object+json' } })).json();
    assert.equal(prof.is_admin, true);
    const out = await r.win.fetch('https://overpass-api.de/api/interpreter', { method: 'POST' });
    assert.equal(out.status, 404, 'anything unknown is answered here, never sent');
    const up = await r.win.fetch('https://voogrbonwmvfwtgzzrxc.supabase.co/storage/v1/object/landmark-covers/x/cover.jpg', { method: 'POST', body: 'x' });
    assert.equal(up.status, 200, 'an upload is answered here');
  }
});
await t('field.html: the loader runs before supabase-js and only on preview hosts; no Turnstile and no service worker in fixture mode', () => {
  const li = HTML.indexOf('document.write(\'<script src="/field-fixture.js">'), si = HTML.indexOf('supabase-js@2/dist/umd/supabase.js');
  assert.ok(li > 0 && li < si, 'loader before supabase-js');
  const guard = HTML.slice(HTML.lastIndexOf('<script>', li), li);
  assert.match(guard, /location\.hostname !== 'app\.unaryx\.com'/); assert.match(guard, /\\\.vercel\\\.app\$/); assert.match(guard, /localhost\|127/);
  assert.match(HTML, /if \(window\.__SUNA_FIXTURE__\) return;   \/\/ fixture mode: signed in already/);
  assert.match(HTML, /if \('serviceWorker' in navigator && !window\.__SUNA_FIXTURE__\)/);
});
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
