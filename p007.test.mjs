// P-007 (Brian approved 23 Dec 13:53; claude/design/panel-added-places-2312): Places > Waiting on you, a place's own page, why it isn't
// approved (five fixed reasons), Same place, and Not approved. Server: iOS I-843 (panel_new_place_detail, landmark_review).
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p007');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const L = new Function(html.split('/* P007-LOGIC-START */')[1].split('/* P007-LOGIC-END */')[0] + '; return { NP_REASONS, NP_PATH, npKind, npFar, npLike, npSend };')();
await t('the five reasons are the server’s words; Already on Suna needs its match; the kind falls back to their own words', () => {
  assert.deepEqual(L.NP_REASONS, ['Already on Suna', "Can't find it", 'Not a place to visit', 'Closed for good', "Photo isn't the place"]);
  assert.equal(L.npSend('a', 'Already on Suna', null), null); assert.equal(L.npSend('a', 'Because', 'b'), null); assert.equal(L.npSend('a', null, null), null);
  assert.deepEqual(L.npSend('a', 'Already on Suna', 'b'), { p_id: 'a', p_approve: false, p_reason: 'Already on Suna', p_existing: 'b' }); assert.equal(L.npSend('a', 'Closed for good', 'b').p_existing, null, 'a match goes with no other reason');
  assert.equal(L.npKind('other', 'Boardwalk'), 'Boardwalk'); assert.equal(L.npKind('tea_house', ''), 'Tea house'); assert.equal(L.npLike({ nearby: [{ name: 'x', similarity: 0.3, metres: 5 }, { name: 'y', similarity: 0.6, metres: 90 }] }).name, 'y'); assert.equal(L.npLike({ nearby: [] }), null);
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1600); return { ctx, p }; };
  const shot = async (p, n) => { if (SHOTS) { await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png' }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);

  const id = '6111', calls = (p) => p.evaluate(() => window.__np || []), LIST = '/panel/places/waiting';
  await t('Places people add opens from More, with its two tabs; old addresses open', async () => {
    const { ctx, p } = await panel('dark', 1440, '/panel/places');
    await p.waitForTimeout(500); assert.match(await p.innerText('[data-pn-page="places"]'), /Places\s*5$/); await p.locator('[data-pz-tab="newp"]').click(); await p.waitForTimeout(700); assert.equal(await at(p), LIST); assert.deepEqual(await p.$$eval('#pn-tabs .pn-tab', (e) => e.map((x) => x.firstChild.textContent)), ['Waiting on you', 'Not approved']); assert.match(await p.innerText('#pn-sec'), /^Back\s*Places people add$/); await shot(p, 'waiting-tabs-dark-1440');
    await p.locator('#pn-tabs [data-pn="notp"]').click(); await p.waitForTimeout(700); assert.equal(await at(p), '/panel/places/not-approved'); const n = await p.innerText('#np-main'); assert.match(n, /Kopi Corner[\s\S]*Already on Suna: Central Market/); assert.match(n, /My own balcony[\s\S]*Not a place to visit/); await shot(p, 'not-approved-dark-1440'); await ctx.close();
    const x = await panel('dark', 1440, '/panel/places/menus'); assert.equal(await at(x.p), '/panel/places/menus'); assert.equal(await x.p.locator('#pane-pmenu').isVisible(), true); await x.ctx.close();
  });
  await t('before I-843 is live: Places is as it was, and the new addresses fall back', async () => {
    const { ctx, p } = await panel('dark', 1440, LIST, '&nonewp=1'); assert.equal(await at(p), '/panel/places'); assert.equal(await p.locator('[data-pn="newp"], [data-pz-tab="newp"]').count(), 0); assert.equal(await p.locator('#pane-spots').isVisible(), true); await ctx.close();
  });
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(theme + ' ' + w + ': the list, a place’s own page, why it isn’t approved', async () => {
    const { ctx, p } = await panel(theme, w, LIST), tag = theme + '-' + w, s = await p.innerText('#np-main'); assert.equal(await p.locator('[data-np-open]').count(), 3); assert.doesNotMatch(s, /\[QA\]/); assert.match(s, /Looks like Kasturi Walk/); assert.match(s, /Boardwalk/); assert.ok(await wide(p)); await shot(p, 'list-' + tag);
    await p.locator('[data-np-open]').first().click(); await p.waitForTimeout(900); assert.match(await at(p), /^\/panel\/places\/waiting\/[0-9a-f-]{36}$/); assert.equal(await p.locator('#pn-head').isVisible(), false); const d = await p.innerText('#np-main'); assert.match(d, /Lorong Kopi Stall\s*Waiting on you/); assert.match(d, /Jalan Hang Kasturi/); assert.match(d, /Kasturi Walk[\s\S]*40 m[\s\S]*Central Market[\s\S]*120 m/); assert.ok(await wide(p)); await shot(p, 'place-' + tag);
    await p.locator('[data-np="no"]').click(); assert.equal(await p.locator('[data-np-why]').count(), 5); assert.equal(await p.locator('[data-np="tell"]').isDisabled(), true, 'a reason first'); await p.locator('[data-np-why="0"]').click(); assert.equal(await p.locator('[data-np="tell"]').isDisabled(), true, 'and which place'); await p.locator('[data-np-match]').first().click(); assert.equal(await p.innerText('[data-np="tell"]'), 'Tell aina'); assert.ok(await wide(p)); await p.locator('#np-why').scrollIntoViewIfNeeded(); await shot(p, 'why-' + tag);
    const small = await p.$$eval('#np-main *', (e) => e.filter((x) => x.offsetParent && [...x.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && parseFloat(getComputedStyle(x).fontSize) < 14).map((x) => x.className)); assert.deepEqual(small, []); assert.deepEqual(await calls(p), [], 'nothing sent yet'); await ctx.close();
  });
  await t('Same place, a reason, Approve: the right call, then the list with a note and a smaller count; a failure keeps the page', async () => {
    const { ctx, p } = await panel('dark', 1440, LIST, '&pznp=1'); await p.locator('[data-np-open]').first().click(); await p.waitForTimeout(500); await p.locator('[data-np-same]').nth(1).click(); assert.equal(await p.locator('[data-np-match][aria-pressed="true"]').innerText(), 'Central Market\n120 m');
    await p.evaluate(() => { window.__npFail = true; }); await p.locator('[data-np="tell"]').click(); await p.waitForTimeout(400); assert.match(await p.innerText('#np-main'), /Didn’t save\. Try again\./); await p.evaluate(() => { window.__npFail = false; window.__np = []; });
    await p.locator('[data-np="tell"]').click(); await p.waitForTimeout(700); let c = await calls(p); assert.equal(c.length, 1); assert.equal(c[0].p_approve, false); assert.equal(c[0].p_reason, 'Already on Suna'); assert.match(c[0].p_existing, /6102$/); assert.equal(await at(p), LIST); assert.match(await p.innerText('#np-main'), /Lorong Kopi Stall wasn’t added\. We told aina\./); assert.match(await p.innerText('[data-pn-page="places"]'), /Places\s*4$/);
    await p.locator('[data-np-open]').first().click(); await p.waitForTimeout(400); await p.locator('[data-np="no"]').click(); assert.equal(await p.locator('[data-np-why="0"]').isDisabled(), true, 'nothing similar nearby'); await p.locator('[data-np-why="4"]').click(); await p.locator('[data-np="tell"]').click(); await p.waitForTimeout(700); c = await calls(p); assert.equal(c[1].p_reason, "Photo isn't the place"); assert.equal(c[1].p_existing, null);
    await p.locator('[data-np-open]').first().click(); await p.waitForTimeout(400); await p.locator('[data-np="yes"]').dblclick(); await p.waitForTimeout(700); c = await calls(p); assert.equal(c.length, 3, 'a double click sends once'); assert.equal(c[2].p_approve, true); assert.equal(c[2].p_reason, null); assert.match(await p.innerText('#np-main'), /Rumah Batik Studio is on Suna\. We told nadia\.[\s\S]*Nothing waiting on you\./); await ctx.close();
  });
  await t('a place’s address opens it; Back and the browser’s Back return to the list; a place already decided says so', async () => {
    const { ctx, p } = await panel('dark', 1440, LIST); await p.locator('[data-np-open]').nth(1).click(); await p.waitForTimeout(400); const u = await at(p); await p.reload(); await p.waitForTimeout(1600); assert.equal(await at(p), u); assert.match(await p.innerText('#np-main h1'), /Bangsar Lake Deck/);
    await p.locator('[data-np="back"]').click(); await p.waitForTimeout(400); assert.equal(await at(p), LIST); assert.equal(await p.locator('#pn-head').isVisible(), true); await p.goBack(); await p.waitForTimeout(800); assert.equal(await at(p), u); assert.match(await p.innerText('#np-main h1'), /Bangsar/); await p.goBack(); await p.waitForTimeout(800); assert.equal(await p.locator('[data-np-open]').count(), 3);
    await p.locator('[data-pn-page="team"]').click(); await p.waitForTimeout(500); assert.equal(await p.locator('#pn-head').isVisible(), true); await ctx.close();
    const x = await panel('dark', 1440, LIST + '/00000000-0000-4000-8000-000000009999'); assert.match(await x.p.innerText('#np-main'), /isn’t waiting any more/); await x.ctx.close();
  });
  await t('P-016: Open on a place somebody added goes to its review page, and the browser’s Back returns to Places', async () => {
    const { ctx, p } = await panel('light', 390, '/panel/places', '&pznp=1'); await p.waitForTimeout(500); await p.locator('#pz-main .c12 .hm-r', { hasText: 'Lorong Kopi Stall' }).locator('.hm-b', { hasText: 'Open' }).click(); await p.waitForTimeout(900); assert.match(await at(p), /waiting\/[0-9a-f-]*6111$/); assert.match(await p.innerText('#np-main'), /Not approved[\s\S]*Approve/); await p.goBack(); await p.waitForTimeout(900); assert.equal(await at(p), '/panel/places'); assert.equal(await p.locator('#pane-spots').isVisible(), true); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n✗ ' + bad + ' failed\n' : '\n✓ p007 checks pass\n');
process.exit(bad ? 1 : 0);
