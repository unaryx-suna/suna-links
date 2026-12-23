// P-001 (Dex 20 Dec 20:4x, Brian: 'a lot of things are broken ... Test data is everywhere'): the full Panel fix pass.
// Logic: the test-data rule, the missing line, start and end dates, the photo check, Leads merged by organisation,
// money only in MYR, the plain review line. Browser (fixture ?p001=1, light and dark, 1440 and 390): Waiting on you is one
// list with Approve on a photo-only listing, no AI words, the empty line only when empty, Fix it myself with start and end
// dates, a JPG upload says 'Photo added', a bad file says why; reported user by @name with a profile link; no test row
// with the switch off; Inbox names; Business payroll; Leads one row per organisation; Places > Review first rows fast.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('p001');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const w315 = cut('/* W315-LOGIC-START */', '/* W315-LOGIC-END */');

await t('test rule: testers, QA names, QA venues and events, QA staff; the switch', () => {
  const store = {}; const localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
  const L = new Function('localStorage', 'db', w315 + '\nreturn { pnTestUser, pnTestEvent, pnTestVenue, pnTestStaff, pnHideTest, pnShowTest, setT: (x) => { pnTesters = x; } };')(localStorage, {});
  L.setT({ ids: new Set(['u1']), names: new Set(['booak55']) });
  assert.equal(L.pnTestUser({ username: 'suna_qa' }), true); assert.equal(L.pnTestUser({ username: 'sunaqa1' }), true);
  assert.equal(L.pnTestUser({ username: 'user:booak55' }), true, 'a tester by name from the tester list');
  assert.equal(L.pnTestUser({ id: 'u1' }), true); assert.equal(L.pnTestUser({ email: 'demo@travelmug.app' }), true);
  assert.equal(L.pnTestUser({ username: 'liyana' }), false);
  assert.equal(L.pnTestEvent({ name: 'QA ticket test (Android QA) - not a real event' }), true); assert.equal(L.pnTestEvent({ name: 'Contest night' }), false);
  assert.equal(L.pnTestEvent({ name: 'Paid gig', is_test: true }), true);
  assert.equal(L.pnTestVenue({ name: '[QA] Suna test venue' }), true); assert.equal(L.pnTestVenue({ name: 'Kopi Kaki Collective' }), false);
  // P-005 (OPS-452 C): 'test' alone never counts; a name that STARTS with '[QA' or 'QA ', a tester's own row, or is_test does
  for (const n of ['NRMA Insurance Pink Test Day 2 - Australia v New Zealand', 'NRMA Insurance Pink Test Day 3 - Australia v New Zealand', 'Boxing Day Test, Day 2', 'Test match', 'Taste test', 'Tea and QA', 'QAnteen night']) assert.equal(L.pnTestEvent({ name: n }), false, n);
  for (const n of ['QA TEST 4 by Suna Ops - please ignore', '[QA test] Claim test', 'qa night', ' [qa] x']) assert.equal(L.pnTestEvent({ name: n }), true, n);
  assert.equal(L.pnTestEvent({ name: 'Paper lanterns', user_id: 'u1' }), true, 'a tester submitted it'); assert.equal(L.pnTestEvent({ name: 'Paper lanterns', organiser: { name: '[QA] Org' } }), true);
  assert.equal(L.pnTestVenue({ name: 'Taste Test Kitchen' }), false); assert.equal(L.pnTestVenue({ name: 'Kopi', created_by: 'u1' }), true);
  assert.equal(L.pnTestStaff({ id: 'u1', name: 'Brian' }), true, 'a tester account'); assert.equal(L.pnTestStaff({ name: 'Test Lee' }), false);
  assert.equal(L.pnTestStaff({ name: 'Suna QA' }), true); assert.equal(L.pnTestStaff({ name: 'Liyana Kim' }), false);
  assert.deepEqual(L.pnHideTest([{ name: 'QA x' }, { name: 'Real' }], L.pnTestEvent).map((x) => x.name), ['Real']);
  store['suna-panel-show-test'] = '1'; assert.equal(L.pnHideTest([{ name: 'QA x' }, { name: 'Real' }], L.pnTestEvent).length, 2);
});
await t('Waiting on you words: photo-only is approvable with one plain line; other gaps say what to add', () => {
  const L = new Function(w315 + '\nreturn { wtMissLine, wtPhotoOnly, wtPhotoCheck, wtWhenFrom };')();
  assert.equal(L.wtPhotoOnly([['photo', 'No photo']]), true); assert.equal(L.wtPhotoOnly([['photo', 'No photo'], ['pin', 'No pin']]), false);
  assert.equal(L.wtMissLine([['photo', 'No photo']]), 'No photo. Add one, or approve without it.');
  assert.equal(L.wtMissLine([['photo', 'No photo'], ['price', 'No price']]), 'No photo, no price. Add the price, then approve.');
  assert.equal(L.wtMissLine([['pin', 'No pin']]), 'No pin. Add the pin, then approve.');
  assert.equal(L.wtPhotoCheck({ type: 'image/jpeg', size: 2e6, name: 'a.jpg' }), '');
  assert.equal(L.wtPhotoCheck({ type: 'image/png', size: 11 * 1024 * 1024, name: 'a.png' }), 'Couldn’t upload. Try a JPG or PNG under 10 MB.');
  assert.equal(L.wtPhotoCheck({ type: 'application/pdf', size: 1e5, name: 'a.pdf' }), 'Couldn’t upload. Try a JPG or PNG under 10 MB.');
  const said = []; const say = (m) => said.push(m), tz = 'Asia/Singapore';
  assert.deepEqual(L.wtWhenFrom('2026-12-04', '16:00', '2027-02-12', '18:00', tz, say), { start_time: '2026-12-04T08:00:00.000Z', end_time: '2027-02-12T10:00:00.000Z' }, 'a run keeps its end date');
  assert.deepEqual(L.wtWhenFrom('2026-12-04', '22:00', '', '01:00', tz, say), { start_time: '2026-12-04T14:00:00.000Z', end_time: '2026-12-04T17:00:00.000Z' }, 'past midnight on the same date: the next morning');
  assert.equal(L.wtWhenFrom('2026-12-04', '16:00', '2026-12-01', '18:00', tz, say), null); assert.equal(said.pop(), 'The end date is before the start.');
});
await t('copy: no AI group, no Send to AI, no "Nothing goes live" over an empty list; Feedback chip gone; campaign example has no amount', () => {
  assert.doesNotMatch(html, /AI can fix <span/); assert.doesNotMatch(html, /id="wt-sendall"/);
  assert.doesNotMatch(w315, /Send to AI turns on soon/); assert.doesNotMatch(w315, /What AI will do/);
  assert.doesNotMatch(html, /\['feedback', 'Feedback'\], \['test'/);
  assert.doesNotMatch(html, /'RM3 for your first venue'\)/);
  assert.doesNotMatch(html, /Show test payments/);
});
await t('Leads: one row per organisation, kinds as labels; a no-name row shows its email', () => {
  const L = new Function('plKey', cut('/* P-001 (12): one row per organisation.', 'function plShown()') + '\nreturn { plMerge, plWho };')((r) => r.kind + '-' + r.id);
  const rows = L.plMerge([{ id: 1, kind: 'organiser', org: 'National Library Board Singapore' }, { id: 2, kind: 'event_submission', org: 'National Library Board  singapore', email: 'nlb@example.sg' },
    { id: 3, kind: 'organiser', org: 'The Square @ Jaya One' }, { id: 4, kind: 'contact_form', email: 'hi@example.my' }]);
  assert.equal(rows.length, 3); assert.deepEqual(rows[0]._kinds, ['organiser', 'event_submission']); assert.equal(rows[0].email, 'nlb@example.sg');
  assert.equal(L.plWho(rows[2]), 'hi@example.my');
});
await t('Business: money only when the row says MYR; Places review line in plain words', () => {
  const bz = new Function('bzData', html.slice(html.indexOf('const bzNum = '), html.indexOf('const bzRM = ')) + '\nreturn bzNum;');
  const n = bz({ feed: { payroll_monthly: { unit: 'months', value: '8.9' }, owed_to_brian: { unit: 'MYR', value: '3209.94' } } });
  assert.equal(n('payroll_monthly', 'MYR'), null); assert.equal(n('payroll_monthly'), 8.9); assert.equal(n('owed_to_brian', 'MYR'), 3209.94);
  const R = new Function('hiddenLine', cut('/* REVIEW-LOGIC-START */', '/* REVIEW-LOGIC-END */') + '\nreturn { rvLine };')(() => '');
  assert.equal(R.rvLine({ saves: 3, operating_hours: {}, hours_source: 'admin', cover_image_url: null, description: 'x'.repeat(50), tips: 1 }), '3 saves. Not checked yet. Hours from us. Missing: hours source, cover.');
  assert.doesNotMatch(R.rvLine({ saves: 0, last_verified_at: '2026-12-12T00:00:00Z' }), /verified never|nothing missing|hours admin/);
});

