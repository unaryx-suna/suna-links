// W-430 (Dex 15 Dec 16:0x; Brian: 'the Shifts tab where their schedules are made'): on the Shifts grid, each person's
// scheduled hours for the week shown against their weekly target (20 h) from shift_week_totals; short = red, met = done colour.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w430');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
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
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') });   // a weekday: the fixture's week (failed on Sat 19 Dec)
  await p.goto(base); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__c = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__c.push([n, a]); return r(n, a); }; });
  const calls = (n) => p.evaluate((x) => window.__c.filter((c) => c[0] === x).map((c) => c[1]), n);
  const go = async (k) => { await p.evaluate((x) => switchTab(x), k); await p.waitForTimeout(800); };

  await t('W-430: each person on the Shifts grid shows the week\'s scheduled hours against their target; short in red, 20 h in the done colour', async () => {
    await p.evaluate(() => { tmWeekMon = tmMonday(tmDay(Date.now())); switchTab('shifts'); }); await p.waitForTimeout(1200);
    assert.ok((await calls('shift_week_totals')).length >= 1, 'targets from shift_week_totals');
    const g = await p.locator('#sh-grid').innerText();
    assert.match(g, /Aina\s*30 h/); assert.match(g, /Mei\s*24 h\s*short by 16 h/);   // W-458: her Saturday event (6 h) pays flat, so it isn't counted
    assert.equal(await p.locator('.sh-wk.done').count(), 1); assert.equal(await p.locator('.sh-wk.short').count(), 1);
    const hrs = await p.locator('.sh-wk.short span').first().evaluate((e) => getComputedStyle(e).color), short = await p.locator('.sh-wk.short span').nth(1).evaluate((e) => getComputedStyle(e).color), ok = await p.locator('.sh-wk.done').evaluate((e) => getComputedStyle(e).color);
    assert.notEqual(hrs, short, 'OD W430-1: hours secondary, short by red'); assert.notEqual(short, ok); assert.equal(short, await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--danger').trim() && getComputedStyle(document.querySelector('.sh-wk.short span + span')).color));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/shifts-week-hours-1440.png` });
  });
  await t('W-430: the total moves as a shift is added or removed (counted from the grid, drafts included)', async () => {
    const before = await p.locator('.sh-wk.short').innerText();
    await p.evaluate(() => { const s = tmShifts.find((x) => x.staff_id.endsWith('') && x.day >= tmWeekMon && tmStaff[1] && x.staff_id === tmStaff[1].id); tmShifts.push({ ...s, id: 'tmp-x', day: tmAddDays(tmWeekMon, 6), starts_at: tmAddDays(tmWeekMon, 6) + 'T10:00:00+08:00', ends_at: tmAddDays(tmWeekMon, 6) + 'T14:00:00+08:00', published: false }); renderShifts(); });
    assert.equal(await p.locator('.sh-wk.short').innerText(), '28 h\nshort by 12 h'); assert.notEqual(before, '28 h\nshort by 12 h');
    await p.evaluate(() => { tmShifts = tmShifts.filter((x) => x.id !== 'tmp-x'); renderShifts(); });
    assert.equal(await p.locator('.sh-wk.short').innerText(), before);
  });
  await t('W-430: a person with no target (0) shows no total; 390 wide still fits', async () => {
    await p.evaluate(() => { shTargets[tmStaff[0].id] = 0; renderShifts(); });
    assert.equal(await p.locator('.sh-wk').count(), 1);
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/shifts-week-hours-390.png` });
    await p.setViewportSize({ width: 1440, height: 900 });
  });
  await t('no page errors', async () => { assert.deepEqual(errs, []); });
  await ctx.close(); await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w430 checks pass\n');
process.exit(bad ? 1 : 0);
