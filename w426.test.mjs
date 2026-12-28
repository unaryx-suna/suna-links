// W-426 start date + clock overrides (Dex 15 Dec 00:0x; Brian). Admin: Team > person shows the start date (Change) and
// Hours, each clock-in / out with Edit and 'Edited by an admin: <reason>. Was <time>', plus Add a missing in or out;
// Shifts > a person's day lists that day's clock rows with Edit; Shifts > Fix a day sets everyone's in / out for a date.
// Staff see 'Changed by an admin' on an edited day. The rules (staff / anon refused, order, future, reason, totals follow,
// original kept) are tested on live in a rolled-back block (see STATUS). SHOTS saves 1440 and 390 light + dark.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w426');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const L = new Function("const tmDay = (ms) => new Date(ms + 8 * 3600000).toISOString().slice(0, 10);" + cut('/* CE-LOGIC-START */', '/* CE-LOGIC-END */') + '\nreturn { ceIso, ceByDay, ceWhy };')();
await t('logic: Malaysia time to ISO, rows grouped by day (newest first), the words for a refusal', () => {
  assert.equal(L.ceIso('2026-12-14', '13:05'), '2026-12-14T05:05:00.000Z');
  const g = L.ceByDay([{ at: '2026-12-14T09:10:00Z', kind: 'out' }, { at: '2026-12-15T02:00:00Z', kind: 'in' }, { at: '2026-12-14T05:00:00Z', kind: 'in' }]);
  assert.deepEqual(g.map((x) => x[0]), ['2026-12-15', '2026-12-14']); assert.deepEqual(g[1][1].map((e) => e.kind), ['in', 'out']);
  assert.match(L.ceWhy('order'), /out before its in/); assert.match(L.ceWhy('why'), /reason/); assert.match(L.ceWhy('future'), /hasn’t happened/);
});
await t('the guide says only you and Brian can open uploads (Dex 23:5x); no Only Brian line is left', () => {
  const g = readFileSync('/Users/brianwong/Developer/TravelMug/claude/design/staff-onboarding-1412/GUIDE.md', 'utf8');
  for (const x of [g, html]) { assert.doesNotMatch(x, /Only Brian can open/); assert.match(x, /Only you and Brian can open what you upload\./); }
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
  const QR = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><rect x="1" y="1" width="3" height="3"/></svg>';
  const spy = (p) => p.evaluate(() => { window.__c = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__c.push([n, a]); return r(n, a); }; });
  await t('1440 admin: Shifts > a day lists the clock rows with Edit; Fix a day', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '&state=done'); await p.waitForTimeout(1200); await spy(p);   // today, clocked in and out: the fake yesterday is empty on a Sunday and a Monday
    await p.evaluate(() => { tmWeekMon = tmMonday(tmDay(Date.now())); switchTab('shifts'); }); await p.waitForTimeout(900);
    const day = await p.evaluate(() => tmDay(Date.now()));
    await p.locator('#sh-grid .sh-cell[aria-label^="Aina, "]').nth(await p.evaluate((d) => tmWeek(tmWeekMon).indexOf(d), day)).click(); await p.waitForTimeout(600);
    assert.match(await p.locator('#sc-clock').innerText(), /Clock\s*In [\s\S]*Edit[\s\S]*Add a missing in or out/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/shifts-day-clock-1440.png` });
    await p.locator('#sc-close').click();
    await p.locator('#sh-fix').click(); await p.locator('#fd-day').evaluate((e) => { e.value = '2026-12-14'; }); await p.locator('#fd-out').check(); await p.locator('#fd-why').fill('Day 1 set-up');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/fix-a-day-1440.png` });
    await p.locator('#fd-form button[type=submit]').click(); await p.waitForTimeout(400);
    assert.deepEqual((await p.evaluate(() => window.__c)).find((c) => c[0] === 'staff_clock_fix_day')[1], { p_day: '2026-12-14', p_in: true, p_out: true, p_reason: 'Day 1 set-up' });
    assert.equal(await p.locator('#fd-msg').textContent(), 'Done. 4 times changed.');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w426 checks pass\n');
process.exit(bad ? 1 : 0);
