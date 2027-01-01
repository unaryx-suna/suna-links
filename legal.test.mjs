// W-447 legal name (Brian 16 Dec via Dex 18:3x): every public app.unaryx.com page shows '© 2027 UNARYX SDN. BHD. (...)'
// on its own line, then the registered address, from one source (api/_legal.js). `node legal.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { COMPANY_NAME, COMPANY_ADDRESS, LEGAL, LEGAL_CSS } from './api/_legal.js';
import { page, footer } from './api/_clip.js';
import { FOOT, CSS } from './api/_placepage.js';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
const YEAR = new Date(Date.now() + 8 * 3600000).getUTCFullYear();   // W-620: today's, in KL
const L1 = `© ${YEAR} ${COMPANY_NAME}`;
const has = (h, n) => { assert.ok(h.includes(L1), `${n}: name line`); assert.ok(h.includes(COMPANY_ADDRESS), `${n}: address`); assert.ok(h.indexOf(L1) < h.indexOf(COMPANY_ADDRESS), `${n}: name first`); };
console.log('legal');
await t('one source, the agreed words; 14 px', () => {
  assert.equal(COMPANY_NAME, 'UNARYX SDN. BHD. (202601049919 (1712014-D))');
  assert.equal(COMPANY_ADDRESS, '1-19-03, Menara Bangkok Bank, Laman Sentral Berjaya, No. 105, Jalan Ampang, 50450 Kuala Lumpur');
  assert.match(LEGAL_CSS, /font-size:14px/);
});
await t('page() (/e/, /c/, /u/, /cp/, /first-light) ends with exactly one legal block, footer() or not', () => {
  for (const body of ['<main>x</main>', '<main>x</main>' + footer(), '<main>x</main>' + footer({ tickets: true })]) {
    const h = page({ title: 't', description: 'd', canonical: 'https://app.unaryx.com/x', body });
    has(h, body.slice(0, 20)); assert.equal((h.match(/class="legal"/g) || []).length, 1); assert.ok(h.includes('.legal{'));
  }
});
await t('the place pages (FOOT) carry it, with its CSS; Partners links the partner page, not the /partners 301', () => {
  has(FOOT, 'FOOT'); assert.ok(CSS.includes(LEGAL_CSS)); assert.doesNotMatch(FOOT, /unaryx\.com\/partners"/);
});
await t('every public static page (index, city, i, rm1) has the same two lines', () => {
  for (const f of ['index', 'city', 'i', 'rm1']) {
    const h = readFileSync(`public/${f}.html`, 'utf8'); has(h.replace('© 2027 UNARYX', `© ${YEAR} UNARYX`), f);
    assert.match(h, /y > 2027\) p\.textContent/, `${f}: sets today's year itself (W-620)`);
  }
});
await t('no handler keeps its own copy of the name', () => {
  for (const f of readdirSync('api').filter((x) => x.endsWith('.js') && x !== '_legal.js')) assert.doesNotMatch(readFileSync('api/' + f, 'utf8'), /UNARYX SDN|Menara Bangkok/i, f);
});
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
