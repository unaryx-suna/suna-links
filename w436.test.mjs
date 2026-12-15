// W-436 (Dex 16 Dec 00:2x; Brian: 'they must wait for me to activate in the Suna Panel'): the event notifications switch on
// Events (off by default, Turn on asks once more, event_social_set_push), and the Earn 'coming' notes removed.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w436');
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

  await t('W-436: Events has the event notifications switch: off by default, Turn on asks once more, then event_social_set_push(true)', async () => {
    await go('events'); await p.waitForTimeout(600);
    const c = await p.locator('#evp-card').innerText();
    assert.match(c, /^Event notifications are off\s*Nothing sends until you turn them on\.\s*Turn on$/);
    if (SHOTS) await p.locator('#pane-events').screenshot({ path: `${SHOTS}/events-switch-off-1440.png` });
    await p.locator('#evp-go').click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#evp-yes').innerText(), 'Turn on for everyone'); assert.equal(await p.locator('#evp-no').innerText(), 'Cancel'); assert.equal((await calls('event_social_set_push')).length, 0, 'no call on the first tap');
    if (SHOTS) await p.locator('#evp-card').screenshot({ path: `${SHOTS}/events-switch-confirm-1440.png` });
    await p.locator('#evp-no').click(); await p.waitForTimeout(150); assert.equal(await p.locator('#evp-go').innerText(), 'Turn on', 'W436-2 Cancel');
    await p.locator('#evp-go').click(); await p.waitForTimeout(5300); assert.equal(await p.locator('#evp-go').innerText(), 'Turn on', 'W436-2 back by itself after 5 s');
    await p.locator('#evp-go').click(); await p.waitForTimeout(150); await p.locator('#evp-yes').click(); await p.waitForTimeout(400);
    assert.deepEqual((await calls('event_social_set_push'))[0], { p_on: true });
  });
  await t('W-436: no "coming" notes left on New campaign or Ban', () => { assert.doesNotMatch(html, /The push to members nearby: coming|The email and the push: coming/); });
  await t('W-436: 390 wide, the card fits', async () => {
    await p.setViewportSize({ width: 390, height: 844 }); await go('events'); await p.waitForTimeout(500);
    assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/events-switch-390.png` });
    await p.setViewportSize({ width: 1440, height: 900 });
  });
  await t('no page errors', async () => { assert.deepEqual(errs, []); });
  await ctx.close(); await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w436 checks pass\n');
process.exit(bad ? 1 : 0);
