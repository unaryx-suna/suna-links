// W-454 (Dex 14:4x + 15:5x): Scan and Earn v3 in the Panel (the ID joined with, a bank outside Malaysia, transfers in a member's
// history) and the host on shift event cards (staff_event_hosts). Pure checks always; the browser part with PLAYWRIGHT_PATH.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w454');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* ER-LOGIC-START */', '/* ER-LOGIC-END */') + '\nreturn { erDocLine, erBankLine, erLedgerLabel, erIsTransfer, ER_FOREIGN_PAY };')();
await t("the words: 'Passport, SG' / 'MyKad'; 'Foreign bank, SG, SWIFT DBSSSGSG' only outside MY; transfers aren't cash-outs", () => {
  assert.equal(L.erDocLine({ doc_type: 'passport', nationality: 'sg' }), 'Passport, SG'); assert.equal(L.erDocLine({ doc_type: 'mykad', nationality: 'MY' }), 'MyKad'); assert.equal(L.erDocLine({}), '');
  assert.equal(L.erBankLine({ bank_country: 'SG', bank_swift: 'dbsssgsg' }), 'Foreign bank, SG, SWIFT DBSSSGSG'); assert.equal(L.erBankLine({ bank_country: 'MY', bank_swift: 'MBBEMYKL' }), ''); assert.equal(L.erBankLine({}), '');
  assert.equal(L.ER_FOREIGN_PAY, 'Pay in RM; fees come out of the amount.');
  for (const r of ['Sent to @aina', 'From @mei', 'Given up']) { assert.equal(L.erLedgerLabel({ amount_sen: -100, reason: r }), 'Transfer: ' + r); assert.equal(L.erIsTransfer({ reason: r }), true); }
  assert.equal(L.erLedgerLabel({ kind: 'cashout', amount_sen: -1000 }), 'Cash out'); assert.equal(L.erLedgerLabel({ kind: 'first', venue_name: 'Village Park' }), 'Logged first at Village Park');
});
await t("W454-1: no ID photo sent says 'No photo sent', not 'Couldn't open the photo.'", () => {
  assert.match(html, /\(m\.ic_photo_path \? 'ID photo \(you only\)' : 'No photo sent'\)/);
});
let chromium = null;
try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1'; const browser = await chromium.launch(); const SHOTS = process.env.SHOTS;
  const open = async (w) => { const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') }); await p.goto(base); await p.waitForTimeout(900); return { ctx, p, errs }; };
  await t('Members: Sam shows ID Passport, SG, Passport no., the foreign bank line and the RM line; History labels the transfer; Earned leaves it out', async () => {
    const { ctx, p, errs } = await open(1440); await p.evaluate(() => switchTab('emembers')); await p.waitForTimeout(600);
    const rows = await p.$$eval('[data-er-m]', (r) => r.map((x) => x.textContent)); const i = rows.findIndex((x) => /sam/i.test(x)); assert.ok(i >= 0, 'Sam in the list: ' + rows.join(' | '));
    await p.locator('[data-er-m]').nth(i).click(); await p.waitForTimeout(1500);
    const side = await p.evaluate(() => document.getElementById('er-side').textContent);
    assert.match(side, /IDPassport, SG/); assert.match(side, /Passport no\./); assert.match(side, /Foreign bank, SG, SWIFT DBSSSGSGPay in RM; fees come out of the amount\./);
    assert.match(side, /Transfer: Sent to @aina−RM2/); assert.match(side, /EarnedRM11\.60/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/1440-member-v3.png` }); assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Cash outs: Sam\'s row says Passport, SG and the foreign bank with the RM line; Jun Wei\'s doesn\'t', async () => {
    const { ctx, p, errs } = await open(1440); await p.evaluate(() => switchTab('ecash')); await p.waitForTimeout(800);
    const rows = await p.$$eval('#er-main .er-tbl tr', (r) => r.map((x) => x.textContent));
    assert.ok(rows.some((r) => /sam/i.test(r) && /Passport, SG/.test(r) && /Foreign bank, SG, SWIFT DBSSSGSG/.test(r) && /Pay in RM/.test(r)), rows.join('\n'));
    assert.ok(rows.some((r) => /jun/i.test(r) && !/Foreign bank/.test(r)));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/1440-cashouts-v3.png` }); assert.deepEqual(errs, []); await ctx.close();
  });
  await t('shift sheet: a picked event made elsewhere shows its host from staff_event_hosts', async () => {
    const { ctx, p, errs } = await open(1440); await p.evaluate(() => switchTab('shifts')); await p.waitForTimeout(500);
    await p.click('.sh-cell.k-event >> nth=0'); await p.waitForTimeout(700);
    assert.match(await p.textContent('#sc-ecard'), /Hosted by Mei/); assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
