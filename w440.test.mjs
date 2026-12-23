// W-440 (Brian approved 16 Dec 13:00; leads-and-broadcast.png frames 1-3): Panel > Leads. W-446 (panel-tidy-dark.png, OD-web-PF-6): on
// panel_leads_v2 / panel_lead_update: Clear with a reason + Undo, Cleared + Bring back, Add details, organisers folded, submitters by state.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w440');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, base = root + '/panel?fixture=1';
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(base); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__c = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__c.push([n, a]); return r(n, a); }; });
  const calls = (n) => p.evaluate((x) => window.__c.filter((c) => c[0] === x).map((c) => c[1]), n);
  const go = async (k) => { await p.evaluate((x) => switchTab(x), k); await p.waitForTimeout(800); };


  const path = () => p.evaluate(() => location.pathname);
  await t('sidebar: Leads after Home with the New count (grey); /panel/leads opens the page with one heading', async () => {
    assert.match(await p.locator('#dk-side').innerText(), /Home\s*\d+\s*Business\s*Leads\s*5\s*Places/, 'New leads: tests and cleared ones never count');
    await p.locator('[data-pn-page="leads"]').click(); await p.waitForTimeout(700);
    assert.equal(await path(), '/panel/leads'); assert.equal(await p.locator('#pn-h1').innerText(), 'Leads');
    assert.equal(await p.locator('#pn-tabs .pn-tab').count(), 0, 'one tab: no page tabs');
    assert.deepEqual((await calls('panel_leads_v2')).pop() || { p_kind: null, p_show_hidden: true }, { p_kind: null, p_show_hidden: true });
  });
  await t('kind tabs with counts (none at 0; Cleared last), search, no Hide tests switch; a table newest first with email / WhatsApp links, status and Clear', async () => {
    const m = await p.locator('#pl-main').innerText();
    assert.match(m, /All\s*6\s*Organisers\s*3\s*Businesses\s*1\s*Event submitters\s*2\s*Claims\s*Contact form\s*Staff leads\s*Partners\s*Cleared/);
    assert.equal(await p.locator('#pl-tests').count(), 0);
    assert.match(m, /Who\s*Kind\s*Contact\s*City\s*Status\s*Kopi Kaki Collective\s*Mei Ling\s*Business\s*mei@kopikaki\.my\s*\+60 12-345 6789\s*Kuala Lumpur\s*Following up\s*Clear/);
    assert.doesNotMatch(m, /What they asked|plan listed/);
    assert.doesNotMatch(m, /Unaryx test business/, 'cleared rows only on Cleared');
    assert.equal(await p.locator('.pl-contact a[href="mailto:mei@kopikaki.my"]').count(), 1); assert.equal(await p.locator('.pl-contact a[href="https://wa.me/60123456789"]').count(), 1);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leads-all-1440.png` });
    await p.fill('#pl-q', 'lantern'); await p.waitForTimeout(200);
    assert.match(await p.locator('#pl-main').innerText(), /Lantern Studio/); assert.doesNotMatch(await p.locator('#pl-main').innerText(), /Kopi Kaki/);
    await p.fill('#pl-q', ''); await p.waitForTimeout(200);
  });
  await t('Organisers: with a contact first, the rest folded as No contact yet (Show unfolds); Event submitters: State Live / Turned down', async () => {
    await p.locator('[data-pl-k="organiser"]').click(); await p.waitForTimeout(200);
    let m = await p.locator('#pl-main').innerText();
    assert.match(m, /Who\s*Contact\s*City\s*Events\s*Status\s*Riverside Jazz Nights\s*Sam Lim\s*sam@riversidejazz\.au\s*Melbourne\s*12\s*New/);
    assert.match(m, /No contact yet 2\s*Names from event listings\. Show/); assert.doesNotMatch(m, /Sentul Arts/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leads-organisers-1440.png` });
    await p.locator('[data-pl-fold]').click(); await p.waitForTimeout(200); assert.match(await p.locator('#pl-main').innerText(), /Sentul Arts Collective/);
    await p.locator('[data-pl-k="event_submission"]').click(); await p.waitForTimeout(200);
    m = await p.locator('#pl-main').innerText();
    assert.match(m, /Who\s*Event\s*Contact\s*State\s*Lantern Studio[\s\S]*Paper lanterns workshop[\s\S]*Live[\s\S]*Pop-up Pasar[\s\S]*Night pasar[\s\S]*Turned down/);
    assert.doesNotMatch(m, /email not confirmed/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leads-submitters-1440.png` });
    await p.locator('[data-pl-k="all"]').click(); await p.waitForTimeout(200);
  });
  await t('Clear with a reason: it leaves the list, Undo brings it back; Cleared lists it with Bring back', async () => {
    await p.locator('[data-pl-clear="event_submission-s2"]').click(); await p.waitForTimeout(200);
    assert.match(await p.locator('#pl-pop').innerText(), /Clear Pop-up Pasar\?\s*Test\s*Not a lead\s*Duplicate\s*Done\s*Clear/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leads-clear-1440.png` });
    await p.locator('#pl-pop [data-pl-why="duplicate"]').click(); await p.locator('#pl-pop [data-pl-go]').click(); await p.waitForTimeout(400);
    assert.deepEqual((await calls('panel_lead_update')).pop(), { p_kind: 'event_submission', p_lead_id: 's2', p_patch: { hidden: true, hidden_reason: 'duplicate' } });
    assert.doesNotMatch(await p.locator('#pl-main').innerText(), /Pop-up Pasar/);
    assert.match(await p.locator('#pl-toast').innerText(), /Cleared Pop-up Pasar\s*Undo/);
    await p.locator('#pl-toast button').click(); await p.waitForTimeout(400);
    assert.deepEqual((await calls('panel_lead_update')).pop(), { p_kind: 'event_submission', p_lead_id: 's2', p_patch: { hidden: false } });
    assert.match(await p.locator('#pl-main').innerText(), /Pop-up Pasar/);
    await p.locator('[data-pl-k="cleared"]').click(); await p.waitForTimeout(200);
    assert.match(await p.locator('#pl-main').innerText(), /Who\s*Kind\s*Why\s*Cleared\s*Unaryx test business\s*Brian\s*Business\s*Test[\s\S]*Bring back/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leads-cleared-1440.png` });
    await p.locator('[data-pl-back="business_chat-b9"]').click(); await p.waitForTimeout(400);
    assert.deepEqual((await calls('panel_lead_update')).pop(), { p_kind: 'business_chat', p_lead_id: 'b9', p_patch: { hidden: false } });
    await p.locator('[data-pl-k="all"]').click(); await p.waitForTimeout(200);
  });
  await t('a lead opened: its address, Email / WhatsApp / Copy all, Details, Add details (phone, contact name, Contacted chips + when, note); Contacted moves New to Following up; Save writes one panel_lead_update', async () => {
    await p.locator('[data-pl-row="organiser-o1"] td:first-child').click(); await p.waitForTimeout(300);
    assert.equal(await path(), '/panel/leads/organiser-o1');
    const sd = await p.locator('#pl-side').innerText();
    assert.match(sd, /Riverside Jazz Nights\s*Close\s*Organiser\s*New\s*Email\s*Copy all\s*Details\s*Name\s*Sam Lim\s*Email\s*sam@riversidejazz\.au\s*City\s*Melbourne, Australia[\s\S]*Add details\s*Phone\s*Contact name\s*Contacted\s*WhatsApp\s*Email\s*Call\s*In person\s*Note\s*Status\s*New\s*Following up\s*Live\s*Not now\s*Save\s*Clear/);
    await p.fill('#pl-phone', '+61 400 111 222'); await p.fill('#pl-cname', 'Sam Lim, booker');
    await p.locator('#pl-side [data-pl-via="call"]').click();
    assert.equal(await p.getAttribute('#pl-side [data-pl-st="following_up"]', 'aria-pressed'), 'true', 'contacted moves New to Following up');
    assert.equal(await p.locator('#pl-at').isVisible(), true);
    await p.fill('#pl-note', 'Sending prices tonight.');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leads-open-1440.png` });
    await p.locator('#pl-side [data-pl-save]').click(); await p.waitForTimeout(400);
    assert.deepEqual((await calls('panel_lead_update')).pop(), { p_kind: 'organiser', p_lead_id: 'o1', p_patch: { phone: '+61 400 111 222', contact_name: 'Sam Lim, booker', note: 'Sending prices tonight.', contacted_via: 'call', status: 'following_up', contacted_at: 'now' } });
    assert.match(await p.locator('#dk-side').innerText(), /Leads\s*5\s*Places/, 'the New count drops (6 after Bring back, 5 once this one is Following up)');
    await p.reload(); await p.waitForTimeout(1500); assert.equal(await p.locator('#pl-side').isVisible(), true, 'a lead’s address opens it');
  });
  await t('phone: cards with Email / WhatsApp buttons, tabs scroll, no sideways page scroll', async () => {
    await p.setViewportSize({ width: 390, height: 844 }); await p.goto(root + '/panel/leads?fixture=1'); await p.waitForTimeout(1500);
    assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leads-390.png`, fullPage: true });
    await p.setViewportSize({ width: 1440, height: 900 });
  });
  await t('no page errors', async () => { assert.deepEqual(errs, []); });
  await ctx.close(); await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w440 checks pass\n');
process.exit(bad ? 1 : 0);
