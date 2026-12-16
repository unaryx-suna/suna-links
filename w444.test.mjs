// W-444 Panel > Business (PEN-005; claude/design/business-dashboard-1612/business-dashboard.png): /panel/business, admin only, second in
// the sidebar; tiles, Goals, Waiting on you, Payroll and dues, Marketing, Owed to you, 'Updated <date> by Penny' (red after 8 days).
// Fixture numbers are the frame's examples. `node w444.test.mjs` (Playwright: PLAYWRIGHT_PATH). SHOTS=<dir>.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w444');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const srv = createServer((req, res) => { let q = new URL(req.url, 'http://x').pathname; if (q === '/field' || q.startsWith('/panel')) q = '/field.html'; const f = new URL('./public' + q, import.meta.url);
    if (!existsSync(f) || q.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': q.endsWith('.js') ? 'text/javascript' : 'text/html' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const open = async (w, theme = 'dark', path = '') => {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme });
    await ctx.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-17T10:00:00+08:00') });
    await p.goto('http://localhost:' + srv.address().port + (path || '/panel') + '?fixture=1'); await p.waitForTimeout(1200);
    return { ctx, p, errs };
  };
  for (const w of [1440, 390]) for (const theme of ['dark', 'light']) {
    await t(`${w} ${theme}: /panel/business: second in the sidebar; Cash with the split, burn, runway, with Lock Savings; Goals; Waiting on you; Payroll; Marketing labels; Owed to you`, async () => {
      const { ctx, p, errs } = await open(w, theme, '/panel/business'); await p.waitForTimeout(600);
      assert.equal(await p.locator('#pane-biz').isVisible(), true);
      if (w > 900) assert.deepEqual((await p.$$eval('.dk-side [data-pn-page]', (e) => e.map((x) => x.getAttribute('data-pn-page')))).slice(0, 3), ['home', 'business', 'leads']);
      assert.deepEqual(await p.$$eval('#bz-main .bz-tile', (e) => e.map((x) => x.innerText.replace(/\s+/g, ' ').trim())),
        ['Cash RM38,200 Maybank RM31,900 and Airwallex RM6,300', 'Monthly burn RM9,400', 'Runway 4.1 months', 'Runway with Lock Savings 6.2 months']);
      assert.deepEqual(await p.$$eval('#bz-main .bz-goal', (e) => e.map((x) => x.innerText.replace(/\s+/g, ' ').trim())),
        ['Monthly active users 212 of 500 Live from PostHog.', 'Paid partners 1 of 5 And 2 free partners', 'Revenue this month RM200 Content orders RM200.']);
      assert.match(await p.innerText('#bz-main .bz-ask'), /Ads: Campaign C, RM500\s*Target RM15 a sign-up\. Asked by Axel 15 Dec\./);
      assert.equal(await p.getAttribute('#bz-main .bz-sheet', 'href'), 'https://docs.google.com/spreadsheets/d/x/edit');
      const pay = (await p.innerText('#bz-main .bz-two')).replace(/\s+/g, ' ');
      assert.match(pay, /People 4 Payroll a month RM5,200 Next pay day Tue 5 Jan EPF, SOCSO, EIS and PCB due Fri 15 Jan/);
      assert.deepEqual(await p.$$eval('#bz-main .bz-tag', (e) => e.map((x) => x.textContent + ':' + x.className.replace('bz-tag', '').trim())), ['Approved:ok', 'Over budget:bad', 'Waiting:']);
      assert.doesNotMatch(await p.innerText('#bz-main .bz-tbl'), /RM0\b/, 'no 0s');
      assert.match((await p.innerText('#bz-main')).replace(/\s+/g, ' '), /Owed to you Company costs you paid RM1,340 Director’s loans RM30,000 See the list/);
      assert.equal(await p.textContent('#bz-main .bz-upd'), 'Updated Tue 8 Dec by Penny'); assert.equal(await p.locator('#bz-main .bz-upd.bad').count(), 1, '8 Dec to 17 Dec is 9 days: the red label');
      if (SHOTS && w > 900) await p.screenshot({ path: `${SHOTS}/${w}-${theme}-business-stale.png`, clip: { x: 0, y: 0, width: w, height: 140 } });
      await p.evaluate(() => { for (const f of Object.values(bzData.feed)) f.as_of = '2026-12-14'; bzRender(); });
      assert.equal(await p.textContent('#bz-main .bz-upd'), 'Updated Mon 14 Dec by Penny'); assert.equal(await p.locator('#bz-main .bz-upd.bad').count(), 0, '3 days: plain');
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${w}-${theme}-business.png`, fullPage: true });
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await b.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
