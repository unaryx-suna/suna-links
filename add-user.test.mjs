// P-070 'Add a user' (frame 5 of claude/design/panel-users-2412/panel-users.jpg, approved 24 Dec). Server: claude/sql/panel-0201-user-add.sql and the panel-user-add function.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('add-user');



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
  const fake = (p) => p.evaluate(() => { window.__add = []; const f = window.fetch; window.fetch = (u, i) => { if (!/functions\/v1\/panel-user-add/.test(String(u))) return f(u, i); window.__add.push(JSON.parse(i.body)); const a = window.__say || { s: 200, b: { ok: true, id: window.__users[1].id } }; return new Promise((ok) => setTimeout(() => ok({ ok: a.s < 300, status: a.s, json: async () => a.b }), 80)); }; });
  const open = async (theme, w) => { const x = await panel(theme, w, '/panel/users'); await x.p.waitForSelector('#us-main .hm-r'); await fake(x.p); await x.p.click('#pn-act'); await x.p.waitForSelector('#us-e-email'); return x; };
  const sent = (p) => p.evaluate(() => window.__add);
  for (const [theme, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) await t(theme + ' ' + w + ': the way in and the form', async () => {
    const { ctx, p } = await panel(theme, w, '/panel/users'); await p.waitForSelector('#us-main .hm-r'); assert.equal((await p.innerText('#pn-act')).trim(), w > 600 ? 'Add a user' : 'Add'); await shot(p, 'users-' + theme + '-' + w); await p.click('#pn-act'); await p.waitForSelector('#us-e-email');
    assert.equal(await at(p), '/panel/users/new'); assert.ok(await p.isHidden('#pn-act')); assert.equal(await txt(p, '#us-main h2'), 'Add a user'); assert.equal(await p.inputValue('#us-e-username') + await p.inputValue('#us-e-email') + await p.inputValue('#us-e-name'), '');
    assert.match(await txt(p), /We send them the welcome email Cancel Add the user$/); assert.ok(await wide(p)); await p.waitForFunction(() => document.querySelectorAll('#us-e-country option').length > 2); await shot(p, 'add-' + theme + '-' + w);
    const low = await p.$$eval('#us-main button:not(.sc-sw), #us-main input, #us-main select', (x) => x.filter((e) => e.offsetHeight < 44).map((e) => e.outerHTML.slice(0, 80))); assert.deepEqual(low, []); await ctx.close(); });
  await t('nothing typed, or typed wrong: it says what, and sends nothing', async () => {
    const { ctx, p } = await open('light', 1440); await p.click('[data-us-save]'); assert.match(await txt(p), /Add a username\./); assert.match(await txt(p), /Add an email\./); await p.fill('#us-e-username', 'mei tan'); await p.fill('#us-e-email', 'mei@'); assert.doesNotMatch(await txt(p), /Add an email/); await p.click('[data-us-save]');
    assert.match(await txt(p), /Use letters and numbers only\./); assert.match(await txt(p), /This email isn’t complete\./); await shot(p, 'wrong-light-1440'); assert.deepEqual(await sent(p), []); await ctx.close(); });
  await t('a username and an email are enough, and it opens their page', async () => {
    const { ctx, p } = await open('light', 1440); await p.fill('#us-e-username', ' mei '); await p.fill('#us-e-email', 'mei@example.test'); await p.dblclick('[data-us-save]'); await p.waitForFunction(() => /@mei\.weekends/.test(document.querySelector('#us-main').innerText) && !document.querySelector('#us-e-email'));
    assert.deepEqual(await sent(p), [{ username: 'mei', email: 'mei@example.test', name: '', country: '', city: '', creator: false, tester: false }]); assert.match(await at(p), /\/panel\/users\/[0-9a-f-]{36}$/); assert.match(await p.innerText('body'), /Added/); await p.goBack(); await p.waitForSelector('#us-main .hm-r'); assert.ok(await p.isVisible('#pn-act')); await ctx.close(); });
  await t('everything given, and a tester gets no welcome email', async () => {
    const { ctx, p } = await open('dark', 1440); await p.fill('#us-e-username', 'mei'); await p.fill('#us-e-name', 'Mei Tan'); await p.fill('#us-e-email', 'mei@example.test'); await p.waitForFunction(() => document.querySelectorAll('#us-e-country option').length > 2); await p.selectOption('#us-e-country', 'AU'); await p.waitForFunction(() => document.querySelectorAll('#us-e-city option').length > 1); await p.selectOption('#us-e-city', 'Melbourne');
    await p.click('[data-us-sw="creator"]'); await p.click('[data-us-sw="tester"]'); assert.equal(await txt(p, '#us-note'), 'Testers don’t get the welcome email'); assert.equal(await p.inputValue('#us-e-email'), 'mei@example.test'); await p.click('[data-us-save]'); await p.waitForFunction(() => !document.querySelector('#us-e-email'));
    assert.deepEqual(await sent(p), [{ username: 'mei', email: 'mei@example.test', name: 'Mei Tan', country: 'AU', city: 'Melbourne', creator: true, tester: true }]); await ctx.close(); });
  await t('an email that has an account: open it. A taken username. A server that fails. Nothing typed is lost', async () => {
    const { ctx, p } = await open('light', 390); await p.fill('#us-e-username', 'mei'); await p.fill('#us-e-email', 'mei@example.test'); const say = (s, b) => p.evaluate((x) => { window.__say = x; }, { s, b }), go = async (re) => { await p.click('[data-us-save]'); await p.waitForFunction((r) => new RegExp(r).test(document.querySelector('#us-main').innerText), re); assert.equal(await p.inputValue('#us-e-email'), 'mei@example.test'); };
    await say(409, { error: 'taken' }); await go('Someone has that username'); await say(500, {}); await go('Didn’t add them'); assert.equal(await p.$('[data-us-save] ~ [data-us], #us-ft [data-us]'), null); await say(409, { error: 'has_account', id: await p.evaluate(() => window.__users[2].id) }); await go('They already have an account'); const foot = async () => (await p.$$eval('#us-ft button', (x) => x.map((b) => b.textContent))).join(', '); assert.equal(await foot(), 'Cancel, Open their account'); assert.doesNotMatch(await txt(p), /Look at what/); await p.fill('#us-e-email', 'mei2@example.test'); assert.equal(await foot(), 'Cancel, Add the user'); await p.fill('#us-e-email', 'mei@example.test'); await go('They already have an account'); assert.ok(await wide(p)); await shot(p, 'has-light-390');
    await p.click('#us-ft [data-us]'); await p.waitForFunction(() => /@nadia/.test(document.querySelector('#us-main').innerText)); await ctx.close(); });
  await t('leaving with something typed asks first; empty just goes back. The address opens by itself', async () => {
    const { ctx, p } = await open('light', 1440); await p.click('#us-ft [data-us-cancel]'); await p.waitForSelector('#us-main .hm-r'); assert.equal(await at(p), '/panel/users'); await p.click('#pn-act'); await p.fill('#us-e-name', 'Mei'); await p.click('.us-top [data-us-cancel]'); assert.match(await txt(p), /Leave without saving\?/); await p.click('[data-us-stay]'); assert.equal(await p.inputValue('#us-e-name'), 'Mei'); await p.click('.us-top [data-us-cancel]'); await p.click('[data-us-leave]'); await p.waitForSelector('#us-main .hm-r'); assert.equal(await at(p), '/panel/users');
    await p.click('#pn-act'); assert.equal(await p.inputValue('#us-e-name'), ''); await ctx.close(); const y = await panel('light', 1440, '/panel/users/new'); await y.p.waitForSelector('#us-e-email'); await y.ctx.close(); });
  await t('Edit is as it was: no email, no note', async () => { const { ctx, p } = await panel('light', 1440, '/panel/users'); await p.waitForSelector('[data-us-ed]'); await p.click('[data-us-ed]'); await p.waitForSelector('#us-e-username'); assert.equal(await p.$('#us-e-email, #us-note'), null); assert.match(await txt(p), /Cancel Save$/); await ctx.close(); });
  await t('no errors on the page', async () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
