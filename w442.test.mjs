// W-442 (Ops - Design 15:1x, Brian approved 15:17; claude/design/shift-place-1612/; server LIVE, migration
// w442_shift_place_event_counts) + Dex 16 Dec 17:3x (the office search can't find 'Emspaced KL City Eco').
// The pure helpers between the TEAM markers run with no browser; then the Panel in fixture mode on localhost, as an admin and
// as staff (Playwright, when it's there: PLAYWRIGHT_PATH). SHOTS=<dir> saves 390 + 1440, dark and light. `node w442.test.mjs`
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

  for (const w of [1440, 390]) {
    await t(`${w}: Shifts: each cell shows its place, coloured by kind; the key under the grid`, async () => {
      const { ctx, p, errs } = await open('', w);
      await goShifts(p);
      const cells = await p.$$eval('.sh-cell.k-place', (els) => els.map((e) => e.textContent));
      assert.ok(cells.length >= 2 && cells.every((x) => /MSpace/.test(x)), 'Thursday at MSpace: ' + cells.join(' | '));
      assert.ok(await p.$$eval('.sh-cell.k-event', (els) => els.some((e) => /Coffee for follows/.test(e.textContent))), 'Saturday at the event');
      assert.ok(await p.$$eval('.sh-cell.k-office', (els) => els.some((e) => /Studio Angsana/.test(e.textContent))), 'the office short name');
      assert.deepEqual(await p.$$eval('.sh-key span', (els) => els.map((e) => e.textContent)), ['Office', 'Another place', 'Suna event']);
      await shot(p, `${w}-shifts-grid`);
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: tap Thursday: Where = Another place (MSpace, 150 m), Who = the person or Everyone on Thu; Save sends both shifts to panel_shift_set_place`, async () => {
      const { ctx, p, errs } = await open('', w);
      await goShifts(p);
      await p.click('.sh-cell.k-place >> nth=0'); await p.waitForTimeout(300);
      assert.equal(await p.getAttribute('#sc-where [data-k="place"]', 'aria-pressed'), 'true');
      assert.equal(await p.inputValue('#sc-pname'), 'MSpace');
      assert.equal(await p.getAttribute('#sc-pr [data-m="150"]', 'aria-pressed'), 'true');
      assert.match(await p.textContent('#sc-who [data-w="day"]'), /^Everyone on Thu \d+$/);
      assert.match(await p.textContent('#sc-ppicked'), /MSpace/);
      await p.click('#sc-who [data-w="day"]');
      await shot(p, `${w}-shift-place`);
      await p.click('#sc-form button[type="submit"]'); await p.waitForTimeout(500);
      const set = (await p.evaluate(() => window.__rpc)).filter((r) => r[0] === 'panel_shift_set_place');
      assert.equal(set.length, 1); assert.equal(set[0][1].p_kind, 'place'); assert.equal(set[0][1].p_shift_ids.length, 2, 'Aina and Mei on Thursday');
      assert.ok(set[0][1].p_place_id); assert.deepEqual(set[0][1].p_count_kinds, []);
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: Suna event: pick the event, its objectives; a half-filled Another place doesn't save`, async () => {
      const { ctx, p, errs } = await open('', w);
      await goShifts(p);
      await p.click('.sh-cell.k-event >> nth=0'); await p.waitForTimeout(300);
      assert.equal(await p.getAttribute('#sc-where [data-k="event"]', 'aria-pressed'), 'true');
      assert.match(await p.textContent('#sc-ecard'), /Coffee for follows/);   // W-451: the picked event shows as a card
      assert.match(await p.innerText('#sc-obj'), /^Get downloads\s*20\s*Photo/);   // W-463: objectives replace What they count
      await shot(p, `${w}-shift-event`);
      await p.click('[data-ob-edit="0"]'); await p.fill('#ob-n', '25'); await p.click('[data-ob-ok]');
      await p.click('#sc-form button[type="submit"]'); await p.waitForTimeout(500);
      const set = (await p.evaluate(() => window.__rpc)).filter((r) => r[0] === 'panel_objectives_set');
      assert.equal(set.length, 1); assert.equal(set[0][1].p_items[0].target, 25); assert.ok(set[0][1].p_event);
      // a new place with no pin: refused before anything is written
      await p.click('.sh-cell.k-office >> nth=0'); await p.waitForTimeout(300);
      await p.click('#sc-where [data-k="place"]');
      for (const b of await p.$$('#sc-saved button[aria-pressed="true"]')) await b.click();   // none picked
      await p.evaluate(() => { scWhere.placeId = null; scWhere.pick = null; });
      const before = (await p.evaluate(() => window.__rpc)).length;
      await p.click('#sc-form button[type="submit"]'); await p.waitForTimeout(300);
      assert.match(await p.textContent('#sc-note'), /^Pick a place/);
      assert.equal((await p.evaluate(() => window.__rpc)).length, before, 'nothing sent');
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: the place finder: ours first with 'On Suna' (every word as name OR address), then the fallbacks; a pasted Maps link sets the pin`, async () => {
      const { ctx, p, errs } = await open('', w);
      await goShifts(p);
      await p.click('.sh-cell.k-office >> nth=0'); await p.waitForTimeout(300);
      await p.click('#sc-where [data-k="place"]');
      await p.fill('#sc-pq', 'emspaced kl city eco'); await p.waitForTimeout(900);
      const lm = await p.evaluate(() => window.__lm || []);
      const u = decodeURIComponent(lm[lm.length - 1] || '');
      for (const w2 of ['emspaced', 'kl', 'city', 'eco']) assert.ok(u.includes(`or=(name.ilike.%${w2}%,address.ilike.%${w2}%)`), w2 + ' in ' + u);
      assert.ok(u.includes('merged_into=is.null'));
      assert.ok(await p.isVisible('#sc-pres .pf-ours'), "'On Suna' on our rows");
      await shot(p, `${w}-finder`);
      await p.click('#sc-palt [data-pf="link"]');
      await p.fill('#sc-palt .pf-link input', 'https://www.google.com/maps/place/MSpace/@3.10,101.64,17z/data=!3d3.1065!4d101.6413');
      await p.click('#sc-palt .pf-link button'); await p.waitForTimeout(300);
      assert.equal(await p.evaluate(() => [scWhere.pick.lat, scWhere.pick.lng].join()), '3.1065,101.6413', 'the place pin (!3d/!4d), not the camera');
      assert.equal(await p.evaluate(() => document.activeElement.id), 'sc-pname', 'no name from a link: the name field asks');
      assert.deepEqual(errs, []); await ctx.close();
    });
    for (const scheme of ['dark', 'light']) {
      await t(`${w} ${scheme}: staff Today at another place: 'At MSpace', the address, Directions; too far: the card with how far and the distance`, async () => {
        const { ctx, p, errs } = await open('&as=staff&place=place&clock=far', w, { geo: { latitude: 3.15, longitude: 101.70 }, hhmm: '09:45', scheme });
        assert.equal(await p.textContent('#sm-shift .sm-at'), 'At MSpace');
        assert.equal(await p.textContent('#sm-shift .sm-addr'), 'Jalan Kemajuan, Petaling Jaya');
        assert.match(await p.getAttribute('#sm-shift .sm-dir', 'href'), /Jalan%20Kemajuan/);
        await shot(p, `${w}-${scheme}-staff-place`);
        await p.click('#sm-in'); await p.waitForTimeout(500);
        assert.equal(await p.textContent('#sm-far b'), 'You’re not at MSpace');
        assert.equal(await p.textContent('#sm-far p'), 'You’re 2.4 km away. Clock-in works within 150 m.');
        await shot(p, `${w}-${scheme}-staff-too-far`);
        assert.deepEqual(errs, []); await ctx.close();
      });
      await t(`${w} ${scheme}: staff at a Suna event, clocked in: the event card, counters (+ sends the ABSOLUTE number, − never below 0), opens from the QR`, async () => {
        const { ctx, p, errs } = await open('&as=staff&place=event&state=in', w, { scheme });
        assert.equal(await p.isVisible('#sm-evday'), true);
        assert.match(await p.textContent('#sm-evday .sm-ev-top'), /Coffee for followsClocked in 8:58 AM/);
        assert.deepEqual(await p.$$eval('#sm-evday .sm-cnt', (els) => els.map((e) => e.querySelector('span').textContent + ' ' + e.querySelector('output').textContent)), ['Follows 23', 'Downloads 17', 'Coffees given 31']);
        assert.match(await p.textContent('#sm-evday .sm-qr-opens'), /Opens from your QR\s*41/);
        await shot(p, `${w}-${scheme}-staff-event`);
        await p.click('#sm-evday .sm-cnt[data-k="follows"] .sm-plus'); await p.waitForTimeout(300);
        assert.equal(await p.textContent('#sm-evday .sm-cnt[data-k="follows"] output'), '24');
        const sent = (await p.evaluate(() => window.__rpc)).filter((r) => r[0] === 'staff_event_count_set');
        assert.equal(sent.length, 1); assert.deepEqual([sent[0][1].p_kind, sent[0][1].p_n], ['follows', 24]);
        assert.deepEqual(errs, []); await ctx.close();
      });
    }
    await t(`${w}: event results: tiles, 'Per follow or download' with spend, a row per person with Total, the App Store line`, async () => {
      const { ctx, p, errs } = await open('', w);
      await p.evaluate(async () => { await tmLoadTeam(); const s = tmShifts.find((x) => x.event_id); erOpen(s.event_id, false); }); await p.waitForTimeout(700);
      assert.equal(await p.textContent('#er-h'), 'Coffee for follows'); assert.match(await p.textContent('#er-sub'), /9 AM to 1 PM\. Bangsar Village$/);
      assert.equal(await p.isVisible('#er-sheet'), true);
      const tiles = await p.$$eval('#er-tiles .er-tile', (els) => els.map((e) => e.textContent));
      assert.deepEqual(tiles, ['42Follows', '29Downloads', '57Coffees given', 'RM2.97Per follow or download']);
      const rows = await p.$$eval('#er-table tr', (els) => els.map((e) => [...e.children].map((c) => c.textContent).join('|')));
      assert.deepEqual(rows, ['Staff|Hours|Follows|Downloads|Coffees given|Opens from QR', 'Aina|4 h 2 min|23|17|31|41', 'Mei|3 h 58 min|19|12|26|30', 'Total|8 h|42|29|57|71']);
      assert.match(await p.textContent('#er-fine'), /iPhone installs from each QR arrive with Monday’s App Store numbers\.$/);
      await shot(p, `${w}-event-results`);
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await t('the office sheet finds our places too (Dex 17:3x)', async () => {
    const { ctx, p, errs } = await open('', 1440);
    await p.evaluate(() => { switchTab('team'); }); await p.waitForTimeout(400);
    await p.evaluate(() => ofOpen()); await p.fill('#of-q', 'worq bangsar'); await p.waitForTimeout(900);
    assert.ok(await p.isVisible('#of-res .pf-ours')); assert.equal(await p.isVisible('#of-alt [data-pf="here"]'), true);
    await shot(p, '1440-office-search');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
