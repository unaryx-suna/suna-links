// P-068 (Brian approved 2 Jan 2027 10:45): Leads > Other countries, the businesses outside MY, SG and AU that left their contact.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('other-countries');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel/leads/other-countries', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#pl-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#pl-main .lc-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('#pl-main button, #pl-main a, #pl-main input')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.height < 44 ? (e.innerText || e.id) + ' ' + Math.round(r.height) : null; }).filter(Boolean));
  const names = (p) => p.$$eval('#pl-main > .lc-t .lc-r b', (x) => x.map((e) => e.firstChild.textContent)), undo = async (p) => { await p.click('#pl-toast button'); await p.waitForTimeout(400); }, last = async (p, n) => (await rpc(p, n)).pop();
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`${theme} ${w}: from Leads to the list, one business, its form and Delete`, async () => {
    const { ctx, p } = await panel(theme, w, '/panel/leads'), tag = theme + '-' + w; await shot(p, 'leads-' + tag);
    assert.equal((await p.innerText('.lc-tabs')).replace(/\s+/g, ' ').trim(), 'Leads Other countries'); await p.click('.lc-tabs [data-lc-list]'); await p.waitForTimeout(400); assert.equal(await at(p), '/panel/leads/other-countries'); assert.equal(await p.innerText('.lc-tabs [aria-pressed="true"]'), 'Other countries');
    const m = await main(p); assert.match(m, /All 5 United States 2 New Zealand 1 United Kingdom 1 Indonesia 1/); assert.deepEqual(await names(p), ['Sunny Side Bakery', 'Harbour Kopi', 'Little Lantern', 'Warung Senja', 'Corner Books']);
    assert.match(m, w > 600 ? /Business City Name Email Sent Status Sunny Side Bakery Austin Nadia nadia@example\.test \d+ \w+ New/ : /Sunny Side Bakery Austin New Harbour Kopi Auckland New .*Warung Senja Jakarta Contacted/); assert.doesNotMatch(m, /robot|\xb7|—/); assert.equal(await p.locator('#pn-act:visible, #pn-act2:visible').count(), 0, 'Add a lead and Export belong to Leads');
    assert.ok(await wide(p)); assert.deepEqual(await small(p), []); await shot(p, 'list-' + tag);
    await p.locator('.lc-r').first().click(); await p.waitForTimeout(300); assert.match(await at(p), /^\/panel\/leads\/other-countries\/[0-9a-f-]{36}$/); assert.match(await main(p), /^Back Sunny Side Bakery City Austin Country United States Name Nadia Email nadia@example\.test Phone Not given Sent \d+ \w+ \d+(:\d\d)? [AP]M Mark as contacted Edit Delete$/);
    assert.ok(await wide(p)); assert.deepEqual(await small(p), []); await shot(p, 'one-' + tag);
    await p.click('[data-lc-did]'); await p.waitForTimeout(300); assert.match(await main(p), /Contacted \d+ \w+ Edit Delete$/); await shot(p, 'contacted-' + tag);
    await p.click('[data-lc-edit]'); assert.equal(await p.inputValue('#lc-country'), 'US'); assert.ok(await wide(p)); assert.deepEqual(await small(p), []); await shot(p, 'edit-' + tag); await p.click('[data-lc-x]');
    await p.click('[data-lc-ask]'); assert.match(await main(p), /Delete Sunny Side Bakery\? It’s gone for good Keep it Delete$/); assert.ok(await wide(p)); await shot(p, 'delete-' + tag); await p.click('[data-lc-x]');
    await p.click('.lc-bar [data-lc-list]'); await p.waitForTimeout(300); assert.equal(await at(p), '/panel/leads/other-countries'); await p.click('.lc-tabs [data-pl-go]'); await p.waitForTimeout(300); assert.equal(await at(p), '/panel/leads'); assert.match(await main(p), /7 businesses/); await ctx.close();
  });
  await t('country and search: counts stay, a name, a country’s name and a phone number are found', async () => {
    const { ctx, p } = await panel('light', 1440); await p.click('[data-lc-land="US"]'); assert.deepEqual(await names(p), ['Sunny Side Bakery', 'Corner Books']); assert.match(await main(p), /All 5 United States 2/); await p.click('[data-lc-land=""]');
    for (const [q, n] of [['mei@', 'Little Lantern'], ['indonesia', 'Warung Senja'], ['dan', 'Harbour Kopi'], ['5550 0142', 'Little Lantern']]) { await p.fill('#lc-q', q); assert.deepEqual(await names(p), [n], q); } await p.fill('#lc-q', 'zzz'); assert.match(await main(p), /Nobody matches that\./); await ctx.close();
  });
  await t('Contacted, Edit and Delete save, and Undo brings back what was there', async () => {
    const { ctx, p } = await panel('light', 1440); await row(p, 'Sunny Side').count(); await p.locator('.lc-r').first().click(); await p.waitForTimeout(300); const S = 'panel_other_contact_save';
    await p.click('[data-lc-did]'); await p.waitForTimeout(300); assert.deepEqual((await last(p, S)).p, { contacted: true }); await undo(p); assert.deepEqual((await last(p, S)).p, { contacted: false }); assert.match(await main(p), /Mark as contacted/);
    await p.click('[data-lc-edit]'); await p.fill('#lc-city', 'Dallas'); await p.fill('#lc-phone', '+1 512 555 0142'); await p.click('[data-lc-save]'); await p.waitForTimeout(300); assert.deepEqual((await last(p, S)).p, { city: 'Dallas', phone: '+1 512 555 0142' }, 'only what changed'); assert.match(await main(p), /City Dallas.*Phone \+1 512 555 0142/);
    await p.click('[data-lc-ask]'); await p.click('[data-lc-del]'); await p.waitForTimeout(400); assert.equal(await at(p), '/panel/leads/other-countries'); assert.match(await main(p), /All 4 /); assert.doesNotMatch(await main(p), /Sunny Side/);
    await undo(p); assert.equal((await last(p, 'panel_other_contact_restore')).p.city, 'Dallas'); assert.match(await main(p), /All 5 .*Sunny Side Bakery/); await ctx.close();
  });
  await t('the note at the foot goes when a form or another page opens; Deleted keeps its Undo', async () => {
    const { ctx, p } = await panel('light', 390), up = () => p.locator('#pl-toast:visible').count(); for (const go of ['[data-lc-edit]', '[data-lc-ask]', '.lc-bar [data-lc-list]']) { await p.locator('.lc-r').first().click(); await p.waitForTimeout(300); await p.click('[data-lc-did]'); await p.waitForTimeout(300); assert.equal(await up(), 1); await p.click('#pl-toast button'); await p.waitForTimeout(300); await p.click('[data-lc-did]'); await p.waitForTimeout(300); await p.click(go); assert.equal(await up(), 0, go); await p.evaluate((id) => lcSave(id, { contacted: false }), await p.evaluate(() => lcRows[0].id)); await p.evaluate(() => plGo('other-countries')); await p.waitForTimeout(300); }
    await p.locator('.lc-r').first().click(); await p.waitForTimeout(300); await p.click('[data-lc-ask]'); await p.click('[data-lc-del]'); await p.waitForTimeout(300); await p.locator('.lc-r').first().click(); await p.waitForTimeout(300); assert.equal(await up(), 1); await p.click('#pl-toast button'); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => lcRows.length), 5); await ctx.close();
  });
  await t('what can’t be saved says why and keeps what was typed; Malaysia, Singapore and Australia aren’t offered', async () => {
    const { ctx, p } = await panel('dark', 390); await p.locator('.lc-r').first().click(); await p.waitForTimeout(300); await p.click('[data-lc-edit]');
    const c = await p.$$eval('#lc-country option', (x) => x.map((o) => [o.value, o.textContent])); assert.equal(c.length, 242); assert.ok(!c.some(([v, n]) => ['MY', 'SG', 'AU'].includes(v) || v === n), 'every code has a name'); assert.equal(new Set(c.map((x) => x[0])).size, 242);
    await p.fill('#lc-name', ''); await p.click('[data-lc-save]'); await p.waitForTimeout(200); assert.match(await p.innerText('#pl-err'), /Only the phone can be left empty\./); await p.fill('#lc-name', 'Nadia'); await p.fill('#lc-email', 'jun@example.test'); await p.fill('#lc-business', 'Corner Books'); await p.click('[data-lc-save]'); await p.waitForTimeout(200); assert.match(await p.innerText('#pl-err'), /on the list already/); assert.equal(await p.inputValue('#lc-business'), 'Corner Books'); await ctx.close();
  });
  await t('robots: outside the list and the counts, behind the line at the foot', async () => {
    const { ctx, p } = await panel('light', 390, undefined, '&robots=1'); let m = await main(p); assert.match(m, /All 5 .* 2 look like robots$/); assert.doesNotMatch(m, /France|Cheap links/); await p.click('[data-lc-bots]'); m = await main(p); assert.match(m, /2 look like robots Best <b>deals<\/b> Paris New Cheap links Berlin New$/); await p.evaluate(() => scrollTo(0, 9999)); await shot(p, 'robots-light-390');
    await p.locator('.lc-bot .lc-r').first().click(); await p.waitForTimeout(300); assert.match(await main(p), /Best <b>deals<\/b> City Paris Country France/); await ctx.close();
  });
  await t('nobody yet; a reload and the browser’s Back keep their place; no server says so', async () => {
    let { ctx, p } = await panel('light', 1440, undefined, '&nobody=1'); assert.match(await main(p), /^Leads Other countries Nobody has left their contact yet\.$/); await shot(p, 'empty-light-1440'); await ctx.close();
    ({ ctx, p } = await panel('dark', 1440)); await p.locator('.lc-r').nth(1).click(); await p.waitForTimeout(300); const u = await at(p); await p.reload(); await p.waitForTimeout(1900); assert.equal(await at(p), u); assert.match(await main(p), /Harbour Kopi City Auckland/); await p.goBack(); await p.waitForTimeout(400); assert.match(await main(p), /All 5/); await p.click('[data-pn-page="leads"]'); await p.waitForTimeout(300); assert.equal(await at(p), '/panel/leads');
    await p.evaluate(() => { lcRows = null; db.rpc = async () => ({ error: { message: 'x' } }); }); await p.click('.lc-tabs [data-lc-list]'); await p.waitForTimeout(300); assert.match(await main(p), /Couldn’t load this\. Try again\./); await ctx.close();
  });
  await t('no page errors', async () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
