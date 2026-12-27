// Dex 27 Dec 22:33: 'Copy last week' keeps each shift's place, event and counts. Before, every copied shift became Office.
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
const L = new Function(cut('/* TEAM-LOGIC-START */', '/* TEAM-LOGIC-END */') + '\nreturn { tmCopyWeek, tmCopyLine, TM_QA_STAFF, tmDayShort };')();
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('copy-week');
const at = (d, h) => new Date(d + 'T' + h + ':00+08:00').toISOString(), staff = [{ id: 'a', name: 'Aina R' }, { id: 'm', name: 'Mei L' }];
const S = (id, day, o = {}) => ({ staff_id: id, day, starts_at: at(day, '10:00'), ends_at: at(day, '16:00'), published: true, place_kind: 'office', place_id: null, event_id: null, count_kinds: [], ...o });
const EV = [{ id: 'on', name: 'Night Fair', start_time: at('2026-12-20', '10:00'), end_time: at('2027-01-10', '22:00') }, { id: 'over', name: 'Coffee for follows', start_time: at('2026-12-23', '10:00'), end_time: at('2026-12-23', '18:00') }], PL = [{ id: 'p1', name: 'MSpace' }];
await t('the place, a running event and its counts come along; unpublished, seven days on', () => {
  const c = L.tmCopyWeek([S('a', '2026-12-21', { place_kind: 'place', place_id: 'p1' }), S('m', '2026-12-22', { place_kind: 'event', event_id: 'on', count_kinds: ['follows'] }), S('a', '2026-12-23')], [], staff, PL, EV);
  assert.deepEqual(c.rows.map((r) => [r.staff_id, r.day, r.place_kind, r.place_id, r.event_id, r.count_kinds, r.published]), [['a', '2026-12-28', 'place', 'p1', null, [], false], ['m', '2026-12-29', 'event', null, 'on', ['follows'], false], ['a', '2026-12-30', 'office', null, null, [], false]]); assert.equal(L.tmCopyLine(c), 'Copied 3 shifts');
});
await t('an event that is over: the times without it, and it says who; a removed place the same', () => {
  const c = L.tmCopyWeek([S('m', '2026-12-23', { place_kind: 'event', event_id: 'over', count_kinds: ['follows'] }), S('a', '2026-12-23', { place_kind: 'event', event_id: 'over' }), S('a', '2026-12-24', { place_kind: 'place', place_id: 'old' })], [], staff, PL, EV);
  assert.ok(c.rows.every((r) => r.place_kind === 'office' && !r.event_id && !r.place_id && !r.count_kinds.length)); assert.equal(L.tmCopyLine(c), 'Copied 3 shifts\nCoffee for follows is over. Mei and Aina have the times only\nAina is at the office. The saved place is gone');
});
await t('someone inactive, the QA staff: not copied; approved leave: left out and named', () => {
  const L4 = [...staff, { id: 'x', name: 'Left', active: false }, { id: L.TM_QA_STAFF[0], name: 'QA One' }], last = ['a', 'm', 'x', L.TM_QA_STAFF[0]].map((i) => S(i, '2026-12-22'));
  const c = L.tmCopyWeek(last, [], L4, PL, EV, [{ staff_id: 'm', kind: 'off', status: 'approved', for_day: '2026-12-29' }, { staff_id: 'a', kind: 'off', status: 'approved', for_day: '2026-12-30' }]); assert.deepEqual(c.rows.map((r) => r.staff_id), ['a']); assert.equal(L.tmCopyLine(c), 'Copied 1 shift\nMei is on leave');
  assert.match(L.tmCopyLine(L.tmCopyWeek([S('m', '2026-12-22')], [], L4, PL, EV, [{ staff_id: 'm', kind: 'off', status: 'approved', for_day: '2026-12-29' }])), /^Nothing copied\nMei is on leave$/);
});
await t('someone who left is not copied; a day already set stays', () => { const c = L.tmCopyWeek([S('x', '2026-12-21'), S('a', '2026-12-21'), S('m', '2026-12-21')], [S('a', '2026-12-28')], staff, PL, EV); assert.deepEqual(c.rows.map((r) => r.staff_id), ['m']); assert.equal(L.tmCopyLine(c), 'Copied 1 shift'); });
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

  const spy = (p) => p.evaluate(() => { window.__c = []; window.__reads = []; const g = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i), m = (init && init.method) || 'GET'; if (/\/rest\/v1\/shifts/.test(u) && m === 'POST') window.__c.push(JSON.parse(init.body)); else if (/\/rest\/v1\/shifts/.test(u) && m === 'GET' && window.__c.length && !window.__fail) return g.apply(this, arguments).then((r) => r.json()).then((d) => new Response(JSON.stringify(d.concat(window.__c.flat().map((x, i) => ({ id: 'n' + i, ...x })))), { status: 200, headers: { 'content-type': 'application/json' } })); if (window.__fail && new RegExp(window.__fail + '(\\?|$)').test(u) && (m === 'GET' || /rpc/.test(u))) return Promise.resolve(new Response('{"message":"x"}', { status: 500 })); return g.apply(this, arguments); }; });
  for (const [wd, scheme] of [[1440, 'dark'], [1440, 'light'], [390, 'dark'], [390, 'light']]) await t(wd + ' ' + scheme + ': next week copied with each place, in one request, and it says so', async () => {
    const { ctx, p, errs } = await open('', wd, { scheme }); await p.evaluate((x) => document.documentElement.classList.toggle('pnl', x), scheme === 'light'); await goShifts(p); await spy(p);
    const last = await p.evaluate(() => tmShifts.filter((s) => tmWeek(tmWeekMon).includes(s.day)).map((s) => [s.staff_id, s.day, s.place_kind || 'office', s.place_id || null])); await p.click('#sh-next'); await p.waitForTimeout(300); const has = await p.evaluate(() => tmShifts.filter((s) => tmWeek(tmWeekMon).includes(s.day)).map((s) => s.staff_id + s.day)); await p.click('#sh-copy'); await p.waitForTimeout(700);
    const c = await p.evaluate(() => window.__c); assert.equal(c.length, 1); assert.equal(c[0].length, last.length - has.length); assert.ok(c[0].some((r) => r.place_kind === 'place' && r.place_id)); for (const r of c[0].filter((x) => x.place_kind === 'place')) assert.ok(last.some((l) => l[0] === r.staff_id && l[2] === 'place' && l[3] === r.place_id)); assert.ok(c[0].every((r) => r.published === false));
    assert.match(await p.innerText('#pl-toast'), /^Copied \d+ shifts?(\n|$)/); assert.equal(await p.isHidden('#sh-note'), true, 'said once'); assert.ok((await p.locator('.sh-cell').allInnerTexts()).filter((x) => /\d/.test(x)).length >= c[0].length, 'the week shows them'); assert.equal(await p.isDisabled('#sh-publish'), false); assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1)); await shot(p, 'copy-week-' + scheme + '-' + wd); assert.deepEqual(errs, []); await ctx.close();
  });
  await t('the shifts, places or events can’t be read: nothing is copied', async () => { for (const f of ['v1/shift_requests', 'v1/shifts', 'rpc/panel_places', 'v1/world_events']) { const { ctx, p } = await open('', 1440); await goShifts(p); await spy(p); await p.click('#sh-next'); await p.waitForTimeout(200); await p.evaluate((x) => { window.__fail = x; }, f); await p.click('#sh-copy'); await p.waitForTimeout(600); assert.equal((await p.evaluate(() => window.__c)).length, 0, f); assert.equal((await p.innerText('#pl-toast')).trim(), 'Didn’t copy. Try again.', f); assert.equal(await p.isDisabled('#sh-copy'), false); await ctx.close(); } });
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed'); process.exit(bad ? 1 : 0);
