// Dex 25 Dec 10:18 (b): once only an admin can replace a photo file, a staff account's retry of a save whose photo already landed must go through.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8'), at = src.indexOf('async function coverAlreadyLanded('), fn = src.slice(at, src.indexOf('\n}\n', at) + 2);
assert.ok(at > 0);
const run = (err, there, sent) => { const db = { storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: 'https://example.test/a.jpg' } }) }) } }; const fetch = async (u, o) => there === null ? new Response('', { status: 400 }) : new Response(o.method === 'HEAD' ? null : there, { headers: { 'content-length': String(there.length) } }); return new Function('db', 'fetch', 'console', fn + '; return coverAlreadyLanded;')(db, fetch, { info() {} })(err, 'a.jpg', new Blob([sent])); };
const rls = { statusCode: '403', status: 400, message: 'new row violates row-level security policy' };
let bad = 0; const t = async (n, a, want) => { const got = await a; if (got !== want) bad++; console.log((got === want ? '  ok   ' : '  FAIL ') + n); };
await t('refused, and our photo is already there: saved', run(rls, 'photo', 'photo'), true);
await t('refused, and another photo of the same size is there: still refused', run(rls, 'other', 'photo'), false);
await t('refused, and nothing is there: still refused', run(rls, null, 'photo'), false);
await t('the answer was lost, and the photo is there: saved, as before', run({ message: 'Load failed' }, 'photo', 'photo'), true);
await t('too big: still refused', run({ statusCode: '413', message: 'too large' }, 'photo', 'photo'), false);
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
