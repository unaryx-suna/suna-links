// W-419 staff Me page + staying signed in (Brian 14 Dec). Fixture mode, staff view. SHOTS=<dir> saves 390 light + dark.
// (1) your link + QR at the top of Me with Copy link and Save QR; (2) 'Getting started' word for word from
// claude/design/staff-onboarding-1412/GUIDE.md, no input fields, open on the first read and folded after; (3) a stale session
// (8 days idle) and a dropped connection at launch never show the sign-in screen; only the server refusing the token does.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w419');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* W-419: staying signed in', '// W-371 logic end') + '\nreturn { storedRefresh, refreshIsFinal };')();
await t('logic: the stored refresh token; only a server refusal is final', () => {
  assert.equal(L.storedRefresh(JSON.stringify({ access_token: 'a', refresh_token: 'r' })), 'r');
  assert.equal(L.storedRefresh(null), null); assert.equal(L.storedRefresh('{bad'), null);
  for (const e of [{ name: 'AuthRetryableFetchError', status: 0 }, { name: 'TypeError', message: 'Load failed' }, { status: 502 }, { status: 0 }, null]) assert.equal(L.refreshIsFinal(e), false, JSON.stringify(e));
  for (const e of [{ status: 400, code: 'refresh_token_not_found' }, { status: 400, message: 'Invalid Refresh Token: Already Used' }, { status: 401 }]) assert.equal(L.refreshIsFinal(e), true, JSON.stringify(e));
});
await t('the client keeps the session on the phone and refreshes it (stated)', () => {
  assert.match(html, /persistSession: true, autoRefreshToken: true/);
});
await t('the guide is word for word, with no input fields for personal details', () => {
  const g = readFileSync('/Users/brianwong/Developer/TravelMug/claude/design/staff-onboarding-1412/GUIDE.md', 'utf8');
  const box = cut('<div class="card sm-guide" id="sm-guide">', '<p class="sa-h" id="sa-work-h"');
  const text = box.replace(/<[^>]+>/g, '\n').replace(/&amp;/g, '&').replace(/\n+/g, '\n');
  for (const line of g.split('\n').filter((l) => l.trim() && !l.startsWith('# '))) assert.ok(text.includes(line.replace(/^## |^- /, '').trim()), 'missing: ' + line.slice(0, 60));
  assert.doesNotMatch(box, /<input|<textarea|<select|contenteditable/);
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH, '/Users/brianwong/.npm/_npx/e41f203b7505f1fb/node_modules']) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (chromium) {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1&as=staff';
  const open = async (q, scheme = 'light') => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(base + q); await p.waitForTimeout(1500); return { ctx, p, errs }; };
  for (const scheme of ['light', 'dark']) await t(`390 ${scheme}: Me has your link + QR at the top (Copy link, Save QR), then Getting started open on the first read`, async () => {
    const { ctx, p, errs } = await open('', scheme);
    await p.locator('#sm-tabs button[data-sm="me"]').click(); await p.waitForTimeout(500);
    assert.equal(await p.locator('#sm-mylink').isVisible(), true); assert.match(await p.locator('#sm-mylink-url').textContent(), /unaryx\.com\/get\?ct=staff-/);
    assert.match(await p.locator('#sm-myqr').getAttribute('src'), /unaryx\.com\/api\/qr\?get=staff-/);
    assert.deepEqual(await p.locator('#sm-mylink .r2 button').allTextContents(), ['Copy link', 'Save QR']);
    const y = async (sel) => (await p.locator(sel).boundingBox()).y;
    assert.ok(await y('#sm-mylink') < await y('#sm-guide'), 'link above the guide');
    assert.equal(await p.locator('#sm-guide details[open]').count(), 6, 'open on the first read');
    if (SHOTS) { await p.screenshot({ path: `${SHOTS}/me-top-${scheme}-390.png` }); await p.locator('#sm-guide').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${SHOTS}/me-guide-${scheme}-390.png` }); }
    await p.reload(); await p.waitForTimeout(1500); await p.locator('#sm-tabs button[data-sm="me"]').click(); await p.waitForTimeout(400);
    assert.equal(await p.locator('#sm-guide details[open]').count(), 0, 'folded after the first read');
    if (SHOTS && scheme === 'light') await p.screenshot({ path: `${SHOTS}/me-guide-folded-${scheme}-390.png`, fullPage: true });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('8 days idle (stale token): opens signed in, no sign-in screen', async () => {
    const { ctx, p, errs } = await open('&stale=1');
    assert.equal(await p.locator('#login').isVisible(), false); assert.equal(await p.locator('#staff-app').isVisible(), true);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('stale token + no connection at launch: says so, keeps the session, opens when the connection is back', async () => {
    const { ctx, p, errs } = await open('&stale=1&authfail=2');
    await p.waitForTimeout(4000);
    assert.equal(await p.locator('#login').isVisible(), false, 'never the sign-in screen');
    assert.equal(await p.locator('#staff-app').isVisible(), true, 'opened once a refresh got through');
    assert.ok(await p.evaluate(() => window.__authTries) >= 3);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('closing and reopening the app keeps you signed in (the session stays in storage)', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
    await p.goto(base); await p.waitForTimeout(1500); const p2 = await ctx.newPage(); await p.close();
    await p2.goto(base.replace('fixture=1', 'fixture=1&stale=1')); await p2.waitForTimeout(1500);
    assert.equal(await p2.locator('#staff-app').isVisible(), true); await ctx.close();
  });
  await t('stale token + a long outage at launch: the sign-in screen never shows; it says there is no connection', async () => {
    const { ctx, p, errs } = await open('&stale=1&authfail=999');
    await p.waitForTimeout(3500);
    assert.equal(await p.locator('#login').isVisible(), false, 'no sign-in screen while offline');
    assert.equal(await p.locator('#reconnect').isVisible(), true);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t("tapping 'signed out' while offline never signs you out", async () => {
    const { ctx, p, errs } = await open('');
    await ctx.setOffline(true);
    await p.evaluate(() => { window.__so = 0; window.sessionIsLive = async () => false; db.auth.refreshSession = async () => { throw Object.assign(new TypeError('Load failed'), {}); }; db.auth.signOut = async () => { window.__so++; return { error: null }; };
      const b = document.getElementById('signedout-bar'); b.hidden = false; b.click(); });
    await p.waitForTimeout(600);
    assert.equal(await p.evaluate(() => window.__so), 0, 'no sign-out');
    assert.match(await p.locator('#signedout-bar').textContent(), /No connection/);
    await ctx.setOffline(false); assert.deepEqual(errs, []); await ctx.close();
  });
  await t('only the server refusing the refresh token shows the sign-in screen', async () => {
    const { ctx, p } = await open('&stale=1&authgone=1');
    await p.waitForTimeout(1000);
    assert.equal(await p.locator('#login').isVisible(), true); assert.equal(await p.locator('#reconnect').isVisible(), false); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w419 checks pass\n');
process.exit(bad ? 1 : 0);
