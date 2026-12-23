// P-006 (Brian approved 23 Dec 01:05; Figma 4055:1098): the side menu is six items; Campaigns holds What's happening, Events, Scan and
// Earn, Money (and Explore Malaysia, Home page spot) as tabs, old addresses still open; What's happening: list, editor, live item.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p006');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const L = new Function(html.split('/* P006-LOGIC-START */')[1].split('/* P006-LOGIC-END */')[0] + '; return { wnState, wnDates, wnWho, wnPct, wnCheck, wnTime, wnLink, dtpDay, dtpHour, dtpHours, dtpMonth, dtpStep };')();
const now = Date.parse('2026-12-23T07:00:00Z');
await t('state, dates, who and percent read as the frame does', () => {
  const r = { starts_at: '2026-12-01T01:00:00Z', ends_at: '2027-01-31T15:00:00Z', active: true };
  assert.equal(L.wnState(r, now), 'live'); assert.equal(L.wnState({ ...r, draft: true }, now), 'draft'); assert.equal(L.wnState({ ...r, active: false }, now), 'ended'); assert.equal(L.wnState({ ...r, ends_at: '2026-12-21T15:00:00Z' }, now), 'ended'); assert.equal(L.wnState({ ...r, starts_at: '2027-01-23T01:00:00Z' }, now), 'coming');
  assert.equal(L.wnDates(r, now), '1 Dec to 31 Jan'); assert.equal(L.wnDates({ ...r, ends_at: null }, now), 'No end date'); assert.equal(L.wnTime('2026-12-20T08:10:00Z'), 'Sun 20 Dec at 4:10 PM'); assert.equal(L.wnTime('2026-12-01T01:00:00Z'), 'Tue 1 Dec at 9 AM');
  assert.equal(L.wnWho({ audience: 'earn_members', city: 'Kuala Lumpur' }), 'Scan and Earn members in Kuala Lumpur'); assert.equal(L.wnWho({ audience: 'everyone', country_code: 'MY' }), 'Everyone in Malaysia'); assert.equal(L.wnWho({ audience: 'everyone' }), 'Everyone');
  assert.equal(L.wnPct({ saw_count: 312, tapped_count: 48 }), '15%'); assert.equal(L.wnPct({ saw_count: 0, tapped_count: 0 }), '');
});
await t('what stops a save; a draft needs only a title; links stay on unaryx.com', () => {
  assert.deepEqual(L.wnCheck({ title: ' ' }, true), { title: 'Add a title.' }); assert.deepEqual(L.wnCheck({ title: 'A', button_text: 'Go' }, true), {});
  assert.ok(L.wnCheck({ title: 'A', button_text: 'Go' }, false, now).target); assert.ok(L.wnCheck({ title: 'A', place: 'city' }, false, now).city);
  assert.ok(L.wnCheck({ title: 'A', starts_at: '2027-01-02T00:00:00Z', ends_at: '2027-01-01T00:00:00Z' }, false, now).ends); assert.ok(L.wnCheck({ title: 'A', ends_at: '2026-12-01T00:00:00Z' }, false, now).ends);
  assert.equal(L.wnLink('https://unaryx.com/kl'), true); for (const x of ['http://unaryx.com/', 'https://unaryx.com.evil.co/', 'https://evil.co/unaryx.com', 'javascript:alert(1)']) assert.equal(L.wnLink(x), false, x);
});
await t('our picker: days, half hours, months from Monday, leap years', () => {
  assert.equal(L.dtpDay('2027-01-23', now), 'Sat 23 Jan'); assert.equal(L.dtpDay('2028-02-29', now), 'Tue 29 Feb 2028'); assert.equal(L.dtpHour('09:00'), '9 AM'); assert.equal(L.dtpHour('22:30'), '10:30 PM'); assert.equal(L.dtpHour('00:00'), '12 AM'); assert.equal(L.dtpHour('12:00'), '12 PM');
  assert.equal(L.dtpHours('').length, 48); assert.equal(L.dtpHours('18:22').length, 49); const m = L.dtpMonth('2027-01'); assert.equal(m.indexOf('2027-01-01'), 4, '1 Jan 2027 is a Friday'); assert.equal(m.length, 35); assert.equal(L.dtpMonth('2028-02').filter(Boolean).length, 29); assert.equal(L.dtpStep('2026-12', 1), '2027-01'); assert.equal(L.dtpStep('2027-01', -1), '2026-12');
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[(p.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const panel = async (theme, w, path = '/panel', q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1600); return { ctx, p }; };
  const shot = async (p, n) => { if (SHOTS) { await p.waitForTimeout(250); await p.screenshot({ path: SHOTS + '/' + n + '.png' }); } };
  const at = (p) => p.evaluate(() => location.pathname), wide = (p) => p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);

  await t('six items in the side menu; the count on Campaigns is the sum of its tabs', async () => {
    const { ctx, p } = await panel('dark', 1440);
    assert.deepEqual(await p.$$eval('#dk-side [data-pn-page]', (e) => e.map((x) => x.dataset.pnPage)), ['home', 'business', 'leads', 'places', 'campaigns', 'team']);
    await p.locator('[data-pn-page="campaigns"]').click(); await p.waitForTimeout(700);
    assert.equal(await at(p), '/panel/campaigns'); assert.equal(await p.innerText('#pn-h1'), 'Campaigns');
    assert.deepEqual(await p.$$eval('#pn-sec .pn-tab', (e) => e.map((x) => x.firstChild.textContent)), ['What’s happening', 'Events', 'Scan and Earn', 'Money', 'Explore Malaysia', 'Home page spot']);
    const n = (s) => p.$$eval(s, (e) => e.reduce((a, x) => a + Number(x.textContent), 0)); assert.match(await p.innerText('[data-pn-sec="earn"]'), /Scan and Earn\s*5/, 'counted before it is opened'); assert.equal(await n('[data-pn-page="campaigns"] .n'), await n('#pn-sec .pn-n'));
    await ctx.close();
  });
  await t('each moved tab opens whole; old addresses open the right tab; reload and Back work', async () => {
    const { ctx, p } = await panel('dark', 1440);
    await p.locator('[data-pn-page="campaigns"]').click(); await p.waitForTimeout(500);
    for (const [k, path, name] of [['events', '/panel/events', 'Events'], ['earn', '/panel/earn', 'Scan and Earn'], ['money', '/panel/money', 'Money'], ['explore', '/panel/explore', 'Explore Malaysia'], ['sitec', '/panel/campaigns/home', 'Home page spot']]) {
      await p.locator('[data-pn-sec="' + k + '"]').click(); await p.waitForTimeout(900); assert.equal(await at(p), path); assert.match(await p.innerText('#pn-sec .on'), new RegExp('^' + name)); assert.equal(await p.locator('#dk-side .on').getAttribute('data-pn-page'), 'campaigns');
      if (['events', 'earn', 'money'].includes(k)) await shot(p, k + '-dark-1440');
    }
    await p.goBack(); await p.waitForTimeout(600); assert.equal(await at(p), '/panel/explore'); await ctx.close();
    for (const [path, pane, sec, tab] of [['/panel/events/organisers', 'orgs', 'events', 'Organisers'], ['/panel/earn/venues', 'earn', 'earn', 'Venues'], ['/panel/money/payments', 'payments', 'money', 'Ticket payments'], ['/panel/explore', 'explore', 'explore', ''], ['/panel/campaigns/home', 'sitec', 'sitec', ''], ['/panel/campaigns', 'whats', 'whats', '']]) {
      const x = await panel('dark', 1440, path); assert.equal(await at(x.p), path); assert.equal(await x.p.locator('#pane-' + pane).isVisible(), true, path); assert.equal(await x.p.locator('#pn-sec .on').getAttribute('data-pn-sec'), sec); if (tab) assert.match(await x.p.innerText('#pn-tabs .on'), new RegExp(tab)); await x.ctx.close();
    }
  });
  await t('before the server part is live: no What’s happening tab, Campaigns opens Events, no errors', async () => {
    const { ctx, p } = await panel('dark', 1440, '/panel/campaigns', '&nowhats=1');
    assert.equal(await p.locator('[data-pn-sec="whats"]').count(), 0); assert.equal(await at(p), '/panel/events'); assert.equal(await p.locator('#pane-suna').isVisible(), true);
    await p.locator('[data-pn-page="team"]').click(); await p.waitForTimeout(400); await p.locator('[data-pn-page="campaigns"]').click(); await p.waitForTimeout(500); assert.equal(await at(p), '/panel/events'); await ctx.close();
  });
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(theme + ' ' + w + ': list, chips, editor, live item; no sideways scroll; text 14 px or more', async () => {
    const { ctx, p } = await panel(theme, w, '/panel/campaigns'), tag = theme + '-' + w;
    assert.equal(await p.locator('button.wn-row').count(), 5); assert.ok(await wide(p)); await shot(p, 'list-' + tag);
    const all = await p.innerText('.wn-list'); assert.match(all, /Scan and Earn members in Kuala Lumpur/); assert.match(all, /No end date/); if (w > 900) assert.match(all, /1,904/);
    for (const [k, n] of [['live', 2], ['coming', 1], ['ended', 1], ['draft', 1], ['all', 5]]) { await p.locator('[data-wn-chip="' + k + '"]').click(); assert.equal(await p.locator('button.wn-row').count(), n, k); }
    await p.locator('#pn-act').click(); await p.waitForTimeout(500); assert.equal(await p.innerText('#wn-h'), 'New item'); assert.equal(await p.innerText('#wn-n'), '1,240 people today');
    await p.fill('#wn-title', 'Explore Malaysia starts 30 Jan'); await p.fill('#wn-line', 'A new town to explore every round.'); await p.fill('#wn-btn', 'See the rounds'); await p.selectOption('#wn-at', 'screen:explore_malaysia'); 
    const nx = L.dtpStep(new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 7), 1), D23 = nx + '-23', words = L.dtpDay(D23); assert.equal(await p.locator('#wn-side input[type^="date"]').count(), 0, 'never the browser’s own box'); assert.equal(await p.innerText('#wn-from'), 'Now'); assert.equal(await p.innerText('#wn-to'), 'No end date'); if (w < 600) await p.locator('#wn-to').scrollIntoViewIfNeeded(); await shot(p, 'editor-no-end-' + tag);
    await p.locator('#wn-from [data-dtp="d"]').click(); await p.locator('#wn-from [data-dtp-mon="1"]').click(); assert.ok(await wide(p)); await p.locator('#wn-from [data-dtp-day="' + D23 + '"]').click(); assert.equal((await p.innerText('#wn-from')).replace(/\s+/g, ' '), words + ' 9 AM');
    await p.locator('#wn-to [data-dtp="d"]').click(); assert.equal(await p.locator('#wn-to [data-dtp-day="' + nx + '-22"]').isDisabled(), true, 'no end before the start'); await p.locator('#wn-to [data-dtp-day="' + nx + '-23"]').click(); await p.locator('#wn-to [data-dtp="t"]').click(); await p.locator('#wn-to [data-dtp-hm="22:30"]').click(); assert.match(await p.innerText('#wn-to'), /10:30 PM/);
    await p.locator('#wn-to [data-dtp="t"]').click(); await p.waitForTimeout(200); assert.ok(await p.$eval('.dtp-t', (e) => { const b = e.querySelectorAll('button'), a = b[0].getBoundingClientRect(), c = b[1].getBoundingClientRect(), on = e.querySelector('[aria-selected="true"]').getBoundingClientRect(), box = e.getBoundingClientRect(); return c.top > a.top + 30 && a.width > 100 && on.top >= box.top && on.bottom <= box.bottom; }), 'one time a line, the picked one in view'); await shot(p, 'time-' + tag); await p.keyboard.press('Escape'); assert.equal(await p.locator('.dtp-pop').count(), 0); assert.equal(await p.locator('#wn-side').isVisible(), true, 'Escape shuts the list, not the editor'); await p.locator('#wn-to [data-dtp="d"]').click(); await p.locator('#wn-to [data-dtp-no]').click(); assert.equal(await p.innerText('#wn-to'), 'No end date');
    await p.locator('#wn-from [data-dtp="d"]').click(); await p.waitForTimeout(200); const tiny = await p.$$eval('.dtp *', (e) => e.filter((x) => x.offsetParent && x.textContent.trim() && parseFloat(getComputedStyle(x).fontSize) < 14).length); assert.equal(tiny, 0); await shot(p, 'calendar-' + tag); await p.locator('#wn-title').click(); assert.equal(await p.locator('.dtp-pop').count(), 0, 'a tap elsewhere shuts it');
    await p.locator('[data-wn-place="MY"]').click(); await p.locator('#wn-big').check(); await p.waitForTimeout(300); assert.equal(await p.innerText('#wn-n'), '1,120 people today'); assert.equal(await p.innerText('[data-wn="go"]'), 'Schedule for ' + words.replace(/^\w+ /, '')); assert.equal(await p.locator('.wn-card').count(), 2); await shot(p, 'editor-' + tag);
    const small = await p.$$eval('#wn-side *', (e) => e.filter((x) => x.offsetParent && [...x.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && parseFloat(getComputedStyle(x).fontSize) < 14).map((x) => x.className + ':' + x.textContent.slice(0, 20))); assert.deepEqual(small, []);
    await p.locator('[data-wn="go"]').click(); assert.match(await p.innerText('#wn-ft'), /This sends a push to 1,120 people\./); assert.ok((await p.innerText('#wn-ft')).includes('It goes on ' + words + ' at 9 AM and can’t be taken back.')); assert.equal(await p.evaluate(() => (window.__wn || []).filter((x) => x[0] === 'whats_happening_save').length), 0, 'nothing sent before the yes'); await shot(p, 'ask-' + tag);
    await p.locator('[data-wn="yes"]').click(); await p.waitForTimeout(500); const sv = await p.evaluate(() => window.__wn.filter((x) => x[0] === 'whats_happening_save').pop()[1].p);
    assert.equal(sv.draft, false); assert.equal(sv.country_code, 'MY'); assert.equal(sv.big, true); assert.equal(sv.starts_at, D23 + 'T09:00:00+08:00'); assert.equal(sv.ends_at, null); assert.equal(sv.button_target, 'screen:explore_malaysia'); assert.equal(await p.locator('button.wn-row').count(), 6); assert.equal(await p.locator('#wn-side').isVisible(), false);
    await p.locator('button.wn-row', { hasText: 'Earn RM1' }).click(); await p.waitForTimeout(500); const s = await p.innerText('#wn-bd'); assert.match(s, /312\s*Saw it\s*48\s*Tapped\s*15%\s*Tapped of those who saw/); assert.match(s, /Brian changed the line/); assert.ok(await wide(p)); await shot(p, 'live-' + tag);
    await p.locator('[data-wn="end"]').click(); assert.match(await p.innerText('#wn-ft'), /End it now\?/); assert.equal(await p.evaluate(() => window.__wn.filter((x) => x[0] === 'whats_happening_end').length), 0);
    await p.locator('[data-wn="end-yes"]').click(); await p.waitForTimeout(500); await p.locator('[data-wn-chip="ended"]').click(); assert.equal(await p.locator('button.wn-row').count(), 2);
    await ctx.close();
  });
  await t('drafts, closing with changes, and a failed save', async () => {
    const { ctx, p } = await panel('dark', 1440, '/panel/campaigns');
    await p.locator('#pn-act').click(); await p.locator('[data-wn="go"]').click(); assert.match(await p.innerText('#wn-side'), /Add a title\./);
    await p.fill('#wn-title', '<b>Fair</b>'); await p.keyboard.press('Escape'); assert.match(await p.innerText('#wn-ft'), /Close without saving\?/); await p.locator('[data-wn="no"]').click();
    await p.evaluate(() => { const r = db.rpc.bind(db); window.__r = r; db.rpc = (n, a) => (n === 'whats_happening_save' ? Promise.resolve({ error: { message: 'x' } }) : r(n, a)); });
    await p.locator('[data-wn="draft"]').click(); await p.waitForTimeout(200); assert.match(await p.innerText('#wn-ft'), /Didn’t save\. Try again\./); assert.equal(await p.inputValue('#wn-title'), '<b>Fair</b>', 'the words stay');
    await p.evaluate(() => { db.rpc = window.__r; }); await p.locator('[data-wn="draft"]').click(); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => window.__wn.pop()[1].p.draft), true); assert.match(await p.innerText('.wn-list'), /<b>Fair<\/b>/, 'shown as text');
    await ctx.close();
  });
  await t('phone: the Menu sheet has the six items; the bar says Campaigns', async () => {
    const { ctx, p } = await panel('dark', 390, '/panel/earn/venues'); assert.equal(await p.innerText('#pn-title'), 'Campaigns'); assert.ok(await wide(p)); await shot(p, 'earn-venues-dark-390');
    await p.locator('#btn-menu').click(); await p.waitForTimeout(300); assert.equal(await p.locator('#pn-sheet .pn-row').count() >= 6, true); assert.match(await p.innerText('#pn-sheet'), /Home[\s\S]*Business[\s\S]*Leads[\s\S]*Places[\s\S]*Campaigns[\s\S]*Team/); assert.doesNotMatch(await p.innerText('#pn-sheet'), /Money|Explore/); await shot(p, 'menu-dark-390'); await ctx.close();
  });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n✗ ' + bad + ' failed\n' : '\n✓ p006 checks pass\n');
process.exit(bad ? 1 : 0);
