// Answers from unaryx.com/emails in Feedback on Home (Dex 26 Dec 18:28): their own kind, the reasons apart, what they still get, their words.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('unsubscribe-feedback');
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
  const text = (p, s) => p.innerText(s).then((x) => x.replace(/\s+/g, ' ')), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(theme + ' ' + w + ': the list and each answer read right', async () => {
    const { ctx, p } = await panel(theme, w, '/panel', '&p010=1&unsub=1'), tag = theme + '-' + w;
    await p.evaluate(() => switchTab('inbox')); await p.waitForTimeout(700); await p.click('#hm-fb [data-hm]'); await p.waitForTimeout(300);
    const list = await text(p, '#hm-page'); assert.equal((list.match(/Unsubscribe page/g) || []).length, 4, list);
    for (const s of ['Not near me, too many emails, I stopped using Suna: The events are all in KL. I live in Ipoh.', 'Only on Fridays please.', 'Dark map please.']) assert.ok(list.includes(s), s + ' in ' + list);
    assert.ok(await wide(p)); if (SHOTS) await p.screenshot({ path: SHOTS + '/unsub-list-' + tag + '.png', fullPage: true });
    const open = async (has) => { await p.locator('#hm-page .hm-r', { hasText: has }).locator('[data-hm^="fb:"]').click(); await p.waitForTimeout(250); return text(p, '#hm-page'); }, back = async () => { await p.locator('#hm-page button', { hasText: 'Back' }).first().click(); await p.waitForTimeout(400); };
    let one = await open('Not near me'); if (SHOTS) await p.screenshot({ path: SHOTS + '/unsub-one-' + tag + '.png', fullPage: true });
    assert.match(one, /Unsubscribe page @mei\.w The events are all in KL\. I live in Ipoh\. Emails they still get News from Suna Why Not near me, too many emails, I stopped using Suna Sent/); assert.doesNotMatch(one, /Screen/); assert.ok(await wide(p)); await back();
    one = await open(/^\s*Too many emails/); assert.match(one, /Unsubscribe page @jun\.wei Emails they still get None Why Too many emails/, one); await back();
    one = await open('Only on Fridays'); assert.match(one, /Only on Fridays please\. Emails they still get Events near you, News from Suna Sent/); assert.doesNotMatch(one, /Why/); await back();
    one = await open('Something else'); assert.match(one, /No username Why Something else Sent/); assert.doesNotMatch(one, /still get/, 'before the SQL runs, or with the account gone, the line stays out'); await back();
    one = await open('Dark map'); assert.match(one, /^Back Idea[\s\S]*Screen Map/, one); await ctx.close();
  });
  assert.deepEqual(errs, []); await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
