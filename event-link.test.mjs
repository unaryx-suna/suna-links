// Dex 27 Dec 13:26: the staff email's link (/field#event=<id>) opens a waiting event on Home with Approve; an event that ends at 12 AM reads as ending that evening.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.stack || e.message).split('\n').slice(0, 9).join('\n       ')); } };
console.log('event-link');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
await t('no words about Event Review anywhere in the Panel', () => assert.doesNotMatch(html, /Event Review|EVENT_REVIEW/));
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p.startsWith('/panel')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, errs = [];
  const open = async (theme, w, path, q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 }, colorScheme: theme }); await ctx.addInitScript((x) => localStorage.setItem('suna-panel-theme', x), theme); const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(root + path + '?fixture=1' + q); await p.waitForTimeout(1500); await p.evaluate(() => { window.__rpc2 = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc2.push([n, a]); return r(n, a); }; }); return { ctx, p }; };
  const shot = async (p, n) => { if (SHOTS) { await p.waitForTimeout(200); await p.screenshot({ path: SHOTS + '/' + n + '.png' }); } };
  const W = 'f1f1f1f1-0000-4000-8000-000000000590', LIVE = W.slice(0, -1) + '1', OVER = W.slice(0, -1) + '2', NONE = W.slice(0, -3) + '999';
  const go = async (theme, w, id, q = '') => open(theme, w, '/field', '&evmid=1' + q + '#event=' + id);
  const card = async (p) => { await p.waitForSelector('#wt-detail [data-wt-act="ok"], #wt-detail .wt-foot', { state: 'visible' }); await p.waitForTimeout(300); const r = await p.evaluate(() => ({ sel: wtSel, tab: pnTab, text: $('wt-detail').innerText.replace(/\s+/g, ' '), hash: location.hash, photo: $('ev-photo-screen').offsetParent !== null })); assert.equal(r.sel, 'ev:' + W); assert.equal(r.tab, 'wait'); assert.match(r.text, /Riverside Night Market/); assert.match(r.text, /Turn down/); assert.match(r.text, /Approve/); assert.equal(r.hash, ''); assert.equal(r.photo, false); return r.text; };
  const photo = async (p) => { await p.waitForSelector('#ev-photo-screen', { state: 'visible' }); return (await p.innerText('#ev-photo-screen')).replace(/\s+/g, ' '); };
  const WHEN = /Fri 22 to Sun 24 Jan, 6 PM to 12 AM/;
  for (const [theme, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) { const g = '-' + theme + '-' + w;
    await t(theme + ' ' + w + ': the email’s link opens the waiting event’s card, and its end reads right', async () => { const { ctx, p } = await go(theme, w, W); try {
      const x = await card(p); assert.match(x, WHEN); assert.doesNotMatch(x, /25 Jan/); await shot(p, 'link-card' + g);
      await p.evaluate(() => { const d = document.getElementById('wt-fixme'); if (d) d.open = true; window.__sv = []; wtSave = async (it, y) => { window.__sv.push(y); }; });
      assert.equal(await p.innerText('#wt-day2'), 'Sun 24 Jan 2027'); assert.equal(await p.innerText('#wt-t2'), 'Midnight'); await p.locator('#wt-day2').scrollIntoViewIfNeeded(); await shot(p, 'link-card-when' + g);
      await p.evaluate(() => $('wt-t2').dispatchEvent(new Event('change', { bubbles: true }))); await p.waitForTimeout(150); const s = await p.evaluate(() => window.__sv.pop()); assert.equal(Date.parse(s.end_time), Date.parse('2027-01-25T00:00:00+08:00'), 'saved again, the end is the same moment'); assert.equal(Date.parse(s.start_time), Date.parse('2027-01-22T18:00:00+08:00'));
    } finally { await ctx.close(); } });
    await t(theme + ' ' + w + ': on the photo screen a waiting event has one button, which opens that card', async () => { const { ctx, p } = await open(theme, w, '/field', '&evmid=1'); try {
      await p.evaluate(async (id) => { switchTab('events'); await loadEventList(); openEventPhoto(id); }, W); const x = await photo(p); assert.match(x, WHEN); assert.match(x, /Approve or turn down/); await shot(p, 'photo-screen' + g);
      assert.ok((await p.locator('#ev-state button').boundingBox()).height >= 44); await p.locator('#ev-state button').click(); await card(p);
    } finally { await ctx.close(); } });
  }
  await t('a live event, one that’s over and one we don’t have open as today', async () => {
    for (const [id, name] of [[LIVE, /Live Night Market/], [OVER, /Finished market/]]) { const { ctx, p } = await go('light', 1440, id); try { const x = await photo(p); assert.match(x, name); assert.doesNotMatch(x, /Approve or turn down/); assert.equal(await p.evaluate(() => pnTab), 'events'); } finally { await ctx.close(); } }
    const { ctx, p } = await go('light', 1440, NONE); try { await p.waitForSelector('#ev-list-note', { state: 'visible' }); assert.match(await p.innerText('#ev-list-note'), /find that event/); } finally { await ctx.close(); }
  });
  await t('Home still loading: the card waits for its own event, never the first in the list', async () => { const { ctx, p } = await open('light', 1440, '/field', '&evmid=1'); try {
    await p.evaluate((id) => { const f = window.fetch; window.fetch = async (...a) => { if (/world_events/.test(String(a[0].url || a[0])) && /status=eq.pending/.test(String(a[0].url || a[0]))) await new Promise((ok) => setTimeout(ok, 1800)); return f(...a); }; wtItems = []; location.hash = '#event=' + id; }, W);
    await p.waitForTimeout(900); assert.notEqual(await p.evaluate(() => (hmView || {}).row), 1, 'no card yet'); await p.waitForTimeout(2200); await card(p);
  } finally { await ctx.close(); } });
  await t('signed out first: the link is still honoured once she’s in', async () => { const { ctx, p } = await open('light', 390, '/field', '&evmid=1&stale=1&authgone=1#event=' + W); try {
    assert.equal(await p.locator('#login').isVisible(), true); assert.match(await p.evaluate(() => location.hash), /^#event=/);
    await p.evaluate(() => showApp({ user: { id: ADMIN_ID(), email: 'fixture@example.test' } })).catch(async () => { await p.evaluate(async () => { const s = await db.from('profiles').select('id').eq('is_admin', true).limit(1); await showApp({ user: { id: s.data[0].id, email: 'fixture@example.test' } }); }); }); await card(p);
  } finally { await ctx.close(); } });
  await t('from Find, and Back doesn’t open it again', async () => { const { ctx, p } = await open('light', 1440, '/panel/leads', '&evmid=1'); try {
    await p.evaluate((id) => fdOpen({ k: 'event', id }), W); await card(p); await p.goBack(); await p.waitForTimeout(500); await p.goBack(); await p.waitForTimeout(900); assert.match(await p.evaluate(() => location.pathname), /^\/panel\/leads/); assert.equal(await p.evaluate(() => pnTab), 'plead');
  } finally { await ctx.close(); } });
  await t('someone who can’t approve gets no line and no button', async () => { const { ctx, p } = await open('light', 1440, '/field', '&evmid=1'); try {
    await p.evaluate(async (id) => { switchTab('events'); await loadEventList(); profile = { ...profile, is_admin: false }; openEventPhoto(id); }, W); const x = await p.innerText('#ev-state'); assert.match(x, /waiting for approval/); assert.doesNotMatch(x, /Approve/); assert.equal(await p.locator('#ev-state button').count(), 0); assert.equal(await p.evaluate((id) => evReview(id), W), false);
  } finally { await ctx.close(); } });
  await t('Events and the week read the same dates; the editor keeps Midnight and can save it', async () => { const { ctx, p } = await open('light', 1440, '/panel/events', '&evmid=1'); try {
    await p.evaluate(async () => { switchTab('events'); await loadEventList(); }); assert.match(await p.evaluate((id) => evDateLine(evRows.find((x) => x.id === id)), W), WHEN); await p.evaluate(() => { evFilter = 'all'; $('ev-search').value = 'Night Market'; renderEventList(); }); assert.match((await p.innerText('#ev-list')).replace(/\s+/g, ' '), WHEN); await shot(p, 'events-list-light-1440');
    const r = await p.evaluate((id) => { const e = { ...evRows.find((x) => x.id === id), category: 'Music', price_type: 'free', image_url: 'https://example.test/a.jpg' }, one = { ...e, end_time: '2027-01-22T16:00:00Z' }, f = edFromRow(e), g = edFromRow(one), late = { ...e, end_time: '2027-01-22T18:00:00Z' };
      return { week: avWhen(e), one: wtWhen(one), oneWeek: avWhen(one), late: wtWhen(late), month: wtWhen({ ...e, start_time: '2027-01-29T10:00:00Z', end_time: '2027-01-31T16:00:00Z' }), f: [f.start, f.end, f.open, f.close], g: [g.start, g.end, g.open, g.close], w: edWindow(f), wg: edWindow(g), v: edValidate(f, true, f).map((x) => x[1]), sn: snWhen(e), sn1: snWhen(one), early: edValidate({ ...f, close: '17:00' }, true, f).map((x) => x[1]) }; }, W);
    assert.match(r.week, WHEN); assert.equal(r.one, 'Fri 22 Jan, 6 PM to 12 AM'); assert.equal(r.oneWeek, 'Fri 22 Jan, 6 PM to 12 AM'); assert.equal(r.late, 'Fri 22 Jan, 6 PM to 2 AM'); assert.equal(r.month, 'Fri 29 to Sun 31 Jan, 6 PM to 12 AM');
    assert.deepEqual(r.f, ['2027-01-22', '2027-01-24', '18:00', '00:00']); assert.deepEqual(r.g, ['2027-01-22', '2027-01-22', '18:00', '00:00']); assert.equal(Date.parse(r.w.end_time), Date.parse('2027-01-24T16:00:00Z')); assert.equal(Date.parse(r.wg.end_time), Date.parse('2027-01-22T16:00:00Z')); assert.deepEqual(r.v, []); assert.deepEqual(r.early, ['Closes before it opens']);
    assert.equal(r.sn, 'Fri 22 Jan 2027 to Sun 24 Jan 2027, 6:00 PM to 12:00 AM'); assert.equal(r.sn1, 'Fri 22 Jan 2027, 6:00 PM to 12:00 AM');
  } finally { await ctx.close(); } });
  await t('a close at 1 or 2 AM belongs to the evening before, everywhere, and saves as the same moment', async () => { const { ctx, p } = await open('light', 1440, '/panel/events', '&evmid=1'); try {
    const r = await p.evaluate(() => { const T = (d, h) => new Date('2027-01-' + d + 'T' + h + ':00+08:00').toISOString(), base = { id: 'x', status: 'approved', name: 'x', category: 'Music', latitude: 3.1478, longitude: 101.6953, image_url: 'https://example.test/a.jpg', start_time: T('22', '18:00') };
      const run = { ...base, end_time: T('25', '01:00'), recurrence_type: 'period', daily_start_time: '18:00:00', daily_end_time: '01:00:00' }, one = { ...base, end_time: T('23', '02:00') };
      const dh = { ...base, end_time: T('25', '02:00'), recurrence_type: 'period', day_hours: [{ date: '2027-01-22', start: '18:00', end: '01:00' }, { date: '2027-01-23', start: '18:00', end: '23:00' }, { date: '2027-01-24', start: '17:00', end: '02:00' }] }, bad = { ...base, start_time: T('22', '03:00'), end_time: T('24', '04:00') }, six = { ...base, end_time: T('25', '06:00') };
      const back = (e) => { const f = edFromRow(e), w = edWindow(f); return [f.start, f.end, edValidate(f, true, f).map((x) => x[1]).join(), Date.parse(w.start_time) === Date.parse(e.start_time), Date.parse(w.end_time) === Date.parse(e.end_time)]; };
      const box = (e) => { const d = document.createElement('div'); d.innerHTML = wtEditHTML({ e }); const v = (i) => d.querySelector(i).getAttribute('value'), o = wtWhenFrom(v('#wt-day'), v('#wt-t1'), v('#wt-day2'), v('#wt-t2'), 'Asia/Kuala_Lumpur', () => {}); return [v('#wt-day2'), v('#wt-t2'), Date.parse(o.end_time) === Date.parse(e.end_time)]; };
      return { say: [run, one, dh, bad, six].map(wtWhen), week: [avWhen(run), avWhen(one)], list: evDateLine(run), sn: [snWhen(run), snWhen(one)], back: [run, one, dh].map(back), box: [run, one, dh].map(box), dh: edRow(edFromRow(dh), true).day_hours, d: edRow(edFromRow(run), true).daily_end_time, no: edValidate({ ...edFromRow(run), close: '17:00' }, true).map((x) => x[1]) }; });
    const R = 'Fri 22 to Sun 24 Jan, 6 PM to 1 AM', O = 'Fri 22 Jan, 6 PM to 2 AM'; assert.deepEqual(r.say, [R, O, 'Fri 22 to Sun 24 Jan, 6 PM to 2 AM', 'Fri 22 Jan, 3 AM to Sun 24 Jan, 4 AM', 'Fri 22 Jan, 6 PM to Mon 25 Jan, 6 AM']); assert.deepEqual(r.week, [R, O]); assert.equal(r.list, R); assert.deepEqual(r.sn, ['Fri 22 Jan 2027 to Sun 24 Jan 2027, 6:00 PM to 1:00 AM', 'Fri 22 Jan 2027, 6:00 PM to 2:00 AM']);
    assert.deepEqual(r.back, [['2027-01-22', '2027-01-24', '', true, true], ['2027-01-22', '2027-01-22', '', true, true], ['2027-01-22', '2027-01-24', '', true, true]]); assert.deepEqual(r.box, [['2027-01-24', '01:00', true], ['2027-01-22', '02:00', true], ['2027-01-24', '02:00', true]]);
    assert.deepEqual(r.dh.map((x) => x.end), ['01:00', '23:00', '02:00']); assert.equal(r.d, '01:00'); assert.deepEqual(r.no, ['Closes before it opens']);
  } finally { await ctx.close(); } });
  await t('a shift’s event search clears the last names it found, and offers a late event on its last night only (Dex 27 Dec 14:34)', async () => { const { ctx, p } = await open('light', 1440, '/field', ''); try {
    await p.evaluate(() => switchTab('shifts')); await p.waitForTimeout(900); await p.locator('.sh-cell').filter({ visible: true }).first().click(); await p.waitForTimeout(400);
    await p.evaluate(() => { const T = (d, h) => new Date('2027-01-' + d + 'T' + h + ':00+08:00').toISOString(), E = ['Night Market One', 'Night Market Two', 'Lantern Walk'].map((name, i) => ({ id: 'e' + i, name, venue: 'Hall', start_time: T('22', '18:00'), end_time: T('25', '01:00') })), f = window.fetch;
      window.fetch = async (...a) => { const u = decodeURIComponent(String(a[0].url || a[0])).replace(/\+/g, ' '); if (!/world_events/.test(u) || !/ilike/.test(u)) return f(...a); const w = [...u.matchAll(/ilike\.[%*]([^%*&]+)[%*]/g)].map((m) => m[1].toLowerCase()); return new Response(JSON.stringify(E.filter((e) => w.every((x) => e.name.toLowerCase().includes(x)))), { status: 200, headers: { 'content-type': 'application/json' } }); };
      tmCell.day = '2027-01-24'; scWhere.kind = 'event'; scWhereDraw(); });
    const type = async (s) => { await p.fill('#sc-eq', s); await p.waitForTimeout(700); return p.evaluate(() => [$('sc-eres').querySelectorAll('button').length, $('sc-eres').querySelectorAll('p').length]); };
    assert.deepEqual(await type('night'), [2, 0]); assert.deepEqual(await type('night market'), [2, 0], 'the same two, not four'); assert.deepEqual(await type('lantern'), [1, 0]); assert.match(await p.innerText('#sc-eres'), /Lantern Walk/); assert.deepEqual(await type('nothing here'), [0, 1], 'only the line that says none');
    await p.evaluate(() => { tmCell.day = '2027-01-25'; }); assert.deepEqual(await type('night'), [0, 1], 'not the morning after');
  } finally { await ctx.close(); } });
  await t('midnight to midnight, or to 11:59 PM, reads as all day', async () => { const { ctx, p } = await open('light', 1440, '/panel/events', '&evmid=1'); try {
    const r = await p.evaluate(() => [['22', '24T23:59'], ['22', '25T00:00'], ['22', '22T23:59'], ['22', '23T00:00']].map(([s, n]) => { const e = { latitude: 3.1478, longitude: 101.6953, start_time: '2027-01-' + s + 'T00:00:00+08:00', end_time: '2027-01-' + n + ':00+08:00' }; return [wtWhen(e), avWhen(e), evDateLine(e)]; }));
    const run = 'Fri 22 to Sun 24 Jan, all day', one = 'Fri 22 Jan, all day'; assert.deepEqual(r[0], [run, run, run]); assert.deepEqual(r[1], [run, run, run]); assert.equal(r[2][0], one); assert.equal(r[3][0], one); assert.equal(r[2][2], 'Fri 22 Jan');
  } finally { await ctx.close(); } });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n✗ ' + bad + ' failed\n' : '\n✓ event-link checks pass\n');
process.exit(bad ? 1 : 0);
