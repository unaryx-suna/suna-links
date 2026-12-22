// W-451 (Ops - Design 17 Dec 10:3x, Brian approved 10:31; claude/design/shift-event-1712/shift-event-create.png): the shift sheet
// closes (X, Cancel, Esc, a tap outside; 'Discard changes?' once), a day with no Suna event offers New Suna event, made on top and picked
// on the shift. Harness from w442 (its pure checks run here too). Panel fixture on localhost (PLAYWRIGHT_PATH). SHOTS=<dir>: dark and
// light, 390 and 1440. `node w451.test.mjs`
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

  const sheet = async (scheme, w) => { const o = await open('', w, { scheme }); await goShifts(o.p); await o.p.click('.sh-cell.k-office >> nth=0'); await o.p.waitForTimeout(300); return o; };
  for (const scheme of ['dark', 'light']) for (const w of [390, 1440]) {
    await t(`${scheme} ${w}: X / Cancel / Esc / tap outside close; a change asks 'Discard changes?' once`, async () => {
      const { ctx, p, errs } = await sheet(scheme, w);
      if (scheme === 'light') await p.evaluate(() => { document.documentElement.classList.add('pnl'); });
      assert.equal(await p.isVisible('#sc-x'), true, 'X top right');
      // W451-6: the Team tabs never overlap; W451-5: the Find box sits under an open sheet
      const tabs = await p.$$eval('#pn-tabs .pn-tab', (b) => b.map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.right]; }));
      for (let i = 1; i < tabs.length; i++) assert.ok(tabs[i][0] >= tabs[i - 1][1], 'tabs overlap: ' + JSON.stringify(tabs));
      if (w > 900) assert.ok(await p.evaluate(() => Number(getComputedStyle(document.querySelector('.pn-find')).zIndex) < Number(getComputedStyle(document.getElementById('shift-cell-sheet')).zIndex)), 'Find under the sheet');
      await p.click('#sc-x'); assert.equal(await p.isHidden('#shift-cell-sheet'), true, 'X closes an unchanged sheet');
      await p.click('.sh-cell.k-office >> nth=0'); await p.keyboard.press('Escape'); assert.equal(await p.isHidden('#shift-cell-sheet'), true, 'Esc closes');
      await p.click('.sh-cell.k-office >> nth=0'); await p.mouse.click(4, 4); await p.waitForTimeout(100);
      if (w > 900) assert.equal(await p.isHidden('#shift-cell-sheet'), true, 'a tap outside closes');
      else await p.keyboard.press('Escape');
      await p.click('.sh-cell.k-office >> nth=0'); await p.selectOption('#sc-from', '11:00'); await p.click('#sc-close');
      assert.equal(await p.isVisible('#sc-discard'), true, 'asks once'); assert.match(await p.textContent('#sc-discard'), /Discard changes\?\s*Keep editingDiscard/);
      await p.click('#sc-discard-keep'); assert.equal(await p.isVisible('#shift-cell-sheet'), true, 'Keep editing stays');
      await p.click('#sc-x'); await p.click('#sc-discard-go'); assert.equal(await p.isHidden('#shift-cell-sheet'), true, 'Discard closes');
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${scheme} ${w}: no event that day: the dashed card, the search 'Or find one by name', no red line, Save off; New Suna event made and picked`, async () => {
      const { ctx, p, errs } = await sheet(scheme, w);
      if (scheme === 'light') await p.evaluate(() => { document.documentElement.classList.add('pnl'); });
      await p.click('#sc-where [data-k="event"]');
      assert.match(await p.textContent('.sc-none'), /^No Suna events on \w{3} \d+New Suna event$/);
      assert.equal(await p.getAttribute('#sc-eq', 'placeholder'), 'Or find one by name');
      const save = p.locator('#sc-form button[type="submit"]'); assert.equal(await save.textContent(), 'Pick an event to save');
      assert.equal(await save.evaluate((e) => getComputedStyle(e).boxShadow), 'none', 'the off button is a flat outline');
      // the Where options on one line, centred
      const tops = await p.$$eval('#sc-where button', (b) => b.map((x) => Math.round(x.getBoundingClientRect().top))); assert.equal(new Set(tops).size, 1, 'one line: ' + tops);
      const hs = await p.$$eval('#sc-count button', (b) => b.map((x) => Math.round(x.getBoundingClientRect().height))); assert.equal(new Set(hs).size, 1, 'counter chips one height: ' + hs);
      await shot(p, `${scheme}-${w}-1-no-event`); await p.evaluate(() => { const f = document.getElementById('sc-form'); f.scrollTop = f.scrollHeight; }); await shot(p, `${scheme}-${w}-1b-no-event-bottom`); await p.evaluate(() => { document.getElementById('sc-form').scrollTop = 0; });
      await save.click({ force: true }); await p.waitForTimeout(200); assert.equal(await p.isHidden('#sc-note'), true, "no red 'Pick the event.'");
      assert.equal((await p.evaluate(() => window.__rpc)).filter((r) => r[0] === 'panel_shift_set_place').length, 0, 'nothing saved');
      await p.click('#sc-new-go'); await p.waitForTimeout(150);
      assert.equal(await p.isVisible('#sc-new'), true); assert.equal(await p.isHidden('#sc-form'), true);
      assert.equal(await p.inputValue('#sc-n-start'), '10:00'); assert.match(await p.$eval('#sc-n-start', (e) => e.selectedOptions[0].textContent), /^\w{3} \d+ \w{3}, 10:00 AM$/); assert.equal(await p.$eval('#sc-n-end', (e) => e.selectedOptions[0].textContent), '4:00 PM'); assert.equal(await p.$eval('#sc-from', (e) => e.selectedOptions[0].textContent), '10:00 AM');
      assert.match(await p.textContent('#sc-n-host'), /^\w+Everyone on \w{3} \d+$/);
      await p.fill('#sc-n-name', 'Free coffee for follows');
      assert.equal(await p.$eval('.sc-maprow', (e) => getComputedStyle(e, '::after').content), 'none', 'no stray knob on the map row');
      await shot(p, `${scheme}-${w}-2-new-event`); await p.evaluate(() => { const f = document.getElementById('sc-new'); f.scrollTop = f.scrollHeight; }); await shot(p, `${scheme}-${w}-2b-new-event-bottom`);
      await p.click('#sc-n-use'); assert.match(await p.textContent('#sc-n-err'), /Add a place so clock-in can check it/);
      await p.fill('#sc-n-place', '3.1478, 101.7136'); await p.click('#sc-n-use'); await p.waitForTimeout(300);
      const made = (await p.evaluate(() => window.__rpc)).filter((r) => r[0] === 'panel_hosted_event_save');
      const host = (await p.evaluate(() => window.__rpc)).filter((r) => r[0] === 'panel_hosted_event_set_host');
      assert.equal(host.length, 1, 'Hosted by kept on the event'); assert.equal(host[0][1].p_event, '5e000003-0000-4000-8000-000000000003'); assert.ok(host[0][1].p_staff); assert.equal(host[0][1].p_everyone, false);
      assert.equal(made.length, 1); assert.equal(made[0][1].p.name, 'Free coffee for follows'); assert.equal(made[0][1].p.latitude, 3.1478); assert.equal(made[0][1].p.publish, true); assert.match(made[0][1].p.start_time, /T10:00:00\+08:00$/);
      assert.equal(await p.isVisible('#sc-form'), true, 'back on the shift');
      assert.match(await p.textContent('#sc-ecard'), /^FFree coffee for follows\w{3} \d+ \w{3}, .+Hosted by \w+Change$/);
      assert.equal(await p.isVisible('#sc-made'), true); assert.equal(await save.textContent(), 'Save');
      await shot(p, `${scheme}-${w}-3-picked`);
      await save.click(); await p.waitForTimeout(400);
      const set = (await p.evaluate(() => window.__rpc)).filter((r) => r[0] === 'panel_shift_set_place');
      assert.equal(set.length, 1); assert.equal(set[0][1].p_kind, 'event'); assert.equal(set[0][1].p_event_id, '5e000003-0000-4000-8000-000000000003');
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
