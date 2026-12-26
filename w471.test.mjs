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
const L = {}; new Function('L', 'const erSen = ' + cut('function erSen(t)', '/** A venue') + ';\n' + cut('/* ER-SET-LOGIC-START */', '/* ER-SET-LOGIC-END */') + '\nconst tmDay = (t) => new Date(t + 8 * 3600000).toISOString().slice(0, 10); const tmDayShort = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(",", ""); const tmClock = (t) => { const d = new Date(t + 8 * 3600000); const h = d.getUTCHours(), m = d.getUTCMinutes(); return (h % 12 || 12) + (m ? ":" + String(m).padStart(2, "0") : "") + (h < 12 ? " AM" : " PM"); };\nObject.assign(L, { ER_GROUPS, erSetShow, erSetRead, erEmails, erSetErr });')(L);
await t('logic: every earn_update_settings key is on a card; boxes show and read RM, km, hours; empty is off only where allowed; refusals in words', () => {
  const keys = L.ER_GROUPS.flatMap(([, r]) => r.filter((x) => x[2] !== 'note').map((x) => x[0])).sort();   // W-477: the gift replaces first and second venue
  assert.deepEqual(keys, ['claim_minutes', 'daily_scan_cap', 'drop_push_day_max', 'drop_push_km', 'drop_push_on', 'drop_push_week_max', 'ic_review_hours', 'id_ai_check', 'monthly_budget_sen', 'pilot_start', 'referral_max', 'review_emails', 'saved_scan_hours', 'scan_radius_m', 'soft_cap_sen', 'weekly_max_weeks', 'weekly_sen', 'weekly_venues']);
  assert.deepEqual(L.ER_GROUPS.map((g) => g[0]), ['Budget', 'Scanning', 'Scans before joining', 'Weekly reward', 'Friends', 'Live now notifications', 'ID checks']);
  assert.equal(L.erSetShow('welcome_first_sen', 'rm', 300), 'RM3'); assert.equal(L.erSetShow('pilot_cap_sen', 'rm', 100000), 'RM1,000'); assert.equal(L.erSetShow('bonus_sen', 'rm', 0), ''); assert.equal(L.erSetShow('bonus_sen', 'rm', 10), 'RM0.10');
  assert.equal(L.erSetShow('drop_push_km', 'km', 3), '3 km'); assert.equal(L.erSetShow('claim_minutes', 'min', 120), '2 hours'); assert.equal(L.erSetShow('claim_minutes', 'min', 45), '45 min');
  assert.deepEqual(L.erSetRead('welcome_first_sen', 'rm', 'RM3.50'), { v: 350 }); assert.deepEqual(L.erSetRead('pilot_cap_sen', 'rm', 'RM1,200'), { v: 120000 }); assert.deepEqual(L.erSetRead('pilot_cap_sen', 'rm', ''), { v: null });
  assert.deepEqual(L.erSetRead('bonus_sen', 'rm', ''), { v: 0 }); assert.deepEqual(L.erSetRead('bonus_sen', 'rm', 'Off'), { v: 0 }); assert.deepEqual(L.erSetRead('drop_push_km', 'km', '5 km'), { v: 5 }); assert.deepEqual(L.erSetRead('claim_minutes', 'min', '2 hours'), { v: 120 });
  assert.deepEqual(L.erSetRead('weekly_venues', 'n', ''), { err: 'Venues to scan in a week needs a number.' }); assert.deepEqual(L.erSetRead('weekly_venues', 'n', '1'), { err: 'Venues to scan in a week goes from 2 to 20.' });
  assert.deepEqual(L.erSetRead('drop_push_km', 'km', '40'), { err: 'Sent to people within goes from 1 km to 30 km.' }); assert.deepEqual(L.erSetRead('referral_max', 'n', 'abc'), { err: 'Friends each person is paid for needs a number.' });
  assert.deepEqual(L.erEmails('a@x.my, b@y.com\nc@z.sg'), { v: ['a@x.my', 'b@y.com', 'c@z.sg'] }); assert.deepEqual(L.erEmails('nope'), { err: 'nope isn’t an email.' }); assert.deepEqual(L.erEmails(''), { v: [] });
  assert.equal(L.erSetErr('setting_out_of_range: referral_max'), 'Friends each person is paid for goes from 1 to 100.'); assert.equal(L.erSetErr('not_allowed'), 'Only admins can change these.');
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
    assert.deepEqual(await p.$$eval('#er-main .es-card h2', (a) => a.map((x) => x.textContent)), ['Budget', 'Scanning', 'Scans before joining', 'Weekly reward', 'Friends', 'Live now notifications', 'ID checks']);
    const v = (k) => p.inputValue('#es-' + k);
    assert.deepEqual([await v('saved_scan_hours'), await v('weekly_sen'), await v('weekly_venues'), await v('weekly_max_weeks'), await v('referral_max'), await v('soft_cap_sen'), await v('drop_push_km'), await v('drop_push_day_max'), await v('drop_push_week_max')],
      ['24 hours', 'RM2', '3', '2', '5', 'RM800', '3 km', '1', '3']);
    assert.equal(await p.getAttribute('#es-drop_push_on', 'aria-checked'), 'false'); assert.equal(await p.getAttribute('#es-id_ai_check', 'aria-checked'), 'false');
    assert.equal(await p.textContent('[data-es-mails]'), '2 people');
    assert.match(await p.innerText('#er-main .es-card >> nth=0'), /^Budget\s*Most to spend in a month\s*Weekly and friend rewards stop at\s*Spending counts from\s*Fri 1 Jan\s*Midnight$/); assert.doesNotMatch(await p.innerText('#er-main'), /gemini|pilot|drop push|themis/i);
    assert.deepEqual(await p.evaluate(low, '#er-main'), []);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-${theme}-${w}-settings.png`, fullPage: true });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Settings: one Save sends only what changed (RM in sen, switches, emails); a value out of range names the field; the server refusal in words', async () => {
    const { ctx, p, errs } = await panel('dark', 1440); await p.evaluate(() => switchTab('esettings')); await p.waitForTimeout(700);
    await p.click('#es-save'); assert.equal(await p.innerText('#es-msg'), 'Nothing changed.');
    await p.fill('#es-saved_scan_hours', '200'); await p.click('#es-save'); assert.equal(await p.innerText('#es-msg'), 'Time to join after a scan goes from 1 hour to 168 hours.'); await p.fill('#es-saved_scan_hours', '48'); await p.click('#es-drop_push_on');
    await p.click('[data-es-mails]'); await p.fill('#es-review_emails', 'brian@example.com\nops@example.com\npenny@example.com');
    await p.fill('#es-weekly_venues', '1'); await p.click('#es-save'); assert.equal(await p.innerText('#es-msg'), 'Venues to scan in a week goes from 2 to 20.');
    assert.equal((await rpcs(p, 'earn_update_settings')).length, 0);
    await p.fill('#es-weekly_venues', '3'); await p.click('#es-save'); await p.waitForTimeout(600);
    assert.deepEqual((await rpcs(p, 'earn_update_settings')).map((x) => x.p), [{ saved_scan_hours: 48, drop_push_on: true, review_emails: ['brian@example.com', 'ops@example.com', 'penny@example.com'] }]);
    assert.equal(await p.innerText('#es-msg'), 'Saved.');
    await p.click('#es-pilot_start [data-dtp="t"]'); await p.click('#es-pilot_start [data-dtp-hm="09:00"]'); await p.click('#es-save'); await p.waitForTimeout(600); assert.deepEqual((await rpcs(p, 'earn_update_settings')).pop().p, { pilot_start: '2027-01-01T09:00:00+08:00' });
    await p.click('#es-pilot_start [data-dtp="d"]'); await p.click('#es-pilot_start [data-dtp-no]'); await p.click('#es-save'); await p.waitForTimeout(600); assert.deepEqual((await rpcs(p, 'earn_update_settings')).pop().p, { pilot_start: null });
    await p.evaluate(() => { const f = window.fetch; window.fetch = function (i, init) { if (/rpc\/earn_update_settings$/.test(String((i && i.url) || i))) return Promise.resolve(new Response(JSON.stringify({ code: 'P0001', message: 'setting_out_of_range: referral_max' }), { status: 400, headers: { 'Content-Type': 'application/json' } })); return f.apply(this, arguments); }; });
    await p.fill('#es-referral_max', '7'); await p.click('#es-save'); await p.waitForTimeout(400);
    assert.equal(await p.innerText('#es-msg'), 'Friends each person is paid for goes from 1 to 100.');
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`Pilot report ${theme} ${w}: budget bar, four numbers, paid by kind, venues, people; 4.5:1`, async () => {
    const { ctx, p, errs } = await panel(theme, w); await p.evaluate(() => switchTab('ereport')); await p.waitForTimeout(800);
    const txt = await p.innerText('#er-main');
    assert.match(txt, /^Back\s*Report\s*From 1 Jan 2027\s*Budget\s*RM420 spent\s*Pauses at RM1,000\s*64\s*New people approved\s*102\s*Scans\s*27%\s*Scans in down times\s*RM6\.56\s*Per new person\s*Paid by kind\s*Welcome\s*RM250\s*Weekly\s*RM90\s*Friends\s*RM48\s*First scans\s*RM32\s*Venues\s*(Venue\s*Scans\s*People\s*In down times\s*)?Kopi Kaki Collective\s*(Scans )?41\s*(People )?30\s*(In down times )?12\s*Open\s*Merchant’s Lane\s*(Scans )?33\s*(People )?25\s*(In down times )?9\s*Open\s*Tong Shin Hawker\s*(Scans )?28\s*(People )?22\s*(In down times )?7\s*Open\s*People\s*/);
    if (w < 600) assert.deepEqual(await p.evaluate(() => [...document.querySelector('.er-rtbl').rows[1].cells].slice(1, 4).map((c) => getComputedStyle(c, '::before').content)), ['"Scans "', '"People "', '"In down times "'], 'labelled on phones');
    assert.equal(await p.$eval('.er-bar i', (e) => e.style.width), '42%');
    if (w < 600) { assert.equal(await p.evaluate(() => getComputedStyle(document.querySelectorAll('.er-rtbl')[1].rows[1].cells[2], '::before').content), '"ID: "', 'Ops W471-3');
      const r = await p.evaluate(() => { const a = document.querySelector('.pn-title').getBoundingClientRect(), b = document.getElementById('pn-act').getBoundingClientRect(), t = document.querySelector('.pn-title'), rg = document.createRange(); rg.selectNodeContents(t); const x = rg.getBoundingClientRect(); const f = document.getElementById('pn-find-btn'); return { txt: document.getElementById('pn-act').textContent, tr: x.right, bl: Math.min(b.left, f && f.offsetWidth ? f.getBoundingClientRect().left : 1e9), full: t.scrollWidth <= t.clientWidth }; });
      assert.ok(r.full, 'the title shows whole'); }
    assert.deepEqual(await p.evaluate(low, '#er-main'), []);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-${theme}-${w}-report.png`, fullPage: true });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Pilot report: paused by the cap says so in red; the menu has Pilot report', async () => {
    const { ctx, p, errs } = await panel('dark', 1440);
    await p.evaluate(() => { const f = window.fetch; window.fetch = function (i, init) { if (/rpc\/earn_pilot_report$/.test(String((i && i.url) || i))) return Promise.resolve(new Response(JSON.stringify({ spent_sen: 100000, cap_sen: 100000, soft_cap_sen: 80000, paused: true, paused_by: 'pilot_cap', by_kind: {}, venues: [], members: [], new_approved: 0 }), { headers: { 'Content-Type': 'application/json' } })); return f.apply(this, arguments); }; });
    await p.evaluate(() => switchTab('ereport')); await p.waitForTimeout(700);
    assert.match(await p.innerText('.er-bud'), /RM1,000 spent\s*Paused by the RM1,000 budget/);
    assert.match(await p.innerText('#er-main'), /0\s*New people approved\s*0\s*Scans\s*None yet\s*Scans in down times\s*None yet\s*Per new person\s*Paid by kind\s*Nothing paid yet\./);
    assert.equal(await p.$eval('#menu-ereport', (b) => b.firstChild.textContent), 'Pilot report');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
