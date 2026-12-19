// W-429 the Earn RM1 Panel to earn-rm1-panel.png + earn-rm1-panel-bans-campaigns.png (Brian approved 15 Dec 12:22) on Dex's
// server v2 (claude/EARN-RM1-SERVER.md 'v2'). Sidebar group Earn RM1: Overview, Campaigns, Venues (+ a venue page), Members
// (side panel, IC not approved with the message they get, Ban with the money choice, Edit details), Cash outs (Mark paid /
// Mark failed side panel, Download list), Settings. The ban email and the campaign push went live behind the Earn switch (W-436), so no 'coming' notes.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w429');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const L = new Function(cut('/* ER-LOGIC-START */', '/* ER-LOGIC-END */') + cut('/* ER2-LOGIC-START */', '/* ER2-LOGIC-END */') + '\nreturn { erSen, erVenueState, erIcMessage, erBanMessage, erCsv };')();
await t('logic: ringgit to sen, venue states, the messages they get, the cash-out CSV', () => {
  assert.equal(L.erSen('RM1.00'), 100); assert.equal(L.erSen('0.1'), 10); assert.equal(L.erSen('2'), 200); assert.equal(L.erSen('abc'), null);
  const now = Date.parse('2026-12-15T06:00:00Z');
  assert.equal(L.erVenueState({ active: true, closes_at: '2026-12-15T05:00:00Z' }, [], now), 'ended');
  assert.equal(L.erVenueState({ active: true, opens_at: '2026-12-16T01:00:00Z' }, [], now), 'scheduled');
  assert.equal(L.erVenueState({ active: true }, [{ is_first: true, submission_status: 'approved' }], now), 'claimed');
  assert.equal(L.erVenueState({ active: true }, [], now), 'open'); assert.equal(L.erVenueState({ active: false }, [], now), 'draft');
  assert.equal(L.erIcMessage('Photo blurry'), 'The photo of your IC is blurry. Take a new one in good light and send it again.');
  // Dex 17:5x (Brian 14:4x): a ban never pays, whatever is checked
  for (const pay of [true, false]) assert.equal(L.erBanMessage('More than one account', pay, 1060), 'Reason: more than one account. Your balance is cancelled and nothing will be paid. Questions? Reply to the email we sent.');
  assert.match(L.erCsv([{ created_at: 'x', full_name: 'A "B"', amount_sen: 1240, payout_method: 'tng', tng_phone: '01' }]), /\n"x","A ""B""","12.40","tng","","","01",""$/);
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
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(base); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__c = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__c.push([n, a]); return r(n, a); }; });
  const calls = (n) => p.evaluate((x) => window.__c.filter((c) => c[0] === x).map((c) => c[1]), n);
  const go = async (k) => { await p.evaluate((x) => switchTab(x), k); await p.waitForTimeout(800); };
  await t('sidebar: the Earn RM1 group above Team with counts on Members and Cash outs', async () => {
    await go('earn');
    const side = await p.locator('#dk-side').innerText();
    assert.match(side, /Scan and Earn\s*5\s*Explore Malaysia/); assert.match(await p.locator('#pn-tabs').innerText(), /Overview\s*Campaigns\s*Venues\s*Members\s*3\s*Cash outs\s*2\s*Settings/);   // W-439a: Earn RM1 is one page, its six entries are tabs
  });
  await t('Overview: on with Pause for everyone, the budget, four counts, ending soon', async () => {
    const m = await p.locator('#er-main').innerText();
    assert.equal(await p.locator('#pn-act').innerText(), 'Add a venue', 'W441-8: in the page heading'); assert.match(m, /Scan and Earn is on\s*People who have joined can scan and earn\.\s*Pause for everyone/);
    assert.match(m, /\w+ budget\s*Change\s*RM46\.30 of RM300/); assert.match(m, /6\s*Venues open\s*41\s*Members\s*3\s*IC checks waiting\s*RM24\s*To pay out/);
    assert.match(m, /Ending soon\s*Venue\s*Ends\s*First\s*Scans\s*Kopi Kaki Collective[\s\S]*@aina\.k\s*2/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/overview-1440.png` });
    await p.locator('[data-er-sw="pause"]').click(); await p.waitForTimeout(300); assert.deepEqual((await calls('earn_set_paused'))[0], { p_paused: true });
  });
  await t('Campaigns: list; New campaign side panel with venues, notify, the together line; Schedule saves then schedules', async () => {
    await go('ecamp');
    const cm = await p.locator('#er-main').innerText(); assert.match(cm, /Campaigns\s*New campaign[\s\S]*Bangsar Friday drop\s*Scheduled[\s\S]*No venues yet/); assert.doesNotMatch(cm, /\t0\n|\s0$/, 'OD-web-W429-2: never Venues 0');
    await p.locator('[data-er-newc]').click(); await p.waitForTimeout(300);
    await p.locator('#ec-name').fill('Weekend markets'); await p.locator('#ec-start').fill('2026-12-19T18:00'); await p.locator('#ec-end').fill('2026-12-19T22:00');
    assert.equal(await p.locator('#ec-start').evaluate((i) => i.parentNode.querySelector('.er-date-t').textContent), 'Sat 19 Dec 6:00 PM', 'OD-web-W429-1: a styled date');
    for (const c of await p.locator('[data-ec-v]').all()) await c.check();
    assert.match(await p.locator('#ec-line').textContent(), /^All 3 venues open together at 6 PM and close together at 10 PM\.$/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/campaign-new-1440.png` });
    await p.locator('[data-ec-save="schedule"]').click(); await p.waitForTimeout(500);
    assert.equal((await calls('earn_campaign_schedule'))[0].p_schedule, true);
  });
  await t('Venues: chips and table; Add a venue picks a Suna place; a venue page with QR code, Make a new code (two taps), scans', async () => {
    await go('evenues');
    const m = await p.locator('#er-main').innerText();
    assert.match(m, /All\s*Open\s*Claimed\s*Scheduled\s*Ended/); assert.match(m, /Kopi Kaki Collective\s*Open\s*RM1 \/ RM0\.10/); assert.match(m, /Merchant’s Lane\s*Scheduled\s*RM2 \/ RM0\.20/);
    await p.locator('#pn-act').click(); await p.waitForTimeout(500);   // W441-8: Add a venue is in the page heading
    assert.match(await p.locator('#er-side').innerText(), /Add a venue[\s\S]*Pick a place already in Suna\. Not there\? Add it first\.[\s\S]*First to log gets[\s\S]*Most scans[\s\S]*Tell members nearby when it opens\s*Save as draft\s*Open the venue/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/venue-add-1440.png` });
    await p.locator('[data-ev-save="open"]').click(); assert.equal(await p.locator('#ev-msg').textContent(), 'Pick a Suna place from the list.');
    await p.locator('[data-er-x]').click();
    await p.locator('tr[data-er-venue]').first().click(); await p.waitForTimeout(600);
    const v = await p.locator('#er-main').innerText();
    assert.match(v, /‹ Venues\s*Kopi Kaki Collective[\s\S]*Open\s*Edit\s*Pause\s*End now/); assert.match(v, /QR code for this venue[\s\S]*Download to print\s*Make a new code/); assert.match(v, /Scans[\s\S]*@aina\.k\s*[\s\S]*Logged first\s*RM1\s*Waiting for you[\s\S]*@jun\.wei\s*[\s\S]*Scanned\s*RM0\.10\s*Next scan/); assert.match(await p.locator('.er-qr img.code').getAttribute('src'), /^https:\/\/unaryx\.com\/api\/qr\?rm1=kopikaki2026$/); assert.match(v, /It opens app\.unaryx\.com\/rm1\/kopikaki2026 in Suna\./);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/venue-page-1440.png` });
    await p.locator('[data-vp="code"]').click(); assert.equal((await calls('earn_venue_new_code')).length, 0, 'first tap asks');
    await p.locator('[data-vp="code"]').click(); await p.waitForTimeout(300); assert.equal((await calls('earn_venue_new_code')).length, 1);
  });
  await t('Members: chips and table; a member\'s side panel; IC to check with the message preview; Ban with the money choice', async () => {
    await go('emembers');
    assert.match(await p.locator('#er-main').innerText(), /Members\s*All\s*IC to check\s*Joined\s*Not approved\s*Banned[\s\S]*@aina\.k\s*Joined[\s\S]*@nadia\.wanders\s*IC to check/);
    await p.locator('tr[data-er-m]').nth(2).click(); await p.waitForTimeout(600);
    const sp = await p.locator('#er-side').innerText();
    assert.doesNotMatch(await p.locator('#er-main').innerText(), /AINA BINTI RAHMAN|SAM LIM/, 'OD-web-W429-3: the IC name only in the side panel');
    assert.match(sp, /@sam\.lim[\s\S]*Joined[\s\S]*Name\s*SAM LIM\s*(ID\s*Passport, SG\s*)?(IC|Passport no\.)\s*•••••••• 0001\s*Show\s*Born\s*1 Feb 1996 \(age 30\)\s*Paid to\s*CIMB •••• 4410\s*Show/);
    assert.match(sp, /Earnings\s*Earned\s*RM11\.60\s*Waiting to check\s*RM1\s*Paid out\s*Nothing yet[\s\S]*Last scans[\s\S]*Edit details\s*Ban/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/member-open-1440.png` });
    await p.locator('[data-em="ban"]').click(); await p.waitForTimeout(200);
    await p.locator('#er-side [data-why="More than one account"]').click(); await p.locator('#eb-note').fill('Same phone as kk.88');
    assert.equal(await p.locator('#eb-msg-t').textContent(), 'Reason: more than one account. Your balance is cancelled and nothing will be paid. Questions? Reply to the email we sent.');   // Dex 17:5x: a ban never pays
    assert.match(await p.locator('#er-side').innerText(), /Ban @sam\.lim[\s\S]*They can’t scan or earn again[\s\S]*Their money\s*Nothing is paid\. Their balance is cancelled\./); assert.equal(await p.locator('[name="eb-pay"]').count(), 0, 'no pay choice'); assert.doesNotMatch(await p.locator('#er-side').innerText(), /coming/, 'W-436: the ban email and push are real now');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/member-ban-1440.png` });
    await p.locator('#eb-go').click(); await p.waitForTimeout(400);
    const b = (await calls('earn_ban_member'))[0]; assert.equal(b.p_reason, 'More than one account'); assert.equal(b.p_note, 'Same phone as kk.88'); assert.equal(b.p_pay_checked, false);
    await p.locator('[data-er-mf="checking"]').click(); await p.waitForTimeout(500);
    assert.match(await p.locator('#er-main').innerText(), /Member\s*Sent\s*Time left/);
  });
  await t('Cash outs: totals, chips, Mark paid with reference and date; Mark failed needs why; Download list', async () => {
    await go('ecash');
    const m = await p.locator('#er-main').innerText();
    assert.match(m, /Cash outs\s*Download list\s*RM24\s*To pay, 2 people\s*RM\d+(\.\d\d)?\s*Paid this month\s*To pay\s*Paid\s*Failed[\s\S]*@jun\.wei\s*RM12\.40[\s\S]*Mark failed\s*Mark paid/);
    await p.locator('[data-ec-mark="paid"]').first().click(); await p.waitForTimeout(200);
    assert.match(await p.locator('#er-side').innerText(), /Mark paid[\s\S]*RM12\.40\s*to @jun\.wei, Touch ’n Go •••• 6789\s*Reference from your bank or app\s*Paid on[\s\S]*They get a push and the wallet says Paid\./);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/cashout-paid-1440.png` });
    await p.locator('#em-ref').fill('TNG-998'); await p.locator('#em-go').click(); await p.waitForTimeout(300);
    const mc = (await calls('earn_mark_cashout'))[0]; assert.equal(mc.p_paid, true); assert.equal(mc.p_reference, 'TNG-998'); assert.match(mc.p_paid_at, /T12:00:00\+08:00$/);
    await p.locator('[data-ec-mark="fail"]').first().click(); await p.locator('#em-go').click(); assert.equal(await p.locator('#em-m').textContent(), 'Add why it failed.');
  });
  await t('Settings: every row with Change; Save sends one key; terms version view-only', async () => {
    await go('esettings');
    const m = await p.locator('#er-main').innerText();
    assert.match(m, /Monthly budget[\s\S]*RM300\s*Change\s*First to log gets[\s\S]*RM1\s*Change\s*Everyone after gets\s*RM0\.10\s*Change\s*Scans a day, per person\s*5\s*Change\s*How close to scan\s*200 m\s*Change\s*First claim held for[\s\S]*2 hours\s*Change\s*Cash out from\s*RM10\s*Change\s*IC checked within[\s\S]*12 hours\s*Change\s*Pilot cap[\s\S]*RM1,000\s*Change\s*Terms\s*Version 1\.0, from Themis/);   // W-467 added the last two
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/settings-1440.png` });
    await p.locator('[data-set="daily_scan_cap"] [data-set-ed]').click(); await p.locator('[data-set="daily_scan_cap"] input').fill('6'); await p.locator('[data-set="daily_scan_cap"] [data-set-save]').click(); await p.waitForTimeout(300);
    assert.deepEqual((await calls('earn_update_settings'))[0], { p: { daily_scan_cap: 6 } });
  });
  await t('no page errors', async () => { assert.deepEqual(errs, []); });
  await ctx.close(); await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w429 checks pass\n');
process.exit(bad ? 1 : 0);
