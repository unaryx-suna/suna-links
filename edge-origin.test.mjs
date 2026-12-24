// Dex 24 Dec 13:33: 'Approve' on a place claim failed on live because place-owner didn't let app.unaryx.com call it, and sample data can't show
// that. Every edge function field.html calls is asked on LIVE, as the browser asks (OPTIONS): no sign-in, nothing changes. OFFLINE=1 skips it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n')[0]); } };
console.log('edge-origin');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8'), root = /const SUPABASE_URL = '([^']+)'/.exec(html)[1], ME = 'https://app.unaryx.com';
const names = [...new Set([...html.matchAll(/functions\/v1\/([a-z0-9_-]+)/gi)].map((m) => m[1]).concat([...html.matchAll(/functions\.invoke\(\s*['"`]([a-z0-9_-]+)/gi)].map((m) => m[1])))].sort().filter((n) => !(n === 'panel-user-delete' && html.includes('US_DEL = !US_OFF')));   // P-032: not deployed, and its button is off on live
await t('the functions the Panel calls are found, and none is called by a name built on the fly', () => { assert.ok(names.length >= 4, names.join()); assert.doesNotMatch(html, /functions\/v1\/['"`]\s*\+|functions\/v1\/\$\{|functions\.invoke\(\s*[a-z]/i); });
if (process.env.OFFLINE) console.log('  skip the live checks: OFFLINE');
else for (const n of names) await t(n + ' lets the Panel call it', async () => {
  const r = await fetch(root + '/functions/v1/' + n, { method: 'OPTIONS', headers: { Origin: ME, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'apikey,authorization,content-type' }, signal: AbortSignal.timeout(20000) }), g = (k) => String(r.headers.get('access-control-allow-' + k) || '').toLowerCase();
  assert.ok(r.ok, 'answered ' + r.status); assert.ok([ME, '*'].includes(g('origin')), 'no Access-Control-Allow-Origin for ' + ME + ': its buttons say Failed to fetch'); for (const h of ['apikey', 'authorization', 'content-type']) assert.ok(g('headers').includes(h), 'header ' + h);
});
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
