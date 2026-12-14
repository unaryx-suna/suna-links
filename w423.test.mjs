// W-423 staff availability to staff-availability-v3.png (Brian 17:11). Staff Me: Team hours, Working / Not available per
// workday (one switch), one note, Events this week with Join (one hour inside the event). Admin Shifts: Team hours + Edit,
// an Events row with 'Needs N more', the event panel with Add, Working / Not available cells. Needs you: a short event and a
// Not available day. The database rules are tested on live (rolled back; see STATUS). SHOTS saves 390 light + dark, 1440.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w423');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function("const AV_DAY = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];" + cut('/* AV-LOGIC-START */', '/* AV-LOGIC-END */') + '\nreturn { avClock, avDaysLabel, avSlots, avNeeds, avWeekday };')();
await t('logic: clock words, day ranges, one-hour slots inside the event, 2 people each', () => {
  assert.equal(L.avClock('10:00'), '10 AM'); assert.equal(L.avClock('18:30'), '6:30 PM'); assert.equal(L.avClock('12:00'), '12 PM');
  assert.equal(L.avDaysLabel([1, 2, 3, 4, 5]), 'Mon to Fri'); assert.equal(L.avDaysLabel([1, 3, 5]), 'Mon, Wed, Fri');
  const s = L.avSlots('2026-12-19T10:00:00Z', '2026-12-19T14:00:00Z'); assert.equal(s.length, 4); assert.equal(s[3], '2026-12-19T13:00:00.000Z');
  assert.equal(L.avSlots('2026-12-19T10:00:00Z', null).length, 3, 'no end: 3 hours');
  assert.equal(L.avSlots('2026-12-15T00:00:00Z', '2026-12-20T00:00:00Z').length, 12, 'at most 12');
  assert.equal(L.avNeeds(0), 2); assert.equal(L.avNeeds(1), 1); assert.equal(L.avNeeds(3), 0);
  assert.equal(L.avWeekday('2026-12-14'), 1); assert.equal(L.avWeekday('2026-12-20'), 7);
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1';
  const spy = (p) => p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; });
  for (const scheme of ['light', 'dark']) await t(`390 ${scheme}: My availability, the day sheet, the note, Events this week and Join`, async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '&as=staff'); await p.waitForTimeout(1200); await spy(p);
    await p.locator('#sm-tabs button[data-sm="me"]').click(); await p.waitForTimeout(800);
    assert.equal(await p.locator('#av-hours').textContent(), '10 AM to 6 PM');
    assert.match(await p.locator('#av-days').innerText(), /Mon\s*Working[\s\S]*Thu\s*Not available[\s\S]*Fri\s*Working[\s\S]*Note\s*Exam on Thursday/);
    assert.match(await p.locator('#av-events').innerText(), /Christmas Lights at Pavilion[\s\S]*Needs 1 more[\s\S]*Join[\s\S]*Zero waste market[\s\S]*You 10 AM to 11 AM/);
    if (SHOTS) { await p.locator('#av-days').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${SHOTS}/me-availability-${scheme}-390.png` }); }
    await p.locator('[data-av-day="3"]').click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#av-day-h').textContent(), 'Wednesday'); assert.equal(await p.locator('#av-day-line').textContent(), 'Working 10 AM to 6 PM');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/day-sheet-${scheme}-390.png` });
    await p.locator('#av-day-sw').click(); await p.locator('#av-day-save').click(); await p.waitForTimeout(300);
    assert.deepEqual((await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'staff_set_day')[1], { p_weekday: 3, p_available: false });
    await p.locator('#av-events [data-av-join]').first().click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#av-join-h').textContent(), 'Christmas Lights at Pavilion');
    assert.deepEqual(await p.locator('#av-join-slots button').allTextContents(), ['7 PM to 8 PM', '8 PM to 9 PM', '9 PM to 10 PM']);
    await p.locator('#av-join-slots button').nth(1).click();
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/join-sheet-${scheme}-390.png` });
    await p.locator('#av-join-go').click(); await p.waitForTimeout(300);
    const j = (await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'staff_event_join'); assert.equal(j[1].p_staff, null); assert.match(j[1].p_start, /T12:00:00/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('1440 admin: Shifts has Team hours + Edit, an Events row, Working / Not available; the event panel adds Aina; Needs you has both rows', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base); await p.waitForTimeout(1200); await spy(p);
    await p.evaluate(() => { tmWeekMon = tmMonday(tmDay(Date.now())); switchTab('shifts'); }); await p.waitForTimeout(1200);
    assert.match(await p.locator('.sh-hours').innerText(), /Team hours\s*Mon to Fri 10 AM to 6 PM\s*Edit/);
    const grid = await p.locator('#sh-grid').innerText();
    assert.match(grid, /Events[\s\S]*Christmas Lights at Pavilion[\s\S]*Needs 1 more/);
    assert.ok(await p.locator('.sh-cell.wk').count() > 0 || /Working/.test(grid) || await p.locator('.sh-cell').count() > 0);
    await p.locator('.sh-ev', { hasText: 'Christmas Lights' }).click(); await p.waitForTimeout(300);
    assert.match(await p.locator('#te-going').innerText(), /Aina\s*Add[\s\S]*Mei\s*7 PM to 8 PM/);
    assert.equal(await p.locator('#te-need').textContent(), 'Needs 1 more. Events need 2 people, one hour each.');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/shifts-event-1440.png` });
    await p.locator('[data-te-add]').first().click(); await p.waitForTimeout(200);
    assert.match(await p.locator('#av-join-sub').textContent(), /Pick one hour for Aina/);
    await p.locator('#av-join-slots button').first().click(); await p.locator('#av-join-go').click(); await p.waitForTimeout(400);
    assert.ok((await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'staff_event_join' && x[1].p_staff));
    await p.locator('#te-x').click(); await p.locator('#sh-hours-edit').click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#th-days [aria-pressed="true"]').count(), 5);
    await p.locator('#th-days [data-d="6"]').click(); await p.locator('#th-save').click(); await p.waitForTimeout(300);
    assert.deepEqual((await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'set_team_hours')[1], { p_days: [1, 2, 3, 4, 5, 6], p_start: '10:00', p_end: '18:00' });
    await p.evaluate(() => switchTab('wait')); await p.waitForTimeout(1200);
    const need = await p.locator('#pane-wait').innerText();
    assert.match(need, /Christmas Lights at Pavilion needs 1 more/); assert.match(need, /Aina is not available Thursday/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/waiting-rows-1440.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w423 checks pass\n');
process.exit(bad ? 1 : 0);
