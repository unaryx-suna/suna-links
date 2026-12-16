// W-445 (2)-(4) (Brian 16 Dec 16:4x: 'the words don't contrast … the fonts are too small'): the admin Panel's type floor
// (nothing under 14 px; body, table cells, side-panel values 16 px) and contrast (4.5:1, 3:1 for large text) in BOTH themes.
// The browser part walks every visible text on Home, Leads, Money, Team, Shifts, Events and Organisers at 1440 and 390 and FAILS
// the build on any miss (w445-probe.mjs). SHOTS=<dir> saves Home, Leads, Money, Team, Events at 1440 + 390, dark and light.
// `node w445.test.mjs` (Playwright: PLAYWRIGHT_PATH).
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { probe, PAGES } from './w445-probe.mjs';
const require = createRequire(import.meta.url);
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 14).join('\n       ')); } };
console.log('w445');

await t('the generated floor is current (scripts/w445-type-floor.py --check) and scoped to the admin Panel (html.pna), never the staff app', () => {
  execFileSync('python3', [new URL('./scripts/w445-type-floor.py', import.meta.url).pathname, '--check']);
  const block = html.slice(html.indexOf('/* W445-FLOOR-START'), html.indexOf('/* W445-FLOOR-END */'));
  assert.ok(block.length > 1000);
  assert.doesNotMatch(block, /#staff-app|html\.staff|\.sm-/, 'the staff app keeps its sizes');
  assert.match(block, /:where\(html\.pna\) :is\(/, 'each override at its own selector\'s specificity');
  assert.match(html, /document\.documentElement\.classList\.toggle\('pna', pnOn\(\)\)/);
});
await t('dark secondary text is #B4B6C0 (WEB-STANDARD: not dimmer); body, table cells and side-panel values 16 px', () => {
  assert.match(html, /html\.pna:not\(\.pnl\) \{ --muted: #B4B6C0; --dim: #B4B6C0; \}/);
  assert.match(html, /:where\(html\.pna\) :is\(\.er-tbl td, \.dk-tbl td, \.wt-plan dd, [^)]*\) \{ font-size: 16px; line-height: 1\.45; \}/);
});

let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const srv = createServer((req, res) => { let q = new URL(req.url, 'http://x').pathname; if (q === '/field') q = '/field.html'; const f = new URL('./public' + q, import.meta.url);
    if (!existsSync(f) || q.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': q.endsWith('.js') ? 'text/javascript' : 'text/html' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch();
  const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) {
    await t(`${theme} ${w}: every visible text on ${Object.keys(PAGES).join(', ')} is at least 14 px and at least 4.5:1 (3:1 large)`, async () => {
      const miss = [];
      for (const pg of Object.keys(PAGES)) {
        const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme });
        await ctx.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
        const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
        await p.clock.install({ time: new Date('2026-12-10T12:00:00+08:00') });
        await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1'); await p.waitForTimeout(900);
        await p.evaluate((x) => switchTab(x), PAGES[pg]); await p.waitForTimeout(800);
        assert.equal(await p.evaluate(() => document.documentElement.classList.contains('pna')), true, 'the admin scope is on');
        assert.equal(await p.evaluate(() => document.documentElement.classList.contains('pnl')), theme === 'light');
        for (const r of await probe(p)) {
          if (r.size < 14) miss.push(`${pg}: ${r.size}px ${JSON.stringify(r.text)} (${r.path})`);
          if (r.cr < r.need) miss.push(`${pg}: ${r.cr}:1 < ${r.need} ${JSON.stringify(r.text)} (${r.path})`);
        }
        if (SHOTS && ['home', 'leads', 'money', 'team', 'events'].includes(pg)) await p.screenshot({ path: `${SHOTS}/${w}-${theme}-${pg}.png`, fullPage: w < 600 });
        assert.deepEqual(errs, []); await ctx.close();
      }
      assert.deepEqual(miss, []);
    });
  }
  await b.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
