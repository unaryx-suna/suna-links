// W-452 (Dex 13:5x + 14:0x, both HIGH): Team > a person in Light (the canvas follows the theme, 4.5:1 text, no overlap with Find at
// 1440 / 1280 / 390) and where each clock in / out happened (staff_clock_places) on the admin page and the staff member's own Hours.
// Harness from w442 (its pure checks run here too). Panel fixture on localhost (PLAYWRIGHT_PATH). SHOTS=<dir>: light and dark.
// `node w452.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* TEAM-LOGIC-START */', '/* TEAM-LOGIC-END */') + '\nreturn { tmPlaceKind, tmPlaceName, tmDayShiftIds, tmNamesLine, TM_COUNT };')();
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w442');

await t('where a shift is: office by default; another place and a Suna event by their names; the office short name', () => {
  assert.equal(L.tmPlaceKind({}), 'office'); assert.equal(L.tmPlaceKind({ place_kind: 'place' }), 'place'); assert.equal(L.tmPlaceKind({ place_kind: 'event' }), 'event'); assert.equal(L.tmPlaceKind({ place_kind: 'x' }), 'office');
  const places = [{ id: 'p1', name: 'MSpace' }], events = [{ id: 'e1', name: 'Coffee for follows' }];
  assert.equal(L.tmPlaceName({ place_kind: 'place', place_id: 'p1' }, places, events, null), 'MSpace');
  assert.equal(L.tmPlaceName({ place_kind: 'event', event_id: 'e1' }, places, events, null), 'Coffee for follows');
  assert.equal(L.tmPlaceName({ place_kind: 'office' }, places, events, { name: 'Emspaced @ KL Eco City' }), 'Emspaced');
  assert.equal(L.tmPlaceName({}, [], [], null), 'Office');
  assert.equal(L.tmPlaceName({ place_kind: 'place', place_id: 'gone' }, places, events, null), 'Another place');
});
await t("'Everyone on Thu 17': every shift that day, the opened one first; the names line", () => {
  const sh = [{ id: 'a', day: 'd1' }, { id: 'b', day: 'd1' }, { id: 'c', day: 'd2' }];
  assert.deepEqual(L.tmDayShiftIds(sh, 'd1', 'b'), ['b', 'a']); assert.deepEqual(L.tmDayShiftIds(sh, 'd1', 'new'), ['new', 'a', 'b']); assert.deepEqual(L.tmDayShiftIds(sh, 'd2'), ['c']);
  assert.equal(L.tmNamesLine(['Aina', 'Mei', 'Jun Wei']), 'Aina, Mei and Jun Wei'); assert.equal(L.tmNamesLine(['Aina']), 'Aina');
  assert.deepEqual(L.TM_COUNT, { follows: 'Follows', downloads: 'Downloads', coffees: 'Coffees given' });
});
await t('the page: the finder searches our places first (name OR address per word, hidden ones too, merged ones out), then Apple / OSM; fallbacks under the box', () => {
  assert.match(html, /async function searchOurPlaces\(q, centre\)/);
  assert.match(html, /rq = rq\.or\('name\.ilike\.%' \+ w \+ '%,address\.ilike\.%' \+ w \+ '%'\)/);
  assert.match(html, /\.is\('merged_into', null\)\.not\('latitude', 'is', null\)/);
  assert.doesNotMatch(cut('async function searchOurPlaces', 'async function searchPlaces'), /is_hidden/, 'hidden partner outlets (Emspaced @ KL Eco City) count');
  assert.match(html, /Paste a Google or Apple Maps link<\/button><button type="button" data-pf="here">Use my location<\/button>/);
  assert.match(html, /<div class="pf-alt" id="of-alt"><\/div>/); assert.match(html, /<div class="pf-alt" id="sc-palt"><\/div>/);
});
await t('the server calls: panel_place_save, panel_shift_set_place (shift ids, kind, place, event, counts), staff_shift_today, staff_event_count_set (absolute), panel_event_team', () => {
  for (const c of ["db.rpc('panel_place_save', { p: {", "db.rpc('panel_shift_set_place', { p_shift_ids: ids, p_kind: where, p_place_id: placeId, p_event_id:", "db.rpc('staff_shift_today')",
    "db.rpc('staff_event_count_set', { p_shift: shift, p_kind: kind, p_n: q[key] })", "db.rpc('panel_event_team', { p_event_id: id })", "db.rpc('panel_places')"]) assert.ok(html.includes(c), c);
  const build = (html.match(/const BUILD = '(field-v\d+)';/) || [])[1]; assert.ok(build, 'BUILD');   // the two versions agree; no fixed number, so a release can't hide a real failure here
  assert.match(readFileSync(new URL('./public/field-sw.js', import.meta.url), 'utf8'), new RegExp("CACHE_VERSION = '" + build + "'"));
});
await t('motion: the too-far card shakes once, + pulses, the number rolls; all off under reduced motion', () => {
  assert.match(html, /@media \(prefers-reduced-motion: reduce\) \{ \.sm-far\.shake, \.sm-plus\.pulse, \.sm-cnt output\.roll \{ animation: none; \} \}/);
});

