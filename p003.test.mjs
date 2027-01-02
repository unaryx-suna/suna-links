// P-003 Staff expenses (Brian approved 22 Dec 11:14, tickets 12:41, Figma 3994:1655): transport and tickets, tickets have no limit, and staff never see the limit.
// Logic: amounts, what's missing, steps, used / over / left, groups, the CSV and the zip. Browser (fixture, light and dark,
// 390 and 1440): Me lists her expenses, a new one needs a receipt, not approved can be changed or deleted; the admin page
// approves, says no with a reason, changes the limit, marks paid, downloads the month. No limit call from a staff screen.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.stack || e).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p003');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* PAY-LOGIC-START */', '/* PAY-LOGIC-END */') + cut('/* SX-LOGIC-START */', '/* SX-LOGIC-END */') + '\nreturn { sxSen, sxState, sxExt, sxCheck, sxSteps, sxUsed, sxLeft, sxGroups, sxCsv, sxZip, sxSlug };')();

await t('amounts, files and what is missing', () => {
  for (const [a, b] of [['RM24.50', 2450], ['24.5', 2450], ['1,200', 120000], ['18', 1800], ['0', null], ['', null], ['abc', null], ['-5', null], ['1.234', null], ['100001', null]]) assert.equal(L.sxSen(a), b, a);
  assert.equal(L.sxExt('image/jpeg', 'x'), 'jpg'); assert.equal(L.sxExt('', 'IMG_1.HEIC'), 'heic'); assert.equal(L.sxExt('application/pdf', 'r'), 'pdf'); assert.equal(L.sxExt('text/html', 'r.pdf'), '');
  const d = { what: 'Grab', amount: '5', day: '2026-12-21', file: {} }, T = '2026-12-22';
  assert.equal(L.sxCheck(d, T), ''); assert.equal(L.sxCheck({ ...d, what: ' ' }, T), 'what'); assert.equal(L.sxCheck({ ...d, amount: '' }, T), 'amount'); assert.equal(L.sxCheck({ ...d, day: '2026-12-23' }, T), 'date'); assert.equal(L.sxCheck({ ...d, day: '2026-06-01' }, T), 'date'); assert.equal(L.sxCheck({ ...d, file: null }, T), 'receipt'); assert.equal(L.sxCheck({ ...d, file: null, path: 'a/b.jpg' }, T), '');
});
await t('states, steps, used, over and left', () => {
  assert.equal(L.sxState({ status: 'paid', paid_on: '2027-01-05' }), 'Paid 5 Jan');
  assert.deepEqual(L.sxSteps({ status: 'approved', created_at: '2026-12-17T02:00:00Z', decided_at: '2026-12-17T17:00:00Z' }, '2027-01-05'), [['Sent', 'Thu 17 Dec', true], ['Approved by an admin', 'Fri 18 Dec', true], ['Paid with your pay', 'Tue 5 Jan', false]]);
  assert.deepEqual(L.sxUsed({ used_sen: 4590, limit_sen: 30000, left_sen: 25410 }), { used: 'RM45.90 of RM300 used', over: '' });
  assert.deepEqual(L.sxUsed({ used_sen: 33000, limit_sen: 30000, left_sen: -3000 }), { used: 'RM330 of RM300 used', over: 'RM30 over the limit' });
  assert.equal(L.sxUsed({ used_sen: 100, limit_sen: null, left_sen: null }).used, 'RM1 used');
  assert.equal(L.sxLeft('Aina', { used_sen: 4590, left_sen: 25410 }, 30000, '2026-12', '2026-12'), 'Aina has RM254.10 of RM300 left this month');
  assert.equal(L.sxLeft('Aina', null, 30000, '2026-11', '2026-12'), 'Aina has RM300 of RM300 left in November');
  assert.equal(L.sxLeft('Mei', { used_sen: 33000, left_sen: -3000 }, 30000, '2026-12', '2026-12'), 'Mei is RM30 over the limit this month');
});
const zipDir = mkdtempSync(tmpdir() + '/p003-');
await t('the CSV is safe to open and the zip opens with unzip', () => {
  const csv = L.sxCsv([{ staff_id: 'a', kind: 'ticket', what: '=HYPERLINK("x")', spent_on: '2026-12-01', amount_sen: 2450, status: 'approved' }], { a: 'Aina' }); assert.match(csv, /"'=HYPERLINK\(""x""\)"/); assert.match(csv, /"24\.50"/); assert.match(csv, /"Aina","Tickets",/);
  writeFileSync(zipDir + '/a.zip', L.sxZip([['list.csv', Buffer.from(csv)], ['receipts/01-aïna.jpg', Buffer.from([1, 2, 3, 0, 255])]])); assert.match(execFileSync('unzip', ['-t', zipDir + '/a.zip']).toString(), /No errors detected/);
});
await t('staff never see the limit: no word or call for it in the staff part', () => {
  const staff = cut('/* Staff: Me > Expenses */', '/* Admin: Team > Expenses */'); assert.ok(staff.length > 1000); assert.doesNotMatch(staff, /limit|usage|sxUsed|sxLeft|over the/i);
  const markup = cut('<section id="sm-expnew"', '<section id="sm-leading"') + cut('<h2 class="sx-h">', '<!-- W-456 Staff Payday'); assert.doesNotMatch(markup, /limit|left this month|Food|Supplies|Other/i);
});

