// P-012 and P-013 (Brian approved 23 Dec 16:52 and 16:55): Leads, one row per business; its own page; add and change people. Only a name is needed.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p012');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel/leads', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { if (full) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  const main = async (p) => (await p.innerText('#pl-main')).replace(/\s+/g, ' ').trim(), save = async (p) => (await rpc(p, 'panel_lead_save')).pop(), row = (p, n) => p.locator('#pl-main .hm-r', { hasText: n }).first(), sec = (p, n) => p.locator('.pl-s', { has: p.locator('h3', { hasText: n }) });
  const small = (p) => p.evaluate(() => [...document.querySelectorAll('#pl-main button, #pl-main a, #pl-main input')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return r.height < 44 ? (e.innerText || e.id) + ' ' + Math.round(r.height) : null; }).filter(Boolean));
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`${theme} ${w}: the list, a business, its forms and Add a lead`, async () => {
    const { ctx, p } = await panel(theme, w), tag = theme + '-' + w;
    const r = await rows(p, '#pl-main'); assert.equal(r.length, 7, 'New and Following up'); assert.match(await main(p), /7 businesses/);
    assert.match(r[0], w > 600 ? /^Lantern Studio Daniel Hana New Not contacted Approve their event Open$/ : /^Lantern Studio Daniel With Hana New Not contacted Approve their event Open$/);
    assert.ok(r.some((x) => /^Kopi Kaki Collective Mei and 1 more (Not yet|With nobody) New Not contacted Reply to their chat Open$/.test(x)), r.join('|'));
    assert.ok(r.some((x) => /Rumah Batik Studio Nadia (With )?Hana Following up 5 days quiet Follow up/.test(x))); assert.ok(r.some((x) => /Riverside Jazz Nights.*Replied today/.test(x)));
    assert.match(r[6], /^Batu Caves Night Market .*Find a contact/, 'nobody to write to comes last');
    assert.doesNotMatch(await main(p), /\xb7|\bClear\b|—/); assert.ok(await wide(p)); if (w < 600) assert.deepEqual(await small(p), []);
    await shot(p, 'list-' + tag, w < 600);
    await p.click('[data-pl-menu="st"]'); await p.waitForTimeout(150); assert.match(await p.innerText('.pl-menu'), /New and Following up\s*New\s*Following up\s*Paying\s*Not now\s*All/); assert.ok(await wide(p)); await shot(p, 'filter-' + tag); await p.keyboard.press('Escape'); assert.equal(await p.locator('.pl-menu').count(), 0);
    await row(p, 'Kopi Kaki Collective').locator('text=Open').click(); await p.waitForTimeout(500);
    assert.match(await at(p), /^\/panel\/leads\/[0-9a-f-]{36}$/); const m = await main(p);
    assert.match(m, /Back.*Kopi Kaki Collective.*Next step.*Reply to their chat Not contacted for 2 days Reply Done.*Status New Following up Paying Not now.*With.*Not yet Give it to someone.*Details City Kuala Lumpur Came from Business chat First seen \d+ \w+ People.*Add a person Mei Owner mei@kopikaki.example Email WhatsApp Edit Daniel daniel@kopikaki.example Email Edit/);
    assert.match(m, /History \d+ \w+ Chatted with us Read \d+ \w+ Asked to list Saturday Market Open \d+ \w+ Paid RM265 for event content kit Open \d+ \w+ Met by Hana Notes/);
    assert.ok(await wide(p)); if (w < 600) assert.deepEqual(await small(p), []); await shot(p, 'business-' + tag, true);
    await p.click('[data-pl-read="0"]'); assert.match(await main(p), /Them Do you have a partner plan\? Suna Yes\./); await p.click('[data-pl-read="0"]');
    await p.click('[data-pl-pnew]'); await p.fill('#pl-pn', 'Farah'); await shot(p, 'person-add-' + tag, true); assert.doesNotMatch(await main(p), /\*|required/i);
    await p.click('[data-pl-psave]'); await p.waitForTimeout(400); const ppl = await sec(p, 'People').innerText(); assert.match(ppl, /Farah\s*Edit/, 'no email, no phone: no Email, no WhatsApp'); await shot(p, 'person-saved-' + tag, true);
    await p.click('[data-pl-pe="2"]'); assert.equal(await p.inputValue('#pl-pn'), 'Farah'); await p.fill('#pl-pr', 'Manager'); await p.fill('#pl-pp', '+60 12 555 0142'); await shot(p, 'person-edit-' + tag, true); await p.click('[data-pl-psave]'); await p.waitForTimeout(400); assert.match(await sec(p, 'People').innerText(), /Farah\s*Manager\s*\+60 12 555 0142\s*WhatsApp\s*Edit/);
    await p.click('[data-pl-pe="2"]'); await p.click('[data-pl-psure]'); assert.match(await main(p), /Remove Farah\? Keep Remove/); await shot(p, 'person-remove-' + tag, true); await p.click('[data-pl-prm]'); await p.waitForTimeout(400); assert.doesNotMatch(await sec(p, 'People').innerText(), /Farah/);
    await p.click('[data-pl-ed="with"]'); assert.match((await sec(p, 'With').innerText()).replace(/\s+/g, ' '), /Me Give Hana Aziz 2 leads Give Zul 1 lead Give Cancel/); await shot(p, 'give-' + tag, true); await sec(p, 'With').locator('text=Give').nth(1).click(); await p.waitForTimeout(400); assert.match(await sec(p, 'With').innerText(), /Hana\s*Change/);
    await p.click('[data-pl-ed="biz"]'); await shot(p, 'business-edit-' + tag, true); await p.click('[data-pl-x]'); await p.click('[data-pl-ed="del"]'); await shot(p, 'business-delete-' + tag); await p.click('[data-pl-x]');
    await p.click('[data-pl-go=""]'); await p.waitForTimeout(300); assert.equal(await at(p), '/panel/leads');
    await p.click('#pn-act'); await p.waitForTimeout(400); assert.equal(await at(p), '/panel/leads/new'); await p.fill('#pl-bn', 'Teh Tarik Corner'); await p.fill('#pl-bc', 'Kuala Lumpur'); await p.fill('#pl-pn', 'Imran'); await p.fill('#pl-pp', '+60 12 555 0188');
    assert.match(await main(p), /Add a lead Business.*Came from Met in person Phone or WhatsApp Email Event Someone told us Person.*With Me Hana Zul Cancel Save lead/); assert.ok(await wide(p)); await shot(p, 'add-lead-' + tag, true);
    await p.click('[data-pl-add]'); await p.waitForTimeout(600); assert.match(await at(p), /^\/panel\/leads\/[0-9a-f-]{36}$/); assert.match(await main(p), /Teh Tarik Corner.*Say hello.*Imran/); await ctx.close();
  });
  await t('filters and search: Paying, With, Came from, City; search looks in every status; the count and Export follow', async () => {
    const { ctx, p } = await panel('dark', 1440), pick = async (k, v) => { await p.click('[data-pl-menu="' + k + '"]'); await p.locator('.pl-menu button', { hasText: new RegExp('^' + v + '$') }).click(); await p.waitForTimeout(150); };
    await pick('st', 'Paying'); assert.deepEqual((await rows(p, '#pl-main')).map((x) => x.slice(0, 21)), ['Sentul Arts Collectiv']); assert.match(await main(p), /1 business .*Up to date Send the drafts by \d+ \w+/);
    await pick('st', 'All'); assert.equal((await rows(p, '#pl-main')).length, 9); await pick('wi', 'Zul'); assert.equal((await rows(p, '#pl-main')).length, 2); await pick('ci', 'Melbourne'); assert.equal((await rows(p, '#pl-main')).length, 1); await pick('ci', 'All'); await pick('wi', 'Anyone'); await pick('fr', 'Paid'); assert.equal((await rows(p, '#pl-main')).length, 2); await pick('fr', 'All'); await pick('st', 'New and Following up');
    await p.fill('#pl-q', 'hafiz@'); assert.match((await rows(p, '#pl-main')).join(), /^Pop-up Pasar.*Not now Closed/); await p.fill('#pl-q', '125550114'); assert.match((await rows(p, '#pl-main')).join(), /^Riverside/); await p.fill('#pl-q', 'zzz'); assert.match(await main(p), /Nobody matches that\./); await p.fill('#pl-q', '');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#pn-act2')]); const csv = readFileSync(await dl.path(), 'utf8'); assert.match(csv, /^"Business","City","Status"/); assert.equal(csv.split('\n').length, 9, 'a line for each person'); assert.doesNotMatch(csv, /Pop-up/); await ctx.close();
  });
  await t('changes save and can be undone: Done, status, notes, details, delete, same business', async () => {
    const { ctx, p } = await panel('light', 1440); await row(p, 'Kopi Kaki Collective').locator('text=Open').click(); await p.waitForTimeout(400); const undo = async () => { await p.click('#pl-toast button'); await p.waitForTimeout(500); };
    assert.match(await p.getAttribute('.pl-line a.go', 'href'), /^mailto:mei@/);
    await p.click('[data-pl-done]'); await p.waitForTimeout(400); assert.deepEqual((await save(p)).p, { contacted: true }); assert.match(await main(p), /Nothing to do now/); assert.equal(await p.getAttribute('[data-pl-st="following_up"]', 'aria-pressed'), 'true'); await undo(); assert.deepEqual((await save(p)).p, { status: 'new', last_contact_at: null }); assert.match(await main(p), /Reply to their chat Not contacted for 2 days/);
    await p.fill('#pl-note', 'Call on Monday'); await p.click('[data-pl-st="not_now"]'); await p.waitForTimeout(400); assert.equal(await p.inputValue('#pl-note'), 'Call on Monday', 'a half-written note stays'); await undo();
    await p.click('[data-pl-nsave]'); await p.waitForTimeout(400); assert.deepEqual((await save(p)).p, { notes: 'Call on Monday' });
    await p.click('[data-pl-ed="biz"]'); await p.fill('#pl-bn', ''); await p.click('[data-pl-bsave]'); assert.match(await p.innerText('#pl-err'), /It needs a name/); await p.fill('#pl-bn', 'Kopi Kaki KL'); await p.click('[data-pl-bsave]'); await p.waitForTimeout(400); assert.match(await p.innerText('.pl-bar h2'), /Kopi Kaki KL/);
    assert.match((await sec(p, 'Same business?').innerText()).replace(/\s+/g, ' '), /Kopi Kaki Kuala Lumpur No Join them/); await p.click('[data-pl-join]'); await p.waitForTimeout(500); assert.match(await sec(p, 'People').innerText(), /Lina/); assert.equal(await sec(p, 'Same business?').count(), 0); await undo(); assert.doesNotMatch(await sec(p, 'People').innerText(), /Lina/);
    await p.click('[data-pl-no]'); await p.waitForTimeout(500); assert.equal((await rpc(p, 'panel_lead_join')).pop().p_do, 'no'); assert.equal(await sec(p, 'Same business?').count(), 0);
    await p.click('[data-pl-ed="del"]'); assert.match(await main(p), /Delete Kopi Kaki KL\? Their events and orders stay Keep it Delete/); await p.click('[data-pl-del]'); await p.waitForTimeout(400); assert.equal(await at(p), '/panel/leads'); assert.deepEqual((await save(p)).p, { archived: true }); assert.doesNotMatch(await main(p), /Kopi Kaki KL/); await undo(); assert.match(await main(p), /Kopi Kaki KL/); await ctx.close();
  });
  await t('only a name is needed: a person alone makes a lead; nothing typed says so; no email or phone shows no button', async () => {
    const { ctx, p } = await panel('dark', 390, '/panel/leads/new'); await p.click('[data-pl-add]'); assert.match(await p.innerText('#pl-err'), /Type a business or a person’s name\./); await p.click('[data-pl-nf="told"]'); await p.fill('#pl-pn', 'Suri'); await p.click('[data-pl-add]'); await p.waitForTimeout(600);
    assert.deepEqual((await save(p)).p, { name: '', city: '', from: 'told', with: 'f1f1f1f1-0000-4000-8000-000000007000', person: { name: 'Suri', role: '', email: '', phone: '' } }); const m = await main(p); assert.match(m, /Suri.*Find a contact.*Me Change.*Came from Someone told us/); assert.equal(await sec(p, 'People').locator('a').count(), 0); assert.doesNotMatch(m, /City|Plan/); await ctx.close();
  });
  await t('addresses: a reload keeps the business, Back returns to the list, an old lead address opens its business, the side menu goes back to the list; Home and search open it', async () => {
    const { ctx, p } = await panel('dark', 1440); await row(p, 'Lantern').locator('text=Open').click(); await p.waitForTimeout(400); const u = await at(p); await p.reload(); await p.waitForTimeout(1900); assert.equal(await at(p), u); assert.match(await p.innerText('.pl-bar h2'), /Lantern/);
    await p.click('[data-pn-page="leads"]'); await p.waitForTimeout(300); assert.equal(await at(p), '/panel/leads'); await p.goBack(); await p.waitForTimeout(400); assert.equal(await at(p), u); assert.match(await p.innerText('.pl-bar h2'), /Lantern/); await p.goBack(); await p.waitForTimeout(400); assert.equal(await at(p), '/panel/leads'); assert.match(await main(p), /7 businesses/);
    await p.goto(root + '/panel/leads/event_submission-h2?fixture=1'); await p.waitForTimeout(1900); assert.equal(await at(p), u); await p.click('[data-pl-nextgo]'); await p.waitForTimeout(1500); assert.equal(await at(p), '/panel'); assert.match(await p.evaluate(() => wtSel), /^ev:.*503$/, 'its own card');
    await p.fill('#pn-find-in', 'nadia'); await p.waitForTimeout(1200); await p.locator('.fd-r', { hasText: 'Lead, Nadia' }).click(); await p.waitForTimeout(600); assert.match(await p.innerText('.pl-bar h2'), /Rumah Batik/); await ctx.close();
  });
  await t('a failed save says so and keeps the page; no server yet says it couldn’t load', async () => {
    const { ctx, p } = await panel('dark', 1440); await row(p, 'Lantern').locator('text=Open').click(); await p.waitForTimeout(400); await p.evaluate(() => { db.rpc = async () => ({ error: { message: 'x' } }); }); await p.click('[data-pl-st="paying"]'); await p.waitForTimeout(300); assert.match(await p.innerText('#pl-err'), /Didn’t save\. Try again\./);
    await p.evaluate(() => { plLoaded = false; plRows = []; plGo(''); }); await p.waitForTimeout(400); assert.match(await main(p), /Couldn’t load the leads\. Try again\./); await ctx.close();
  });
  await t('no page errors', async () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
