// W-540 and W-539 (Web 24 Dec): a staff save clears that place's or event's public page, never in the save's way; the printed venue code says to use the camera.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w540');



let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel/campaigns', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n) => { if (SHOTS) { await p.waitForTimeout(300); await p.screenshot({ path: SHOTS + '/' + n + '.png' }); } };
  const txt = async (p, s = '#us-main') => (await p.innerText(s)).replace(/\s+/g, ' ').trim(), names = (p) => p.$$eval('#us-main .us-who b', (x) => x.map((e) => e.textContent)), at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const small = (p) => p.$$eval('#us-main button, #us-main input', (x) => x.filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.innerText || e.id));
  const web = (p) => p.evaluate(() => window.__web || []), wait = (p) => p.waitForTimeout(1100), A = '00000000-0000-4000-8000-00000000aaaa', B = '00000000-0000-4000-8000-00000000bbbb';
  const say = (p, how, path, body) => p.evaluate(async ([how, path, body]) => { webAfter(SUPABASE_URL + path, { method: how, body: JSON.stringify(body || {}) }, new Response(JSON.stringify(window.__ans === undefined ? true : window.__ans))); }, [how, path, body]);
  await t('each kind of save clears its own page, once, and a read or a refused save clears nothing', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/places'); await p.waitForTimeout(500); await p.evaluate(() => { window.__web = []; });
    await say(p, 'GET', '/rest/v1/landmarks?id=eq.' + A); await wait(p); assert.deepEqual(await web(p), []);
    await say(p, 'PATCH', '/rest/v1/landmarks?id=eq.' + A + '&select=id'); await say(p, 'PATCH', '/rest/v1/landmarks?id=eq.' + A); await wait(p); assert.deepEqual(await web(p), [{ place_id: A }]);
    await say(p, 'PATCH', '/rest/v1/world_events?select=id&id=eq.' + B); await say(p, 'POST', '/rest/v1/rpc/panel_place_hide', { p_id: A }); await wait(p); assert.deepEqual((await web(p)).slice(1).map((x) => JSON.stringify(x)).sort(), [{ event_id: B }, { place_id: A }].map((x) => JSON.stringify(x)));
    await p.evaluate(() => { window.__ans = { ok: false, reason: 'held' }; }); await say(p, 'POST', '/rest/v1/rpc/panel_finish_hidden_place', { p_id: A }); await say(p, 'POST', '/rest/v1/rpc/panel_place_get', { p_id: A }); await wait(p); assert.equal((await web(p)).length, 3);
    await p.evaluate(() => { window.__ans = { id: '00000000-0000-4000-8000-00000000cccc' }; }); await say(p, 'POST', '/rest/v1/rpc/panel_hosted_event_save', { p: {} }); await wait(p); assert.equal((await web(p)).pop().event_id, '00000000-0000-4000-8000-00000000cccc'); await ctx.close();
  });
  await t('a body that isn’t JSON, or none: nothing thrown, nothing cleared, and the save’s own answer comes through', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/places'); await p.waitForTimeout(500); const r = await p.evaluate(async () => { window.__web = []; const out = []; for (const body of ['not json', '', undefined, new FormData()]) { try { webAfter(SUPABASE_URL + '/rest/v1/rpc/panel_place_hide', { method: 'POST', body }, new Response('true')); out.push('ok'); } catch (e) { out.push(e.message); } }
      const f = window.fetch; window.fetch = async () => new Response('true', { status: 200 }); const a = await authFetch(SUPABASE_URL + '/rest/v1/rpc/panel_place_hide', { method: 'POST', body: 'not json' }); window.fetch = f; return [...out, a.status, await a.text()]; }); await wait(p); assert.deepEqual(r, ['ok', 'ok', 'ok', 'ok', 200, 'true']); assert.deepEqual(await web(p), []); await ctx.close();
  });
  await t('a real press: using the hours in Need you clears its page, and Undo clears it again', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/places'); await p.waitForSelector('[data-pz-yes], .hm-b.go'); await p.evaluate(() => { window.__web = []; });
    await p.click('#pz-main .hm-b:text-is("Use these hours")'); await wait(p); const a = await web(p); assert.equal(a.length, 1); assert.match(a[0].place_id, /^[0-9a-f-]{36}$/); await p.click('#pl-toast button'); await wait(p); assert.deepEqual(await web(p), [a[0], a[0]]); await ctx.close();
  });
  await t('quiet when the site says no or isn’t there; one line when the page may stay old, never over an Undo; staff who aren’t admins send nothing', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/places'); await p.waitForTimeout(500); const toast = () => p.evaluate(() => { const e = document.getElementById('pl-toast'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ') : ''; });
    for (const no of [403, 404]) { await p.evaluate((n) => { window.__webNo = n; }, no); await p.evaluate((a) => webClear('place_id', a), A); await wait(p); assert.equal(await toast(), ''); }
    await p.evaluate(() => { window.__webNo = 502; plToast('Hidden', () => {}); }); await p.evaluate((a) => webClear('place_id', a), A); await wait(p); assert.match(await toast(), /^Hidden Undo$/); await p.waitForFunction(() => /^Saved\. The public page shows it within the hour\.$/.test(document.getElementById('pl-toast').innerText), null, { timeout: 9000 });
    const n = (await web(p)).length; await p.evaluate((a) => { profile.is_admin = false; webClear('place_id', a); }, A); await wait(p); assert.equal((await web(p)).length, n); await ctx.close();
  });
  await t('an organiser’s change: undoing it and approving it each clear the event’s page', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/events/claims'); await p.evaluate(() => { window.__web = []; }); const id = (n) => p.evaluate((n) => oeAll.find((x) => x.event === n).event_id, n), card = (n) => p.locator('[data-oe]', { hasText: n }).first();
    const u = await id('Saturday Market'); await card('Saturday Market').locator('[data-oe-undo]').click(); await p.click('.cm-box [data-yes]'); await wait(p); assert.deepEqual(await web(p), [{ event_id: u }]);
    const y = await id('Jazz on the Rooftop'); await card('Jazz on the Rooftop').locator('[data-oe-yes]').click(); await p.click('.cm-box [data-yes]'); await wait(p); assert.deepEqual((await web(p)).slice(1), [{ event_id: y }]); await ctx.close();
  });
  await t('the printed code asks for the camera line and keeps its shape', async () => {
    const { ctx, p } = await panel('light', 1440, '/panel/places'); const h = await p.evaluate(() => { let h = ''; window.open = () => ({ document: { write: (x) => { h = x; }, close() {} } }); sePrint({ name: 'Kedai & Co', code: 'AB12' }); const d = document.createElement('div'); d.innerHTML = h; const i = d.querySelector('img'); return [i.getAttribute('src'), i.style.height]; });
    assert.deepEqual(h, ['https://unaryx.com/api/qr?rm1=AB12&label=1', 'auto']); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
process.exit(bad ? 1 : 0);
