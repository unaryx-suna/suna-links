// Home shows every alert our checkout writes about a plan or its emails (Dex 26 Dec 14:50, 16:29 and 16:53), under Payment problems, in plain words.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('home-plan-alerts');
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
  const WANT = [['A payment email didn’t send', 'kopi-kaki', [/Email\s*Our own copy/, /Invoice\s*FIX-0007/]], ['Approved plan not started', 'Plan f1f1f1f1', [/Check\s*Stripe: is there a subscription/]], ['Saved plan not started', 'Kopi Kaki Collective', [/Place\s*Kasturi Walk/, /Reason\s*Another business has this place/]],
    ['Charge missing from the invoice', 'Plan f1f1f1f2', [/Invoice\s*FIX-0008/, /Check\s*Her plan is on/]], ['Plan change stuck', 'Lantern Studio', []], ['Plan needs a look', 'Rumah Batik Studio', []], ['Plan renewed mid-change', 'Sentul Arts Collective', []],
    ['Paid but the order wasn’t saved', 'lantern-studio', [/Bought\s*Event content kit, Printed QR kit × 2/, /Event\s*Sat 30 Jan 2027/, /Stripe\s*cs_test_FIX/]], ['Content kit removed and not charged', 'Rumah Batik Studio', [/Reason\s*We approved her place under 21 days/]], ['A job we run by itself failed', 'Renewals not paid', [/Runs\s*every 15 minutes/]]];
  const text = (p, s) => p.innerText(s).then((x) => x.replace(/\s+/g, ' '));
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(theme + ' ' + w + ': all ten show, open and close', async () => {
    const { ctx, p } = await panel(theme, w, '/panel', '&p010=1&plans=1'), tag = theme + '-' + w;
    const open = () => p.locator('#hm-rest .hm-mini', { hasText: 'Payment problems' }).locator('button').click().then(() => p.waitForTimeout(300));
    assert.match(await text(p, '#hm-rest'), /11 Payment problems|Payment problems 11/, await text(p, '#hm-rest')); await open(); const list = await text(p, '#hm-page');
    for (const [what, who] of WANT) assert.ok(list.includes(what) && list.includes(who), what + ' in ' + list);
    assert.match(await text(p, '#hm-page .hm-r >> nth=0'), /order wasn’t saved/, 'money with no order comes first');
    assert.doesNotMatch(list, /our-own-test|undefined|null|_/); assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1), 'nothing runs sideways');
    if (SHOTS) await p.screenshot({ path: SHOTS + '/plan-alerts-' + tag + '.png', fullPage: true });
    for (const [what, who, has] of WANT) {
      await p.locator('#hm-page .hm-r', { hasText: what }).locator('[data-hm]').click(); await p.waitForTimeout(250); const one = await text(p, '#hm-page');
      assert.ok(one.includes(what) && one.includes(who), one); for (const r of has) assert.match(one, r); assert.doesNotMatch(one, /undefined|null|venue_taken|refunded|content_kit|partner-checkout/); assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1), what + ' runs sideways');
      if (SHOTS && what.startsWith('Paid but')) await p.screenshot({ path: SHOTS + '/plan-alert-one-' + tag + '.png', fullPage: true });
      await p.locator('#hm-page .hm-b.go').click(); await p.waitForTimeout(500);
    }
    assert.doesNotMatch(await text(p, '#hm-page'), /Plan change stuck/, 'done is gone'); await ctx.close();
  });
  assert.deepEqual(errs, []); await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
