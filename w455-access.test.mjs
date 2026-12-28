// W-455 (Dex 18:2x, Brian's shot): Team > a person > 'What <name> can see' in Light. The labels were white on the light canvas and the off
// switches kept the dark track. Every tab of the person sheet (Hours, Details, Documents) is checked for 4.5:1 text in both themes, and the
// switch tracks follow the theme. Panel fixture on localhost (PLAYWRIGHT_PATH). SHOTS=<dir>: light and dark, 390 and 1440.
// `node w455-access.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w455-access');

await t('markup: the access rows take the theme text; Light has its own off track and knob', () => {
  assert.match(html, /\.tm-acc, \.tm-person \{ color: var\(--text\); \}/);
  assert.match(html, /> \.tog \{ background: #D3D2CD; \}/);
  assert.match(html, /html\.pnl \[aria-pressed="true"\] > \.tog \{ background: #5A44C8; \}/);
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
  // Every visible text in the open sheet under 4.5:1 against the first opaque background behind it.
  const low = () => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll('#team-person-sheet *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      if (e.closest('[aria-disabled="true"]')) continue;   // the always-on row is dimmed on purpose (disabled)
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  for (const theme of ['light', 'dark']) for (const w of [1440, 390]) {
    await t(`${theme} ${w}: every tab of a person 4.5:1; 'What <name> can see' labels readable; switch tracks follow the theme`, async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
      await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') });
      await p.goto(base); await p.waitForTimeout(900);
      await p.evaluate(() => switchTab('team')); await p.waitForTimeout(400); await p.evaluate(() => tmOpenPerson(tmStaff[0].id)); await p.waitForTimeout(900);
      assert.equal(await p.evaluate(() => document.documentElement.classList.contains('pnl')), theme === 'light');
      for (const tab of ['hours', 'docs', 'details']) { await p.evaluate((x) => tpTabShow(x), tab); await p.waitForTimeout(300); assert.deepEqual(await p.evaluate(low), [], tab + ': text under 4.5:1'); }
      const rows = await p.$$eval('#tp-access .tm-acc', (r) => r.map((x) => [x.querySelector('span').textContent, getComputedStyle(x).color, x.getAttribute('aria-pressed'), getComputedStyle(x.querySelector('.tog')).backgroundColor, x.getAttribute('aria-disabled')]));
      assert.deepEqual(rows.map((r) => r[0]), ['Tasks, shifts and hours', 'Events happening', 'Leads they send', 'Finish these (places)', 'Event photos', 'Claims and organisers', 'Orders and payments', 'QR stickers']);
      for (const r of rows) assert.equal(r[1], theme === 'light' ? 'rgb(20, 15, 46)' : 'rgb(255, 255, 255)', r[0] + ' label colour');
      const off = rows.filter((r) => r[2] === 'false'); assert.ok(off.length, 'the fixture has an off switch');
      for (const r of off) assert.equal(r[3], theme === 'light' ? 'rgb(211, 210, 205)' : 'rgb(47, 50, 49)', r[0] + ' off track');
      assert.equal(rows[0][4], 'true', 'the always-on row stays disabled'); assert.equal(await p.$eval('#tp-access .tm-acc[aria-disabled="true"]', (e) => getComputedStyle(e).opacity), '0.7');
      if (SHOTS) { await p.evaluate(() => document.getElementById('tp-can').scrollIntoView({ block: 'center' })); await p.screenshot({ path: `${SHOTS}/${theme}-${w}-can-see.png` }); }
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
