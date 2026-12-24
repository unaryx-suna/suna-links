// Every way back is a plain 'Back' button, never '‹ Somewhere' text, and the claim card's links are buttons (Brian: anything tappable is a button; Dex 24 Dec 07:42).
import assert from 'node:assert/strict';
import { readFileSync as rd } from 'node:fs';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('back-buttons');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel', q = '&p010=1') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const H = rd(new URL('./public/field.html', import.meta.url), 'utf8');
  await t('no ‹ before a word anywhere, and no old back styles', () => { assert.doesNotMatch(H, />\s*‹ [A-Za-z']/); assert.doesNotMatch(H, /'‹ /); assert.doesNotMatch(H, /(>|')\+ ?[A-Za-z]+[^']{0,40}<\/(button|label)>|textContent = '\+/, 'no plus signs on buttons'); assert.doesNotMatch(H, /class="[^"]*\b(sm|tp|xp|od|sn)-back\b/); });
  const wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const btn = async (p, sel) => { const l = p.locator(sel).first(); await l.waitFor({ state: 'visible', timeout: 5000 }); const r = await l.evaluate((e) => { const b = e.getBoundingClientRect(), s = getComputedStyle(e); return { h: b.height, line: s.borderTopWidth, u: s.textDecorationLine, w: b.width }; }); assert.ok(r.h >= 44, sel + ' ' + r.h); assert.equal(r.line, '1px', sel); assert.equal(r.u, 'none', sel); assert.ok(r.w < 260, sel + ' is as wide as its words ' + r.w); return l; };
  const C = [{ id: 'c1', status: 'waiting', created_at: new Date().toISOString(), name: 'Mei Tan', role: 'organiser', email: 'm**@example.com', email_full: 'mei@example.com', proof: 'https://www.example.com/our-team/mei', message: 'We run it every week', domain_match: true, event: { name: 'Kopi and kaya morning market', start_time: new Date(Date.now() + 864e5).toISOString(), city: 'Kuala Lumpur' } }];
  for (const [theme, w] of [['light', 1440], ['light', 390], ['dark', 1440], ['dark', 390]]) await t(theme + ' ' + w + ': Back on each page, and the claim card', async () => {
    const tag = theme + '-' + w, { ctx, p } = await panel(theme, w); const wideOk = async (n) => assert.equal(await wide(p), true, n + ' no sideways scroll');
    await p.evaluate(() => switchTab('claims')); await p.waitForTimeout(900); await p.evaluate((c) => { clRows = c; renderClaims(); $('cl-approved').innerHTML = clApprovedRow({ id: 'c9', created_at: c[0].created_at, email_full: 'aina@example.com', resend: true, event: { name: 'Batik class' } }); }, C); await p.waitForTimeout(200);
    const say = (await p.innerText('.cl-card')).replace(/\s+/g, ' '); assert.match(say, /Email mei@example\.com \(confirmed\) Reply Proof example\.com\/our-team\/mei Open the proof Message/);
    assert.match(await (await btn(p, '.cl-card a[href^="mailto:"]')).getAttribute('href'), /^mailto:mei@example\.com\?subject=Your%20claim/); assert.equal(await (await btn(p, '.cl-card a[target="_blank"]')).getAttribute('href'), C[0].proof); await btn(p, '#cl-approved [data-cl="resend"]'); await wideOk('claims'); await shot(p, 'claim-card-' + tag, 1);
    await p.evaluate(() => switchTab('evenues')); await p.waitForTimeout(900); await p.locator('.hm-r [data-se-v="open"]').last().click(); await p.waitForTimeout(800); const v = p.locator('#er-main .pl-bar button', { hasText: /^Back$/ }); assert.equal(await p.locator('button:visible', { hasText: /^Back$/ }).count(), 1, 'one Back'); assert.equal(await v.evaluate((e) => getComputedStyle(e).borderTopWidth), '1px'); await wideOk('venue'); await shot(p, 'venue-' + tag); await v.click(); await p.waitForTimeout(500); assert.equal(await p.locator('#se-times').count(), 0, 'Back leaves the venue'); assert.equal(await p.locator('button:visible', { hasText: /^Back$/ }).count(), 1, 'the venue list has its own Back');
    await p.evaluate(() => switchTab('suna')); await p.waitForTimeout(900); await p.locator('[data-sn-row]').first().click(); await p.waitForTimeout(600); const s = await btn(p, '[data-sn-back]'); await wideOk('suna event'); await shot(p, 'suna-event-' + tag); await s.click(); await p.waitForTimeout(400); assert.equal(await p.locator('[data-sn-back]').count(), 0);
    for (const [k, n] of [['pmenu', 'Menus and claims'], ['finish', 'Places missing details'], ['credits', 'Photos missing a credit'], ['newp', 'Places people add']]) { await p.evaluate((k) => switchTab(k), k); await p.waitForTimeout(700); assert.equal(await p.innerText('#pn-sec h2'), n, 'a page opened from More says what it is'); await btn(p, '#pn-spots'); const [a, b] = await p.evaluate(() => ['#pn-spots', '#pn-sec h2'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2; })); assert.ok(Math.abs(a - b) < 2, 'Back and the heading line up'); }
    await p.evaluate(() => switchTab('pmenu')); await p.waitForTimeout(700); const x = await p.$$eval('.pl-kinds .pn-tab', (e) => e.map((b) => b.getBoundingClientRect()).map((r) => [r.left, r.right])); for (let i = 1; i < x.length; i++) assert.ok(x[i][0] - x[i - 1][1] >= 16, 'the filters stand apart'); await wideOk('menus'); await shot(p, 'menus-' + tag);
    await ctx.close();
  });
  for (const theme of ['light', 'dark']) await t(theme + ' 390 staff: Me > Hours', async () => {
    const { ctx, p } = await panel(theme, 390, '/field', '&as=staff'); await p.locator('#sm-tabs button[data-sm="me"]').click(); await p.waitForTimeout(700); await p.locator('#sm-hours-open').click(); await p.waitForTimeout(600); const b = await btn(p, '#smh-back'); await shot(p, 'staff-hours-' + theme + '-390'); await b.click(); await p.waitForTimeout(400); assert.equal(await p.isVisible('#smh-back'), false);
    for (const id of ['sa-back', 'st-back', 'sl-back', 'sx-back1', 'sx-back2']) assert.equal(await p.locator('#' + id).textContent(), 'Back'); await ctx.close();
  });
  assert.deepEqual(errs, []); await browser.close(); srv.close();
}
console.log(bad ? '\n✗ ' + bad + ' failed' : '\nall passed'); process.exit(bad ? 1 : 0);
