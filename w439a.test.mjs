// W-439a (Brian approved 16 Dec 10:45; claude/design/panel-pages-1612/panel-pages.png): the admin Panel at /panel, 8 pages with tabs,
// every tab its own address, one heading per page, the phone Menu sheet; staff keep /field.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w439a');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, base = root + '/panel?fixture=1';
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(base); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__c = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__c.push([n, a]); return r(n, a); }; });
  const calls = (n) => p.evaluate((x) => window.__c.filter((c) => c[0] === x).map((c) => c[1]), n);
  const go = async (k) => { await p.evaluate((x) => switchTab(x), k); await p.waitForTimeout(800); };

  const path = () => p.evaluate(() => location.pathname);
  const visH1 = () => p.evaluate(() => [...document.querySelectorAll('h1')].filter((h) => { const r = h.getBoundingClientRect(); return r.width > 2 && r.height > 2 && h.getAttribute('aria-level') !== '2' && !h.closest('[hidden]'); }).map((h) => h.textContent.trim()));
  await t('Home at /panel: one heading, tabs Waiting on you (purple count), Inbox, Feedback; the sidebar is 10 items (W-444 Business second, W-476 Campaigns), no group headings', async () => {
    assert.equal(await path(), '/panel');
    assert.equal(await p.locator('#pn-h1').innerText(), 'Home');
    assert.match(await p.locator('#pn-tabs').innerText(), /^Waiting on you\s*10\s*Inbox(\s*\d+)?\s*Feedback(\s*\d+)?$/);
    const side = await p.locator('#dk-side').innerText();
    assert.match(side, /^Suna Panel\s*Home\s*10\s*Business\s*Leads(\s*\d+)?\s*Places(\s*\d+)?\s*Events(\s*\d+)?\s*Money(\s*\d+)?\s*Scan and Earn(\s*\d+)?\s*Campaigns\s*Explore Malaysia(\s*\d+)?\s*Team(\s*\d+)?\s*Dark\s*Light\s*Account and build$/);
    assert.equal(await p.locator('#dk-side h4').count(), 0, 'no group headings');
    assert.deepEqual(await visH1(), ['Home'], 'one h1 on screen');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/home-1440.png` });
  });
  await t('every tab has its own address: Earn RM1 > Venues is /panel/earn/venues; reload keeps it; Back goes to the overview', async () => {
    await p.locator('[data-pn-page="earn"]').click(); await p.waitForTimeout(700);
    assert.equal(await path(), '/panel/earn'); assert.match(await p.locator('#pn-tabs').innerText(), /Overview\s*Campaigns\s*Venues\s*Members\s*3\s*Cash outs\s*2\s*Settings/);
    await p.locator('[data-pn="evenues"]').click(); await p.waitForTimeout(700);
    assert.equal(await path(), '/panel/earn/venues'); assert.equal(await p.locator('#pn-tabs .on').innerText(), 'Venues');
    assert.deepEqual(await visH1(), ['Scan and Earn']);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/earn-venues-1440.png` });
    await p.reload(); await p.waitForTimeout(1500);
    assert.equal(await path(), '/panel/earn/venues'); assert.equal(await p.locator('#pn-tabs .on').innerText(), 'Venues'); assert.equal(await p.locator('#pane-earn').isVisible(), true);
    await p.goBack(); await p.waitForTimeout(700);
    assert.equal(await path(), '/panel/earn'); assert.equal(await p.locator('#pn-tabs .on').innerText(), 'Overview');
  });
  await t('a link opens the same view: /panel/team/leaderboard opens the Leaderboard alone; /panel/team/links is its own tab (W-446 OD-web-PF-10)', async () => {
    await p.goto(root + '/panel/team/leaderboard?fixture=1'); await p.waitForTimeout(1500);
    assert.equal(await p.locator('#pn-h1').innerText(), 'Team'); assert.equal(await p.locator('#pn-tabs .on').innerText(), 'Leaderboard');
    assert.equal(await p.locator('#pane-lboard').isVisible(), true); assert.equal(await p.locator('#pane-links').isVisible(), false);
    assert.match(await p.locator('#pn-tabs').innerText(), /Leaderboard\s*Links/);
    await p.goto(root + '/panel/team/links?fixture=1'); await p.waitForTimeout(1500);
    assert.equal(await p.locator('#pn-tabs .on').innerText(), 'Links'); assert.equal(await p.locator('#pane-links').isVisible(), true);
    await p.goto(root + '/panel/team/leaderboard?fixture=1'); await p.waitForTimeout(1500);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/team-leaderboard-1440.png` });
  });
  await t('each page: one heading on screen and the right tab; addresses for every page', async () => {
    for (const [page, h, first] of [['places', 'Places', '/panel/places'], ['events', 'Events', '/panel/events'], ['money', 'Money', '/panel/money'], ['explore', 'Explore Malaysia', '/panel/explore'], ['team', 'Team', '/panel/team'], ['home', 'Home', '/panel']]) {
      await p.locator(`[data-pn-page="${page}"]`).click(); await p.waitForTimeout(700);
      assert.equal(await path(), first, page); assert.deepEqual(await visH1(), [h], page);
    }
  });
  await t('phone: Menu opens a sheet with the 10 items; the page title in the bar; tabs scroll sideways; no sideways page scroll', async () => {
    await p.setViewportSize({ width: 390, height: 844 }); await p.goto(root + '/panel/earn/venues?fixture=1'); await p.waitForTimeout(1500);
    assert.equal(await p.locator('#pn-title').innerText(), 'Scan and Earn');
    assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/earn-venues-390.png` });
    await p.locator('#btn-menu').click(); await p.waitForTimeout(300);
    assert.match(await p.locator('#pn-sheet').innerText(), /Suna Panel\s*Home\s*10\s*Business\s*Leads(\s*\d+)?\s*Places[\s\S]*Team(\s*\d+)?\s*Dark\s*Light\s*Account and build/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/menu-390.png` });
    await p.locator('#pn-sheet .pn-row', { hasText: 'Team' }).click(); await p.waitForTimeout(600);
    assert.equal(await path(), '/panel/team'); assert.equal(await p.locator('#pn-sheet').isVisible(), false);
    await p.setViewportSize({ width: 1440, height: 900 });
  });
  await t('staff on /panel go to /field (their own app)', async () => {
    const s = await ctx.newPage(); await s.goto(root + '/panel/earn?fixture=1&as=staff'); await s.waitForTimeout(1500);
    assert.equal(await s.evaluate(() => location.pathname), '/field'); assert.equal(await s.locator('#staff-app').isVisible(), true); await s.close();
  });
  await t('no page errors', async () => { assert.deepEqual(errs, []); });
  await ctx.close(); await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w439a checks pass\n');
process.exit(bad ? 1 : 0);
