// Home shows the three alerts iPhone's invites write (Dex 26 Dec 22:37), under Invites, in plain words.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('home-invite-alerts');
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
  const text = (p, s) => p.innerText(s).then((x) => x.replace(/\s+/g, ' '));
  const wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const WANT = [['80% of the money for invites is used', 'RM508 of RM500', [/Used so far\s*RM508 of RM500/]], ['The money for invites is used up', 'RM508 of RM500', [/Used so far\s*RM508 of RM500/, /Now\s*Invites go on and are still paid/]], ['Someone has invited more than 10 approved friends', 'Check this person', []]];
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(theme + ' ' + w + ': all three show under Invites, open and close', async () => {
    const { ctx, p } = await panel(theme, w, '/panel', '&p010=1&invites=1'), tag = theme + '-' + w;
    const tile = p.locator('#hm-rest .hm-mini', { hasText: 'Invites' });
    assert.match((await tile.innerText()).replace(/\s+/g, ' '), /3 Invites/, 'a tester who invited is not counted');
    assert.match(await text(p, '#hm-rest'), /1 Payment problems/, 'payment problems stay their own');
    if (SHOTS) await p.screenshot({ path: SHOTS + '/invites-home-' + tag + '.png', fullPage: true });
    await tile.locator('button').click(); await p.waitForTimeout(300);
    const list = await text(p, '#hm-page'); for (const [title, what] of WANT) assert.ok(list.includes(title) && list.includes(what), title + ' in ' + list);
    assert.equal(await p.locator('#hm-page .hm-r').count(), 3); assert.doesNotMatch(list, /undefined|null|_|[0-9a-f]{8}-/); assert.ok(await wide(p), 'nothing runs sideways');
    if (SHOTS) await p.screenshot({ path: SHOTS + '/invites-list-' + tag + '.png', fullPage: true });
    for (const [title, what, has] of WANT) {
      await p.locator('#hm-page .hm-r', { hasText: title }).locator('[data-hm]').click(); await p.waitForTimeout(250); const one = await text(p, '#hm-page');
      assert.ok(one.includes(title) && one.includes(what), one); for (const r of has) assert.match(one, r); assert.doesNotMatch(one, /undefined|null|budget_sen|invite_|[0-9a-f]{8}-/);
      assert.equal(await p.locator('#hm-page [data-hm^="member:"]').count(), what === 'Check this person' ? 1 : 0, 'only a person has a page to open'); assert.ok(await wide(p), title + ' runs sideways');
      if (SHOTS) await p.screenshot({ path: SHOTS + '/invite-one-' + (WANT.findIndex((x) => x[0] === title) + 1) + '-' + tag + '.png', fullPage: true });
      if (what === 'Check this person') break;
      await p.locator('#hm-page .hm-b.go').click(); await p.waitForTimeout(500);
    }
    assert.ok(await p.evaluate(() => ibRows.filter((x) => /^invite_budget/.test(x.kind)).every((x) => x.read_at)), 'Done is saved');
    const ref = await p.evaluate(() => ibRows.find((x) => x.kind === 'invite_many_friends').ref);
    await p.locator('#hm-page [data-hm^="member:"]').click(); await p.waitForTimeout(900);
    assert.equal(await p.evaluate(() => pnTab), 'emembers'); assert.ok(await p.evaluate((u) => window.__rpc.some((x) => x[0] === 'earn_member_detail' && x[1].p_user === u), ref), 'their own Scan and Earn page is asked for');
    assert.match(await text(p, '#er-side'), /Earnings/); assert.ok(await wide(p)); if (SHOTS) await p.screenshot({ path: SHOTS + '/invite-person-' + tag + '.png', fullPage: true });
    await ctx.close();
  });
  await t('before iPhone’s server part is live: the budget itself, never RM0 or NaN', async () => { const { ctx, p } = await panel('light', 390, '/panel', '&p010=1&invites=1&noused=1'); await p.locator('#hm-rest .hm-mini', { hasText: 'Invites' }).locator('button').click(); await p.waitForTimeout(300);
    assert.match(await text(p, '#hm-page'), /Invite budget/); assert.doesNotMatch(await text(p, '#hm-page'), /RM|NaN/); await p.locator('#hm-page .hm-r', { hasText: '80%' }).locator('[data-hm]').click(); await p.waitForTimeout(250); assert.match(await text(p, '#hm-page'), /Budget\s*RM500/); assert.doesNotMatch(await text(p, '#hm-page'), /Used so far|NaN/); await ctx.close(); });
  await t('no alert, no Invites, no extra read', async () => { const { ctx, p } = await panel('light', 1440); assert.equal(await p.locator('#hm-rest .hm-mini', { hasText: 'Invites' }).count(), 0); assert.equal(await p.evaluate(() => hmInv), null); await ctx.close(); });
  assert.deepEqual(errs, []); await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