let chromium = null;
try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1'; const browser = await chromium.launch();
  const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const shot = async (p, name, full) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: !!full }); };
  const RECEIPT = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#D9D3C7"/><g transform="rotate(-3 300 400)"><rect x="110" y="50" width="380" height="700" fill="#FCFBF7"/><g font-family="Menlo,monospace" font-size="20" fill="#333"><text x="245" y="110" font-weight="bold">RECEIPT</text><text x="140" y="210">Trip</text><text x="380" y="210">RM21.00</text><text x="140" y="250">Platform fee</text><text x="392" y="250">RM2.00</text><text x="140" y="290">Toll</text><text x="392" y="290">RM1.50</text><text x="140" y="360" font-weight="bold" font-size="24">TOTAL</text><text x="355" y="360" font-weight="bold" font-size="24">RM24.50</text></g></g></svg>';
  const open = async (q, theme, w, h = 900) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, acceptDownloads: true, isMobile: false }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/object/sign/staff-receipts/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: RECEIPT }));
    await p.clock.install({ time: new Date('2026-12-22T12:00:00+08:00') }); await p.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); localStorage.setItem('staff-a2hs-dismissed', '1'); } catch (e) {} }, theme);
    await p.goto(base + q); await p.waitForTimeout(1300); return { ctx, p, errs }; };
  const noOverflow = async (p) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll');
  for (const theme of ['light', 'dark']) for (const w of [390, 1440]) {
    const tag = theme + '-' + w;
    await t('staff ' + tag + ': list, new with a receipt, detail, not approved, change, delete', async () => {
      const { ctx, p, errs } = await open('&as=staff', theme, w, w < 600 ? 844 : 900);
      await p.click('#sm-tabs [data-sm="me"]'); await p.waitForTimeout(600);
      const list = await p.innerText('#sx-me'); assert.match(list, /Grab to the Pavilion shoot\s*Mon 21 Dec\s*RM24\.50\s*Waiting/); assert.match(list, /Parking at Sunway[\s\S]*RM12\s*Paid 5 Dec/); assert.doesNotMatch(list, /Mei|Mid Valley/);
      assert.doesNotMatch(await p.innerText('#sm-me'), /limit|left this month|RM300/i); await shot(p, 'p003-me-' + tag);
      await p.click('#sx-me [data-sx-open]'); await p.waitForTimeout(250); assert.equal(await p.innerText('#sx-change'), 'Change'); await p.click('#sx-back2');
      await p.click('#sx-new'); await p.waitForTimeout(150); assert.match(await p.innerText('#sx-hint'), /Approved expenses are paid with your pay/); assert.equal(await p.getAttribute('#sx-kind [data-sx-kind="transport"]', 'aria-pressed'), 'true', 'Transport is the default'); assert.equal((await p.innerText('#sx-kind')).replace(/\s+/g, ' ').trim(), 'Transport Tickets'); await p.click('#sx-send'); assert.equal(await p.innerText('#sx-err'), 'Say what it was for.');
      await p.fill('#sx-what', 'Grab to the Pavilion shoot'); await p.fill('#sx-amt', 'RM24.50'); await p.click('#sx-date [data-dtp="d"]'); assert.equal(await p.locator('#sx-date [data-dtp-day="2026-12-23"]').isDisabled(), true, 'no date after today'); assert.equal(await p.locator('#sx-date [data-dtp-no]').count(), 0); assert.equal(await p.locator('#sx-form input[type="date"]').count(), 0); await noOverflow(p); await shot(p, 'p003-date-' + tag); await p.click('#sx-date [data-dtp-day="2026-12-21"]'); assert.equal((await p.innerText('#sx-date')).trim(), 'Mon 21 Dec');
      await p.click('#sx-send'); assert.equal(await p.innerText('#sx-err'), 'Add the receipt.');
      await p.setInputFiles('#sx-file', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }); assert.match(await p.innerText('#sx-err'), /Use a photo/);
      await p.setInputFiles('#sx-cam', { name: 'r.svg.png', mimeType: 'image/png', buffer: await (async () => { const q = await ctx.newPage(); await q.setViewportSize({ width: 600, height: 800 }); await q.setContent('<style>body{margin:0}</style>' + RECEIPT); const b = await q.screenshot(); await q.close(); return b; })() }); await p.waitForTimeout(500);
      assert.ok(await p.$('#sx-pic img')); assert.equal(await p.isVisible('#sx-err'), false); await noOverflow(p); await shot(p, 'p003-new-' + tag);
      await p.click('#sx-send'); await p.waitForTimeout(700); assert.equal(await p.$$eval('#sx-me [data-sx-open]', (x) => x.length), 5);
      await p.click('#sx-new'); await p.click('#sx-kind [data-sx-kind="ticket"]'); assert.equal(await p.getAttribute('#sx-kind [data-sx-kind="transport"]', 'aria-pressed'), 'false'); await p.fill('#sx-what', 'Tickets to the Bukit Bintang night market'); await p.fill('#sx-amt', 'RM40'); await p.click('#sx-date [data-dtp="d"]'); await p.click('#sx-date [data-dtp-day="2026-12-19"]');
      await p.setInputFiles('#sx-file', { name: 't.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') }); await p.waitForTimeout(200); await shot(p, 'p003-new-tickets-' + tag); await p.click('#sx-send'); await p.waitForTimeout(700); assert.match(await p.innerText('#sx-me'), /Tickets to the Bukit Bintang night market\s*Sat 19 Dec\s*RM40\s*Waiting/);
      await p.locator('#sx-me [data-sx-open]', { hasText: 'Bukit Bintang' }).click(); await p.click('#sx-change'); assert.equal(await p.getAttribute('#sx-kind [data-sx-kind="ticket"]', 'aria-pressed'), 'true', 'Change keeps the kind'); await p.click('#sx-back1');
      await p.click('#sx-me [data-sx-open$="6004"]'); await p.waitForTimeout(400); assert.match(await p.innerText('#sx-one'), /Grab to Sunway Pyramid\s*Thu 17 Dec\s*RM21\.40\s*Approved\s*✓\s*Sent[\s\S]*✓\s*Approved by an admin[\s\S]*Paid with your pay\s*Tue 5 Jan/); assert.equal(await p.$('#sx-del'), null); await shot(p, 'p003-approved-' + tag);
      await p.click('#sx-back2'); await p.click('#sx-me [data-sx-open$="6003"]'); await p.waitForTimeout(300); assert.match(await p.innerText('#sx-one'), /Not approved\s*Brian\s*The receipt is for a different day/); await shot(p, 'p003-not-approved-' + tag);
      await p.click('#sx-change'); assert.equal(await p.inputValue('#sx-amt'), 'RM18'); await p.fill('#sx-amt', '19'); await p.click('#sx-send'); await p.waitForTimeout(600); assert.match(await p.innerText('#sx-me [data-sx-open$="6003"]'), /RM19\s*Waiting/);
      await p.click('#sx-me [data-sx-open$="6003"]'); await p.click('#sx-del'); assert.equal(await p.innerText('#sx-del'), 'Tap again to delete'); await p.click('#sx-del'); await p.waitForTimeout(500); assert.equal(await p.$('#sx-me [data-sx-open$="6003"]'), null);
      assert.deepEqual((await p.evaluate(() => window.__xeCalls)).filter((x) => /limit|usage|decide|paid/.test(x)), [], 'no limit call from a staff screen'); assert.deepEqual(errs, []); await ctx.close();
    });
    await t('admin ' + tag + ': totals, limit, No needs a reason, Approve, Mark paid, Download', async () => {
      const { ctx, p, errs } = await open('', theme, w);
      assert.equal(await p.evaluate(() => $('expenses-count').textContent), '3', 'the waiting count before the page opens');
      await p.evaluate(() => switchTab('expenses')); await p.waitForTimeout(900);
      const all = await p.innerText('#sx-main'); assert.match(all, /paid with the next pay, on the 5th\./); assert.match(all, /Waiting\s*RM144\.50/); assert.match(all, /To pay on Tue 5 Jan\s*RM271\.40/); assert.match(all, /Monthly limit, each person\s*Change\s*RM300 for transport\. Tickets have none\. Only you see it\./);
      assert.doesNotMatch(all, /of RM300 used/, 'the limit is on each one’s own page'); assert.equal(await p.$('.sx-gh'), null); assert.deepEqual(await p.$$eval('#sx-main .st', (x) => x.map((e) => e.innerText)), ['Waiting', 'Waiting', 'Waiting'], 'only what waits'); assert.equal(await p.$('[data-sx="paid"]'), null, 'Mark paid is under Approved'); assert.equal((await p.innerText('.sx-chips')).replace(/\s+/g, ' ').trim(), 'Waiting Approved Paid Not approved All'); assert.match(all, /Download December/);
      assert.match(await p.innerText('[data-sx-row$="6007"]'), /night market/);
      if (w < 600) await shot(p, 'p003-admin-' + tag, true);
      await p.click('[data-sx-row$="6007"] [data-sx="open"] >> nth=0'); await p.waitForTimeout(250); assert.match(await p.innerText('#sx-pane'), /Mei\. Sat 19 Dec\s*RM40\s*Tickets have no limit/); await shot(p, 'p003-admin-ticket-' + tag); await p.click('#sx-pane [data-sx="close"]');
      await p.click('[data-sx-row$="6001"] [data-sx="open"] >> nth=0'); await p.waitForTimeout(300); assert.match(await p.innerText('#sx-pane'), /Aina\. Mon 21 Dec\s*RM24\.50\s*Aina has RM254\.10 of RM300 left this month/); await noOverflow(p); await shot(p, w < 600 ? 'p003-admin-detail-' + tag : 'p003-admin-' + tag);
      await p.click('[data-sx="not"]'); assert.equal(await p.innerText('#sx-pane-err'), 'Tell Aina why first.'); await p.fill('#sx-why', 'Wrong day'); await p.click('[data-sx="not"]'); await p.waitForTimeout(600); assert.equal(await p.$('[data-sx-row$="6001"]'), null);
      assert.match(await p.innerText('#pl-toast'), /^Not approved\s*See it$/);
      await p.click('[data-sx-row$="6002"] [data-sx="open"] >> nth=0'); assert.match(await p.innerText('#sx-pane'), /RM30 over/); await p.click('#sx-pane [data-sx="ok"]'); await p.waitForTimeout(600); assert.equal(await p.$('[data-sx-row$="6002"]'), null, 'it leaves Waiting'); assert.equal(await p.$$eval('#sx-main .hm-r', (x) => x.length), 1); assert.equal(await p.evaluate(() => $('expenses-count').textContent), '1'); assert.match(await p.innerText('#pl-toast'), /^Approved\s*See it$/); await shot(p, 'expenses-approved-' + tag);
      await p.click('#pl-toast button'); await p.waitForTimeout(250); assert.equal(await p.getAttribute('[data-sx-chip="approved"]', 'aria-pressed'), 'true'); assert.match(await p.innerText('[data-sx-row$="6002"]'), /Approved/); assert.equal(await p.innerText('.sx-gh'), 'Paid on Tue 5 Jan'); assert.ok(await p.$('[data-sx="paid"]')); await shot(p, 'expenses-see-it-' + tag);
      await p.evaluate(() => { sxA.rows = null; switchTab('team'); switchTab('expenses'); }); await p.click('[data-sx-chip="waiting"]'); await p.waitForTimeout(700); assert.equal(await p.$$eval('#sx-main .hm-r', (x) => x.length), 1, 'the same after a reload');
      await p.click('[data-sx-chip="not_approved"]'); assert.equal(await p.$$eval('#sx-main .hm-r', (x) => x.length), 2);
      await p.click('[data-sx="lim"]'); assert.equal(await p.inputValue('#sx-lim-v'), 'RM300'); await shot(p, 'p003-limit-' + tag); await p.fill('#sx-lim-v', ''); await p.click('#sx-lim-f [type="submit"]'); await p.waitForTimeout(400); assert.match(await p.innerText('.sx-lim'), /No limit for transport or tickets\. Only you see it\./);
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-sx="dl"]')]); assert.equal(dl.suggestedFilename(), 'suna-expenses-2026-12.zip'); const z = zipDir + '/' + tag + '.zip'; await dl.saveAs(z); const ls = execFileSync('unzip', ['-l', z]).toString(); assert.match(ls, /suna-expenses-2026-12\.csv/); assert.equal((ls.match(/receipts\//g) || []).length, 6);
      await p.click('[data-sx-chip="approved"]'); await p.click('[data-sx="paid"]'); assert.match(await p.innerText('.sx-ask'), /Mark 3 approved expenses, RM351\.40, as paid today\? This can’t be undone\./); await shot(p, 'p003-mark-paid-' + tag); await p.click('[data-sx="paid-yes"]'); await p.waitForTimeout(600);
      await p.click('[data-sx-chip="paid"]'); assert.equal(await p.$$eval('#sx-main .hm-r', (x) => x.length), 4); assert.match(await p.innerText('[data-sx-row$="6002"]'), /Paid 22 Dec/); assert.equal(await p.$('[data-sx="paid"]'), null);
      await p.click('[data-sx-chip="waiting"]'); await p.click('[data-sx-row$="6007"] [data-sx="open"] >> nth=0'); await p.click('#sx-pane [data-sx="ok"]'); await p.waitForTimeout(500); assert.match(await p.innerText('#sx-main'), /Nothing waiting\./); assert.equal(await p.$$eval('#sx-main .hm-r', (x) => x.length), 0);
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await browser.close(); srv.close();
}
if (bad) { console.log(bad + ' failed'); process.exit(1); } console.log('all passed');
