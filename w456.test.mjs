// W-456 Staff Payday (Ops - Design 17:1x, claude/design/staff-payday-1712/staff-payday.png, Brian 17:14): the staff Me page opens with
// the payday card and the bank card (last 4 only), then Hours / Documents / My details; Panel Team > Pay sets the payday.
// Pure checks always; the browser part with PLAYWRIGHT_PATH. SHOTS=<dir>: Me 390 light and dark, Panel 1440.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w456');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* PAY-LOGIC-START */', '/* PAY-LOGIC-END */') + '\nreturn { payWhen, payDateLine, payTile, payStrip, payRange, payHoursFor, payBankClass, payDocsLine, payNote };')();

await t("words: 'In 19 days' / 'In 1 day' / 'Today'; 'Tue 5 Jan'; the tile; the strip", () => {
  assert.equal(L.payWhen('2027-01-05', '2026-12-17'), 'In 19 days'); assert.equal(L.payWhen('2027-01-05', '2027-01-04'), 'In 1 day'); assert.equal(L.payWhen('2027-01-05', '2027-01-05'), 'Today');
  assert.equal(L.payDateLine('2027-01-05'), 'Tue 5 Jan'); assert.equal(L.payDateLine('2026-12-04'), 'Fri 4 Dec'); assert.deepEqual(L.payTile('2027-01-05'), { mon: 'Jan', day: 5 });
  assert.deepEqual(L.payStrip('2026-12-01', '2026-12-31', '2026-12-17'), { total: 31, filled: 17 });
  assert.deepEqual(L.payStrip('2026-12-01', '2026-12-31', '2027-01-03'), { total: 31, filled: 31 }, 'full after the month ends, until payday');
  assert.deepEqual(L.payStrip('2026-12-04', '2026-12-17', '2026-12-01'), { total: 14, filled: 0 });
});
await t("'Hours for December' for a whole month, a range otherwise; the Panel's Covers; the note per mode", () => {
  assert.equal(L.payHoursFor('2026-12-01', '2026-12-31'), 'Hours for December'); assert.equal(L.payHoursFor('2027-02-01', '2027-02-28'), 'Hours for February');
  assert.equal(L.payHoursFor('2026-12-04', '2026-12-17'), 'Hours for 4 to 17 Dec'); assert.equal(L.payHoursFor('2026-12-28', '2027-01-10'), 'Hours for 28 Dec to 10 Jan');
  assert.equal(L.payRange('2026-12-01', '2026-12-31'), '1 to 31 Dec');
  assert.match(L.payNote('set_date'), /^Everyone on the team sees this on Me\. It pays for the month before\. A weekend or public holiday moves it to the working day before\.$/);
  assert.match(L.payNote('last_working'), /It pays for that month\./); assert.match(L.payNote('every_2_weeks'), /It pays for the 2 weeks before\./);
});
await t('bank tile colours; the Documents line', () => {
  assert.equal(L.payBankClass('Maybank'), 'mb'); assert.equal(L.payBankClass('CIMB Bank'), 'cimb'); assert.equal(L.payBankClass('Public Bank'), 'pbb'); assert.equal(L.payBankClass('RHB'), '');
  const items = ['ic', 'ic', 'bank', 'epf'];
  assert.equal(L.payDocsLine(items, { ic: { checked_at: 'x' }, bank: { checked_at: 'x' }, epf: { checked_at: 'x' } }), 'All checked');
  assert.equal(L.payDocsLine(items, { ic: { sent_at: 'x' }, bank: { checked_at: 'x' } }), '1 to send');
  assert.equal(L.payDocsLine(items, { ic: { sent_at: 'x' }, bank: { checked_at: 'x' }, epf: { choice: 'none' } }), 'Waiting for an answer');
});
await t('markup: no ringgit on the card, the full number never asked for, Team > Pay in the Panel pages', () => {
  const block = cut('/* ── W-456 STAFF PAYDAY', '/* ── W-444 Panel > Business');
  assert.doesNotMatch(block, /erRM\(/, 'no pay amount from hours'); assert.doesNotMatch(block, /bank_account\b/, 'the page never reads the full number');   // W-458: only the flat event pay shows ringgit
  assert.match(html, /\['pay', 'Pay', 'pay'\] \/\* W-456/);
});

let chromium = null;
try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p.startsWith('/panel')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1'; const browser = await chromium.launch();
  const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const s = getComputedStyle(e); let c = s.color; const op = Number(s.opacity) * Number(getComputedStyle(e.parentElement).opacity);
      const a = L(c), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const staff = async (q, scheme) => { const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') }); await p.goto(base + '&as=staff' + q); await p.waitForTimeout(1200);
    await p.evaluate(() => { smTab = 'me'; smRender(); }); await p.waitForTimeout(900); return { ctx, p, errs }; };
  for (const scheme of ['light', 'dark']) await t(`Me 390 ${scheme}: payday card, bank card, then Hours / Documents / My details; 4.5:1`, async () => {
    const { ctx, p, errs } = await staff('', scheme);
    const card = await p.innerText('#pay-card');
    assert.match(card, /^Jan\s*5\s*Payday\s*In 19 days\s*Tue 5 Jan\s*Hours for December\s*32 h 10 min\s*Waiting for an answer\s*40 min\s*Events\s*RM70 × 2\s*Events to check\s*1 waiting for an answer$/);   // W-458
    assert.equal(await p.$$eval('#pay-card .pay-strip i', (x) => x.length), 31); assert.equal(await p.$$eval('#pay-card .pay-strip i.on', (x) => x.length), 17);
    assert.doesNotMatch(card.replace(/Events[\s\S]*$/, ''), /RM/, 'no ringgit amount for hours');
    assert.match(await p.innerText('#pay-bank'), /^M\s*Maybank\s*•••• 8901\s*Checked\s*AINA BINTI RAHMAN\s*Wrong\? Ask Brian to fix it$/);
    assert.deepEqual(await p.$$eval('#pay-rows .pay-row b', (x) => x.map((e) => e.textContent)), ['Hours', 'Documents', 'My details']);
    const order = await p.evaluate(() => [...document.querySelectorAll('#sm-me > *')].filter((e) => !e.hidden && e.getBoundingClientRect().height).map((e) => e.id || e.className));
    const w = order.findIndex((x) => /sa-who/.test(x)); assert.deepEqual(order.slice(w + 1, w + 5), ['sx-h', 'sx-me', 'pay-me', 'pay-rows'], 'the name, then Expenses (P-003), then the payday and bank, then the rows: ' + order.join(' | '));
    assert.deepEqual(await p.evaluate(low, '#pay-me'), []); assert.deepEqual(await p.evaluate(low, '#pay-rows'), []);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/me-390-${scheme}.png` });
    await p.click('#sm-hours-open'); await p.waitForTimeout(400); assert.equal(await p.isVisible('#sm-hours-page'), true, 'Hours opens');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t("Me: 'Today' on the day; no waiting hides it; not checked says Waiting for an answer; no bank says how to add it", async () => {
    for (const [q, check] of [['&pay=today', async (p) => assert.match(await p.innerText('#pay-card'), /Payday\s*Today\s*Thu 17 Dec/)],
      ['&pay=nowait', async (p) => assert.doesNotMatch(await p.innerText('#pay-card'), /Waiting for an answer/)],
      ['&pay=wait', async (p) => assert.match(await p.innerText('#pay-bank'), /Maybank[\s\S]*Waiting for an answer/)],
      ['&pay=nobank', async (p) => assert.equal(await p.innerText('#pay-bank'), 'Bank\nNot added yet. Upload your bank proof in Documents.')]]) {
      const { ctx, p, errs } = await staff(q, 'light'); await check(p); if (SHOTS && q === '&pay=today') await p.screenshot({ path: `${SHOTS}/me-390-light-today.png` }); assert.deepEqual(errs, []); await ctx.close();
    }
  });
  for (const theme of ['dark', 'light']) await t(`Panel ${theme} 1440: Team > Pay; the preview follows the choice; Save sends it`, async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
    await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') }); await p.goto(base); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__rpc = []; const f = window.fetch; window.fetch = function (i, init) { const m = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(String((i && i.url) || i)); if (m) { let b = null; try { b = JSON.parse(init && init.body); } catch (e) {} window.__rpc.push([m[1], b]); } return f.apply(this, arguments); }; });
    await p.evaluate(() => switchTab('pay')); await p.waitForTimeout(700);
    const main = () => p.innerText('#py-main');
    assert.match(await main(), /Payday\s*A set date\s*Last working day\s*Every 2 weeks\s*Day of the month\s*Next payday\s*Tue 5 Jan\s*Covers\s*1 to 31 Dec\s*Save\s*Everyone on the team sees this on Me\. It pays for the month before\./);
    assert.equal(await p.isDisabled('#py-save'), true, 'nothing changed yet');
    assert.match(await p.innerText('#pn-tabs'), /People\s*Shifts[\s\S]*Leaderboard[\s\S]*Photos from events(\s*\d+)?\s*Pay$/, 'Pay is a Team tab');
    assert.deepEqual(await p.evaluate(low, '#py-main'), []);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-1440-${theme}.png` });
    await p.click('[data-py-mode="last_working"]'); await p.waitForTimeout(400);
    assert.match(await main(), /Next payday\s*Thu 31 Dec\s*Covers\s*1 to 31 Dec[\s\S]*It pays for that month\./); assert.doesNotMatch(await main(), /Day of the month/);
    await p.click('[data-py-mode="set_date"]'); await p.waitForTimeout(300); await p.fill('#py-day', '7'); await p.dispatchEvent('#py-day', 'change'); await p.waitForTimeout(400);
    assert.match(await main(), /Next payday\s*Thu 7 Jan/);
    await p.click('#py-save'); await p.waitForTimeout(400);
    const sv = (await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'panel_pay_settings_save'); assert.deepEqual(sv.map((x) => x[1]), [{ p_mode: 'set_date', p_day: 7, p_anchor: null }]);
    assert.match(await main(), /Saved\. Everyone sees Thu 7 Jan on Me\./); assert.equal(await p.isDisabled('#py-save'), true);
    await p.click('[data-py-mode="every_2_weeks"]'); await p.waitForTimeout(300); await p.click('#py-save'); await p.waitForTimeout(200);
    assert.match(await main(), /Pick one payday so the 2 weeks count from it\./);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
