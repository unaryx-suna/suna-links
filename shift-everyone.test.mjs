// Brian 27 Dec 22:1x: 'Everyone' on a shift is everyone, and an answered thing never stays under Waiting.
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
const L = new Function(cut('/* TEAM-LOGIC-START */', '/* TEAM-LOGIC-END */') + '\nreturn { tmAllPlan, tmOtherLine, tmAllLine, tmKeptLine, TM_QA_STAFF };')();
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('shift-everyone');
const D = '2026-12-28', T = (h, d = D) => new Date(d + 'T' + h + ':00+08:00').toISOString();
const staff = [{ id: 'a', name: 'Aina R' }, { id: 'm', name: 'Mei L' }, { id: 'j', name: 'Jun' }, { id: 'k', name: 'Kavi' }, { id: L.TM_QA_STAFF[0], name: 'QA One' }, { id: L.TM_QA_STAFF[1], name: 'QA Two' }];
const base = { staff_id: 'a', day: D, starts_at: T('10:00'), ends_at: T('16:00'), kind: 'office', event_id: null, published: false };
const sh = (id, h1 = '10:00', h2 = '16:00', o = {}) => ({ id: 's' + id, staff_id: id, day: D, starts_at: T(h1), ends_at: T(h2), place_kind: 'office', published: true, ...o });
await t('nobody has a shift: all four get one, never the QA staff', () => {
  const p = L.tmAllPlan(staff, [], [], [], base); assert.deepEqual(p.rows.map((r) => r.staff_id), ['a', 'm', 'j', 'k']); assert.ok(p.rows.every((r) => !r.had && r.published === false)); assert.deepEqual(p.other, []); assert.equal(L.tmAllLine(p.rows, p), 'Added to 4 people.');
  assert.ok(L.tmAllPlan(staff, [], [], [], { ...base, published: true }).rows.every((r) => r.published), 'from a published shift, published too');
});
await t('two of four have one: the one with other times is asked about; an old one keeps its published state', () => {
  const p = L.tmAllPlan(staff, [sh('m', '14:00', '20:00'), sh('j')], [], [], base); assert.deepEqual(p.other.map((o) => o.name), ['Mei']); assert.equal(L.tmOtherLine(p.other), 'Mei has other times'); assert.equal(p.rows.find((r) => r.staff_id === 'j').published, true); assert.equal(L.tmAllLine(p.rows, p), 'Added to 2 people, changed for 2.');
  assert.equal(L.tmOtherLine([{ name: 'Aina' }, { name: 'Mei' }]), 'Aina and Mei have other times'); assert.equal(L.tmAllLine([{ had: true }], { leave: [], clocked: [] }), 'Changed for 1 person.');
});
await t('someone on another event is asked about, even at the same times', () => { const p = L.tmAllPlan(staff, [sh('m', '10:00', '16:00', { place_kind: 'event', event_id: 'e1' })], [], [], base); assert.equal(L.tmOtherLine(p.other), 'Mei has another shift'); assert.deepEqual(L.tmAllPlan(staff, [sh('m', '10:00', '16:00', { place_kind: 'event', event_id: 'e1' })], [], [], { ...base, kind: 'event', event_id: 'e1' }).other, []); });
await t('on approved leave, or clocked in: left as they are, and named', () => {
  const p = L.tmAllPlan(staff, [sh('j')], [{ staff_id: 'j', shift_id: 'sj', kind: 'in', at: T('09:58') }], [{ staff_id: 'm', kind: 'off', status: 'approved', for_day: D }, { staff_id: 'k', kind: 'off', status: 'pending', for_day: D }], base);
  assert.deepEqual(p.rows.map((r) => r.staff_id), ['a', 'k']); assert.equal(L.tmAllLine(p.rows, p), 'Added to 2 people. Mei is on leave, so stays off. Jun has clocked in, so stays as is.');
  assert.deepEqual(L.tmAllPlan(staff, [], [{ staff_id: 'j', shift_id: 'x', kind: 'in', at: T('09:58', '2026-12-27') }], [{ staff_id: 'm', kind: 'off', status: 'approved', for_day: '2026-12-29' }], base).rows.length, 4, 'another day does not count');
  assert.deepEqual(L.tmAllPlan(staff, [], [], [{ staff_id: 'm', kind: 'day', status: 'approved', for_day: D, new_day: '2026-12-30' }], base).leave, ['Mei'], 'a day moved away is a day off');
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

  // Four people, a day as it is, and every write the page sends.
  const day = async (p, facts = {}) => p.evaluate((f) => {
    const mk = (n, name) => ({ ...tmStaff[0], id: '00000000-0000-4000-8000-00000000a00' + n, name }), k = tmStaff.slice(0, 2).concat([mk(1, 'Jun Wei'), mk(2, 'Kavi R')]); tmStaff = k; window.__s = k.map((x) => x.id);
    const d = tmAddDays(tmWeekMon, 0), iso = (h) => new Date(d + 'T' + h + ':00+08:00').toISOString(); window.__day = d;
    const s = (f.shifts || []).map(([i, a, b, o]) => ({ id: 'sh' + i, staff_id: k[i].id, day: d, starts_at: iso(a), ends_at: iso(b), place_kind: 'office', count_kinds: [], published: false, ...o })); tmShifts = tmShifts.filter((x) => x.day !== d).concat(s);
    window.__facts = { day: d, shifts: s, ins: (f.ins || []).map((i) => ({ staff_id: k[i].id, shift_id: 'sh' + i, kind: 'in', at: iso('09:58') })), asks: (f.off || []).map((i) => ({ staff_id: k[i].id, kind: 'off', status: 'approved', for_day: d })) }; tmDayFacts = async () => window.__facts;
    window.__w = []; const g = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i); if (/\/rest\/v1\/shifts/.test(u) && init && init.method && init.method !== 'GET') { let b = null; try { b = JSON.parse(init.body); } catch (e) {} window.__w.push([init.method, u, b]); if (window.__shFail) return Promise.resolve(new Response('{"message":"x"}', { status: 500 })); } if (/panel_shift_set_place/.test(u) && window.__plFail) { window.__rpc.push(['panel_shift_set_place', JSON.parse(init.body)]); return Promise.resolve(new Response(JSON.stringify({ error: 'x' }), { status: 200, headers: { 'content-type': 'application/json' } })); } return g.apply(this, arguments); };
    renderShifts(); tmOpenCell(k[f.who || 0], d, s.find((x) => x.staff_id === k[f.who || 0].id) || null);
  }, facts);
  const btn = '#sc-form button[type="submit"]', w = (p) => p.evaluate(() => window.__w), rpc = (p, n) => p.evaluate((x) => window.__rpc.filter((r) => r[0] === x), n), note = (p) => p.textContent('#sh-note');
  const go = async (p) => { await p.click(btn); await p.waitForTimeout(600); };
  for (const wd of [1440, 390]) for (const scheme of ['dark', 'light']) {
    await t(wd + ' ' + scheme + ': nobody has a shift: Everyone gives all four one, same times, in one request, then the place', async () => {
      const { ctx, p, errs } = await open('', wd, { scheme }); await p.evaluate((x) => document.documentElement.classList.toggle('pnl', x), scheme === 'light'); await goShifts(p); await day(p);
      assert.equal(await p.textContent('#sc-who [data-w="day"]'), 'Everyone'); assert.equal(await p.textContent(btn), 'Save'); await p.click('#sc-who [data-w="day"]'); await p.waitForTimeout(150); assert.equal(await p.textContent(btn), 'Save for 4 people'); await p.locator(btn).scrollIntoViewIfNeeded(); await shot(p, 'everyone-' + scheme + '-' + wd);
      await go(p); const x = await w(p); assert.equal(x.length, 1); assert.equal(x[0][0], 'POST'); assert.match(x[0][1], /on_conflict=staff_id(%2C|,)day/); assert.equal(x[0][2].length, 4); assert.equal(new Set(x[0][2].map((r) => r.starts_at + r.ends_at)).size, 1); assert.ok(x[0][2].every((r) => r.published === false));
      const s = await rpc(p, 'panel_shift_set_place'); assert.equal(s.length, 1); assert.equal(s[0][1].p_shift_ids.length, 4); assert.equal(s[0][1].p_kind, 'office'); assert.equal(await note(p), 'Added to 4 people.'); assert.equal((await p.innerText('#pl-toast')).trim(), 'Added to 4 people.'); assert.equal(await p.isHidden('#shift-cell-sheet'), true); await shot(p, 'everyone-done-' + scheme + '-' + wd); assert.deepEqual(errs, []); await ctx.close();
    });
    await t(wd + ' ' + scheme + ': other times: asks first; Leave them leaves them, Change them changes them', async () => {
      const { ctx, p, errs } = await open('', wd, { scheme }); await p.evaluate((x) => document.documentElement.classList.toggle('pnl', x), scheme === 'light'); await goShifts(p); await day(p, { shifts: [[1, '14:00', '20:00'], [2, '12:00', '18:00']] }); await p.click('#sc-who [data-w="day"]'); await p.waitForTimeout(150); await go(p);
      assert.equal((await w(p)).length, 0, 'nothing written before the answer'); assert.equal((await p.innerText('#sc-ask')).replace(/\s+/g, ' '), 'Mei and Jun have other times Change them too? Leave them Change them'); await shot(p, 'everyone-ask-' + scheme + '-' + wd);
      if (scheme === 'dark') { await p.click('#sc-ask-no'); await p.waitForTimeout(600); assert.equal((await w(p))[0][2].length, 2); assert.equal(await note(p), 'Added to 2 people.'); }
      else { await p.click('#sc-ask-yes'); await p.waitForTimeout(600); assert.equal((await w(p))[0][2].length, 4); assert.equal(await note(p), 'Added to 2 people, changed for 2.'); }
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await t('one on leave and one clocked in are left out and named', async () => { const { ctx, p } = await open('', 1440); await goShifts(p); await day(p, { shifts: [[2, '10:00', '16:00']], ins: [2], off: [1] }); await p.click('#sc-who [data-w="day"]'); await p.waitForTimeout(150); assert.equal(await p.textContent(btn), 'Save for 2 people'); await go(p); assert.equal((await w(p))[0][2].length, 2); assert.equal(await note(p), 'Added to 2 people. Mei is on leave, so stays off. Jun has clocked in, so stays as is.'); await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => plToast($('sh-note').textContent)); const tb = await p.locator('#pl-toast').boundingBox(); assert.ok(tb.x >= 15 && tb.x + tb.width <= 376, JSON.stringify(tb)); await shot(p, 'everyone-kept-390'); await ctx.close(); });
  await t('an event: everyone gets it, its objectives stay the event’s', async () => { const { ctx, p, errs } = await open('', 1440); await goShifts(p); const ev = await p.evaluate(() => tmShiftEvents[0].id); await day(p, { shifts: [[0, '10:00', '16:00', { place_kind: 'event', event_id: ev, published: true }]] }); await p.waitForTimeout(400); await p.click('#sc-who [data-w="day"]'); await p.waitForTimeout(150); await go(p); const s = await rpc(p, 'panel_shift_set_place'); assert.equal(s[0][1].p_kind, 'event'); assert.equal(s[0][1].p_event_id, ev); assert.equal(s[0][1].p_shift_ids.length, 4); assert.ok((await w(p))[0][2].every((r) => r.published)); assert.equal((await rpc(p, 'staff_event_hosts')).filter((r) => (r[1].p_event_ids || []).length === 1).length <= 1, true); assert.equal(await note(p), 'Added to 3 people, changed for 1.'); assert.deepEqual(errs, []); await ctx.close(); });
  await t('the shifts fail: nothing else is sent. The place fails: it says for whom, and Save again finishes', async () => {
    const { ctx, p } = await open('', 1440); await goShifts(p); await day(p); await p.click('#sc-who [data-w="day"]'); await p.waitForTimeout(150); await p.evaluate(() => { window.__shFail = true; }); await go(p); assert.equal(await p.textContent('#sc-note'), 'Didn’t save. Try again.'); assert.equal((await rpc(p, 'panel_shift_set_place')).length, 0);
    await p.evaluate(() => { window.__shFail = false; window.__plFail = true; }); await go(p); assert.equal(await p.textContent('#sc-note'), 'Saved the times, but not the place for Aina, Mei, Jun and Kavi. Try again.'); await p.evaluate(() => { window.__plFail = false; }); await go(p); assert.equal(await p.isHidden('#shift-cell-sheet'), true); await ctx.close();
  });
  await t('the day can’t be read: nothing is saved', async () => { const { ctx, p } = await open('', 1440); await goShifts(p); await day(p); await p.click('#sc-who [data-w="day"]'); await p.evaluate(() => { tmDayFacts = async () => null; }); await go(p); assert.equal(await p.textContent('#sc-note'), 'Didn’t save. Try again.'); assert.equal((await w(p)).length, 0); await ctx.close(); });
  await t('the day is read from shifts, clock-ins and approved requests', async () => { const { ctx, p } = await open('', 1440); await goShifts(p); const r = await p.evaluate(async () => { const u = [], g = window.fetch; window.fetch = function (i) { u.push(decodeURIComponent(String((i && i.url) || i))); return g.apply(this, arguments); }; const f = await tmDayFacts('2026-12-10'); return { u, k: Object.keys(f) }; }); assert.deepEqual(r.k, ['day', 'shifts', 'ins', 'asks']); assert.ok(r.u.some((x) => /shifts\?.*day=eq\.2026-12-10/.test(x))); assert.ok(r.u.some((x) => /clock_events\?.*kind=eq\.in.*at=gte\.2026-12-10T00:00:00\+08:00.*at=lt\.2026-12-11T12:00/.test(x)), r.u.join(' ')); assert.ok(r.u.some((x) => /shift_requests\?.*status=eq\.approved.*for_day=eq\.2026-12-10/.test(x))); await ctx.close(); });
  await t('one person: only their shift, no question; a day off for everyone asks by name and skips who clocked in', async () => {
    const { ctx, p } = await open('', 1440); await goShifts(p); await day(p, { shifts: [[0, '10:00', '16:00'], [1, '14:00', '20:00'], [2, '10:00', '16:00']], ins: [2] }); assert.equal(await p.textContent('#sc-off'), 'Make it a day off'); await go(p); const x = await w(p); assert.equal(x.length, 1); assert.equal(x[0][0], 'PATCH'); assert.equal(await p.isHidden('#sh-note'), true);
    await day(p, { shifts: [[0, '10:00', '16:00'], [1, '14:00', '20:00'], [2, '10:00', '16:00']], ins: [2] }); await p.click('#sc-who [data-w="day"]'); assert.equal(await p.textContent('#sc-off'), 'Make it a day off for everyone'); await p.click('#sc-off'); await p.waitForTimeout(200); assert.equal((await p.innerText('#sc-ask')).replace(/\s+/g, ' '), 'Take away the shifts of Aina and Mei? Jun has clocked in, so stays as is. Keep them Make it a day off'); assert.equal((await w(p)).length, 0);
    await p.click('#sc-ask-no'); assert.equal((await w(p)).length, 0); await p.click('#sc-off'); await p.waitForTimeout(200); await p.click('#sc-ask-yes'); await p.waitForTimeout(500); const d = await w(p); assert.equal(d[0][0], 'DELETE'); assert.match(decodeURIComponent(d[0][1]), /id=in\.\(sh0,sh1\)/); assert.equal(await note(p), 'Day off for 2 people. Jun has clocked in, so stays as is.'); await ctx.close();
  });
  await t('Photos: Waiting shows only the files that wait', async () => { const { ctx, p } = await open('', 1440); await p.evaluate(() => switchTab('photos')); await p.waitForTimeout(900); await p.evaluate(() => { const g = tkFiles.filter((f) => f.review === 'waiting'); g[0].review = 'content'; g[1].review = 'not_used'; window.__n = g.length; }); await p.locator('#ph-bar button', { hasText: /^Waiting$/ }).click(); await p.waitForTimeout(500); assert.equal(await p.locator('.ph-grid > *').count(), (await p.evaluate(() => window.__n)) - 2); assert.equal(await p.locator('.ph-grid .tk-rv').count(), 0); await ctx.close(); });
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed'); process.exit(bad ? 1 : 0);
