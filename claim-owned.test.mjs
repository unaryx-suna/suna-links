// Panel v290 (Dex 29 Dec 15:22): a claim on a place that already has an owner: Close it, or Tell them to ask the owner.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('claim-owned');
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
  const txt = async (p) => (await p.innerText('#pm-side')).replace(/\s+/g, ' ').trim();
  const A = '00000000-0000-4000-8000-000000004650', open = async (th, w, i, q = '&owned=1') => { const x = await panel(th, w, '/panel', q); await x.p.evaluate(() => { window.__sent = []; const f = window.fetch; window.fetch = function (i, o) { const u = String((i && i.url) || i); if (/functions\/v1\/place-owner/.test(u)) window.__sent.push(JSON.parse(o.body)); return f.apply(this, arguments); }; });
    await x.p.evaluate(() => switchTab('pmenu')); await x.p.waitForTimeout(700); await x.p.locator('[data-pm-claim]').nth(i).click(); await x.p.waitForTimeout(500); return x; };
  const acts = (p) => p.$$eval('#pm-side .pm-acts button', (b) => b.map((x) => x.textContent + (x.disabled ? ' (grey)' : ''))), sent = (p) => p.evaluate(() => window.__sent.filter((x) => x.action === 'panel_decide'));
  for (const [th, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t('both kinds, ' + th + ' ' + w, async () => {
    let { ctx, p } = await open(th, w, 0); assert.match(await txt(p), /They already have this place(?!\.)/); assert.deepEqual(await acts(p), ['Close it']); assert.match(await txt(p), /Close it$/); const own = await p.evaluate(() => { const s = getComputedStyle(document.querySelector('.pm-warn.own')), r = (e) => parseFloat(getComputedStyle(e).borderTopLeftRadius); return [s.backgroundColor, s.color === getComputedStyle(document.querySelector('#pm-side h2, #pm-side h3')).color, [...document.querySelectorAll('.pm-acts button')].every((e) => r(e) > 20)]; }); assert.deepEqual(own, [th === 'dark' ? 'rgb(38, 41, 40)' : 'rgb(236, 236, 234)', true, true]); assert.ok(await wide(p)); await p.locator('#pm-msg').scrollIntoViewIfNeeded(); await shot(p, 'theirs-' + th + '-' + w); await ctx.close();
    ({ ctx, p } = await open(th, w, 1)); assert.match(await txt(p), /This place already has an owner(?!\.)/); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.pm-warn.has')).backgroundColor), th === 'dark' ? 'rgb(38, 41, 40)' : 'rgb(238, 234, 255)'); assert.deepEqual(await acts(p), ['No', 'Ask for more', 'Tell them to ask the owner']); assert.ok(await wide(p)); await p.locator('#pm-msg').scrollIntoViewIfNeeded(); await shot(p, 'another-' + th + '-' + w); await ctx.close(); });
  await t('Close it: one call, no email, and it leaves the list', async () => { const { ctx, p } = await open('light', 1440, 0); const n = await p.locator('[data-pm-claim]').count(); await p.click('[data-pm-do="close"]'); await p.waitForTimeout(800); assert.equal((await rpc(p, 'panel_claim_close')).length, 1); assert.deepEqual(await sent(p), []); assert.equal(await p.innerText('#pm-toast'), 'Claim closed'); assert.equal(await p.locator('[data-pm-claim]').count(), n - 1); assert.equal(await p.isHidden('#pm-side'), true); await ctx.close(); });
  await t('Close it fails: the claim and the button stay', async () => { const { ctx, p } = await open('light', 1440, 0); await p.evaluate(() => { window.__closeBad = 1; }); await p.click('[data-pm-do="close"]'); await p.waitForTimeout(500); assert.match(await txt(p), /That didn’t close\. Try again\.$/); assert.deepEqual(await acts(p), ['Close it']); await ctx.close(); });
  await t('Tell them to ask the owner: the No email with that one reason', async () => { const { ctx, p } = await open('light', 1440, 1); await p.click('[data-pm-do="add"]'); await p.waitForTimeout(800); const s = await sent(p); assert.equal(s.length, 1); assert.equal(s[0].decision, 'no'); assert.equal(s[0].reason, 'This place already has an owner. Ask them to add you.'); assert.equal(await p.innerText('#pm-toast'), 'Told Hafiz to ask the owner'); await ctx.close(); });
  await t('before its SQL, and a place with no owner: as today', async () => { let { ctx, p } = await open('light', 1440, 0, '&owned=nosql'); assert.deepEqual(await acts(p), ['No', 'Ask for more', 'Approve (grey)']); await ctx.close(); ({ ctx, p } = await open('light', 1440, 0, '')); assert.deepEqual(await acts(p), ['No', 'Ask for more', 'Approve']); assert.deepEqual(await rpc(p, 'panel_claim_owner'), []); await ctx.close(); });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n' + bad + ' failed' : '\nall passed');
process.exit(bad ? 1 : 0);
