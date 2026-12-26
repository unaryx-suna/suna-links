// Brian 27 Dec 01:43 and 01:46 (Figma 4301:1128 and 4302:1128): every date and time in the Panel is picked in our own calendar and time tiles, never the browser's box.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.stack || e.message).split('\n').slice(0, 9).join('\n       ')); } };
console.log('own-dates');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
await t('no page opens the browser’s own date or time box', () => {
  assert.doesNotMatch(html, /<input[^>]*type="(date|time|datetime-local|month|week)"/); assert.doesNotMatch(html, /showPicker|\.type = '(date|time|datetime-local)'/);
});
const L = new Function(html.split('/* P006-LOGIC-START */')[1].split('/* P006-LOGIC-END */')[0] + '; return { dtpHours, dtpTile, dtpMins, dtpDay };')();
await t('the tiles: midnight in words, a closing time runs into the small hours, minutes by five keep a saved odd one', () => {
  assert.equal(L.dtpTile('00:00'), 'Midnight'); assert.equal(L.dtpTile('12:00'), '12 PM'); assert.equal(L.dtpTile('22:30'), '10:30 PM');
  const e = L.dtpHours('', '1'); assert.equal(e.length, 48); assert.equal(e[0], '06:00'); assert.equal(e[47], '05:30'); assert.equal(e[e.indexOf('23:30') + 1], '00:00');
  assert.equal(L.dtpMins('').length, 12); assert.deepEqual(L.dtpMins('09:07').slice(0, 3), ['00', '05', '07']);
});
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
  const val = (p, s) => p.$eval(s, (e) => e.value), sent = (p, n) => p.evaluate((x) => window.__rpc2.filter((c) => c[0] === x).pop()[1], n);
  /** Every row of half hours starts on an even hour. */
  const even = (p, s) => p.$$eval(s + ' [role="option"]', (e) => { const l = Math.min(...e.map((x) => x.offsetLeft)); return e.filter((x) => x.offsetLeft === l && /^\d\d:[03]0$/.test(x.dataset.dtpHm)).filter((x) => Number(x.dataset.dtpHm.slice(0, 2)) % 2 || x.dataset.dtpHm.slice(3) !== '00').map((x) => x.textContent); });
  /** The open calendar or tiles sit on the screen, inside what holds them, with nothing squeezed. */
  const fits = async (p) => { const r = await p.evaluate(() => { const e = [...document.querySelectorAll('.dtp-pop')].filter((x) => x.offsetParent); if (e.length !== 1) return 'open: ' + e.length; const b = e[0].getBoundingClientRect(); const cut = [...e[0].querySelectorAll('button')].filter((x) => x.scrollWidth > x.clientWidth + 1 || x.clientHeight < 38 || (() => { const r = document.createRange(); r.selectNodeContents(x); const t = r.getBoundingClientRect(), q = x.getBoundingClientRect(); return x.dataset.dtpHm && (t.left < q.left + 4 || t.right > q.right - 4); })()).map((x) => x.textContent); return (b.left < 0 || b.right > innerWidth + 1 || b.width < 230 ? 'box ' + [b.left, b.right].join() + ' ' : '') + (cut.length ? 'cut ' + cut.slice(0, 4).join() : '') + (e[0].scrollWidth > e[0].clientWidth + 1 ? ' sideways' : ''); }); assert.equal(r, ''); };
  const day = async (p, s, name) => { await p.locator(s + ' [data-dtp="d"]').click(); await fits(p); if (name) await shot(p, name); if (await p.locator(s + ' [data-dtp-day]:not(:disabled)').count() < 4) await p.locator(s + ' [data-dtp-mon="1"]').click(); const d = p.locator(s + ' [data-dtp-day]:not(:disabled)').nth(3), v = await d.getAttribute('data-dtp-day'); await d.click(); assert.equal((await val(p, s)).slice(0, 10), v); assert.equal(await p.locator('.dtp-pop').count(), 0, 'one tap shuts it'); return v; };
  const time = async (p, s, hm, name) => { await p.locator(s + ' [data-dtp="t"]').click(); await fits(p); if (name) await shot(p, name); await p.locator(s + ' [data-dtp-hm="' + hm + '"]').click(); assert.equal((await val(p, s)).slice(-5), hm); };

  for (const [theme, w] of [['light', 1440], ['dark', 1440], ['light', 390], ['dark', 390]]) { const g = '-' + theme + '-' + w;
    await t(theme + ' ' + w + ': Team: the quick task, a clock fix to the exact minute, Fix a day', async () => { const { ctx, p } = await open(theme, w, '/panel/team'); try {
      if (w > 600) { assert.match((await p.innerText('#qt-due')).replace(/\s+/g, ' '), /^(Today|Tomorrow) 6 PM$/); await shot(p, 'quick-task' + g); const d = await day(p, '#qt-due', 'quick-task-day' + g); await time(p, '#qt-due', '09:30', 'quick-task-time' + g); await p.fill('#qt-title', 'Call'); await p.press('#qt-title', 'Enter'); await p.waitForTimeout(400); assert.equal(await val(p, '#qt-due'), d + 'T09:30'); }
      else { await p.locator('#pn-act').click(); await p.waitForTimeout(200); await p.locator('#qt-sheet').getByText('Pick a date', { exact: true }).click(); await day(p, '#qt-sh-due', 'task-sheet-day' + g); await time(p, '#qt-sh-due', '20:00', 'task-sheet-time' + g); await p.fill('#qt-sh-title', 'Call'); await p.locator('#qt-sh-form button[type=submit]').click(); await p.waitForTimeout(400); assert.equal(await p.locator('#qt-sheet').isVisible(), false); }
      await p.evaluate(() => { $('ce-sheet').hidden = false; $('ce-day').value = '2026-12-14'; $('ce-time').value = '09:07'; }); assert.equal(await p.innerText('#ce-time'), '9:07 AM');
      await p.locator('#ce-time [data-dtp="t"]').click(); await fits(p); assert.equal(await p.locator('#ce-time [data-dtp-mi]').count(), 13, 'the saved minute stays'); await shot(p, 'clock-fix' + g);
      await p.locator('#ce-time [data-dtp-h="14"]').click(); assert.equal(await val(p, '#ce-time'), '14:07'); await p.locator('#ce-time [data-dtp-mi="25"]').click(); assert.equal(await val(p, '#ce-time'), '14:25'); assert.equal(await p.innerText('#ce-time'), '2:25 PM'); assert.equal(await p.locator('.dtp-pop').count(), 0);
      await p.evaluate(() => { $('ce-time').value = ''; }); assert.equal(await p.innerText('#ce-time'), 'Pick a time'); await p.locator('#ce-time [data-dtp="t"]').click(); assert.equal(await p.locator('#ce-time [data-dtp-mi="05"]').isDisabled(), true, 'the hour first'); await p.keyboard.press('Escape'); await day(p, '#ce-day', 'clock-fix-day' + g);
      await p.evaluate(() => { $('ce-sheet').hidden = true; $('fd-sheet').hidden = false; $('fd-day').value = '2026-12-14'; }); await day(p, '#fd-day', 'fix-a-day' + g);
    } finally { await ctx.close(); } });
    await t(theme + ' ' + w + ': the staff app: a new task, and an event ask that moves on to To by itself', async () => { const { ctx, p } = await open(theme, w, '/field', '&as=staff'); try {
      await p.evaluate(() => { smTab = 'tasks'; smRender(); }); await p.waitForTimeout(400); await p.locator('#st-new').click(); await p.waitForTimeout(200); await p.fill('#sn-title', 'Call'); const d = await day(p, '#sn-due', 'staff-task-day' + g), r = await day(p, '#sn-remind'); assert.equal(await val(p, '#sn-remind'), r + 'T09:00', 'a first day takes 9 AM'); await time(p, '#sn-remind', '15:30', 'staff-task-time' + g);
      await p.locator('#sn-send').click(); await p.waitForTimeout(400); const c = await sent(p, 'staff_task_create'); assert.equal(c.p_due_on, d); assert.equal(c.p_remind_at, new Date(r + 'T15:30:00+08:00').toISOString());
      await p.locator('#st-new').click(); await p.waitForTimeout(200); await day(p, '#sn-due'); await p.locator('#sn-due [data-dtp="d"]').click(); await p.locator('#sn-due [data-dtp-no]').click(); assert.equal(await val(p, '#sn-due'), ''); assert.equal(await p.innerText('#sn-due'), 'No due date'); await p.locator('#sn-close').click();
      await p.evaluate(() => { smTab = 'events'; smRender(); }); await p.click('#sm-ask-ev'); await p.waitForTimeout(300); await p.click('#ea-notsuna'); await p.waitForTimeout(200); await day(p, '#ea-day', 'event-ask-day' + g); await time(p, '#ea-from', '18:00', 'event-ask-from' + g);
      assert.equal(await p.locator('#ea-to .dtp-t').count(), 1, 'To opens by itself while it’s empty'); await fits(p); await shot(p, 'event-ask-to' + g); await p.locator('#ea-to [data-dtp-hm="00:00"]').click(); assert.equal(await p.innerText('#ea-to'), 'Midnight'); await time(p, '#ea-from', '19:00'); assert.equal(await p.locator('.dtp-pop').count(), 0, 'and stays shut when it’s set');
    } finally { await ctx.close(); } });
    await t(theme + ' ' + w + ': an event of ours: starts, ends and a session', async () => { const { ctx, p } = await open(theme, w, '/panel/events'); try {
      await p.evaluate(() => switchTab('suna')); await p.waitForTimeout(700); await p.evaluate(() => { snEdit = { name: 'Night', sessions: [{ label: 'One', starts_at: null, ends_at: null, capacity: null }], status: 'draft', is_test: true }; snSheet(); }); await p.waitForTimeout(200);
      const d = await day(p, '#sn-start', 'event-day' + g); assert.equal(await val(p, '#sn-start'), d + 'T19:00'); await time(p, '#sn-start', '20:30', 'event-time' + g); assert.equal(await val(p, '#sn-end'), ''); await day(p, '#sn-end'); const s = '.sn-sess [data-s="starts_at"]'; await day(p, s, 'event-session' + g); await time(p, s, '10:30');
      await p.evaluate(() => $('sn-draft').click()); await p.waitForTimeout(400); const c = (await sent(p, 'panel_hosted_event_save')).p; assert.equal(Date.parse(c.start_time), Date.parse(d + 'T20:30:00+08:00')); assert.ok(c.sessions[0].starts_at); assert.equal(c.sessions[0].ends_at, null);
    } finally { await ctx.close(); } });
  }
  for (const [theme, w] of [['light', 1440], ['dark', 390]]) { const g = '-' + theme + '-' + w;
    await t(theme + ' ' + w + ': a new listing: Starts takes Ends with it', async () => { const { ctx, p } = await open(theme, w, '/panel/events'); try {
      await p.evaluate(() => switchTab('events')); await p.waitForTimeout(600); await p.locator('#ev-add').click(); await p.waitForSelector('#ed-title'); const d = await day(p, '#ed-start', 'listing-day' + g); assert.equal(await val(p, '#ed-end'), d); assert.equal(await p.evaluate(() => ed.start + ' ' + ed.end), d + ' ' + d); await day(p, '#ed-end', 'listing-end' + g);
    } finally { await ctx.close(); } });
    await t(theme + ' ' + w + ': a listing to check: a new start date is saved in its own time', async () => { const { ctx, p } = await open(theme, w, '/panel', '&p001=1&w413=1'); try {
      await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900); const key = await p.evaluate(() => { window.__sv = []; const s = wtSave; wtSave = async (it, x) => { window.__sv.push(x); }; const it = wtItems.find((x) => x.e && x.e.start_time && x.e.end_time) || wtItems.find((x) => x.e); wtSel = it.key; wtDetail(); document.getElementById('wt-fixme').open = true; return it.key; }); assert.ok(key); await p.waitForTimeout(400);
      const d = await day(p, '#wt-day', 'check-listing-day' + g); await p.waitForTimeout(300); const x = await p.evaluate(() => [window.__sv.pop() || null, $('wt-saved').textContent, $('wt-t1').value]); assert.ok(x[0] ? x[0].start_time : x[1], JSON.stringify(x)); await p.locator('#wt-day2 [data-dtp="d"]').click(); await fits(p); await p.keyboard.press('Escape');
    } finally { await ctx.close(); } });
    await t(theme + ' ' + w + ': pay every 2 weeks, an order’s new date, a cash-out, when hours were checked, a start date', async () => { const { ctx, p } = await open(theme, w, '/panel/team'); try {
      const mount = (x) => p.evaluate((s) => { document.querySelector('#t-m') && document.querySelector('#t-m').remove(); const e = document.createElement('div'); e.id = 't-m'; e.className = 'sheet'; e.innerHTML = '<div class="av-sheet">' + s + '</div>'; document.body.appendChild(e); }, x);
      const tags = [...html.matchAll(/<suna-when (?:id="(?:or-v-|py-anchor|em-on)|data-f="on"|class="ed-in")[^>]*>/g)].map((m) => m[0]); assert.equal(tags.length, 5);
      const today = await p.evaluate(() => tmDay(Date.now()));
      for (const [i, tag] of tags.entries()) { await mount('<label>' + tag.replace(/' \+ .*? \+ '/g, (m) => (/today|Date\.now/.test(m) ? today : /row\[0\]/.test(m) ? 'Start date' : '')).replace(/id="[^"]*"|data-f="[^"]*"/, 'id="t-w"') + '</suna-when></label>'); const heard = p.evaluate(() => new Promise((ok) => { $('t-w').onchange = (e) => ok(e.target.value); })); const v = await day(p, '#t-w', i ? '' : 'plain-day' + g); assert.equal(await heard, v); }
      assert.equal(await p.evaluate(() => { const e = document.createElement('div'); e.innerHTML = '<suna-when max="2026-12-20" value="2026-12-18" label="On"></suna-when>'; document.body.append(e); const b = e.querySelector('button'); b.click(); const r = [...e.querySelectorAll('[data-dtp-day]:disabled')].length + ' ' + e.querySelectorAll('[data-dtp-mon]:disabled').length; e.remove(); return r; }), '11 1', 'nothing after the latest day');
    } finally { await ctx.close(); } });
  }
  for (const [theme, w] of [['light', 1440], ['light', 390], ['dark', 390]]) { const g = '-' + theme + '-' + w;
    await t(theme + ' ' + w + ': the old menus of times are tiles: a listing, an added event’s hours, a shift; days gone are faint for new things', async () => { const { ctx, p } = await open(theme, w, '/panel', '&p001=1&w413=1'); try {
      await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900); await p.evaluate(() => { window.__sv = []; wtSave = async (it, x) => { window.__sv.push(x); }; const it = wtItems.find((x) => x.e && x.e.start_time && x.e.end_time); wtSel = it.key; wtDetail(); document.getElementById('wt-fixme').open = true; }); await p.waitForTimeout(400);
      const card = async () => assert.equal(await p.evaluate(() => { const r = document.querySelector('.wt-wrow2').getBoundingClientRect(); return [...document.querySelectorAll('.wt-wrow2 .dtp-b')].filter((x) => x.getBoundingClientRect().right > r.right + 1).length; }), 0, 'nothing runs past the card'); assert.deepEqual(await p.$$eval('.wt-wrow2 .dtp-b', (e) => e.filter((x) => x.scrollWidth > x.clientWidth).map((x) => x.textContent)), [], 'the words and the arrow fit');
      await p.locator('#wt-day [data-dtp="d"]').click(); await card(); assert.equal(await p.locator('#wt-day [data-dtp-day]:disabled').count(), 0, 'a listing keeps days gone'); await shot(p, 'listing-check-day' + g); await p.keyboard.press('Escape');
      await p.locator('#wt-t2 [data-dtp="t"]').click(); await fits(p); await card(); if (w > 600) assert.deepEqual(await even(p, '#wt-t2'), []); await shot(p, 'listing-check-time' + g); await p.locator('#wt-t2 [data-dtp-hm="21:30"]').click(); await p.waitForTimeout(150); assert.ok((await p.evaluate(() => window.__sv.pop())).end_time); await p.locator('#wt-t2 [data-dtp="t"]').click(); await p.locator('#wt-t2 [data-dtp-no]').click(); assert.equal(await p.innerText('#wt-t2'), 'End time');
      await p.evaluate(() => switchTab('events')); await p.waitForTimeout(600); await p.locator('#ev-add').click(); await p.waitForSelector('#ed-title'); await day(p, '#ed-start'); const c = '.ed-day [data-k="close"]', o = '.ed-day [data-k="open"]'; await p.locator(o + ' [data-dtp="t"]').click(); await fits(p); await p.locator(o + ' [data-dtp-hm="10:00"]').click(); await p.locator(c + ' [data-dtp="t"]').click(); await fits(p); await shot(p, 'event-hours' + g); await p.locator(c + ' [data-dtp-hm="late"]').click(); assert.equal(await p.innerText(c), 'Till late'); assert.match(await p.evaluate(() => JSON.stringify(ed)), /"open":"10:00","close":"late"/);
      await p.evaluate(() => { switchTab('shifts'); }); await p.waitForTimeout(900); await p.locator('.sh-cell').filter({ visible: true }).first().click(); await p.waitForTimeout(400); await p.locator('#sc-from [data-dtp="t"]').click(); await fits(p); if (w > 600) assert.deepEqual(await even(p, '#sc-from'), []); await shot(p, 'shift-from' + g); await p.locator('#sc-from [data-dtp-hm="09:30"]').click(); assert.equal(await p.innerText('#sc-from'), '9:30 AM');
      const gone = (id) => p.evaluate((x) => { const e = $(x), t = dtpNow().slice(0, 10); e.dataset.open = 'd'; e.dataset.mon = t.slice(0, 7); dtpDraw(e, false); const b = [...e.querySelectorAll('[data-dtp-day]')], r = b.every((y) => y.disabled === (y.dataset.dtpDay < t)); e.dataset.open = ''; dtpDraw(e, false); return r; }, id);
      for (const id of ['qt-due', 'nt-due', 'ea-day']) assert.equal(await gone(id), true, id);
    } finally { await ctx.close(); } });
  }
  await t('keys: arrows move over the tiles and Escape shuts only them', async () => { const { ctx, p } = await open('light', 1440, '/panel/team'); try {
    await p.locator('#qt-due [data-dtp="t"]').click(); await p.locator('#qt-due [data-dtp-hm="18:00"]').focus(); await p.keyboard.press('ArrowDown'); assert.equal(await p.evaluate(() => document.activeElement.dataset.dtpHm), '20:00'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Enter'); assert.equal((await val(p, '#qt-due')).slice(-5), '19:30');
    await p.locator('#qt-due [data-dtp="d"]').click(); await p.keyboard.press('Escape'); assert.equal(await p.locator('.dtp-pop').count(), 0);
  } finally { await ctx.close(); } });
  await t('no page errors', () => assert.deepEqual(errs, []));
  await browser.close(); srv.close();
}
console.log(bad ? '\n✗ ' + bad + ' failed\n' : '\n✓ own-dates checks pass\n');
process.exit(bad ? 1 : 0);
