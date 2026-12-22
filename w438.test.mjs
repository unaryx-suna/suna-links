// W-438 (Brian approved 16 Dec 09:00; claude/design/staff-leaderboard-1612/staff-leaderboard.png): Team > Leaderboard, the row side panel,
// the empty state and the staff Me card, on staff_leaderboard(p_all) / staff_leaderboard_me().
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w438');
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
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(base); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__c = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__c.push([n, a]); return r(n, a); }; });
  const calls = (n) => p.evaluate((x) => window.__c.filter((c) => c[0] === x).map((c) => c[1]), n);
  const go = async (k) => { await p.evaluate((x) => switchTab(x), k); await p.waitForTimeout(800); };

  await t('sidebar: Leaderboard under Team, after Shifts', async () => {
    await go('lboard'); assert.match(await p.locator('#pn-tabs').innerText(), /People\s*Shifts(\s*\d+)?\s*Expenses(\s*\d+)?\s*Leaderboard/);   // W-439a: Team's tabs
  });
  await t('This week: tiles, ranked table (QR / Link labels, Under 5, No opens yet, never a 0), the note, Copy all links', async () => {
    const m = await p.locator('#lb-main').innerText();
    assert.match(m, /Leaderboard\s*Copy all links\s*This week\s*All time\s*\w{3} \d{1,2} \w{3} to \w{3} \d{1,2} \w{3}/);
    assert.match(m, /19\s*Sign-ups\s*99\s*Link opens\s*6\s*Android installs\s*6\s*iPhone installs, last week/);
    assert.match(m, /1\s*M\s*Mei\s*14\s*62\s*QR 41\s*Link 21\s*5\s*6/); assert.match(m, /2\s*A\s*Aina\s*5\s*37\s*QR 12\s*Link 25\s*1\s*Under 5/);
    assert.match(m, /N\s*Nadia\s*No opens yet/); assert.doesNotMatch(m, /Nadia Rahman/, 'OD W438-4'); assert.doesNotMatch(m, /\b0\b/, 'never a 0');
    assert.match(m, /Printed cards\s*18 taps this week\s*The 10 NFC cards count for the whole team\./); assert.deepEqual((await calls('team_card_taps_summary'))[0], { p_all: false });
    assert.match(m, /Ranked by sign-ups\. Sign-ups and Android installs are this week’s totals\. iPhone installs come from Apple once a week \(\d{1,2} \w{3} to \d{1,2} \w{3}\) and show from 5 installs\./);
    assert.deepEqual((await calls('staff_leaderboard'))[0], { p_all: false });
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leaderboard-week-1440.png` });
    await p.locator('[data-lb-p="true"]').click(); await p.waitForTimeout(400); assert.deepEqual((await calls('staff_leaderboard')).pop(), { p_all: true });
    assert.match(await p.locator('#lb-main').innerText(), /iPhone installs\n/); await p.locator('[data-lb-p="false"]').click(); await p.waitForTimeout(400);
  });
  await t('a row tapped: side panel with the QR + link, Copy link / Download QR, opens by day (today light green), the week', async () => {
    await p.locator('[data-lb-row]').first().click(); await p.waitForTimeout(300);
    const sd = await p.locator('#lb-side').innerText();
    assert.match(sd, /Mei\s*Close[\s\S]*1st this week[\s\S]*unaryx\.com\/get\?ct=staff-mei\s*Copy link\s*Download QR[\s\S]*Opens by day[\s\S]*Mon[\s\S]*Sun[\s\S]*This week\s*Sign-ups\s*14\s*Opens from the QR\s*41\s*Opens from the link\s*21\s*Android installs\s*5\s*iPhone installs, last week\s*6/);
    assert.match(await p.locator('#lb-side img').getAttribute('src'), /api\/qr\?get=staff-mei$/);
    const kv = await p.evaluate(() => [...document.querySelectorAll('#lb-side .lb-kv > *')].map((e) => Math.round(e.getBoundingClientRect().height))); assert.ok(kv.every((h) => h < 50), 'OD W438-2 one line: ' + kv);
    const bg = await p.locator('.lb-who .sa-av').first().evaluate((e) => getComputedStyle(e).backgroundColor); assert.match(bg, /rgb\(236, 236, 234\)|rgba\(255, 255, 255, 0\.12\)/, 'OD W438-3 (grey, light Panel)');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leaderboard-row-1440.png` });
    await p.locator('#lb-side [data-er-x]').click(); await p.waitForTimeout(200); assert.equal(await p.locator('#lb-side').isVisible(), false);
  });
  await t('nobody has opened a link yet: No opens yet + each person’s link with Copy', async () => {
    await p.evaluate(() => { const r = db.rpc.bind(db); db.rpc = (n, a) => n === 'staff_leaderboard' ? Promise.resolve({ data: [{ staff_id: 'a', name: 'Mei', link_ct: 'staff-mei', opens: 0, week_start: '2026-12-14' }, { staff_id: 'b', name: 'Jun Wei', link_ct: 'staff-junwei', opens: 0, week_start: '2026-12-14' }], error: null }) : r(n, a); });
    await go('lboard'); await p.waitForTimeout(300);
    assert.match(await p.locator('#lb-main').innerText(), /No opens yet\s*Each person shares their own link or QR\. Opens show here within a minute\.\s*Mei\s*unaryx\.com\/get\?ct=staff-mei\s*Copy\s*Jun\s*unaryx\.com\/get\?ct=staff-junwei\s*Copy/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leaderboard-empty-1440.png` });
    await p.reload(); await p.waitForTimeout(1200);
  });
  await t('390: the table fits, no sideways scroll', async () => {
    await p.setViewportSize({ width: 390, height: 844 }); await go('lboard');
    assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
    assert.doesNotMatch(await p.locator('#lb-main').innerText(), /By source No opens yet/, 'OD W438-1');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leaderboard-390.png`, fullPage: true });
    await p.setViewportSize({ width: 1440, height: 900 });
  });
  await t('staff Me card: Your link this week, 2nd, numbers, 5 more to pass Mei, Show my QR + Copy my link (light and dark); no table for staff', async () => {
    for (const scheme of ['light', 'dark']) {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme }); const s = await c.newPage();
      await s.goto(base + '&as=staff'); await s.waitForTimeout(1500); await s.evaluate(() => { smTab = 'me'; smRender(); }); await s.waitForTimeout(700);
      assert.match(await s.locator('#lb-me').innerText(), /Your link this week\s*2nd\s*9\s*Sign-ups\s*48\s*Opens\s*3\s*Android installs\s*5 more to pass Mei\.\s*Show my QR\s*Copy my link/);
      assert.equal(await s.locator('#sm-mylink').isVisible(), true, 'W-419 QR card stays under it');
      if (SHOTS) await s.screenshot({ path: `${SHOTS}/staff-me-card-${scheme}-390.png` });
      await s.locator('#lb-me-qr').click(); await s.waitForTimeout(300); assert.equal(await s.locator('#sm-mylink').isVisible(), true);
      assert.equal(await s.locator('#menu-lboard').isVisible(), false); await c.close();
    }
  });
  await t('no page errors', async () => { assert.deepEqual(errs, []); });
  await ctx.close(); await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w438 checks pass\n');
process.exit(bad ? 1 : 0);
