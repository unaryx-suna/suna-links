// W-423 staff availability, to the rules of Dex 19:4x (Brian: staff agree the office days and event times; Brian approves). Staff Me: Team hours, Working / Not available per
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
const L = new Function("const AV_DAY = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];" + cut('/* AV-LOGIC-START */', '/* AV-LOGIC-END */') + '\nreturn { avClock, avDaysLabel, avSlots, avNeeds, avWeekday, avStep, avTimes };')();
await t('logic: clock words, day ranges, one-hour slots inside the event, 2 people each', () => {
  assert.equal(L.avClock('10:00'), '10 AM'); assert.equal(L.avClock('18:30'), '6:30 PM'); assert.equal(L.avClock('12:00'), '12 PM');
  assert.equal(L.avDaysLabel([1, 2, 3, 4, 5]), 'Mon to Fri'); assert.equal(L.avDaysLabel([1, 3, 5]), 'Mon, Wed, Fri');
  const s = L.avSlots('2026-12-19T10:00:00Z', '2026-12-19T14:00:00Z'); assert.equal(s.length, 4); assert.equal(s[3], '2026-12-19T13:00:00.000Z');
  assert.equal(L.avSlots('2026-12-19T10:00:00Z', null).length, 3, 'no end: 3 hours');
  assert.equal(L.avSlots('2026-12-15T00:00:00Z', '2026-12-20T00:00:00Z').length, 12, 'at most 12');
  assert.equal(L.avNeeds(0), 2); assert.equal(L.avNeeds(1), 1); assert.equal(L.avNeeds(3), 0);
  assert.equal(L.avWeekday('2026-12-14'), 1); assert.equal(L.avWeekday('2026-12-20'), 7);
  assert.equal(L.avStep({ status: 'agreeing', i_agreed: false }), 'Proposed'); assert.equal(L.avStep({ status: 'agreeing', i_agreed: true }), 'Waiting for others');
  assert.equal(L.avStep({ status: 'waiting' }), 'Waiting for an answer'); assert.equal(L.avStep({ status: 'approved' }), 'Approved'); assert.equal(L.avStep({ status: 'not_approved' }), 'Not approved');
  assert.equal(L.avTimes('2026-12-19T11:00:00Z', '2026-12-19T14:00:00Z').length, 4); assert.equal(L.avTimes('2026-12-19T11:00:00Z', null).length, 4);
});
const QR = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><rect x="1" y="1" width="3" height="3"/><rect x="6" y="1" width="3" height="3"/><rect x="1" y="6" width="3" height="3"/><rect x="5" y="5" width="2" height="2"/></svg>';
const qrDrawn = (p) => p.waitForFunction(() => { const i = document.getElementById('sm-myqr'); return !i || Boolean(i.closest('[hidden]')) || (i.complete && i.naturalWidth > 0); }, null, { timeout: 8000 });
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
  for (const scheme of ['light', 'dark']) await t(`390 ${scheme}: Office days (propose, Agree), Events this week (Join, agree a time, Propose a time)`, async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    await ctx.route('https://unaryx.com/api/qr*', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: QR }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') });   // a weekday: the fixture's week (failed on Sat 19 Dec)
    await p.goto(base + '&as=staff'); await p.waitForTimeout(1200); await spy(p);
    await p.locator('#sm-tabs button[data-sm="me"]').click(); await p.waitForTimeout(800);
    await qrDrawn(p);   // OD-web-W423-1: the QR tile draws before any shot
    const off = await p.locator('#av-office').innerText();
    assert.match(off, /Team hours\s*Mon to Fri 10 AM to 6 PM[\s\S]*Mei proposes\s*Mon, Wed, Fri 10 AM to 6 PM\s*1 of 2 agreed[\s\S]*Agree\s*Change/); assert.doesNotMatch(off, /, \d+ of|Fri, 10/);
    assert.equal(await p.locator('#av-days').count(), 0, 'no per-day Working / Not available');
    assert.match(await p.locator('#av-events').innerText(), /Christmas Lights at Pavilion[\s\S]*Needs 1 more\s*Join[\s\S]*Zero waste market[\s\S]*10 AM to 1 PM\s*Waiting for an answer/);
    if (SHOTS) { await p.locator('#av-office').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${SHOTS}/me-office-days-${scheme}-390.png` });
      await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(200); await p.screenshot({ path: `${SHOTS}/me-end-${scheme}-390.png` }); await p.evaluate(() => window.scrollTo(0, 0)); }
    assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('sm-tabs')).backgroundColor.replace(/\s/g, '')), scheme === 'dark' ? 'rgb(22,23,22)' : 'rgb(255,255,255)', 'OD-web-W423-2: solid tab bar');
    assert.ok((await p.locator('#av-propose').boundingBox()).height <= 50, 'OD-web-W423-3: one line, 48 px');
    await p.locator('#av-agree').click(); await p.waitForTimeout(300);
    assert.ok((await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'team_agree' && x[1].p_id));
    await p.locator('#av-propose').click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#tq-h').textContent(), 'Office days'); assert.equal(await p.locator('#tq-sub').isVisible(), false); assert.equal(await p.locator('#tq-note').textContent(), 'Everyone agrees. Then Brian approves.'); assert.equal(await p.locator('#tq-days [aria-pressed="true"]').count(), 3);
    await p.locator('#tq-days [data-d="2"]').click();
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/propose-days-${scheme}-390.png` });
    await p.locator('#tq-go').click(); await p.waitForTimeout(300);
    assert.deepEqual((await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'team_propose_office')[1], { p_days: [1, 2, 3, 5], p_start: '10:00', p_end: '18:00' });
    await p.locator('[data-av-ev]').first().click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#av-join-h').textContent(), 'Christmas Lights at Pavilion');
    assert.match(await p.locator('#av-join-body').innerText(), /Going\s*Needs 1 more[\s\S]*At least 2 people, then Brian approves the time/);
    assert.equal(await p.locator('#av-join-go').textContent(), 'Join'); assert.equal(await p.locator('#av-join-prop').isVisible(), false);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/event-join-${scheme}-390.png` });
    await p.locator('#av-join-go').click(); await p.waitForTimeout(400);
    assert.deepEqual((await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'staff_event_join')[1], { p_event: await p.evaluate(() => avJoin.id) });
    assert.equal(await p.locator('#av-join-prop').textContent(), 'Propose a time'); assert.equal(await p.locator('#av-join-leave').isVisible(), true);
    await p.locator('#av-join-prop').click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#tq-days').isVisible(), false);
    assert.deepEqual(await p.$eval('#tq-from', (e) => JSON.parse(e.dataset.opts).map((x) => x[1])), ['7 PM', '8 PM', '9 PM', '10 PM']);
    await p.locator('#tq-from [data-dtp="t"]').click(); await p.locator('#tq-from [data-dtp-hm]').nth(1).click(); assert.equal(await p.innerText('#tq-from'), '8 PM');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/event-propose-time-${scheme}-390.png` });
    await p.locator('#tq-go').click(); await p.waitForTimeout(300);
    const pe = (await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'team_propose_event')[1]; assert.match(pe.p_start, /T12:00:00/); assert.match(pe.p_end, /T14:00:00/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('1440 admin: Shifts has Team hours (no Edit), the Events row, Off cells; the event panel adds; Needs you approves both proposals', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') });   // a weekday: the fixture's week (failed on Sat 19 Dec)
    await p.goto(base); await p.waitForTimeout(1200); await spy(p);
    await p.evaluate(() => { tmWeekMon = tmMonday(tmDay(Date.now())); switchTab('shifts'); }); await p.waitForTimeout(1200);
    assert.match(await p.locator('.sh-hours').innerText(), /^Team hours\s*Mon to Fri 10 AM to 6 PM$/);
    const grid = await p.locator('#sh-grid').innerText();
    assert.match(grid, /Events[\s\S]*Christmas Lights at Pavilion[\s\S]*Needs 1 more/); assert.doesNotMatch(grid, /Working|Not available/);
    await p.locator('.sh-ev', { hasText: 'Zero waste' }).click(); await p.waitForTimeout(300);
    assert.match(await p.locator('#te-going').innerText(), /Aina\s*Joined[\s\S]*Mei\s*Joined[\s\S]*10 AM to 1 PM\s*Agreed: Aina, Mei\s*Waiting for an answer/);
    const box = await p.locator('#te-sheet > div').boundingBox(); assert.ok(box.width <= 362 && box.x > 1000, 'OD-web-W423-6: right-side panel, 360'); assert.equal(await p.locator('#te-sheet .sec-h').textContent(), 'Going');
    await p.locator('#te-x').click(); await p.locator('.sh-ev', { hasText: 'Christmas Lights' }).click(); await p.waitForTimeout(300);
    assert.equal(await p.locator('#te-need').textContent(), 'Needs 1 more. Events need at least 2 people.');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/shifts-event-1440.png` });
    await p.locator('[data-te-add]').first().click(); await p.waitForTimeout(400);
    assert.ok((await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'staff_event_join' && x[1].p_staff));
    assert.match(await p.locator('#te-going').innerText(), /Aina\s*Joined/);
    await p.locator('#te-x').click();
    await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(1200);
    const need = await p.locator('#pane-wait').innerText();
    assert.match(need, /Team proposes Mon, Wed, Fri 10 AM to 6 PM/); assert.doesNotMatch(need, /\b\d{3,} days\b/, 'OD-web-W423-7'); assert.match(need, /Aina and Mei: Zero waste market 10 AM to 1 PM/); assert.match(need, /Christmas Lights at Pavilion needs 1 more/);
    await p.locator('.wt-row', { hasText: 'Team proposes' }).first().click(); await p.waitForTimeout(300);
    assert.match(await p.locator('#wt-detail').innerText(), /Both agreed\. Approve makes everyone’s shifts from next week\.[\s\S]*Not approved\s*Approve/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/waiting-office-days-1440.png` });
    await p.locator('[data-wt-tp="yes"]').click(); await p.waitForTimeout(400);
    assert.deepEqual((await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'team_proposal_decide')[1], { p_id: (await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'team_proposal_decide')[1].p_id, p_approve: true });
    assert.doesNotMatch(await p.locator('#pane-wait').innerText(), /Team proposes/);
    await p.locator('.wt-row', { hasText: 'Zero waste market' }).first().click(); await p.waitForTimeout(300);
    await p.locator('[data-wt-tp="no"]').click(); await p.waitForTimeout(400);
    assert.equal((await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'team_proposal_decide' && x[1].p_approve === false).length, 1);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w423 checks pass\n');
process.exit(bad ? 1 : 0);
