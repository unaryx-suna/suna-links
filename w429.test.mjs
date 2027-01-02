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
  assert.equal(L.erIcMessage('Other'), 'Please send your details again.'); assert.equal(L.erIcMessage('Name doesn’t match'), 'The name doesn’t match your MyKad. Send it again.');   // never the word 'check' (Brian 2 Jan)
  assert.equal(L.erIcMessage('Photo blurry'), 'The photo of your MyKad is blurry. Take a new one in good light and send it again.');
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
  // P-015: the overview, venues and cash outs are on the campaign's own screens now; p015 checks them
  await t('Venues page: no venue code to print or renew, and its own code never reaches the page (P-051)', async () => {
    await go('evenues'); await p.locator('.hm-r', { hasText: 'Kopi Kaki' }).locator('[data-se-v="open"]').last().click(); await p.waitForTimeout(800);
    assert.equal(await p.locator('#stk-ven').count(), 1); assert.equal(await p.locator('.se-qr, [data-sv="code"], [data-sv="print"]').count(), 0); assert.doesNotMatch(await p.innerHTML('#er-main'), /kopikaki2026|rm1=/);
  });
  await t('Members: chips and table; a member\'s side panel; IC to check with the message preview; Ban with the money choice', async () => {
    await go('emembers');
    assert.match(await p.locator('#er-main').innerText(), /Members[\s\S]*@nadia\.wanders[\s\S]*Waiting[\s\S]*@aina\.k[\s\S]*Checked/);
    await p.locator('.hm-r', { hasText: '@sam.lim' }).locator('[data-k="open"]').last().click(); await p.waitForTimeout(600);
    const sp = await p.locator('#er-side').innerText();
    assert.doesNotMatch(await p.locator('#er-main').innerText(), /AINA BINTI RAHMAN|SAM LIM/, 'OD-web-W429-3: the IC name only in the side panel');
    assert.match(sp, /@sam\.lim[\s\S]*Joined[\s\S]*Name\s*SAM LIM\s*(ID\s*Passport, SG\s*)?(MyKad|Passport) number\s*•••••••• 0001\s*Show\s*Born\s*1 Feb 1996 \(age 30\)\s*Paid to\s*CIMB •••• 4410\s*Show/);
    assert.match(sp, /Earnings\s*Earned\s*RM11\.60\s*Waiting to check\s*RM1\s*Paid out\s*Nothing yet[\s\S]*Last scans[\s\S]*Edit details\s*Remove/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/member-open-1440.png` });
    await p.locator('[data-em="ban"]').click(); await p.waitForTimeout(200);
    await p.locator('#er-side [data-why="More than one account"]').click(); await p.locator('#eb-note').fill('Same phone as kk.88');
    assert.equal(await p.locator('#eb-msg-t').textContent(), 'Reason: more than one account. Your balance is cancelled and nothing will be paid. Questions? Reply to the email we sent.');   // Dex 17:5x: a ban never pays
    assert.match(await p.locator('#er-side').innerText(), /Remove @sam\.lim[\s\S]*They can’t scan or earn again[\s\S]*RM[\d.,]+ in this wallet is cancelled/); assert.equal(await p.locator('[name="eb-pay"]').count(), 0, 'no pay choice'); assert.doesNotMatch(await p.locator('#er-side').innerText(), /coming/, 'W-436: the ban email and push are real now');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/member-ban-1440.png` });
    await p.locator('#eb-go').click(); await p.waitForTimeout(400);
    const b = (await calls('earn_ban_member'))[0]; assert.equal(b.p_reason, 'More than one account'); assert.equal(b.p_note, 'Same phone as kk.88'); assert.equal(b.p_pay_checked, false);
  });
  await t('Cash outs: Mark paid with reference and date; Decline needs why; Download list', async () => {
    await go('ecash'); assert.match(await p.locator('#er-main').innerText(), /Cash outs\s*Download list/);
    await p.locator('[data-ec="paid"]').first().click(); await p.waitForTimeout(200);
    assert.match(await p.locator('#er-side').innerText(), /Mark paid[\s\S]*RM12\.40\s*to @jun\.wei, Touch ’n Go •••• 6789\s*Reference from your bank or app\s*Paid on[\s\S]*They get a push and the wallet says Paid\./);
    await p.locator('#em-ref').fill('TNG-998'); await p.locator('#em-go').click(); await p.waitForTimeout(500);
    const mc = (await calls('earn_mark_cashout'))[0]; assert.equal(mc.p_paid, true); assert.equal(mc.p_reference, 'TNG-998'); assert.match(mc.p_paid_at, /T12:00:00\+08:00$/);
    await p.locator('[data-ec="fail"]').first().click(); await p.locator('#em-go').click(); assert.equal(await p.locator('#em-m').textContent(), 'Add why.');
  });
  await t('Settings (W-471 grouped cards): one Save sends what changed; terms version view-only', async () => {
    await go('esettings');
    const m = await p.locator('#er-main').innerText();
    assert.match(m, /Budget\s*Most to spend in a month[\s\S]*Save[\s\S]*Terms version 1\.0/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/settings-1440.png` });
    await p.locator('#es-daily_scan_cap').fill('6'); await p.locator('#es-save').click(); await p.waitForTimeout(400);
    assert.deepEqual((await calls('earn_update_settings'))[0], { p: { daily_scan_cap: 6 } });
  });
  await t('no page errors', async () => { assert.deepEqual(errs, []); });
  await ctx.close(); await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w429 checks pass\n');
process.exit(bad ? 1 : 0);