let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
  const srv = createServer((req, res) => {
    let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html';
    const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f));
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1';
  const browser = await chromium.launch();
  const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  // Thursday 10 Dec in KL, as w402: the fixture's Thursday is at MSpace for everyone, its Saturday at 'Coffee for follows'.
  const open = async (q, w, { geo = null, hhmm = '12:00', scheme = 'dark' } = {}) => {
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: w, height: w < 600 ? 844 : 900 }, ...(geo ? { geolocation: geo, permissions: ['geolocation'] } : {}) });
    await ctx.route('**/api/map*', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="220"><rect width="640" height="220" fill="#E9F2E4"/><circle cx="320" cy="110" r="14" fill="#5A44C8"/></svg>' }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-10T' + hhmm + ':00+08:00') });
    await p.goto(base + q); await p.waitForTimeout(900);
    // Record every RPC the page sends (the fixture answers them in the page).
    await p.evaluate(() => { window.__rpc = []; const f = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i); const m = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (m) { let b = null; try { b = JSON.parse(init && init.body); } catch (e) {} window.__rpc.push([m[1], b]); } if (/\/rest\/v1\/landmarks\?/.test(u)) window.__lm = (window.__lm || []).concat(u); return f.apply(this, arguments); }; });
    return { ctx, p, errs };
  };
  const shot = async (p, name, full = false) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }); };
  const goShifts = async (p) => { await p.evaluate(() => switchTab('shifts')); await p.waitForTimeout(500); };

  const low = () => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll('.sheet:not([hidden]) *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  for (const theme of ['light', 'dark']) for (const w of [1440, 1280, 390]) {
    await t(`${theme} ${w}: Team > a person: the canvas follows the theme, every text 4.5:1, nothing under Find; where each in / out happened`, async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
      await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') });
      await p.goto(base); await p.waitForTimeout(900);
      await p.evaluate(() => switchTab('team')); await p.waitForTimeout(400); await p.evaluate(() => tmOpenPerson(tmStaff[0].id)); await p.waitForTimeout(900);
      const bg = await p.evaluate(() => [getComputedStyle(document.getElementById('team-person-sheet')).backgroundColor, getComputedStyle(document.body).backgroundColor]);
      assert.equal(bg[0], bg[1], 'the page canvas is the theme canvas');
      assert.deepEqual(await p.evaluate(low), [], 'text under 4.5:1');
      const ov = await p.evaluate(() => { const f = document.querySelector('.pn-find'); if (!f || !f.getBoundingClientRect().width) return []; const a = f.getBoundingClientRect();
        return [...document.querySelectorAll('#team-person-sheet .tp-top *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && !(b.right <= a.left || b.left >= a.right || b.bottom <= a.top || b.top >= a.bottom); }).map((e) => e.className || e.tagName); });
      assert.deepEqual(ov, [], 'nothing under the Find box');
      assert.ok(await p.evaluate(() => [...document.querySelectorAll('#tp-hours-list .hr-acts button')].every((b) => b.getBoundingClientRect().right <= document.getElementById('tp-hours-list').getBoundingClientRect().right + 1)), 'Approve stays inside the card');
      const pl = await p.$$eval('#tp-hours-list .hr-pl', (e) => e.map((x) => x.textContent));
      assert.deepEqual(pl, ['At WORQ Bangsar, 74 m', '1.3 km from Emspaced @ KL Eco City', 'Auto at shift end', 'At Coffee for follows, 30 m'], 'admin rows say "Edited by you" instead of the admin line');
      assert.equal(await p.$$eval('#tp-hours-list .hr-note', (e) => e.length), 2, 'two notes');
      assert.ok(!(await p.$eval('#tp-hours-list', (e) => e.textContent)).includes('·'), 'no middots');
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${theme}-${w}-person.png` });
      await p.click('#tp-hours-list .hr-note summary >> nth=0'); assert.equal(await p.isVisible('#tp-hours-list .hr-note span >> nth=0'), true, 'the note opens on tap');
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await t('staff: my own Hours shows the same lines, "Added by an admin" for an admin row', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') });
    await p.goto(base + '&as=staff'); await p.waitForTimeout(1200);
    await p.evaluate(() => smhOpen()); await p.waitForTimeout(800);
    const pl = await p.$$eval('#smh-list .hr-pl', (e) => e.map((x) => x.textContent));
    assert.deepEqual(pl, ['Added by an admin', 'At WORQ Bangsar, 74 m', '1.3 km from Emspaced @ KL Eco City', 'Auto at shift end', 'At Coffee for follows, 30 m']);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/staff-390-hours.png`, fullPage: true });
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const scheme of ['dark', 'light']) await t(`390 ${scheme}: clock-out away from the place: 'Clock out at MSpace', how far, the clock-out radius, Try again only`, async () => {
    const { ctx, p, errs } = await open('&as=staff&place=place&state=in&clock=far', 390, { geo: { latitude: 3.15, longitude: 101.70 }, hhmm: '15:55', scheme });
    await p.click('#sm-out'); await p.waitForTimeout(500);
    assert.equal(await p.textContent('#sm-far b'), 'Clock out at MSpace');
    assert.equal(await p.textContent('#sm-far p'), 'You’re 2.4 km away. Clock-out works within 150 m, so go back there to clock out. Can’t? Ask Brian to clock you out.');
    assert.deepEqual(await p.$$eval('#sm-far button', (b) => b.map((x) => x.textContent)), ['Try again']);
    assert.equal(await p.textContent('#sm-out'), 'Clock out', 'the button is back');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/staff-390-${scheme}-clock-out-far.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
