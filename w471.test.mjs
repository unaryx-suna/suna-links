// W-471 (Ops - Design frames 10 to 12, Brian approved 19 Dec 19:28; contract claude/earn2/EARN-PILOT-CONTRACT.md): every Scan and Earn
// setting in grouped cards with one Save, a venue's drops (switch, every week, next 8 days), the Pilot report. Dark default and light.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w471');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = {}; new Function('L', 'const erSen = ' + cut('function erSen(t)', '/** A venue') + ';\n' + cut('/* ER-SET-LOGIC-START */', '/* ER-SET-LOGIC-END */') + '\nconst tmDay = (t) => new Date(t + 8 * 3600000).toISOString().slice(0, 10); const tmDayShort = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(",", ""); const tmClock = (t) => { const d = new Date(t + 8 * 3600000); const h = d.getUTCHours(), m = d.getUTCMinutes(); return (h % 12 || 12) + (m ? ":" + String(m).padStart(2, "0") : "") + (h < 12 ? " AM" : " PM"); };\n' + cut('/* DP-LOGIC-START */', '/* DP-LOGIC-END */') + '\nObject.assign(L, { ER_GROUPS, erSetShow, erSetRead, erEmails, erSetErr, dpClock, dpTimes, dpNext });')(L);
await t('logic: every earn_update_settings key is on a card; boxes show and read RM, km, hours; empty is off only where allowed; refusals in words', () => {
  const keys = L.ER_GROUPS.flatMap(([, r]) => r.filter((x) => x[2] !== 'note').map((x) => x[0])).sort();   // W-477: the gift replaces first and second venue
  assert.deepEqual(keys, ['bonus_sen', 'cashout_min_sen', 'claim_minutes', 'daily_scan_cap', 'drop_push_day_max', 'drop_push_km', 'drop_push_on', 'drop_push_week_max', 'first_sen', 'ic_review_hours', 'id_ai_check', 'id_ai_model', 'monthly_budget_sen', 'pilot_cap_sen', 'pilot_start', 'referral_max', 'referral_sen', 'review_emails', 'saved_scan_hours', 'scan_radius_m', 'soft_cap_sen', 'weekly_max_weeks', 'weekly_sen', 'weekly_venues', 'welcome_gift_sen']);
  assert.deepEqual(L.ER_GROUPS.map((g) => g[0]), ['Welcome', 'Cash out', 'Friends', 'Saved scans', 'Weekly', 'Caps', 'Drop pushes', 'ID checks', 'First scans']);
  assert.equal(L.erSetShow('welcome_first_sen', 'rm', 300), 'RM3'); assert.equal(L.erSetShow('pilot_cap_sen', 'rm', 100000), 'RM1,000'); assert.equal(L.erSetShow('bonus_sen', 'rm', 0), ''); assert.equal(L.erSetShow('bonus_sen', 'rm', 10), 'RM0.10');
  assert.equal(L.erSetShow('drop_push_km', 'km', 3), '3 km'); assert.equal(L.erSetShow('claim_minutes', 'min', 120), '2 hours'); assert.equal(L.erSetShow('claim_minutes', 'min', 45), '45 min');
  assert.deepEqual(L.erSetRead('welcome_first_sen', 'rm', 'RM3.50'), { v: 350 }); assert.deepEqual(L.erSetRead('pilot_cap_sen', 'rm', 'RM1,200'), { v: 120000 }); assert.deepEqual(L.erSetRead('pilot_cap_sen', 'rm', ''), { v: null });
  assert.deepEqual(L.erSetRead('bonus_sen', 'rm', ''), { v: 0 }); assert.deepEqual(L.erSetRead('bonus_sen', 'rm', 'Off'), { v: 0 }); assert.deepEqual(L.erSetRead('drop_push_km', 'km', '5 km'), { v: 5 }); assert.deepEqual(L.erSetRead('claim_minutes', 'min', '2 hours'), { v: 120 });
  assert.deepEqual(L.erSetRead('weekly_venues', 'n', ''), { err: 'Venues in a week needs a number.' }); assert.deepEqual(L.erSetRead('weekly_venues', 'n', '1'), { err: 'Venues in a week goes from 2 to 20.' });
  assert.deepEqual(L.erSetRead('drop_push_km', 'km', '40'), { err: 'Within goes from 1 km to 30 km.' }); assert.deepEqual(L.erSetRead('referral_max', 'n', 'abc'), { err: 'Friends per person needs a number.' });
  assert.deepEqual(L.erEmails('a@x.my, b@y.com\nc@z.sg'), { v: ['a@x.my', 'b@y.com', 'c@z.sg'] }); assert.deepEqual(L.erEmails('nope'), { err: 'nope isn’t an email.' }); assert.deepEqual(L.erEmails(''), { v: [] });
  assert.equal(L.erSetErr('setting_out_of_range: referral_max'), 'Friends per person goes from 1 to 100.'); assert.equal(L.erSetErr('not_allowed'), 'Only admins can change these.');
});
await t('logic: drop times and the next 8 days', () => {
  assert.equal(L.dpClock('15:00'), '3 PM'); assert.equal(L.dpClock('12:30'), '12:30 PM'); assert.equal(L.dpClock('00:00'), '12 AM'); assert.equal(L.dpTimes()[0], '06:00'); assert.equal(L.dpTimes().slice(-1)[0], '23:30');
  const now = Date.parse('2027-01-05T15:30:00+08:00');
  assert.deepEqual(L.dpNext([{ id: 'a', opens_at: '2027-01-05T15:00:00+08:00', closes_at: '2027-01-05T17:00:00+08:00', first_taken: true, scans: 6 }, { id: 'b', opens_at: '2027-01-06T15:00:00+08:00', closes_at: '2027-01-06T17:00:00+08:00', first_taken: false, scans: 0 },
    { id: 'c', opens_at: '2027-01-04T15:00:00+08:00', closes_at: '2027-01-04T17:00:00+08:00', first_taken: true, scans: 3 }, { id: 'd', opens_at: '2027-01-20T15:00:00+08:00', closes_at: '2027-01-20T17:00:00+08:00', first_taken: false, scans: 0 }], now).map((x) => [x.when, x.state]),
    [['Tue 5 Jan, 3 PM to 5 PM', 'First taken. 6 scans'], ['Wed 6 Jan, 3 PM to 5 PM', 'Not yet']]);
  assert.equal(L.dpNext([{ id: 'e', opens_at: '2027-01-05T15:00:00+08:00', closes_at: '2027-01-05T17:00:00+08:00', first_taken: false, scans: 1 }], now)[0].state, 'Open now. 1 scan');
});
let chromium = null;
try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1'; const browser = await chromium.launch();
  const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const panel = async (theme, w) => { const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
    await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') }); await p.goto(base); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__rpc = []; const f = window.fetch; window.fetch = function (i, init) { const m = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(String((i && i.url) || i)); if (m) { let b = null; try { b = JSON.parse(init && init.body); } catch (e) {} window.__rpc.push([m[1], b]); } return f.apply(this, arguments); }; });
    return { ctx, p, errs }; };
  const rpcs = (p, n) => p.evaluate((n) => (window.__rpc || []).filter((x) => x[0] === n).map((x) => x[1]), n);
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`Settings ${theme} ${w}: grouped cards, every setting from the server, one Save; 4.5:1`, async () => {
    const { ctx, p, errs } = await panel(theme, w); await p.evaluate(() => switchTab('esettings')); await p.waitForTimeout(700);
    assert.deepEqual(await p.$$eval('#er-main .es-card h2', (a) => a.map((x) => x.textContent)), ['Welcome', 'Cash out', 'Friends', 'Saved scans', 'Weekly', 'Caps', 'Drop pushes', 'ID checks', 'First scans']);
    const v = (k) => p.inputValue('#es-' + k);
    assert.deepEqual([await v('welcome_gift_sen'), await v('cashout_min_sen'), await v('saved_scan_hours'), await v('weekly_sen'), await v('weekly_venues'), await v('weekly_max_weeks'), await v('referral_sen'), await v('referral_max'), await v('soft_cap_sen'), await v('pilot_cap_sen'), await v('drop_push_km'), await v('drop_push_day_max'), await v('drop_push_week_max'), await v('id_ai_model')],
      ['RM5', 'RM10', '24 hours', 'RM2', '3', '2', 'RM2', '5', 'RM800', 'RM1,000', '3 km', '1', '3', 'gemini-3.8-flash']);
    assert.equal(await p.getAttribute('#es-drop_push_on', 'aria-checked'), 'false'); assert.equal(await p.getAttribute('#es-id_ai_check', 'aria-checked'), 'false');
    assert.equal(await p.textContent('[data-es-mails]'), '2 people');
    assert.match(await p.innerText('#er-main .es-card >> nth=0'), /^Welcome\s*Welcome gift\s*Lands\s*When the ID passes$/);
    assert.deepEqual(await p.evaluate(low, '#er-main'), []);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-${theme}-${w}-settings.png`, fullPage: true });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Settings: one Save sends only what changed (RM in sen, switches, emails); a value out of range names the field; the server refusal in words', async () => {
    const { ctx, p, errs } = await panel('dark', 1440); await p.evaluate(() => switchTab('esettings')); await p.waitForTimeout(700);
    await p.click('#es-save'); assert.equal(await p.innerText('#es-msg'), 'Nothing changed.');
    await p.fill('#es-welcome_gift_sen', 'RM4'); await p.fill('#es-saved_scan_hours', '200'); await p.click('#es-save'); assert.equal(await p.innerText('#es-msg'), 'A saved scan counts for goes from 1 hour to 168 hours.'); await p.fill('#es-saved_scan_hours', '48'); await p.click('#es-drop_push_on'); assert.equal(await p.inputValue('#es-bonus_sen'), '', 'Ops W471-2: 0 shows Off'); assert.equal(await p.getAttribute('#es-bonus_sen', 'placeholder'), 'Off'); await p.fill('#es-bonus_sen', 'RM0.20');
    await p.click('[data-es-mails]'); await p.fill('#es-review_emails', 'brian@example.com\nops@example.com\npenny@example.com');
    await p.fill('#es-weekly_venues', '1'); await p.click('#es-save'); assert.equal(await p.innerText('#es-msg'), 'Venues in a week goes from 2 to 20.');
    assert.equal((await rpcs(p, 'earn_update_settings')).length, 0);
    await p.fill('#es-weekly_venues', '3'); await p.click('#es-save'); await p.waitForTimeout(600);
    assert.deepEqual((await rpcs(p, 'earn_update_settings')).map((x) => x.p), [{ welcome_gift_sen: 400, saved_scan_hours: 48, bonus_sen: 20, drop_push_on: true, review_emails: ['brian@example.com', 'ops@example.com', 'penny@example.com'] }]);
    assert.equal(await p.innerText('#es-msg'), 'Saved.');
    await p.evaluate(() => { const f = window.fetch; window.fetch = function (i, init) { if (/rpc\/earn_update_settings$/.test(String((i && i.url) || i))) return Promise.resolve(new Response(JSON.stringify({ code: 'P0001', message: 'setting_out_of_range: referral_max' }), { status: 400, headers: { 'Content-Type': 'application/json' } })); return f.apply(this, arguments); }; });
    await p.fill('#es-referral_max', '7'); await p.click('#es-save'); await p.waitForTimeout(400);
    assert.equal(await p.innerText('#es-msg'), 'Friends per person goes from 1 to 100.');
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`Venue ${theme} ${w}: Drops switch, Every week with times, Next 8 days; change, Remove, Add a time, switch off; 4.5:1`, async () => {
    const { ctx, p, errs } = await panel(theme, w); await p.evaluate(() => switchTab('evenues')); await p.waitForTimeout(600);
    await p.evaluate(() => erVenuePage('f1f1f1f1-0000-4000-8000-000000002304')); await p.waitForTimeout(800);
    assert.equal(await p.getAttribute('[data-dp-on]', 'aria-checked'), 'true');
    assert.deepEqual(await p.$$eval('.dp-row', (rows) => rows.map((r) => [...r.querySelectorAll('select')].map((s) => s.selectedOptions[0].textContent).join(' '))), ['Tue 3 PM 5 PM', 'Wed 3 PM 5 PM', 'Sat 10 AM 12 PM']);
    assert.match(await p.innerText('.dp-next'), /^Next 8 days\s*Thu 17 Dec, 1 PM to 3 PM\s*First taken\. 6 scans\s*Fri 18 Dec, 2 PM to 4 PM\s*Not yet\s*Sun 20 Dec, 2 PM to 4 PM\s*Not yet$/);
    assert.deepEqual(await p.evaluate(low, '#dp-box'), []);
    if (SHOTS) { await p.evaluate(() => document.getElementById('dp-box').scrollIntoView({ block: 'start' })); await p.screenshot({ path: `${SHOTS}/panel-${theme}-${w}-venue-drops.png` }); }
    if (theme === 'dark' && w === 1440) {
      await p.selectOption('.dp-row >> nth=0 >> [data-dp-f="ends"]', '18:00'); await p.waitForTimeout(400);
      assert.deepEqual(await rpcs(p, 'earn_drop_slot_save'), [{ p_id: 'f1f1f1f1-0000-4000-8000-000000002360', p_venue: 'f1f1f1f1-0000-4000-8000-000000002304', p_dow: 2, p_starts: '15:00', p_ends: '18:00', p_active: true }]);
      await p.selectOption('.dp-row >> nth=1 >> [data-dp-f="ends"]', '14:00'); await p.waitForTimeout(300); assert.equal(await p.innerText('#dp-msg'), 'The end has to be after the start.');
      await p.click('.dp-row >> nth=2 >> [data-dp-del]'); await p.waitForTimeout(400); assert.deepEqual(await rpcs(p, 'earn_drop_slot_delete'), [{ p_id: 'f1f1f1f1-0000-4000-8000-000000002362' }]);
      await p.click('[data-dp-add]'); await p.waitForTimeout(400); assert.deepEqual((await rpcs(p, 'earn_drop_slot_save')).slice(-1)[0], { p_id: null, p_venue: 'f1f1f1f1-0000-4000-8000-000000002304', p_dow: 7, p_starts: '10:00', p_ends: '12:00', p_active: true });
      await p.click('[data-dp-on]'); await p.waitForTimeout(400); assert.deepEqual(await rpcs(p, 'earn_venue_set_drops'), [{ p_venue: 'f1f1f1f1-0000-4000-8000-000000002304', p_on: false }]);
    }
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`Pilot report ${theme} ${w}: budget bar, four numbers, paid by kind, venues, people; 4.5:1`, async () => {
    const { ctx, p, errs } = await panel(theme, w); await p.evaluate(() => switchTab('ereport')); await p.waitForTimeout(800);
    const txt = await p.innerText('#er-main');
    assert.match(txt, /^Pilot report\s*From 1 Jan 2027\s*Pilot budget\s*RM420 spent\s*Pauses at RM1,000\s*64\s*New people approved\s*102\s*Scans\s*27%\s*Scans in drops\s*RM6\.56\s*Per new person\s*Paid by kind\s*Welcome\s*RM250\s*Weekly\s*RM90\s*Friends\s*RM48\s*First scans\s*RM32\s*Venues\s*(Venue\s*Scans\s*People\s*In drops\s*)?Kopi Kaki Collective\s*(Scans )?41\s*(People )?30\s*(In drops )?12\s*Merchant’s Lane\s*(Scans )?33\s*(People )?25\s*(In drops )?9\s*Tong Shin Hawker\s*(Scans )?28\s*(People )?22\s*(In drops )?7\s*People\s*/);
    if (w < 600) assert.deepEqual(await p.evaluate(() => [...document.querySelector('.er-rtbl').rows[1].cells].slice(1).map((c) => getComputedStyle(c, '::before').content)), ['"Scans "', '"People "', '"In drops "'], 'labelled on phones');
    assert.equal(await p.$eval('.er-bar i', (e) => e.style.width), '42%');
    if (w < 600) { assert.equal(await p.evaluate(() => getComputedStyle(document.querySelectorAll('.er-rtbl')[1].rows[1].cells[2], '::before').content), '"ID: "', 'Ops W471-3');
      const r = await p.evaluate(() => { const a = document.querySelector('.pn-title').getBoundingClientRect(), b = document.getElementById('pn-act').getBoundingClientRect(), t = document.querySelector('.pn-title'), rg = document.createRange(); rg.selectNodeContents(t); const x = rg.getBoundingClientRect(); const f = document.getElementById('pn-find-btn'); return { txt: document.getElementById('pn-act').textContent, tr: x.right, bl: Math.min(b.left, f && f.offsetWidth ? f.getBoundingClientRect().left : 1e9), full: t.scrollWidth <= t.clientWidth }; });
      assert.equal(r.txt, '+ Venue'); assert.ok(r.tr <= r.bl - 4, 'Ops W471-1: title clear of Find and the button ' + JSON.stringify(r)); assert.ok(r.full, 'Scan and Earn shows whole'); }
    assert.deepEqual(await p.evaluate(low, '#er-main'), []);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-${theme}-${w}-report.png`, fullPage: true });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Pilot report: paused by the cap says so in red; the menu has Pilot report', async () => {
    const { ctx, p, errs } = await panel('dark', 1440);
    await p.evaluate(() => { const f = window.fetch; window.fetch = function (i, init) { if (/rpc\/earn_pilot_report$/.test(String((i && i.url) || i))) return Promise.resolve(new Response(JSON.stringify({ spent_sen: 100000, cap_sen: 100000, soft_cap_sen: 80000, paused: true, paused_by: 'pilot_cap', by_kind: {}, venues: [], members: [], new_approved: 0 }), { headers: { 'Content-Type': 'application/json' } })); return f.apply(this, arguments); }; });
    await p.evaluate(() => switchTab('ereport')); await p.waitForTimeout(700);
    assert.match(await p.innerText('.er-bud'), /RM1,000 spent\s*Paused by the RM1,000 cap/);
    assert.match(await p.innerText('#er-main'), /0\s*New people approved\s*0\s*Scans\s*None yet\s*Scans in drops\s*None yet\s*Per new person\s*Paid by kind\s*Nothing paid yet\./);
    assert.equal(await p.$eval('#menu-ereport', (b) => b.firstChild.textContent), 'Pilot report');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