let chromium = null;
try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1&p001=1'; const browser = await chromium.launch();
  const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const shot = async (p, name, full) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: !!full }); };
  const panel = async (theme, w, extra) => { const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(([th, ex]) => { try { localStorage.setItem('suna-panel-theme', th); if (ex) localStorage.setItem('suna-panel-show-test', '1'); } catch (e) {} }, [theme, extra]);
    await p.goto(base); await p.waitForTimeout(1200); return { ctx, p, errs }; };
  // A real JPEG, made in the page (1200 x 800), handed to the file input.
  const jpeg = async (p) => Buffer.from(await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 1200; c.height = 800; const g = c.getContext('2d'); g.fillStyle = '#c96'; g.fillRect(0, 0, 1200, 800); g.fillStyle = '#346'; g.fillRect(200, 200, 600, 300);
    const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9)); return Array.from(new Uint8Array(await b.arrayBuffer())); }));
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) {
    const tag = `${theme}-${w}`;
    await t(`Waiting on you ${tag}: one list, Approve on the photo-only run, no AI, no test rows, @name for a reported user`, async () => {
      const { ctx, p, errs } = await panel(theme, w);
      await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900);
      const list = await p.innerText('#wt-need');
      assert.doesNotMatch(await p.innerText('#pane-wait'), /AI can fix|Send all|Send to AI|Nothing needs you/);
      assert.match(list, /Le Petit fixture wine tasting\s*No photo\. Add one, or approve without it\./);
      assert.match(list, /Reported user\s*@fixture-person/); assert.doesNotMatch(list, /booak55|QA |suna_qa|A user\b/);
      assert.equal(await p.evaluate(() => hmRest().some((x) => x[0] === 'g:test')), false);   // P-010: no Test data on Home
      if (w === 1440) assert.ok(await p.$('.wt-row[data-wt="ev:f1f1f1f1-0000-4000-8000-000000000530"] [data-wt-do="approve"]:not([disabled])'), 'Approve on the row');
      await shot(p, `p001-wait-${tag}`, w < 600);
      await p.click('.wt-row[data-wt="ev:f1f1f1f1-0000-4000-8000-000000000530"] .wt-tx'); await p.waitForTimeout(400);
      const pane = await p.innerText('#wt-detail');
      assert.match(pane, /Turn down\s*Fix it myself\s*Approve/); assert.doesNotMatch(pane, /AI/);
      assert.ok(await p.$('#wt-detail [data-wt-do="approve"]:not([disabled])'));
      await p.click('#wt-detail [data-wt-fixme]'); await p.waitForTimeout(500);
      assert.equal(await p.inputValue('#wt-day'), '2026-12-04'); assert.equal(await p.inputValue('#wt-day2'), '2027-02-12');
      assert.match(await p.innerText('.wt-wrow2'), /Starts\s*Fri 4 Dec 2026[\s\S]*Ends\s*Fri 12 Feb 2027/);
      const ov = await p.evaluate(() => { const t = document.getElementById('wt-day-t').getBoundingClientRect(), i = document.getElementById('wt-day'); return { op: getComputedStyle(i).opacity, w: t.width, fits: t.right <= i.getBoundingClientRect().right + 1 }; });
      assert.equal(ov.op, '0', 'the native field never draws its own text over the words'); assert.ok(ov.fits);
      assert.ok(await p.$('#wt-fixme [data-wt-map]') || await p.$('#wt-fixme img.wt-map'), 'a map, not blocks');
      await shot(p, `p001-fixme-${tag}`, w < 600);
      // A bad file says why; a real JPG says Photo added.
      await p.setInputFiles('#wt-photo', { name: 'menu.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') }); await p.waitForTimeout(300);
      assert.equal(await p.innerText('#wt-photo-st'), 'Couldn’t upload. Try a JPG or PNG under 10 MB.');
      await p.setInputFiles('#wt-photo', { name: 'poster.jpg', mimeType: 'image/jpeg', buffer: await jpeg(p) }); await p.waitForTimeout(1500);
      assert.equal(await p.innerText('#wt-photo-st'), 'Photo added');
      assert.ok(await p.$('#wt-detail .wt-drop img'));
      await shot(p, `p001-photo-${tag}`, w < 600);
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await t('Waiting on you: a reported user links to their profile; the empty line shows only when empty', async () => {
    const { ctx, p } = await panel('dark', 1440);
    await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900);
    await p.click('.wt-row[data-wt^="rp:"] .wt-tx'); await p.waitForTimeout(600);
    assert.equal(await p.getAttribute('#wt-detail a[href*="/u/"]', 'href'), 'https://app.unaryx.com/u/fixture-person');
    await p.evaluate(() => { wtItems = []; renderWait(); }); assert.match(await p.innerText('#wt-need'), /^Nothing needs you/);
    await ctx.close();
  });
  for (const [w, theme] of [[390, 'light'], [390, 'dark'], [1440, 'light'], [1440, 'dark']]) await t(`P-005 ${w} ${theme}: both cricket days show under All, count in the badge and list in Events; QA rows and a tester's stay hidden`, async () => {
    const { ctx, p, errs } = await panel(theme, w);
    await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900);
    const need = await p.innerText('#wt-need');
    assert.match(need, /Pink Test Day 2/); assert.match(need, /Pink Test Day 3/); assert.doesNotMatch(need, /QA TEST 4|QA ticket|by a tester/);
    const ev10 = await p.locator('#wt-need .wt-row[data-wt^="ev:"]').count(); await p.evaluate(() => hmGo(null)); assert.equal(await p.innerText('.hm-tile[data-hm-to="hm-events"] b'), String(ev10), 'the tile counts what shows');   // P-010
    await shot(p, `p005-home-${theme}-${w}`, w < 600);
    await p.evaluate(() => switchTab('events')); await p.waitForTimeout(900); const ev = await p.evaluate(() => evRows.map((e) => e.name).join('|'));
    assert.match(ev, /Pink Test Day 2/); assert.match(ev, /Pink Test Day 3/); assert.doesNotMatch(ev, /QA TEST 4|QA ticket|by a tester/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Show test data on: the Test chip and the QA rows come back', async () => {
    const { ctx, p } = await panel('dark', 1440, true);
    await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900);
    await p.evaluate(() => hmGo(null)); assert.match(await p.innerText('#hm-rest'), /Test data/);   // P-010
    await p.evaluate(() => openMenu()); await p.waitForTimeout(200); assert.equal(await p.isChecked('#pn-test'), true);
    await ctx.close();
  });
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`other tabs ${theme} ${w}: Inbox names, Events, Team, Scan and Earn, Business, Leads, Review`, async () => {
    const { ctx, p, errs } = await panel(theme, w); const tag = `${theme}-${w}`;
    await p.evaluate(() => switchTab('inbox')); await p.waitForTimeout(700);
    const ib = await p.innerText('#pane-inbox');
    assert.match(ib, /Reported user\s*@fixture-person/); assert.doesNotMatch(ib, /Post f1f1|user:|booak55|Nothing to do\./);
    assert.equal(await p.$$eval('#pane-inbox [data-ib-done]', (x) => x.length), 0);
    await shot(p, `p001-inbox-${tag}`, w < 600);
    await p.evaluate(() => switchTab('team')); await p.waitForTimeout(700); assert.doesNotMatch(await p.innerText('#pane-team'), /Suna QA|\bSuna\b(?! Panel)/);
    await p.evaluate(() => switchTab('earn')); await p.waitForTimeout(900); const er = await p.innerText('#er-main');
    assert.doesNotMatch(er, /\[QA\]/);
    await shot(p, `p001-earn-${tag}`, w < 600);
    await p.evaluate(() => switchTab('evenues')); await p.waitForTimeout(900); assert.doesNotMatch(await p.innerText('#er-main'), /\[QA\]/);
    await p.evaluate(() => switchTab('biz')).catch(() => {}); await p.waitForTimeout(700);
    if (await p.$('#bz-main')) { const bz = await p.innerText('#bz-main'); assert.match(bz, /Payroll a month\s*Check the sheet/); assert.doesNotMatch(bz, /Payroll a month\s*RM9(?![\d,])/); await shot(p, `p001-business-${tag}`, w < 600); }
    await p.evaluate(() => switchTab('plead')); await p.waitForTimeout(800); const pl = await p.innerText('#pl-main');
    assert.equal((pl.match(/Fixture Library Board/g) || []).length, 1, 'one row per organisation'); assert.doesNotMatch(pl, /No name/);
    await shot(p, `p001-leads-${tag}`, w < 600);
    await p.evaluate(() => switchTab('review')); await p.waitForTimeout(900); const rv = await p.innerText('#rv-list');
    assert.doesNotMatch(rv, /verified never|nothing missing|hours admin|hours —/);
    await shot(p, `p001-review-${tag}`, w < 600);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
if (bad) { console.log(bad + ' failed'); process.exit(1); }
