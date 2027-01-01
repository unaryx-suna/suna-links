// W-612: a saved scan is kept for 24 hours; a paused venue says so. Run: PLAYWRIGHT_PATH=... [SAVE=other save.js] node w612.test.mjs
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import { render } from './api/rm1.js';
if (!process.env.PLAYWRIGHT_PATH) { console.log('  skip: no PLAYWRIGHT_PATH'); process.exit(0); }
const b = await createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH).chromium.launch(); let bad = 0;
const t = async (n, f) => { try { await f(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + e.message); } };
const OLD = 'oldtokenoldtokenoldt', AN = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130 Mobile Safari/537.36';
async function open(first, second) { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: AN, permissions: ['geolocation'], geolocation: { latitude: 3.1, longitude: 101.6 } }), p = await c.newPage(), asked = [];
  await p.addInitScript((o) => { if (!localStorage.getItem('suna-earn-t-example')) localStorage.setItem('suna-earn-t-example', o); }, OLD);
  await p.route('**/*', (r) => { const u = new URL(r.request().url()); if (/earn_save_scan/.test(u.pathname)) { const q = JSON.parse(r.request().postData()); asked.push(q); return r.fulfill({ json: q.p_lat == null ? first : second }); }
    if (u.pathname === '/x') return r.fulfill({ contentType: 'text/html', body: render({ data: { state: 'open', venue: { name: 'Kopi Satu' } }, ua: AN, link: 'x', code: 'example' }) }); if (u.pathname === '/rm1/save.js') return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.env.SAVE || 'public/rm1/save.js', 'utf8') }); return r.abort(); });
  await p.goto('https://app.unaryx.com/x'); await p.waitForTimeout(600); const o = { asked, line: await p.textContent('#sv-line'), open: await p.getAttribute('#open', 'href'), get: await p.getAttribute('#get', 'href'), kept: await p.evaluate(() => localStorage.getItem('suna-earn-t-example')) }; await c.close(); return o; }
const at = (h) => new Date(Date.now() + h * 3600000).toISOString();
await t('saved an hour ago: says so, and asks for no new one', async () => { const o = await open({ result: 'saved', saved_until: at(23) }, {}); assert.equal(o.line, 'Your scan here is saved'); assert.equal(o.asked.length, 1); assert.equal(o.kept, OLD); });
await t('saved two days ago: a new scan with a new token, in both buttons', async () => { const o = await open({ result: 'saved', saved_until: at(-24) }, { result: 'saved', saved_until: at(24) }); assert.equal(o.asked.length, 2); assert.notEqual(o.asked[1].p_token, OLD); assert.equal(o.kept, o.asked[1].p_token); assert.ok(o.open.includes(o.kept) && o.get.includes(o.kept)); });
await t('saved two days ago and now far away: never says it is saved', async () => { const o = await open({ result: 'saved', saved_until: at(-24) }, { problem: 'too_far' }); assert.match(o.line, /saves when you’re here/); });
await t('already claimed: nothing new, whatever its age', async () => { const o = await open({ result: 'claimed', saved_until: at(-90) }, {}); assert.equal(o.asked.length, 1); assert.equal(o.line, 'Your scan here is saved'); });
await t('the venue paused its code: no endless try again', async () => { const o = await open({ problem: 'location_needed' }, { problem: 'venue_paused' }); assert.equal(o.line, 'This code isn’t taking scans'); });
await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
