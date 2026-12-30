// P-057 (Brian 30 Dec, by Dex 14:31 and 14:38): Remote clock-in for the one person who has it. SQL: panel-3012-remote-clock.sql (its own test beside it).
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('remote-clock');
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
  const open = async (q, w, { geo = null, hhmm = '12:00', scheme = 'dark' } = {}) => {
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: w, height: w < 600 ? 844 : 900 }, ...(geo ? { geolocation: geo, permissions: ['geolocation'] } : {}) });
    await ctx.route('**/api/map*', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="220"><rect width="640" height="220" fill="#E9F2E4"/><circle cx="320" cy="110" r="14" fill="#5A44C8"/></svg>' }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-09T' + hhmm + ':00+08:00') });
    await p.goto(base + q); await p.waitForTimeout(900);
    // Record every RPC the page sends (the fixture answers them in the page).
    await p.evaluate(() => { window.__rpc = []; const f = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i); const m = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (m) { let b = null; try { b = JSON.parse(init && init.body); } catch (e) {} window.__rpc.push([m[1], b]); } if (/\/rest\/v1\/landmarks\?/.test(u)) window.__lm = (window.__lm || []).concat(u); return f.apply(this, arguments); }; });
    return { ctx, p, errs };
  };
  const shot = async (p, name, full = false) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }); };

  const card = async (p) => (await p.innerText('#sm-shift')).replace(/\s+/g, ' ').trim(), far = async (p) => (await p.innerText('#sm-far')).replace(/\s+/g, ' ').trim(), rpcs = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const noGeo = (p) => p.evaluate(() => { window.__geo = 0; const g = navigator.geolocation; const f = g.getCurrentPosition.bind(g); g.getCurrentPosition = (...a) => { window.__geo++; return f(...a); }; });
  const S = '&as=staff', at10 = { hhmm: '09:45' };
  for (const [scheme, w] of [['light', 390], ['dark', 390], ['light', 1440]]) await t('Today with Remote and the days left; none left; in remotely, ' + scheme + ' ' + w, async () => {
    for (const [q, re, n] of [['&rem=2', /Clock in ?Clock in remotely 2 remote days left this week Ask/, 'left'], ['&rem=1', /1 remote day left this week/, ''], ['&rem=0', /Clock in ?No remote days left this week Ask/, 'none'], ['&rem=0&remday=1', /Clock in ?Clock in remotely Today is a remote day/, ''], ['&rem=1&state=in&remin=1', /In since .* Remote ?Clock out/, 'in']]) { const { ctx, p, errs } = await open(S + q, w, { ...at10, scheme, ...(/state=in/.test(q) ? { hhmm: '12:00' } : {}) }); const c = await card(p); assert.match(c, re); if (n) await shot(p, 'today-' + n + '-' + scheme + '-' + w); assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1)); assert.deepEqual(errs, []); await ctx.close(); } });
  await t('without it: no word of it, on Today or when too far', async () => { const { ctx, p } = await open(S + '&clock=far', 390, { ...at10, geo: { latitude: 3.15, longitude: 101.7 } }); assert.doesNotMatch(await card(p), /remote/i); await p.click('#sm-in'); await p.waitForTimeout(700); assert.match(await far(p), /You’re not at/); assert.doesNotMatch(await p.innerText('body'), /remote/i); await ctx.close(); });
  await t('before the SQL has run (the call fails): the same as without it', async () => { const { ctx, p } = await open(S, 390, at10); await p.evaluate(async () => { const r = db.rpc.bind(db); db.rpc = (n, a) => (n === 'staff_remote_mine' ? Promise.resolve({ data: null, error: { code: 'PGRST202' } }) : r(n, a)); await smLoad(); smRender(); }); assert.match(await card(p), /Clock in/); assert.doesNotMatch(await card(p), /remote/i); await ctx.close(); });
  await t('Remote clocks in with no position asked for or sent', async () => { const { ctx, p } = await open(S + '&rem=2', 390, at10); await noGeo(p); await p.click('#sm-remote'); await p.waitForTimeout(700); assert.deepEqual(await rpcs(p, 'staff_clock_remote'), [{ p_kind: 'in' }]); assert.equal(await p.evaluate(() => window.__geo), 0); assert.equal((await rpcs(p, 'staff_clock')).length, 0); await ctx.close(); });
  await t('and out of a remote day, from anywhere, the same way', async () => { const { ctx, p } = await open(S + '&rem=1&state=in&remin=1', 390); await noGeo(p); await p.click('#sm-out'); await p.waitForTimeout(700); assert.deepEqual(await rpcs(p, 'staff_clock_remote'), [{ p_kind: 'out' }]); assert.equal(await p.evaluate(() => window.__geo), 0); await ctx.close(); });
  await t('an office day still clocks in and out by position', async () => { for (const [q, k, b] of [['&rem=2', 'in', '#sm-in'], ['&rem=2&state=in', 'out', '#sm-out']]) { const { ctx, p } = await open(S + q, 390, { hhmm: k === 'in' ? '09:45' : '12:00', geo: { latitude: 3.15, longitude: 101.7 } }); await p.click(b); await p.waitForTimeout(800); assert.equal((await rpcs(p, 'staff_clock'))[0].p_kind, k); assert.equal((await rpcs(p, 'staff_clock_remote')).length, 0); await ctx.close(); } });
  await t('not at the office: Clock in remotely only in that card while it is open; Ask only above; none left: said above', async () => { for (const [q, has, scheme] of [['&rem=2', true, 'light'], ['&rem=2', true, 'dark'], ['&rem=0', false, 'light']]) { const { ctx, p } = await open(S + '&clock=far' + q, 390, { ...at10, geo: { latitude: 3.15, longitude: 101.7 }, scheme }); await p.click('#sm-in'); await p.waitForTimeout(800); const s = await far(p), c = await card(p); await shot(p, 'far-' + (has ? 'left' : 'none') + '-' + scheme + '-390'); assert.doesNotMatch(s, /works within|Ask for/); assert.match(c, /Ask for a different time/); if (has) { assert.match(s, /You’re 2.4 km away. ?Try again ?Clock in remotely 2 remote days left this week$/); assert.doesNotMatch(c, /remote/i); await p.click('#sm-far-rm'); await p.waitForTimeout(600); assert.equal((await rpcs(p, 'staff_clock_remote')).length, 1); } else { assert.match(s, /Try again$/); assert.match(c, /No remote days left this week/); } await ctx.close(); } });
  await t('the hours pill doesn’t touch the card', async () => { const { ctx, p } = await open(S + '&rem=2', 390, at10); const g = await p.evaluate(() => document.getElementById('sm-shift').getBoundingClientRect().top - document.getElementById('sm-hours').getBoundingClientRect().bottom); assert.ok(g >= 10, String(g)); await ctx.close(); });
  await t('an event shift or one at another place: never Remote', async () => { for (const k of ['event', 'place']) { const { ctx, p } = await open(S + '&rem=2&place=' + k, 390, at10); await p.evaluate((k) => { for (const s of smShifts) s.place_kind = k; smRender(); }, k); assert.doesNotMatch(await card(p), /remote/i); await ctx.close(); } });
  await t('the server says no: said, and Today is read again', async () => { for (const [r, re] of [['no_days_left', /No remote days left this week/], ['not_allowed', /Remote isn’t on for you/], ['x', /Didn’t go through/]]) { const { ctx, p } = await open(S + '&rem=1', 390, at10); await p.evaluate((r) => { const f = db.rpc.bind(db); db.rpc = (n, a) => (n === 'staff_clock_remote' ? Promise.resolve({ data: { ok: false, reason: r } }) : f(n, a)); }, r); await p.click('#sm-remote'); await p.waitForTimeout(700); assert.match(await p.innerText('#sm-msg'), re); assert.equal(await p.isDisabled('#sm-remote'), false); await ctx.close(); } });
  const person = async (q, w, scheme, name) => { const x = await open(q, w, { scheme }); if (scheme === 'light') await x.p.evaluate(() => pnThemeSet('light')); await x.p.evaluate(async (n) => { switchTab('team'); await tmLoadTeam(); renderTeam(); tmOpenPerson(tmStaff.find((s) => s.name === n).id); }, name); await x.p.waitForTimeout(1200); return x; };
  for (const [scheme, w] of [['light', 1440], ['dark', 390]]) await t('Team: the mark on a day, and the days a week on the person’s page, ' + scheme + ' ' + w, async () => { const { ctx, p, errs } = await person('&rem=2&state=in&remin=1', w, scheme, 'Aina');
    await p.evaluate(() => { const r = db.rpc.bind(db); db.rpc = (n, a) => (n === 'staff_clock_places' ? r(n, a).then((x) => ({ data: x.data.map((y, i) => (i > 1 && i < 4 ? { ...y, place_kind: 'remote', place_name: 'Remote', at_place: null, distance_m: null, source: 'tap' } : i < 2 ? y : { ...y, place_kind: 'office' })) })) : r(n, a)); return tpHoursDraw(tpPerson); }); await p.waitForTimeout(500);
    const h = (await p.innerText('#tp-hours-list')).replace(/\s+/g, ' '); assert.match(h, /4:00 PM ?Edit Remote/); assert.doesNotMatch(h, /Make it/); assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
    const where = () => p.locator('#hr-pop-where [aria-pressed="true"]').innerText(), tue = '[data-hr-ed="in"][data-day="2026-12-08"]';
    await p.click(tue); assert.equal(await where(), 'Remote'); await shot(p, 'team-edit-' + scheme + '-' + w); assert.ok(await p.evaluate(() => document.getElementById('hr-pop-save').getBoundingClientRect().bottom <= innerHeight), 'Save on the screen'); await p.click('[data-hr-where="office"]'); assert.equal(await where(), 'Office'); await p.click('#hr-pop-save'); await p.waitForTimeout(500);
    assert.deepEqual((await rpcs(p, 'staff_remote_day')).map((x) => [x.p_day, x.p_remote]), [['2026-12-08', false]]); assert.equal((await rpcs(p, 'staff_clock_edit')).length, 0, 'a time that did not change is not written'); assert.equal(await p.isVisible('#hr-pop'), false);
    await p.click(tue); await p.click('[data-hr-where="office"]'); await p.fill('#hr-pop-t', '10:05 AM'); await p.click('#hr-pop-save'); await p.waitForTimeout(500); assert.equal((await rpcs(p, 'staff_clock_edit')).length, 1); assert.equal((await rpcs(p, 'staff_remote_day')).length, 2);
    await p.click(tue); await p.fill('#hr-pop-t', '10:06 AM'); await p.click('#hr-pop-save'); await p.waitForTimeout(500); assert.equal((await rpcs(p, 'staff_clock_edit')).length, 2, 'only the time'); assert.equal((await rpcs(p, 'staff_remote_day')).length, 2);
    await p.click('[data-tp-tab="details"]'); assert.equal(await p.locator('#tp-remote [aria-pressed="true"]').innerText(), '3'); await p.locator('#tp-remote').scrollIntoViewIfNeeded(); await shot(p, 'team-details-' + scheme + '-' + w); await p.click('[data-tp-rm="0"]'); await p.waitForTimeout(500); assert.equal((await rpcs(p, 'staff_remote_set'))[0].p_days, 0); assert.equal(await p.locator('#tp-remote [aria-pressed="true"]').innerText(), 'Off'); assert.deepEqual(errs, []); await ctx.close(); });
  await t('Team’s list says it; somebody without it: Off, and no button on her days', async () => { const { ctx, p } = await person('&rem=2&state=in&remin=1', 1440, 'light', 'Mei'); assert.match(await p.evaluate(() => { const s = tmPersonShift(tmStaff[0].id, tmDay(Date.now())), l = tmLast(tmEvents, tmStaff[0].id); return tmStatusLine(s, l, Date.now()).text; }), /^In since .*, remote, shift/); await p.click('[data-hr-ed="in"][data-day="2026-12-07"]'); assert.equal(await p.isVisible('#hr-pop-t'), true); assert.equal(await p.isVisible('#hr-pop-where'), false); await p.click('#hr-pop-x'); await p.click('[data-tp-tab="details"]'); assert.equal(await p.locator('#tp-remote [aria-pressed="true"]').innerText(), 'Off'); await ctx.close(); });
  await t('Team before the SQL has run: nothing of it', async () => { const { ctx, p } = await person('', 1440, 'light', 'Aina'); assert.equal(await p.isVisible('#tp-hours-list'), true); assert.equal(await p.locator('#tp-remote').isVisible(), false); await p.click('[data-hr-ed="in"][data-day="2026-12-07"]'); assert.equal(await p.isVisible('#hr-pop-t'), true); assert.equal(await p.isVisible('#hr-pop-where'), false); await p.click('#hr-pop-x'); await ctx.close(); });
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
