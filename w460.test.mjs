// W-460 (Dex 18 Dec 15:3x, Brian): approving extra time never pays lateness, and the Panel says so. Kevena: shift 1 to 3 PM, in 1:32, out 3:07.
// Late 32 + extra 7 approved -> paid 95 (88 in the shift + 7), shown as 'Shift 2 h, paid 1 h 35 min', '32 min late, not paid', '7 min extra, approved'.
// While the 7 min wait: 'Approve 7 min after the shift (3 to 3:07 PM). Kevena's 32 min late stays unpaid.' (the name, never a pronoun), on the day sheet and the Home card.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w460');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const L = new Function(html.slice(html.indexOf('/* HR-LOGIC-START */'), html.indexOf('/* HR-LOGIC-END */')) + '\nreturn { hrFlags, hrApproveLine, hrShiftPaidLine };')();
const dur = (m) => { const h = Math.floor(m / 60), x = m % 60; return h ? h + ' h' + (x ? ' ' + x + ' min' : '') : x + ' min'; };
const D = '2026-12-18', K = (c) => D + 'T' + c + ':00+08:00';
const kev = (over) => ({ day: D, shift_start: K('13:00'), shift_end: K('15:00'), in_at: K('13:32'), out_at: K('15:07'), out_by_admin: true, open: false, worked_min: 95, late_min: 32, extra_min: 7, extra_from: K('15:00'), extra_to: K('15:07'), waiting_min: 0, approved_min: 7, not_approved_min: 0, paid_min: 95, ...over });
await t("words: '32 min late, not paid' for Brian, '32 min late' for her; the Approve line with the name; the shift/paid line", () => {
  assert.deepEqual(L.hrFlags(kev(), '2026-12-19', false).map((f) => f[1]), ['32 min late', 'Not paid', '7 min extra, approved']);
  assert.deepEqual(L.hrFlags(kev(), '2026-12-19', true).map((f) => f[1]), ['32 min late', 'Not paid', '7 min extra, approved', 'Out changed by an admin']);
  assert.equal(L.hrApproveLine('Kevena Tan', 7, '3 to 3:07 PM', 32), 'Approve 7 min after the shift (3 to 3:07 PM). Kevena’s 32 min late stays unpaid.');
  assert.equal(L.hrApproveLine('Kevena', 7, '3 to 3:07 PM', 0), 'Approve 7 min after the shift (3 to 3:07 PM).');
  assert.doesNotMatch(L.hrApproveLine('Kevena', 7, '', 32), /\b(Her|His|Their)\b/);
  assert.equal(L.hrShiftPaidLine(120, 95, dur), 'Shift 2 h, paid 1 h 35 min'); assert.equal(L.hrShiftPaidLine(120, 120, dur), ''); assert.equal(L.hrShiftPaidLine(120, null, dur), '');
});
await t('no middot in the new Panel lines', () => { assert.doesNotMatch(html.slice(html.indexOf('function hrApproveLine'), html.indexOf('/* HR-LOGIC-END */')), /·/); });
let chromium = null;
try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1'; const browser = await chromium.launch();
  const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const sheet = async (theme, w, rows) => { const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
    await p.clock.install({ time: new Date('2026-12-19T11:00:00+08:00') }); await p.goto(base); await p.waitForTimeout(1200);
    await p.evaluate((rows) => { tpAutoRead = async () => {}; const r = db.rpc.bind(db); db.rpc = (n, a) => n === 'staff_day_hours' && a.p_from !== a.p_to ? Promise.resolve({ data: rows, error: null }) : r(n, a); }, rows);
    await p.evaluate(() => switchTab('team')); await p.waitForTimeout(500);
    await p.locator('.qt-card .qt-name').first().click(); await p.waitForTimeout(900);
    return { ctx, p, errs }; };
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`Panel ${theme} ${w}: approved: paid 1 h 35 min, 'Shift 2 h, paid 1 h 35 min', '32 min late, not paid', '7 min extra, approved'`, async () => {
    const { ctx, p, errs } = await sheet(theme, w, [kev()]);
    const row = await p.locator('#tp-hours-list .hr-row:not(.hr-head)').first().innerText();
    assert.match(row, /1 PM to 3 PM\s*Shift 2 h, paid 1 h 35 min[\s\S]*1 h 35 min[\s\S]*32 min late\s*Not paid\s*7 min extra, approved/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/approved-${theme}-${w}.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const theme of ['dark', 'light']) await t(`Panel ${theme} 1440: waiting: the Approve line says the 32 min late stays unpaid`, async () => {
    const { ctx, p, errs } = await sheet(theme, 1440, [kev({ waiting_min: 7, approved_min: 0, paid_min: 88 })]);
    const row = await p.locator('#tp-hours-list .hr-row:not(.hr-head)').first().innerText();
    assert.match(row, /Shift 2 h, paid 1 h 28 min[\s\S]*32 min late\s*Not paid\s*7 min extra\s*Approve 7 min after the shift \(3 PM to 3:07 PM\)\. Aina’s 32 min late stays unpaid\.\s*Not approved\s*Approve/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/waiting-${theme}-1440.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Home card: the extra time item says the lateness stays unpaid', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base); await p.waitForTimeout(1500);
    const it = await p.evaluate(() => (wtTeamItems || []).find((x) => x.kind === 'extra'));
    assert.ok(it, 'an extra time item'); assert.match(it.sub, /^Approve 10 min after the shift \(5 PM to 5:10 PM\)\. Mei’s 23 min late stays unpaid\.$/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
