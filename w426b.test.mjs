// W-426b + W-427 to claude/design/staff-hours-profile-1512/staff-hours-profile.png (Brian approved 15 Dec 00:48).
// Team > person is one page: Not in / In since, Clock in for <name>, tabs Hours / Details / Documents. Hours: tiles (week,
// month, since start, late this month when > 0), Week of <date> with arrows, Add a missing in or out, a row per day (Shift,
// In, Out, Worked, Paid; red '23 min late', '40 min extra' with Not approved / Approve, No clock-out + Add out; lilac Edit
// opens a small popover: time, Why (optional), Save; 'Edited by you, was <time>'); 'Paid is the shift time plus approved
// extra.' Phone: a card per day. Details: every row editable; 'Read from IC' with Edit / Looks right. Staff Me > Hours:
// read-only, late in red, extra + 'Waiting for an answer', 'In changed by an admin', 'Wrong time? Ask Brian to fix it.'
// Needs you lists extra time with Not approved / Approve. Database rules: rolled-back test on live (STATUS).
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w426b');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const L = new Function(cut('/* HR-LOGIC-START */', '/* HR-LOGIC-END */') + '\nconst tmEsc = (x) => String(x);' + cut('const MD_RACES', '/* MD-LOGIC-END */').replace('/* MD-LOGIC-START */', '') + '\nreturn { hrDur, hrClock, hrFlags, mdCardRows, mdReadFrom, hrParse };')();
await t('logic: durations, clock times, the day labels for Brian and for her, Read from IC rows', () => {
  assert.equal(L.hrParse('10:23 AM'), '10:23'); assert.equal(L.hrParse('4:05pm'), '16:05'); assert.equal(L.hrParse('12:00 AM'), '00:00'); assert.equal(L.hrParse('14:05'), '14:05'); assert.equal(L.hrParse('25:00'), ''); assert.equal(L.hrParse('soon'), '');
  assert.equal(L.hrDur(377), '6 h 17 min'); assert.equal(L.hrDur(360), '6 h'); assert.equal(L.hrDur(40), '40 min'); assert.equal(L.hrClock(Date.parse('2026-12-14T08:00:00Z')), '4:00 PM');
  const r = { day: '2026-12-14', late_min: 23, extra_min: 40, waiting_min: 40, approved_min: 0, not_approved_min: 0, in_at: 'x', open: false, in_by_admin: true };
  assert.deepEqual(L.hrFlags(r, '2026-12-15', false).map((f) => f[1]), ['23 min late', 'Not paid', '40 min extra']);   // W-460
  assert.deepEqual(L.hrFlags(r, '2026-12-15', true).map((f) => f[1]), ['23 min late', 'Not paid', '40 min extra', 'Waiting for an answer', 'In changed by an admin']);
  assert.deepEqual(L.hrFlags({ ...r, waiting_min: 0, approved_min: 40, late_min: 0, in_by_admin: false }, '2026-12-15', false).map((f) => f[1]), ['40 min extra, approved']);
  assert.deepEqual(L.hrFlags({ day: '2026-12-14', late_min: 0, extra_min: 0, in_at: 'x', open: true }, '2026-12-15', false).map((f) => f[1]), ['No clock-out']);
  const rows = L.mdCardRows({ details: { full_name: 'A B' }, payroll: { ic_name: 'A B', ic_number: '1', unconfirmed: ['ic_name', 'ic_number'] }, staff: {}, choices: {} });
  assert.equal(rows.find((x) => x[0] === 'Full name')[4], 'ic_name'); assert.equal(rows.find((x) => x[0] === 'IC number')[4], 'ic_number'); assert.equal(rows.find((x) => x[0] === 'Phone')[4], null);
  assert.equal(L.mdRaceFrom ? 1 : L.mdReadFrom('bank_name'), 'Read from bank proof'); assert.equal(L.mdReadFrom('ic_number'), 'Read from IC');
  const typed = L.mdCardRows({ details: { full_name: 'Typed Name' }, payroll: { ic_name: 'IC NAME', unconfirmed: ['ic_name'] }, staff: {}, choices: {} });
  assert.equal(typed.find((x) => x[0] === 'Full name')[4], null, 'what she typed is never marked');
});
await t('privacy: the automatic read uses the in-browser reader and saves only the fields (p_auto), nothing else', () => {
  const code = cut('async function tpAutoRead', '\n}\n');
  assert.match(code, /exGetWorker\(\)/); assert.match(code, /p_auto: true, p_path: path/); assert.doesNotMatch(code, /console\.|posthog|functions\.invoke|fetch\(/);
});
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
  const QR = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/></svg>';
  const spy = (p) => p.evaluate(() => { window.__c = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__c.push([n, a]); return r(n, a); }; tpAutoRead = async () => {}; });
  const open = async (w) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: w > 600 ? 900 : 844 }, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base); await p.waitForTimeout(1200); await spy(p);
    await p.evaluate(() => switchTab('team')); await p.waitForTimeout(500);
    await p.locator('.qt-card:has(.qt-name:text-is("Aina")) .qt-name').click(); await p.waitForTimeout(900);
    return { ctx, p, errs };
  };
  await t('1440 Brian: one page, Hours with tiles, rows, late / extra, Approve, the Edit popover and Add out', async () => {
    const { ctx, p, errs } = await open(1440);
    const box = await p.locator('#team-person-sheet > .tp-page').boundingBox(); assert.ok(box.width > 900, 'a page, not a side panel');
    assert.equal(await p.locator('#tp-clock-line').textContent(), 'Not in'); assert.match(await p.locator('#tp-clock-btn').textContent(), /^Clock in for Aina$/);
    assert.match(await p.locator('#tp-sub').textContent(), /^Host since \d{1,2} \w{3}$/);
    assert.deepEqual(await p.locator('.tp-tabs button').allTextContents(), ['Hours', 'Details', 'Documents']);
    assert.match(await p.locator('#tp-tot').innerText(), /11 h 37 min\s*Paid this week\s*[\d hmin]+\s*This month\s*[\d hmin]+\s*Since 14 Dec\s*1\s*Late this month/);
    assert.match(await p.locator('#tp-wk-label').textContent(), /^Week of \d{1,2} \w{3}$/);
    const list = await p.locator('#tp-hours-list').innerText();
    assert.match(list, /Day\s*Shift\s*In\s*Out\s*Worked\s*Paid/);
    assert.match(list, /10 AM to 4 PM\s*(Shift 6 h, paid 5 h 37 min\s*)?10:23 AM\s*Edit\s*Edited by you, was 10:06 AM\s*(✎\s*)?4:40 PM\s*Edit\s*(At Studio Angsana, 74 m\s*)?6 h 17 min\s*5 h 37 min\s*23 min late\s*Not paid\s*40 min extra\s*Approve 40 min after the shift \(4 PM to 4:40 PM\)\. Aina’s 23 min late stays unpaid\.\s*Not approved\s*Approve/);   // W-460
    assert.match(await p.locator('#tp-sec-hours').innerText(), /Paid is the time worked in the shift plus approved extra\./);
    const paid = await p.locator('#tp-hours-list .hr-row').nth(1).locator('[data-l="Paid"]').evaluate((e) => e.getBoundingClientRect().height); assert.ok(paid < 30, 'OD-web-W426b-1: Paid on one line');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/person-hours-1440.png` });
    await p.locator('[data-hr-ed="in"]').first().click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#hr-pop').isVisible(), true); assert.equal(await p.locator('#hr-pop-t').inputValue(), '10:23 AM', 'OD-web-W426b-2'); assert.equal(await p.locator('#hr-pop-why').getAttribute('placeholder'), 'Why (optional)');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/person-hours-edit-1440.png` });
    await p.locator('#hr-pop-t').fill('10:06 AM'); await p.locator('#hr-pop-save').click(); await p.waitForTimeout(400);
    const ed = (await p.evaluate(() => window.__c)).find((c) => c[0] === 'staff_clock_edit'); assert.match(ed[1].p_at, /T02:06:00\.000Z$/); assert.equal(ed[1].p_reason, null, 'Why is optional');
    await p.locator('[data-hr-x="yes"]').first().click(); await p.waitForTimeout(400);
    const dx = (await p.evaluate(() => window.__c)).find((c) => c[0] === 'staff_extra_decide'); assert.equal(dx[1].p_approve, true);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('1440 Brian: Details rows editable; Read from IC with Edit / Looks right; Edit saves through the viewer-only functions', async () => {
    const { ctx, p, errs } = await open(1440);
    await p.locator('[data-tp-tab="details"]').click(); await p.waitForTimeout(500);
    assert.equal(await p.locator('#tp-sec-hours').isVisible(), false);
    const card = await p.locator('#tp-det-list').innerText();
    assert.match(card, /Full name\s*AINA BINTI RAHMAN\s*Read from IC\s*Edit\s*Looks right/); assert.match(card, /Phone\s*012-345 6789\s*WhatsApp\s*Copy\s*Edit/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/person-details-1440.png` });
    await p.locator('.md-r[data-i="9"] [data-ok]').click(); await p.waitForTimeout(400);
    assert.deepEqual((await p.evaluate(() => window.__c)).find((c) => c[0] === 'staff_payroll_confirm')[1].p_keys, ['ic_number']);
    await p.locator('.md-r[data-i="3"] [data-ed]').click(); await p.locator('.md-r .ed-in').fill('019-111 2222'); await p.locator('[data-ed-save]').click(); await p.waitForTimeout(400);
    assert.deepEqual((await p.evaluate(() => window.__c)).find((c) => c[0] === 'staff_details_admin_save')[1].p_fields, { phone: '019-111 2222' });
    await p.locator('.md-r[data-i="10"] [data-ed]').click(); await p.locator('.md-r .ed-in').fill('CIMB'); await p.locator('[data-ed-save]').click(); await p.waitForTimeout(400);
    assert.deepEqual((await p.evaluate(() => window.__c)).find((c) => c[0] === 'staff_payroll_save')[1].p_fields, { bank_name: 'CIMB' });
    await p.locator('.md-r[data-i="16"] [data-ed]').click(); await p.locator('.md-r select.ed-in').selectOption('opt_out'); await p.locator('[data-ed-save]').click(); await p.waitForTimeout(400);
    assert.ok((await p.evaluate(() => window.__c)).some((c) => c[0] === 'staff_details_admin_save' && c[1].p_fields.lindung === 'opt_out'));
    await p.locator('[data-tp-tab="docs"]').click(); await p.waitForTimeout(300);
    assert.match(await p.locator('#tp-docs-list').innerText(), /View[\s\S]*Read again/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('390 Brian: a card per day with Edit and the extra buttons; Needs you has the extra time with Approve', async () => {
    const { ctx, p, errs } = await open(390);
    const c1 = await p.locator('#tp-hours-list .hr-row').nth(1).innerText();
    assert.match(c1, /10:23 AM\s*Edit[\s\S]*4:40 PM\s*Edit[\s\S]*6 h 17 min[\s\S]*5 h 37 min[\s\S]*23 min late\s*Not paid[\s\S]*40 min extra[\s\S]*stays unpaid\.\s*Not approved\s*Approve/);   // the In / Out / Worked / Paid labels are CSS (::before)
    assert.equal(await p.locator('#tp-hours-list .hr-row').nth(1).locator('[data-l]').first().evaluate((e) => getComputedStyle(e, '::before').content), '"In"');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/person-hours-390.png` });
    await p.locator('#tp-close').click(); await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(1400);
    assert.match(await p.locator('#pane-wait').innerText(), /Mei worked 5 PM to 5:10 PM on \d{1,2} \w{3}/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const scheme of ['light', 'dark']) await t(`390 ${scheme} staff: Me > Hours page, read-only, late red, extra waiting, changed by an admin`, async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    await ctx.route('https://unaryx.com/api/qr*', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: QR }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '&as=staff'); await p.waitForTimeout(1200);
    await p.locator('#sm-tabs button[data-sm="me"]').click(); await p.waitForTimeout(800);
    await p.locator('#sm-hours-open').click(); await p.waitForTimeout(700);
    const pg = await p.locator('#sm-hours-page').innerText();
    assert.match(pg, /Back\s*Hours\s*11 h 37 min\s*Paid this week\s*[\d hmin]+\s*This month\s*Week of/);
    assert.match(pg, /Shift 10 AM to 4 PM\s*10:23 AM\s*(Added by an admin\s*✎\s*)?4:40 PM\s*(At Studio Angsana, 74 m\s*)?6 h 17 min\s*5 h 37 min\s*23 min late\s*Not paid\s*40 min extra\s*Waiting for an answer\s*In changed by an admin/);
    const wd = pg.split(/(?=(?:Mon|Tue|Wed) \d)/); if (new Date().getDay() !== 3) assert.match(wd[3] || '', /Not clocked out\s*(?!4 h)/); assert.doesNotMatch(new Date().getDay() === 3 ? '' : wd[3] || '', /\b4 h\b/, 'a day not clocked out shows no worked number');
    assert.match(pg, /Wrong time\? Ask Brian to fix it\./); assert.equal(await p.locator('#sm-hours-page [data-hr-ed], #sm-hours-page [data-hr-x]').count(), 0, 'read-only');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/staff-hours-${scheme}-390.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w426b checks pass\n');
process.exit(bad ? 1 : 0);
