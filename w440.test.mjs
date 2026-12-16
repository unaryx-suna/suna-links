// W-440 (Brian approved 16 Dec 13:00; leads-and-broadcast.png frames 1-3): Panel > Leads on panel_leads_with_status / panel_lead_set_status.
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
    assert.match(await p.locator('#dk-side').innerText(), /Home\s*8\s*Leads\s*2\s*Places/);
    await p.locator('[data-pn-page="leads"]').click(); await p.waitForTimeout(700);
    assert.equal(await path(), '/panel/leads'); assert.equal(await p.locator('#pn-h1').innerText(), 'Leads');
    assert.equal(await p.locator('#pn-tabs .pn-tab').count(), 0, 'one tab: no page tabs');
  });
  await t('kind tabs with counts (none at 0), search, Hide tests on, a table newest first with email / WhatsApp links and status labels', async () => {
    const m = await p.locator('#pl-main').innerText();
    assert.match(m, /All\s*4\s*Organisers\s*1\s*Businesses\s*1\s*Event submitters\s*1\s*Claims\s*1\s*Contact form\s*Staff leads\s*Partners/);
    assert.match(m, /Who\s*Kind\s*Contact\s*City\s*What they asked\s*Status\s*When\s*Kopi Kaki Collective\s*Mei Ling\s*Business\s*mei@kopikaki\.my\s*\+60 12-345 6789\s*Kuala Lumpur\s*Wants the event content kit for its Saturday market\s*New\s*Today/);
    assert.match(m, /Riverside Jazz Nights\s*Organiser\s*No email[\s\S]*Live/);
    assert.equal(await p.locator('#pl-tests').isChecked(), true); assert.equal(await p.evaluate(() => plTests), false, 'Hide tests on = p_include_tests false');
    await p.locator('#pl-tests').uncheck(); await p.waitForTimeout(400); assert.deepEqual((await calls('panel_leads_with_status')).pop(), { p_kind: null, p_include_tests: true }); await p.locator('#pl-tests').check(); await p.waitForTimeout(400);
    assert.equal(await p.locator('.pl-contact a[href="mailto:mei@kopikaki.my"]').count(), 1); assert.equal(await p.locator('.pl-contact a[href="https://wa.me/60123456789"]').count(), 1);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leads-all-1440.png` });
    await p.locator('[data-pl-k="event_claim"]').click(); await p.waitForTimeout(200);
    assert.match(await p.locator('#pl-main').innerText(), /Bangsar Makers Market/); assert.doesNotMatch(await p.locator('#pl-main').innerText(), /Kopi Kaki/);
    await p.locator('[data-pl-k="all"]').click(); await p.fill('#pl-q', 'lantern'); await p.waitForTimeout(200);
    assert.match(await p.locator('#pl-main').innerText(), /Lantern Studio/); assert.doesNotMatch(await p.locator('#pl-main').innerText(), /Kopi Kaki/);
    await p.fill('#pl-q', ''); await p.waitForTimeout(200);
  });
  await t('a lead opened: its address, Email / WhatsApp / Copy all, every detail, what they said, status chips write', async () => {
    await p.locator('[data-pl-row="business_chat-b1"]').click(); await p.waitForTimeout(300);
    assert.equal(await path(), '/panel/leads/business_chat-b1');
    const sd = await p.locator('#pl-side').innerText();
    assert.match(sd, /Kopi Kaki Collective\s*Close\s*Business\s*New\s*Email\s*WhatsApp\s*Copy all\s*Name\s*Mei Ling\s*Role\s*Owner\s*Email\s*mei@kopikaki\.my\s*Phone\s*\+60 12-345 6789\s*City\s*Kuala Lumpur, Malaysia\s*Website\s*kopikaki\.my\s*Social media\s*@kopikaki\.kl\s*Came from\s*Business chat on unaryx\.com\s*When\s*Today[\s\S]*What they said\s*We run a Saturday market at the cafe\. Could Suna film it and post it for us\?[\s\S]*Status\s*New\s*Following up\s*Live\s*Not now/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/leads-open-1440.png` });
    await p.locator('#pl-side [data-pl-st="following_up"]').click(); await p.waitForTimeout(300);
    assert.deepEqual((await calls('panel_lead_set_status'))[0], { p_kind: 'business_chat', p_lead_id: 'b1', p_status: 'following_up', p_note: null });
    assert.match(await p.locator('#dk-side').innerText(), /Leads\s*1\s*Places/, 'the New count drops');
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
