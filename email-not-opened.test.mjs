// Panel v282 (Brian 28 Dec 18:20, Figma 4362:1128): requests and claims whose email nobody opened: send it again once, or delete.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('email-not-opened');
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
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#cm-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#cm-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const id = (n) => 'f1f1f1f1-0000-4000-8000-' + String(n).padStart(12, '0'), txt = async (p, s) => (await p.innerText(s)).replace(/\s+/g, ' ').trim(), Q = '&ereq=1', sent = (p, n) => p.evaluate((n) => (window.__er280 || []).filter((x) => x[0] === n).map((x) => x[1]), n);
  const fine = async (p, w, n, s) => { assert.deepEqual(await p.evaluate(low, s), [], 'contrast'); assert.equal(await wide(p), true, 'too wide'); if (w < 600) assert.deepEqual(await p.$$eval(s + ' button', (x) => x.filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5 && !b.matches('.sc-sw')).map((b) => b.innerText)), [], 'small'); await shot(p, n, true); };
  const QU = '&unop=1', un = (p) => txt(p, '#pz-un');
  for (const [th, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(th + ' ' + w + ': Home, the group, send again, delete', async () => {
    const g = '-' + th + '-' + w, { ctx, p } = await panel(th, w, '/panel', QU); const mini = p.locator('.hm-mini', { hasText: 'Email not opened' }); await mini.waitFor(); assert.match((await mini.innerText()).replace(/\s+/g, ' '), /^2 Email not opened Open$/); await mini.scrollIntoViewIfNeeded(); await shot(p, 'home' + g);
    await mini.locator('button').click(); await p.waitForSelector('#pz-un'); assert.equal(await un(p), 'Email not opened Kopi Corner Sent Mon 28 Dec 9 AM Send it again Delete Laksa Lab Sent Sun 27 Dec 4:20 PM Delete'); assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Email not opened'); await fine(p, w, 'places' + g, '#pz-un');
    await p.click('#pz-un [data-pz-go^="unopened-"]'); await p.waitForSelector('.rq-dl'); assert.match(await txt(p, '#pz-main'), /Kopi Corner Email not opened .*To add this place Email mei@example\.test Address .+ Sent Mon 28 Dec 9 AM Send it again Delete$/); await fine(p, w, 'page' + g, '#pz-main'); assert.equal(await p.locator('#pz-main', { hasText: 'Approve' }).count(), 0);
    await p.click('[data-pz-uagain]'); await p.waitForTimeout(700); assert.equal(await txt(p, '#pl-toast'), 'Sent'); assert.deepEqual(await p.evaluate(() => window.__ol), [{ action: 'place_link_again', request_id: id(4801) }]); assert.equal(await p.locator('[data-pz-uagain]').count(), 0); assert.match(await txt(p, '#pz-main'), /Sent Mon 28 Dec 6:40 PM Delete$/); await shot(p, 'sent' + g);
    await p.click('[data-pz-udel]'); assert.equal(await txt(p, '.cm-box'), 'Delete this request for good? Keep it Delete it'); assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Keep it'); await shot(p, 'ask' + g); await p.click('.cm-box [data-yes]'); await p.waitForSelector('#pz-un'); assert.equal(await un(p), 'Email not opened Laksa Lab Sent Sun 27 Dec 4:20 PM Delete'); assert.equal(await at(p), '/panel/places');
    await p.click('[data-pz-udel]'); await p.click('.cm-box [data-yes]'); await p.waitForTimeout(700); assert.equal(await p.locator('#pz-un').count(), 0); assert.deepEqual((await rpc(p, 'panel_unopened_delete')).map((x) => x.p_kind), ['request', 'claim']); await ctx.close();
  });
  await t('refusals say why and the button comes back', async () => { const { ctx, p } = await panel('light', 1440, '/panel/places', QU); await p.waitForSelector('#pz-un'); for (const [bad, say] of [['just_sent', 'It was sent in the last 10 minutes'], ['ended', 'It’s more than 7 days old'], ['send', 'Didn’t send. Try again.']]) { await p.evaluate((b) => { window.__olBad = b; }, bad); await p.click('[data-pz-uagain]'); await p.waitForTimeout(600); assert.equal(await txt(p, '#pl-toast'), say); assert.equal(await p.locator('[data-pz-uagain]:not(:disabled)').count(), 1); }
    await p.evaluate(() => { window.__unBad = 'plan'; }); await p.click('[data-pz-udel]'); await p.click('.cm-box [data-yes]'); await p.waitForTimeout(400); assert.match(await txt(p, '.cm-box'), /They have saved a card, so it stays\./); await ctx.close(); });
  await t('none: no group, no line on Home; the number on Places is unchanged', async () => { const { ctx, p } = await panel('light', 1440, '/panel/places'); await p.waitForSelector('#pz-more'); assert.equal(await p.locator('#pz-un').count(), 0); const n = await p.evaluate(() => pzNeed); await ctx.close(); const b = await panel('light', 1440, '/panel/places', QU); await b.p.waitForSelector('#pz-un'); assert.equal(await b.p.evaluate(() => pzNeed), n); await b.ctx.close(); });
  await t('an imported place phones cannot see says Not on Suna yet, not Live', async () => { for (const [q, say] of [['&poff=1', /Not on Suna yet/], ['', /Live/]]) { const { ctx, p } = await panel('light', 1440, '/panel/places/p-f1f1f1f1-0000-4000-8000-000000002501', q); await p.waitForSelector('#pz-main h2'); await p.waitForTimeout(500); const s = await txt(p, '#pz-main .hm-bar'); assert.match(s, say); if (q) { assert.doesNotMatch(s, /Live/); await shot(p, 'not-on-suna-yet-light-1440'); } await ctx.close(); } });
  await t('Remove owner on a plan says what to do first', async () => { const { ctx, p } = await panel('light', 1440, '/panel/places'); assert.equal(await p.evaluate(async () => { const r = db.rpc; db.rpc = () => Promise.resolve({ error: { message: 'on_plan' } }); const x = await pzOwnerSet('a', 'b', false); db.rpc = r; return x; }), 'Remove it from the membership first'); await ctx.close(); });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
