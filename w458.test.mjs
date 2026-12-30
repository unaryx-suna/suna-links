// W-458 (Dex 18 Dec 01:2x, Brian): events pay a flat RM70 when the objective is met, never hours. Grid event cell 'RM70 if objective met'
// and no event hours in the week line; Panel Team > Pay 'Events' (one row per person per event, Objective met once the day has passed,
// 'To decide' count); Me's payday card 'Events: RM70 × n' and 'n waiting for an answer'. Light and dark, 390 and 1440.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w458');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* PAY-LOGIC-START */', '/* PAY-LOGIC-END */') + '\nreturn { payRM, payEventLine, payEventsMe, payEvState };')();
await t("words: RM70, 'RM70 if objective met', 'RM70 × 2', '1 waiting for an answer'; row states", () => {
  assert.equal(L.payRM(7000), 'RM70'); assert.equal(L.payRM(7050), 'RM70.50'); assert.equal(L.payEventLine(7000), 'RM70 if objective met');
  assert.deepEqual(L.payEventsMe([{ status: 'paid', amount_sen: 7000 }, { status: 'paid', amount_sen: 7000 }, { status: 'waiting' }, { status: 'not_met', amount_sen: 0 }]), { paid: 'RM70 × 2', waiting: '1 waiting for an answer' });
  assert.deepEqual(L.payEventsMe([]), { paid: '', waiting: '' });
  const today = '2026-12-17';
  assert.equal(L.payEvState({ day: '2026-12-19', objective_met: null }, today), 'later'); assert.equal(L.payEvState({ day: '2026-12-17', objective_met: null }, today), 'todo');
  assert.equal(L.payEvState({ day: '2026-12-12', objective_met: true }, today), 'met'); assert.equal(L.payEvState({ day: '2026-12-12', objective_met: false }, today), 'not_met');
});
await t('markup: the week line leaves events out; no middot in the Panel lines', () => {
  assert.match(html, /x\.staff_id === p\.id && tmPlaceKind\(x\) !== 'event'\)\.reduce\(/);
  assert.doesNotMatch(cut('/* W-458: events pay a flat amount', '/** Only the parts that follow the choice'), /·/);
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
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const panel = async (theme, w) => { const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
    await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') }); await p.goto(base); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__rpc = []; const f = window.fetch; window.fetch = function (i, init) { const m = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(String((i && i.url) || i)); if (m) { let b = null; try { b = JSON.parse(init && init.body); } catch (e) {} window.__rpc.push([m[1], b]); } return f.apply(this, arguments); }; });
    return { ctx, p, errs }; };
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`Panel ${theme} ${w}: Team > Pay Events: met RM70, not met RM0, one to decide, one after the day; 4.5:1`, async () => {
    const { ctx, p, errs } = await panel(theme, w); await p.evaluate(() => switchTab('pay')); await p.waitForTimeout(800);
    const ev = await p.innerText('#py-evs');
    assert.match(ev, /^Events\s*1 to decide\s*RM70 each when every objective has accepted proof, never hours\. 1 to 31 Dec\./);
    const rows = await p.$$eval('#py-evs .py-ev', (r) => r.map((x) => [x.querySelector('b').textContent, x.querySelector('.amt').textContent, x.querySelector('.og-sw').getAttribute('aria-checked'), x.querySelector('.og-sw').disabled, !!x.querySelector('[data-py-no]')]));
    assert.deepEqual(rows, [['Aina, Coffee for follows', 'RM70', 'true', false, false], ['Mei, Coffee for follows', 'RM0', 'false', false, false], ['Aina, Suna x The Coffee Jam PJ', 'To decide', 'false', false, true], ['Mei, Suna x The Coffee Jam PJ', 'After the day', 'false', true, false]]);
    assert.deepEqual(await p.evaluate(low, '#py-evs'), []);
    if (SHOTS) { await p.evaluate(() => document.getElementById('py-evs').scrollIntoView({ block: 'center' })); await p.screenshot({ path: `${SHOTS}/panel-${theme}-${w}-events.png` }); }
    await p.click('#py-evs .py-ev:nth-of-type(3) .og-sw'); await p.waitForTimeout(300);
    assert.deepEqual((await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'panel_event_objective_set').map((x) => x[1].p_met), [true]);
    assert.match(await p.innerText('#py-evs'), /^Events\s*RM70 each/, 'nothing left to decide');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t("Panel: 'Not met' on a row to decide sends false", async () => {
    const { ctx, p, errs } = await panel('dark', 1440); await p.evaluate(() => switchTab('pay')); await p.waitForTimeout(800);
    await p.click('#py-evs [data-py-no]'); await p.waitForTimeout(300);
    assert.deepEqual((await p.evaluate(() => window.__rpc)).filter((x) => x[0] === 'panel_event_objective_set').map((x) => [x[1].p_met]), [[false]]);
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const theme of ['dark', 'light']) await t(`Shifts grid ${theme}: an event cell says 'RM70 if objective met'; the week line leaves the event out`, async () => {
    const { ctx, p, errs } = await panel(theme, 1440); await p.evaluate(() => switchTab('shifts')); await p.waitForTimeout(700);
    const cell = await p.innerText('.sh-cell.k-event >> nth=0'); assert.match(cell, /^\d+(:\d+)?-\d+(:\d+)?\s*Coffee for follows\s*RM70 if objective met$/);
    const wk = await p.evaluate(() => { const p = tmStaff.find((x) => tmShifts.some((s) => s.staff_id === x.id && tmPlaceKind(s) === 'event')); const mon = tmWeekMon; const days = [0, 1, 2, 3, 4, 5, 6].map((i) => tmAddDays(mon, i));
      const mine = tmShifts.filter((s) => s.staff_id === p.id && days.includes(s.day)); return { all: mine.reduce((a, s) => a + (Date.parse(s.ends_at) - Date.parse(s.starts_at)) / 60000, 0), noEv: mine.filter((s) => tmPlaceKind(s) !== 'event').reduce((a, s) => a + (Date.parse(s.ends_at) - Date.parse(s.starts_at)) / 60000, 0), name: p.name.split(' ')[0] }; });
    assert.ok(wk.all > wk.noEv, 'the fixture has an event shift this week');
    const line = await p.evaluate((n) => [...document.querySelectorAll('.sh-wk')].find((x) => x.closest('*').parentElement.textContent.startsWith(n)).innerText, wk.name);
    assert.ok(line.split('\n').includes(await p.evaluate((m) => tmDur(m) + ' planned', wk.noEv)), line);
    assert.deepEqual(await p.evaluate(low, '.sh-cell.k-event'), []);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/grid-${theme}-1440.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const scheme of ['light', 'dark']) await t(`Me 390 ${scheme}: Events 'RM70 × 2' and '1 waiting for an answer' on the payday card`, async () => {
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') }); await p.goto(base + '&as=staff'); await p.waitForTimeout(1200);
    await p.evaluate(() => { smTab = 'me'; smRender(); }); await p.waitForTimeout(1000);
    assert.match(await p.innerText('#pay-ev'), /^Events\s*RM70 × 2\s*Events to check\s*1 waiting for an answer$/);
    assert.deepEqual(await p.evaluate(low, '#pay-card'), []);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/me-390-${scheme}.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
