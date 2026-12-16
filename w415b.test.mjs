// W-415 (2) Who's leading + the staff Panel's light theme (staff-leaderboard.png, Brian 13 Dec 10:47 and 11:13).
// Logic between the LB markers with no browser; then fixture mode as staff (light and dark) and as an admin. `node w415b.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* LB-LOGIC-START */', '/* LB-LOGIC-END */') + '\nreturn { lbRank, lbNum };')();
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w415b');
await t('ranking: by the chosen period; a tie to the earlier first scan; no scans ever go last; no zero shown', () => {
  const rows = [{ name: 'Farah', week: 0, all: 0 }, { name: 'Hafiz', week: 35, all: 96, first: '2026-12-14T03:00:00Z' }, { name: 'Aina', week: 35, all: 118, first: '2026-12-14T02:00:00Z' }, { name: 'Priya', week: 0, all: 6 }];
  const w = L.lbRank(rows, 'week');
  assert.deepEqual(w.map((r) => r.name), ['Aina', 'Hafiz', 'Priya', 'Farah']);
  assert.ok(w[0].leading && !w[1].leading); assert.ok(w[3].none && !w[2].none);
  assert.deepEqual(L.lbRank(rows, 'all').map((r) => r.name), ['Aina', 'Hafiz', 'Priya', 'Farah']);
  assert.equal(L.lbNum(0), ''); assert.equal(L.lbNum(7), '7');
  assert.ok(!L.lbRank([{ name: 'A', week: 0, all: 0 }], 'week')[0].leading, 'nobody leads with no scans');
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH, '/Users/brianwong/.npm/_npx/e41f203b7505f1fb/node_modules']) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch();
  const open = async (q, w, scheme) => { const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, colorScheme: scheme }); await ctx.route('https://unaryx.com/api/qr*', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' })); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1' + q); await p.waitForTimeout(1000); return { ctx, p, errs }; };
  const bg = (p) => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await t('staff, light device: the Panel is light; Me has Who\'s leading with own link, QR on tap, the board with Leading and You, no sign-ups', async () => {
    const { ctx, p, errs } = await open('&as=staff', 390, 'light');
    assert.equal(await bg(p), 'rgb(245, 245, 243)');
    await p.evaluate(() => { smTab = 'leading'; smRender(); }); await p.waitForTimeout(700);   // W-416: Who's leading opens from Me
    assert.ok(await p.locator('#lb-staff').isVisible());
    assert.match(await p.locator('#lb-url').textContent(), /unaryx\.com\/get\?ct=staff-/);
    assert.ok(!(await p.locator('#lb-qr').isVisible())); await p.locator('#lb-showqr').click(); assert.ok(await p.locator('#lb-qr').isVisible());
    const board = await p.locator('#lb-s-rows').textContent();
    assert.match(board, /1Aina\s*Leading\s*42/); assert.match(board, /Mei Ling\s*You\s*28/); assert.match(board, /Farah\s*No scans yet/);
    assert.ok(!/sign-up|install/i.test(board));
    await p.locator('#lb-s-chips [data-p="all"]').click(); assert.match(await p.locator('#lb-s-rows').textContent(), /Aina\s*Leading\s*118/);
    assert.ok(!(await p.locator('#sm-link').isVisible()), 'the old link card is replaced');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('staff, dark device: stays dark', async () => { const { ctx, p } = await open('&as=staff', 390, 'dark'); assert.notEqual(await bg(p), 'rgb(245, 245, 243)'); await ctx.close(); });
  await t('admin, light device: stays dark; Links has the weekly installs table', async () => {
    const { ctx, p, errs } = await open('', 1440, 'light');
    assert.notEqual(await bg(p), 'rgb(245, 245, 243)', 'W-445 (Brian 16:4x): the admin Panel is dark by default, even on a light device');
    assert.equal(await p.locator('.dk-side .pn-theme button[data-theme="dark"]').getAttribute('aria-pressed'), 'true');
    await p.locator('.dk-side .pn-theme button[data-theme="light"]').click(); await p.waitForTimeout(200);
    assert.equal(await bg(p), 'rgb(245, 245, 243)', 'Light is a choice'); assert.equal(await p.locator('.dk-side .pn-theme button[data-theme="light"]').getAttribute('aria-pressed'), 'true');
    await p.reload(); await p.waitForTimeout(1500); assert.equal(await bg(p), 'rgb(245, 245, 243)', 'remembered on this device');
    await p.locator('.dk-side .pn-theme button[data-theme="dark"]').click(); await p.waitForTimeout(200); assert.notEqual(await bg(p), 'rgb(245, 245, 243)', 'and back to Dark');
    // W-446 (OD-web-PF-10): Links is the weekly installs table now; the board is Team > Leaderboard (w438).
    await p.evaluate(() => switchTab('links')); await p.waitForTimeout(800);
    assert.match(await p.locator('#pane-links').innerText(), /Type in last week’s installs[\s\S]*Link\s*Token\s*iPhone installs\s*Android installs[\s\S]*Save the week/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w415b checks pass\n');
process.exit(bad ? 1 : 0);
