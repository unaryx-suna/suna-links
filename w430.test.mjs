// W-430, P-060: the line under each name on the Shifts grid. This week and before: worked (the paid total) and planned;
// a week to come: planned and short by. Green only for worked hours that reach the target.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w430');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1';
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') });   // a weekday: the fixture's week (failed on Sat 19 Dec)
  await p.goto(base); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__c = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__c.push([n, a]); return r(n, a); }; });
  const calls = (n) => p.evaluate((x) => window.__c.filter((c) => c[0] === x).map((c) => c[1]), n);
  const go = async (k) => { await p.evaluate((x) => switchTab(x), k); await p.waitForTimeout(800); };

  const lines = () => p.$$eval('#sh-grid .sh-wk', (b) => b.map((x) => [...x.children].map((s) => s.textContent + (s.className ? ' [' + s.className + ']' : '')).join(' | ')));
  const week = async (n) => { await p.evaluate((n) => { tmWeekMon = tmAddDays(tmMonday(tmDay(Date.now())), n * 7); renderShifts(); }, n); await p.waitForTimeout(500); };
  const paid = (m) => p.evaluate((m) => { window.__paid = m; const f = window.__f || (window.__f = db.rpc.bind(db)); db.rpc = (n, a) => (n === 'staff_week_overview' ? Promise.resolve(window.__paid ? { data: tmStaff.map((s, i) => ({ staff_id: s.id, paid_min: window.__paid[i] })), error: null } : { data: null, error: { message: 'x' } }) : f(n, a)); }, m);

  await t('P-060: this week says worked and planned, both named; planned is never green', async () => {
    await p.evaluate(() => { tmWeekMon = tmMonday(tmDay(Date.now())); switchTab('shifts'); }); await p.waitForTimeout(1200);
    assert.ok((await calls('shift_week_totals')).length >= 1, 'targets from shift_week_totals');
    assert.deepEqual(await lines(), ['11 h 37 min worked | 30 h planned', '14 h 20 min worked | 24 h planned']);   // W-458: Mei's Saturday event (6 h) pays flat, so it isn't counted
    assert.equal(await p.locator('.sh-wk .done, .sh-wk .short').count(), 0);
    assert.equal(await p.locator('.sh-wk').first().getAttribute('aria-label'), 'Aina: 11 h 37 min worked, 30 h planned');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/shifts-this-week-1440.png` });
  });
  await t('P-060: green only when the worked hours reach the target; one minute under is not', async () => {
    await paid([1199, 2400]); await week(0); await p.evaluate(() => { shTargetsWeek = null; renderShifts(); }); await p.waitForTimeout(500);
    assert.deepEqual(await lines(), ['19 h 59 min worked | 30 h planned', '40 h worked [done] | 24 h planned']);
    const c = (s) => p.locator(s).first().evaluate((e) => getComputedStyle(e).color); assert.notEqual(await c('.sh-wk .done'), await c('.sh-wk span:not([class])'));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/shifts-target-reached-1440.png` });
  });
  await t('P-060: a person with no shift and no hours; hours that couldn’t be read leave only the plan', async () => {
    const keep = await p.evaluate(() => { window.__sh = tmShifts; tmShifts = tmShifts.filter((x) => x.staff_id !== tmStaff[0].id); return true; }); assert.ok(keep);
    await paid([0, 860]); await p.evaluate(() => { shTargetsWeek = null; renderShifts(); }); await p.waitForTimeout(500); assert.deepEqual(await lines(), ['14 h 20 min worked | 24 h planned'], 'nothing worked, nothing planned: no line');
    await paid([300, 0]); await p.evaluate(() => { shTargetsWeek = null; renderShifts(); }); await p.waitForTimeout(500); assert.deepEqual(await lines(), ['5 h worked', '24 h planned'], 'a 0 is never shown');
    await p.evaluate(() => { tmShifts = window.__sh; }); await paid(null); await p.evaluate(() => { shTargetsWeek = null; renderShifts(); }); await p.waitForTimeout(500); assert.deepEqual(await lines(), ['30 h planned', '24 h planned']);
  });
  await t('P-060: a week to come says only planned and short by, never green, and doesn’t ask for worked hours; the plan moves with the grid', async () => {
    await paid([5000, 5000]); await p.evaluate(() => { const nx = tmAddDays(tmMonday(tmDay(Date.now())), 7), s = tmShifts.find((x) => x.staff_id === tmStaff[1].id); tmShifts = tmShifts.filter((x) => x.day < nx); for (let i = 0; i < 4; i++) for (const who of [0, 1]) tmShifts.push({ ...s, staff_id: tmStaff[who].id, id: 'n' + who + i, place_kind: 'office', event_id: null, day: tmAddDays(nx, i), starts_at: tmAddDays(nx, i) + 'T10:00:00+08:00', ends_at: tmAddDays(nx, i) + 'T16:30:00+08:00', published: false }); window.__c = []; });
    await week(1); assert.deepEqual(await lines(), ['26 h planned', '26 h planned | short by 14 h [short]']);
    assert.equal((await calls('staff_week_overview')).length, 0); assert.equal(await p.locator('.sh-wk .done').count(), 0);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/shifts-next-week-1440.png` });
    await p.evaluate(() => { tmShifts = tmShifts.filter((x) => x.id !== 'n13'); renderShifts(); }); assert.equal((await lines())[1], '19 h 30 min planned | short by 20 h 30 min [short]');
  });
  await t('P-060: last week says worked and planned', async () => { await paid([1335, 900]); await week(-1); assert.match((await lines())[0], /^22 h 15 min worked \[done\] \| .+ planned$/); assert.match((await lines())[1], /^15 h worked \| .+ planned$/); });
  await t('P-060: a slow answer for one week doesn’t land on another', async () => {
    await p.evaluate(() => { const f = db.rpc; db.rpc = (n, a) => (n === 'staff_week_overview' ? new Promise((ok) => setTimeout(() => ok({ data: tmStaff.map((s) => ({ staff_id: s.id, paid_min: 9999 })) }), 400)) : f(n, a)); shTargetsWeek = null; tmWeekMon = tmMonday(tmDay(Date.now())); renderShifts(); tmWeekMon = tmAddDays(tmWeekMon, 7); renderShifts(); });
    await p.waitForTimeout(900); assert.deepEqual((await lines()).map((x) => /worked/.test(x)), [false, false]);
  });
  await t('W-430: a person with no target (0) shows no total; 390 wide still fits', async () => {
    const cut = () => p.$$eval('#sh-grid .sh-row > b', (b) => b.filter((x) => x.scrollWidth > x.clientWidth).map((x) => x.textContent));
    await paid([1555, 1735]); await week(0); await p.evaluate(() => { shTargetsWeek = null; renderShifts(); }); await p.waitForTimeout(500);
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
    assert.match((await lines())[1], /^28 h 55 min worked/); assert.deepEqual(await cut(), [], 'no line is cut at 390');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/shifts-this-week-390.png` });
    await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(200); assert.deepEqual(await cut(), [], 'nor at 1440');
    await p.evaluate(() => { shTargets[tmStaff[0].id] = 0; renderShifts(); }); assert.equal(await p.locator('.sh-wk').count(), 1);
  });
  await t('no page errors', async () => { assert.deepEqual(errs, []); });
  await ctx.close(); await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w430 checks pass\n');
process.exit(bad ? 1 : 0);
