// P-010 (Brian approved 23 Dec 16:43): Home, priorities first; Inbox holds only reports, requests and feedback; search finds businesses.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p010');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel', q = '&p010=1') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1900);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n, full) => { if (SHOTS) { await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png', fullPage: !!full }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  const rows = (p, sec) => p.$$eval(sec + ' .hm-r', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const rpc = (p, n) => p.evaluate((n) => window.__rpc.filter((x) => x[0] === n).map((x) => x[1]), n);
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`${theme} ${w}: Priorities as the picture, then Inbox`, async () => {
    const { ctx, p } = await panel(theme, w), tag = theme + '-' + w;
    assert.match(await p.innerText('#pn-tabs'), /^Priorities\s*11\s*Inbox\s*3$/);
    assert.deepEqual((await p.$$eval('.hm-tile', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ').trim()))), ['3 New leads', '4 Event requests', '1 Place claims', '3 Paid', '4 Everything else']);
    assert.equal(await p.$eval('.hm-tile', (e) => getComputedStyle(e).backgroundColor), theme === 'dark' ? 'rgb(46, 91, 59)' : 'rgb(90, 68, 200)');
    const ld = await rows(p, '#hm-leads'); assert.equal(ld.length, 3); assert.match(ld[0], /^Kopi Kaki Collective Mei Partner page \d+ \w+ Open$/); assert.match(ld[1], /^Lantern Studio Daniel Business chat/); assert.match(ld[2], /^Rumah Batik Studio Nadia Met by staff/);
    const ev = await rows(p, '#hm-events'); assert.equal(ev.length, 3, 'newest three'); assert.match(ev[0], /^Saturday Market Kopi Kaki Collective \w{3} \d+ \w{3} Turn down Approve$/); assert.match(ev[2], /^Batik for Beginners Rumah Batik Studio .* Turn down Add the pin$/);
    const pd = await rows(p, '#hm-paid'); assert.equal(pd.length, 3); assert.ok(pd.some((x) => /^Partner plan Kedai Kopi Aina RM11,620 Say hello Open$/.test(x)), pd.join('|')); assert.ok(pd.some((x) => /^Event content kit .*RM200 Drafts due \d+ \w{3} Open$/.test(x)), pd.join('|')); assert.ok(pd.some((x) => /^Ticket for Fixture event 1 Hana RM25 Check the payment Open$/.test(x)), pd.join('|'));
    assert.match((await p.innerText('#hm-rest')).replace(/\s+/g, ' '), /1 Event claims Open 1 Listing edits Open/); assert.match(await p.innerText('#hm-rest'), /Payment problems/);
    assert.doesNotMatch(await p.innerText('#pane-wait'), /Waiting on you|undefined|NaN|QA |·|—|Sentul Arts Collective\s+Sam/); assert.ok(await wide(p), 'nothing runs sideways');
    await shot(p, 'priorities-' + tag, true);
    await p.locator('#pn-tabs [data-pn="inbox"]').click(); await p.waitForTimeout(700); assert.equal(await at(p), '/panel/inbox');
    assert.deepEqual((await rows(p, '#hm-reports')), ['Reported post @lina.eats on Kasturi Walk 3 h Open', 'Reported user @nightowl 5 h Open']);
    assert.match((await rows(p, '#hm-reqs'))[0], /^Delete my account mei\.w \d+ \w{3} Open$/);
    assert.match((await p.innerText('#hm-fb')).replace(/\s+/g, ' '), /^Feedback 4 See all$/, 'testers and done ones stay out');
    assert.doesNotMatch(await p.innerText('#pane-inbox'), /Kopi|Sentul|Saturday|RM/, 'no leads, orders or event requests'); assert.ok(await wide(p));
    await shot(p, 'inbox-' + tag, true);
    await p.click('#pn-act'); await p.waitForTimeout(300); assert.equal((await rpc(p, 'panel_home_seen'))[0].p_keys.length, 3); assert.match(await p.innerText('#pn-tabs'), /^Priorities\s*11\s*Inbox$/); assert.equal(await p.isVisible('#pn-act'), false); assert.equal((await rows(p, '#hm-reports')).length, 2, 'read is not the same as decided');
    await ctx.close();
  });
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`${theme} ${w}: every kind of row opens, and can be changed or cleared`, async () => {
    const { ctx, p } = await panel(theme, w), tag = theme + '-' + w, home = async () => { await p.evaluate(() => switchTab('wait')); await p.waitForTimeout(700); }, inbox = async () => { await p.evaluate(() => switchTab('inbox')); await p.waitForTimeout(700); };
    await p.click('#hm-leads .hm-r [data-hm]'); await p.waitForTimeout(900); assert.match(await at(p), /^\/panel\/leads\/[0-9a-f-]{36}$/); assert.match(await p.innerText('#pl-main'), /Kopi Kaki Collective[\s\S]*Next step[\s\S]*Say hello/); await shot(p, 'open-lead-' + tag);
    await home(); await p.click('#hm-events .hm-n'); await p.waitForTimeout(600); assert.equal(await p.innerText('#hm-all-h'), 'Event requests 4'); assert.match(await p.innerText('#wt-detail'), /Saturday Market[\s\S]*Turn down\s*Fix it myself\s*Approve/); await shot(p, 'open-event-' + tag);
    if (w < 600) { await p.click('#wt-detail [data-wt-back]'); await p.waitForTimeout(700); assert.equal(await p.isVisible('#hm-pr'), true, 'Back is Home'); }
    await home(); await p.locator('#hm-paid .hm-r', { hasText: 'Partner plan' }).locator('button').click(); await p.waitForTimeout(400); assert.match(await p.innerText('#hm-page'), /Kedai Kopi Aina[\s\S]*Yearly[\s\S]*RM11,620[\s\S]*Open their page\s*Done/); await shot(p, 'open-plan-' + tag);
    await p.locator('#hm-page .hm-b.go').click(); await p.waitForTimeout(700); assert.equal((await rows(p, '#hm-paid')).length, 2, 'said hello'); assert.equal(await p.isVisible('#hm-page'), false);
    await home(); await p.locator('#hm-paid .hm-r', { hasText: 'Event content kit' }).locator('button').click(); await p.waitForTimeout(700); assert.equal(await at(p), '/panel/payments'); await shot(p, 'open-order-' + tag);
    await home(); await p.locator('#hm-rest .hm-mini', { hasText: 'Payment problems' }).locator('button').click(); await p.waitForTimeout(300); assert.match(await p.innerText('#hm-page'), /Payment problems[\s\S]*Riverside Jazz Nights/); assert.doesNotMatch(await p.innerText('#hm-page'), /TEST/); await p.click('#hm-page .hm-r [data-hm]'); await p.waitForTimeout(300); assert.match(await p.innerText('#hm-page'), /The card was declined/); await p.locator('#hm-page .hm-b.go').click(); await p.waitForTimeout(500);
    assert.equal(await p.isVisible('#hm-pr'), true, 'the last one done goes Home'); assert.doesNotMatch(await p.innerText('#hm-rest'), /Payment problems/);
    await inbox(); await p.click('#hm-reports .hm-r [data-hm]'); await p.waitForTimeout(700); assert.equal(await at(p), '/panel/inbox'); assert.match(await p.innerText('#wt-detail'), /@lina\.eats on Kasturi Walk[\s\S]*Remove the post[\s\S]*Not a problem\s*Fixed/); assert.match(await p.innerText('#pn-tabs'), /Inbox\s*2/, 'opened is read'); await shot(p, 'open-report-' + tag);
    await p.locator('[data-wt-do="hide"]').evaluate((e) => e.scrollIntoView({ block: 'center' })); await shot(p, 'remove-1-button-' + tag); await p.click('[data-wt-do="hide"]'); assert.match(await p.innerText('.cm-box'), /^Remove this post\?\s*Keep it\s*Remove it and tell them$/); await shot(p, 'remove-2-ask-' + tag); await p.click('.cm-box [data-no]'); assert.equal(await p.locator('.cm-box').count(), 0); assert.equal(await p.locator('.wt-toast').count(), 0, 'Keep it does nothing'); await p.click('[data-wt-do="hide"]'); await p.click('.cm-box [data-yes]'); assert.equal((await rpc(p, 'panel_post_remove')).length, 0, 'Undo has its time first'); await p.waitForTimeout(200); assert.match(await p.innerText('.wt-toast'), /^Post removed\s*Undo$/); await shot(p, 'remove-3-note-' + tag); await p.evaluate(() => wtFlush()); await p.waitForTimeout(300);
    assert.deepEqual((await rpc(p, 'panel_post_remove'))[0], { p_post: 'f1f1f1f1-0000-4000-8000-000000006200' }); assert.equal((await rpc(p, 'panel_decide_report'))[0].p_decision, 'actioned');
    await inbox(); await p.click('#hm-reqs .hm-r [data-hm]'); await p.waitForTimeout(300); assert.match(await p.innerText('#hm-page'), /Delete my account\s*mei\.w\s*Suna deletes the account on \d+ \w{3} unless they sign in first\./); await shot(p, 'open-request-' + tag);
    await inbox(); await p.click('#hm-fb [data-hm]'); await p.waitForTimeout(300); assert.equal((await rows(p, '#hm-page')).length, 4); await shot(p, 'feedback-' + tag, true); await p.locator('#hm-page .hm-r', { hasText: 'map goes grey' }).locator('[data-hm^="fb:"]').click(); await p.waitForTimeout(300); assert.match(await p.innerText('#hm-page'), /Something’s broken[\s\S]*hana@example\.test[\s\S]*Reply\s*Done/); await shot(p, 'open-feedback-' + tag);
    await p.locator('#hm-page .hm-b.go').click(); await p.waitForTimeout(300); assert.deepEqual((await rpc(p, 'panel_feedback_set'))[0], { p_id: 'f1f1f1f1-0000-4000-8000-000000006401', p_status: 'done' }); assert.equal((await rows(p, '#hm-page')).length, 3); assert.match(await p.innerText('.hm-more'), /Show 2 done/);
    await p.click('.hm-more button'); assert.equal((await rows(p, '#hm-page')).length, 5); await ctx.close();
  });
  await t('Approve and Turn down on the row; Undo puts it back; a listing with no pin can’t be approved', async () => {
    const { ctx, p } = await panel('dark', 1440);
    await p.click('#hm-events [data-hm-ok]'); await p.waitForTimeout(200); assert.match(await p.innerText('.wt-toast'), /^Approved: Saturday Market\s*Undo$/); assert.match(await p.innerText('#pn-tabs'), /^Priorities\s*10/); assert.match((await rows(p, '#hm-events'))[2], /^Night Pasar/);
    await p.click('.wt-toast button'); await p.waitForTimeout(200); assert.match(await p.innerText('#pn-tabs'), /^Priorities\s*11/); assert.equal(await p.isVisible('#hm-pr'), true);
    await p.click('#hm-events [data-hm-down]'); await p.waitForTimeout(400); assert.equal(await p.isVisible('#wt-why'), true); assert.match(await p.innerText('#wt-detail h2'), /Saturday Market/);
    await p.goBack(); await p.waitForTimeout(900); assert.equal(await p.isVisible('#hm-pr'), true, 'browser back is Home'); assert.equal(await at(p), '/panel');
    await p.locator('.hm-tile', { hasText: 'Paid' }).click(); await p.waitForTimeout(700); assert.ok(await p.evaluate(() => { const r = document.getElementById('hm-paid').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }));
    await ctx.close();
  });
  await t('an empty Home says so; sections and tiles with nothing are left out; the old addresses still open', async () => {
    const { ctx, p } = await panel('light', 390); await p.evaluate(() => { wtItems = []; plRows = []; orRows = []; ibRows = []; tkRows = []; hmBox = { feedback: [], requests: [], seen: [] }; hmDraw(); });
    await p.evaluate(() => pcSet([])); assert.equal((await p.innerText('#hm-pr')).trim(), 'Nothing needs you.'); assert.equal((await p.$$('.hm-tile')).length, 0); assert.equal(await p.textContent('#hm-in'), 'Nothing new.'); await shot(p, 'empty-light-390'); await ctx.close();
    for (const a of ['/panel/inbox', '/panel/feedback']) { const x = await panel('dark', 1440, a); assert.equal(await x.p.isVisible('#pane-inbox'), true, a); await x.ctx.close(); }
    const y = await panel('dark', 1440, '/panel/waiting'); assert.equal(await y.p.isVisible('#pane-wait'), true); await y.ctx.close();
  });
  await t('before its SQL runs: reports still count, no Mark all read, no feedback, nothing breaks', async () => {
    const { ctx, p } = await panel('dark', 1440, '/panel/inbox'); await p.evaluate(() => { hmBox = null; hmDraw(); });
    assert.match(await p.innerText('#pn-tabs'), /Inbox\s*2$/); assert.equal(await p.isVisible('#pn-act'), false); assert.equal((await p.$$('#hm-fb, #hm-reqs')).length, 0); await ctx.close();
  });
  await t('search finds a place, a person, a business, an order and an event, and opens each', async () => {
    const { ctx, p } = await panel('dark', 1440, '/panel/team'); const find = async (q) => { await p.fill('#pn-find-in', ''); await p.fill('#pn-find-in', q); await p.waitForTimeout(1200); return (await p.innerText('#pn-find-res')).replace(/\s+/g, ' '); };
    assert.match(await find('Village Park'), /Places Village Park Restaurant/); assert.match(await find('Kopi Kaki'), /Kopi Kaki Collective Lead, Mei/); assert.match(await find('Fixture Org'), /Businesses Fixture Org Organiser/); assert.match(await find('content kit'), /Orders Event content kit/); assert.match(await find('Hana'), /Orders Hana, FIX-0001/); assert.match(await find('Aina'), /People Aina/); await shot(p, 'search-dark-1440');
    await find('Fixture Org'); await p.locator('.fd-r', { hasText: 'Organiser' }).first().click(); await p.waitForTimeout(900); assert.equal(await at(p), '/panel/events/organisers'); assert.match(await p.innerText('#og-detail'), /Fixture Org/);
    await find('Kopi Kaki'); await p.locator('.fd-r', { hasText: 'Lead, Mei' }).click(); await p.waitForTimeout(700); assert.match(await at(p), /^\/panel\/leads\//); await ctx.close();
  });
  await t('no page errors', async () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
if (bad) { console.log(bad + ' failed'); process.exit(1); }
console.log('all passed');
