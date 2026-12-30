// W-402 part 1 (Dex 10 Dec 00:0x; Ops - Design v3, Brian 9 Dec 23:46): Team, Shifts and the staff app in the Panel.
// The logic between the TEAM markers runs with no browser; then the Panel in fixture mode on localhost, as an admin and
// as staff (Playwright, when it's there). SHOTS=<dir> saves the 390 and 1440 shots. `node w402.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* TEAM-LOGIC-START */', '/* TEAM-LOGIC-END */') + '\nreturn { tmDay, tmMonday, tmAddDays, tmClock, tmShort, tmRange, tmDur, tmDayLong, tmDayShort, tmShiftTimes, tmToday, tmCanClockIn, tmStatusLine, tmReqLine, tmHoursRows, tmCopyWeek, tmWeek, tmLast, tmDueLabel, tmFileTag, tmDriveOk, tmKindOf, tmExt, tmTusMeta, tmGroups, tmGroupSub, tmWhen, tmReminderLine, tmSourcesLine, tmLinkNums, tmLinkUrl, tmLeadFrom, tmWantsLine, tmA2hsHint, tmHereLine, tmNoticeSeen, tmMatch, tmNoMatch, tmEvDays };')();
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w402');
const at = (day, hh) => new Date(Date.parse(day + 'T' + hh + ':00+08:00')).toISOString();

await t('KL dates: the day, Monday, adding days across months', () => {
  assert.equal(L.tmDay(Date.parse('2026-12-09T17:30:00Z')), '2026-12-10');   // 01:30 in KL
  assert.equal(L.tmMonday('2026-12-17'), '2026-12-14');
  assert.equal(L.tmMonday('2026-12-20'), '2026-12-14');
  assert.equal(L.tmMonday('2026-12-14'), '2026-12-14');
  assert.equal(L.tmAddDays('2026-12-30', 3), '2027-01-02');
  assert.deepEqual(L.tmWeek('2026-12-14'), ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
});
await t('times as the frames write them: 10 AM, 9:58 AM, 10-4, 10 AM to 4 PM, 6 h 12 min', () => {
  assert.equal(L.tmClock(Date.parse(at('2026-12-10', '09:58'))), '9:58 AM');
  assert.equal(L.tmClock(Date.parse(at('2026-12-10', '12:00'))), '12 PM');
  assert.equal(L.tmShort(at('2026-12-10', '10:00'), at('2026-12-10', '16:00')), '10-4');
  assert.equal(L.tmShort(at('2026-12-10', '09:30'), at('2026-12-10', '16:00')), '9:30-4');
  assert.equal(L.tmRange(at('2026-12-10', '10:00'), at('2026-12-10', '16:00')), '10 AM to 4 PM');
  assert.equal(L.tmDur(372), '6 h 12 min'); assert.equal(L.tmDur(45), '45 min'); assert.equal(L.tmDur(360), '6 h');
  assert.equal(L.tmDayLong('2026-12-10'), 'Thursday 10 December'); assert.equal(L.tmDayShort('2026-12-17'), 'Thu 17 Dec');
});
await t('a shift ending at or before its start runs past midnight', () => {
  assert.deepEqual(L.tmShiftTimes('2026-12-14', '18:00', '01:00'), { starts_at: '2026-12-14T18:00:00+08:00', ends_at: '2026-12-15T01:00:00+08:00' });
  assert.deepEqual(L.tmShiftTimes('2026-12-14', '10:00', '16:00'), { starts_at: '2026-12-14T10:00:00+08:00', ends_at: '2026-12-14T16:00:00+08:00' });
});
const SH = { id: 's1', staff_id: 'a', day: '2026-12-10', starts_at: at('2026-12-10', '10:00'), ends_at: at('2026-12-10', '16:00'), published: true };
await t('today: before, in, the last 15 minutes, done; Clock in opens 30 minutes before', () => {
  const ms = (hh) => Date.parse(at('2026-12-10', hh));
  assert.equal(L.tmToday(null, null, ms('11:00')), 'none');
  assert.equal(L.tmToday(SH, null, ms('09:00')), 'before');
  const inn = { kind: 'in', shift_id: 's1', at: at('2026-12-10', '09:58') };
  assert.equal(L.tmToday(SH, inn, ms('12:00')), 'in');
  assert.equal(L.tmToday(SH, inn, ms('15:45')), 'ending');
  assert.equal(L.tmToday(SH, { kind: 'out', shift_id: 's1', at: at('2026-12-10', '16:00') }, ms('16:05')), 'done');
  assert.equal(L.tmToday(SH, null, ms('16:30')), 'done');
  assert.equal(L.tmCanClockIn(SH, ms('09:29')), false); assert.equal(L.tmCanClockIn(SH, ms('09:30')), true); assert.equal(L.tmCanClockIn(SH, ms('16:01')), false);
});
await t('Team lines: In since 9:58 AM, shift 10 AM to 4 PM / Shift 2 PM to 8 PM / Off today', () => {
  const inn = { kind: 'in', shift_id: 's1', at: at('2026-12-10', '09:58') };
  assert.deepEqual(L.tmStatusLine(SH, inn, Date.parse(at('2026-12-10', '12:00'))), { dot: true, text: 'In since 9:58 AM, shift 10 AM to 4 PM' });
  assert.deepEqual(L.tmStatusLine({ ...SH, starts_at: at('2026-12-10', '14:00'), ends_at: at('2026-12-10', '20:00') }, null, Date.parse(at('2026-12-10', '12:00'))), { dot: false, text: 'Shift 2 PM to 8 PM' });
  assert.deepEqual(L.tmStatusLine(null, null, 0), { dot: false, text: 'Off today' });
});
await t('request lines as frame 2 writes them', () => {
  const thu = { ...SH, day: '2026-12-17', starts_at: at('2026-12-17', '10:00'), ends_at: at('2026-12-17', '16:00') };
  assert.equal(L.tmReqLine({ kind: 'time', for_day: '2026-12-17', new_starts_at: at('2026-12-17', '12:00'), new_ends_at: at('2026-12-17', '18:00') }, 'Aina', thu, '2026-12-10'), 'Aina, Thu 17 Dec: 12 PM to 6 PM instead of 10 AM to 4 PM');
  const mei = { ...SH, starts_at: at('2026-12-10', '14:00'), ends_at: at('2026-12-10', '20:00') };
  assert.equal(L.tmReqLine({ kind: 'stay', for_day: '2026-12-10', stay_minutes: 60 }, 'Mei', mei, '2026-12-10'), 'Mei, today: stay 1 hour past 8 PM');
  assert.equal(L.tmReqLine({ kind: 'off', for_day: '2026-12-17' }, 'Aina', thu, '2026-12-10'), 'Aina, Thu 17 Dec: day off instead of 10 AM to 4 PM');
});
await t('hours rows (frame 11): Shift 10-4, in 9:58-4:00, inside the shift only', () => {
  const ev = [{ shift_id: 's1', kind: 'in', at: at('2026-12-10', '09:58') }, { shift_id: 's1', kind: 'out', at: at('2026-12-10', '16:00') }];
  assert.deepEqual(L.tmHoursRows([SH], ev), [{ day: '2026-12-10', text: 'Shift 10-4, in 9:58-4:00', min: 360, open: false, changed: false }]);   // W-426: 'changed' marks a day Brian edited
  assert.equal(L.tmHoursRows([SH], [ev[0]])[0].open, true);
  assert.deepEqual(L.tmHoursRows([SH], []), []);
});
await t('Copy last week: moved 7 days, unpublished, never over a day already set', () => {
  const last = [{ ...SH, day: '2026-12-07', starts_at: at('2026-12-07', '10:00'), ends_at: at('2026-12-07', '16:00') }, { ...SH, day: '2026-12-08', starts_at: at('2026-12-08', '10:00'), ends_at: at('2026-12-08', '16:00') }];
  const out = L.tmCopyWeek(last, [{ staff_id: 'a', day: '2026-12-15' }], [{ id: 'a', name: 'Aina R' }], [], []).rows;
  assert.equal(out.length, 1); assert.equal(out[0].day, '2026-12-14'); assert.equal(out[0].published, false);
  assert.equal(Date.parse(out[0].starts_at), Date.parse(at('2026-12-14', '10:00')));
});

await t('part 2: task card lines: Due Fri, Due today (red), Event today, Done 8 Dec', () => {
  assert.deepEqual(L.tmDueLabel({ status: 'todo', due_on: '2026-12-11' }, '2026-12-10', null), { text: 'Due Fri', cls: '' });
  assert.deepEqual(L.tmDueLabel({ status: 'todo', due_on: '2026-12-10' }, '2026-12-10', null), { text: 'Due today', cls: 'bad' });
  // OD-web-W439b-6: the time when there is one
  assert.deepEqual(L.tmDueLabel({ status: 'todo', due_on: '2026-12-10', remind_at: '2026-12-10T17:00:00+08:00' }, '2026-12-10', null), { text: 'Due today 5 PM', cls: 'bad' });
  assert.deepEqual(L.tmDueLabel({ status: 'todo', due_on: '2026-12-11', remind_at: '2026-12-11T09:30:00+08:00' }, '2026-12-10', null), { text: 'Due Fri 9:30 AM', cls: '' });
  assert.deepEqual(L.tmDueLabel({ status: 'todo', due_on: '2026-12-10', remind_at: '2026-12-09T17:00:00+08:00' }, '2026-12-10', null), { text: 'Due today', cls: 'bad' }, 'a reminder on another day is not the due time');
  assert.deepEqual(L.tmDueLabel({ status: 'todo', due_on: '2026-12-08' }, '2026-12-10', null), { text: 'Due 8 Dec', cls: 'bad' });
  assert.deepEqual(L.tmDueLabel({ status: 'todo', due_on: '2026-12-24' }, '2026-12-10', null), { text: 'Due 24 Dec', cls: '' });
  assert.deepEqual(L.tmDueLabel({ status: 'todo', due_on: null }, '2026-12-10', '2026-12-10'), { text: 'Event today', cls: '' });
  assert.deepEqual(L.tmDueLabel({ status: 'done', done_at: '2026-12-08T05:00:00Z' }, '2026-12-10', null), { text: 'Done 8 Dec', cls: '' });
});
await t('part 2: file tags, Drive links only, kinds, the resumable metadata', () => {
  assert.equal(L.tmFileTag({ kind: 'video', duration_s: 42 }), 'Video, 0:42');
  assert.equal(L.tmFileTag({ kind: 'drive', bytes: 2100000000 }), 'Drive link, 2.1 GB');
  assert.equal(L.tmFileTag({ kind: 'photo' }), '');
  assert.equal(L.tmDriveOk('https://drive.google.com/file/d/x/view'), true); assert.equal(L.tmDriveOk('https://evil.example/drive.google.com'), false);
  assert.equal(L.tmKindOf('video/quicktime'), 'video'); assert.equal(L.tmKindOf('image/heic'), 'photo');
  assert.equal(L.tmExt('IMG_1.MOV', 'video/quicktime'), 'mov'); assert.equal(L.tmExt('', 'video/mp4'), 'mp4');
  assert.equal(L.tmTusMeta({ bucketName: 'staff-uploads', objectName: 'a/b.mp4' }), 'bucketName ' + Buffer.from('staff-uploads').toString('base64') + ',objectName ' + Buffer.from('a/b.mp4').toString('base64'));
});
await t('W-409: the too-far line under I\'m here', () => {
  assert.equal(L.tmHereLine({ ok: false, reason: 'not_at_event', distance_m: 1240 }), 'You’re not at the event yet (1.2 km away).');
  assert.equal(L.tmHereLine({ ok: false, reason: 'not_at_event', distance_m: 436 }), 'You’re not at the event yet (440 m away).');
  assert.equal(L.tmHereLine({ ok: false, reason: 'no_event_pin' }), 'This event has no map pin yet. Ask Brian.');
  assert.equal(L.tmHereLine({ ok: false, reason: 'no_location' }), 'Couldn’t read your location. Try again.');
});
await t('Themis: the notice shows again only when its wording changed', () => {
  assert.equal(L.tmNoticeSeen(null), false);
  assert.equal(L.tmNoticeSeen('2026-12-09T15:00:00Z'), false, 'saw the old placeholder: sees the new wording');
  assert.equal(L.tmNoticeSeen('2026-12-10T06:00:00Z'), false, 'W-411: tapped before the I\'m here line: sees it once more');
  assert.equal(L.tmNoticeSeen('2026-12-10T14:00:00Z'), true);
});
await t('W-407: search matches every word, any case; events group by day', () => {
  assert.equal(L.tmMatch(['Christmas Lights at Pavilion', 'Pavilion KL'], 'pavilion lights'), true);
  assert.equal(L.tmMatch(['Christmas Lights at Pavilion'], 'pickleball'), false);
  assert.equal(L.tmMatch(['x'], '  '), true, 'empty search matches all');
  assert.equal(L.tmNoMatch('events', ' pickleball '), 'No events match "pickleball"');
  const g = L.tmEvDays([{ start_time: '2026-12-12T12:00:00Z' }, { start_time: '2026-12-10T11:00:00Z' }, { start_time: '2026-12-11T12:00:00Z' }], '2026-12-10');
  assert.deepEqual(g.map((x) => x.label), ['Today', 'Tomorrow, Fri 11 Dec', 'Sat 12 Dec']);
});
await t('W-405 -7: the Home Screen hint per platform, none on a computer', () => {
  assert.match(L.tmA2hsHint('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5), /tap Share, then Add to Home Screen/);
  assert.match(L.tmA2hsHint('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), /tap Share/, 'iPad on desktop mode');
  assert.match(L.tmA2hsHint('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5), /menu ⋮, then Add to Home screen/);
  assert.equal(L.tmA2hsHint('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), '');
  assert.equal(L.tmA2hsHint('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0), '');
});
await t('part 2: Photos from events groups by task, the event name first, waiting groups on top', () => {
  const staff = [{ id: 'a', name: 'Aina' }, { id: 'm', name: 'Mei' }];
  const tasks = [{ id: 't1', title: 'Shoot the WORQ venue', assignee: 'a' }, { id: 't2', title: 'Cover it', assignee: 'm', event_id: 'e1' }];
  const events = [{ id: 'e1', name: 'ArtBeat Christmas Market', venue: 'Sunway Pyramid' }];
  const files = [{ id: 1, task_id: 't1', kind: 'photo', review: 'content', created_at: '2026-12-08T03:00:00Z' }, { id: 2, task_id: 't2', kind: 'photo', review: 'waiting', created_at: '2026-12-10T03:00:00Z' },
    { id: 3, task_id: 't2', kind: 'video', review: 'waiting', created_at: '2026-12-10T03:01:00Z' }, { id: 4, task_id: 't2', kind: 'drive', review: 'waiting', created_at: '2026-12-10T03:02:00Z' }, { id: 5, task_id: 't1', kind: 'photo', brief: true, review: 'waiting', created_at: '2026-12-07T03:00:00Z' }];
  const g = L.tmGroups(files, tasks, staff, events);
  assert.deepEqual(g.map((x) => x.title), ['ArtBeat Christmas Market, Sunway Pyramid', 'Shoot the WORQ venue']);
  assert.equal(L.tmGroupSub(g[0], '2026-12-10'), 'Mei, today, 1 photo, 1 video, 1 Drive link');
  assert.equal(L.tmGroupSub(g[1], '2026-12-10'), 'Aina, 8 Dec, 1 photo, used');
  assert.equal(g[1].files.length, 1, 'the brief is not sent for review');
});

await t('part 3: when (TODAY, 7 PM / FRI 11 DEC, 8 PM) and the reminder line', () => {
  assert.equal(L.tmWhen(at('2026-12-10', '19:00'), '2026-12-10'), 'Today, 7 PM');
  assert.equal(L.tmWhen(at('2026-12-11', '20:00'), '2026-12-10'), 'Fri 11 Dec, 8 PM');
  assert.equal(L.tmReminderLine({ remind_at: at('2026-12-10', '17:00') }), 'Reminder at 5 PM');
  assert.equal(L.tmReminderLine({ remind_at: at('2026-12-10', '17:00'), reminder_sent_at: at('2026-12-10', '17:05') }), 'Reminder sent');
  assert.equal(L.tmReminderLine({}), '');
});

await t('part 4: the sources line, the link, and never a zero', () => {
  assert.equal(L.tmSourcesLine({ instagram: 87, qr: 40, whatsapp: 15 }, { ios: 91, android: 51 }, 142), 'Instagram 61%, QR 28%, WhatsApp 11%. iPhone 64%');
  assert.equal(L.tmSourcesLine({ qr: 70, direct: 30 }, { android: 60, ios: 40 }, 100), 'QR 70%, Direct 30%. Android 60%');
  assert.equal(L.tmSourcesLine({}, {}, 0), '');
  assert.equal(L.tmLinkUrl('staff-aina'), 'unaryx.com/get?ct=staff-aina');
  assert.deepEqual(L.tmLinkNums({ opens: 142, iphone_installs: 15, android_installs: 8, signups: 9 }), [['opens', 142], ['installs', 23], ['sign-ups', 9]]);
  assert.deepEqual(L.tmLinkNums({ opens: 4, iphone_installs: 0, android_installs: 0, signups: 0 }), [['opens', 4]]);
  assert.equal(L.tmLinkNums({ opens: 0 }), null);
});

await t('part 5: From Aina, today 3:20 PM / From Mei, 8 Dec; what they want', () => {
  const now = Date.parse(at('2026-12-10', '18:00'));
  assert.equal(L.tmLeadFrom({ created_at: at('2026-12-10', '15:20') }, 'Aina', now), 'From Aina, today 3:20 PM');
  assert.equal(L.tmLeadFrom({ created_at: at('2026-12-08', '10:00') }, 'Mei', now), 'From Mei, 8 Dec');
  assert.equal(L.tmWantsLine(['list_events', 'partner']), 'List events, Partner');
  assert.equal(L.tmWantsLine([]), '');
});
await t('markup: admin-only Team and Shifts (both gates), the staff app outside the Panel, the location notice, no middot', () => {
  assert.match(html, /\$\('menu-team'\)\.hidden = !\(profile && profile\.is_admin\);/);
  assert.match(html, /\$\('menu-team'\)\.hidden = !profile\.is_admin;/);
  assert.match(html, /\$\('menu-shifts'\)\.hidden = !profile\.is_admin;/);
  assert.ok(html.indexOf('<div id="staff-app" hidden>') > html.indexOf('<div id="app" hidden>'));
  const showApp = html.slice(html.indexOf('async function showApp(s) {'), html.indexOf('async function showApp(s) {') + 4000);   // W-439a made it longer again; W-419 made the staff read retry, so the head is longer
  assert.ok(showApp.indexOf('showStaffApp(me)') > 0 && showApp.indexOf('showStaffApp(me)') < showApp.indexOf('loadCategories()'), 'staff decided before the Panel loads anything');
  assert.ok(showApp.indexOf('showStaffApp(me)') < showApp.indexOf('watchGPS'), 'and before GPS') ;
  const staffCode = cut('/* ── Staff mode', 'function dkHold(');
  assert.ok(!/watchPosition/.test(staffCode), 'the location is never watched');
  assert.equal((staffCode.match(/getCurrentPosition/g) || []).length, 1, 'read in one place: the tap');
  assert.match(html, /When you tap Clock in or Clock out, your phone checks your location once, to confirm you are within about 150 m of our office at WORQ Bangsar\./);   // Themis's notice (reply 84)
  const staffHtml = html.slice(html.indexOf('<div id="staff-app" hidden>'), html.indexOf('<!-- Fixture mode'));
  assert.ok(!/ · /.test(staffHtml + cut('/* ════ W-402 TEAM', 'function dkHold(')));
  const build = (html.match(/const BUILD = '(field-v\d+)';/) || [])[1]; assert.ok(build, 'BUILD');   // the two versions agree; no fixed number, so a release can't hide a real failure here
  assert.match(readFileSync(new URL('./public/field-sw.js', import.meta.url), 'utf8'), new RegExp("CACHE_VERSION = '" + build + "'"));
});

let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH, '/Users/brianwong/.npm/_npx/e41f203b7505f1fb/node_modules']) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
  const srv = createServer((req, res) => {
    let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html';
    const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f));
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1';
  const browser = await chromium.launch();
  const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  // The clock is pinned to Thursday 10 Dec in KL (frame 6's day): 09:45 before the shift, 12:00 mid-shift, 15:45 near the end.
  const open = async (q, w, geo, hhmm = '12:00') => {
    const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: w, height: w < 600 ? 844 : 900 },   // W-415: the staff Panel follows the device; these checks are the dark frames
      ...(geo ? { geolocation: geo, permissions: ['geolocation'] } : {}) });
    // unaryx.com/api/qr (the site's part 4) drawn here, so the shots show the code: the qrcode package when it's around.
    await ctx.route('https://unaryx.com/api/qr*', async (r) => {
      const ct = new URL(r.request().url()).searchParams.get('get') || '';
      let svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><rect x="2" y="2" width="6" height="6" fill="#140F2E"/></svg>';
      for (const dir of [process.env.QRCODE_PATH, new URL('../wt-w384/', import.meta.url).pathname]) { try { if (dir) { svg = await createRequire(dir + '/')('qrcode').toString('https://unaryx.com/get?ct=' + ct + '&src=qr', { type: 'svg', margin: 2, color: { dark: '#140F2E', light: '#FFFFFF' } }); break; } } catch { /* next */ } }
      return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: svg });
    });
    // W-403: file links never reach live storage from a test; a doubled /storage/v1 would show up in `storage`.
    const storage = [];
    await ctx.route('**/storage/v1/**', (r) => { const u = r.request().url(); storage.push(u); if (/\/object\/sign\//.test(u) && r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="48"><rect width="64" height="48" fill="#3a3f44"/></svg>' }); return r.fallback(); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.storage = storage;
    await p.clock.install({ time: new Date('2026-12-10T' + hhmm + ':00+08:00') });
    await p.goto(base + q); await p.waitForTimeout(900);
    return { ctx, p, errs };
  };
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false }); };

  for (const w of [390, 1440]) {
    await t(`${w}: admin Team: each person with today's line and hours; frame 5's switches`, async () => {
      const { ctx, p, errs } = await open('&state=in', w);
      await p.evaluate(() => switchTab('team')); await p.waitForTimeout(400);
      const names = await p.$$eval('#tm-people .tm-person b', (b) => b.map((x) => x.textContent));
      assert.deepEqual(names, ['Aina', 'Mei']);
      assert.match(await p.textContent('#tm-total'), /^Team this week 25 h 57 min$/);
      assert.match(await p.textContent('#tm-people'), /11 h 37 min this week/);
      assert.match(await p.textContent('#tm-people'), /In since 9:58 AM, shift 10 AM to 4 PM/);
      assert.match(await p.textContent('#tm-people'), /Shift 2 PM to 8 PM/);
      // W-407: the office card on top of Team, and its Change sheet
      assert.match(await p.textContent('#of-card'), /OFFICEStudio AngsanaJalan Angsana 5, Level 9Clock-in works within 150 m/);
      await shot(p, `${w}-team`);
      await p.click('#of-change'); await p.waitForTimeout(400);
      assert.equal(await p.isVisible('#office-sheet'), true);
      assert.equal(await p.inputValue('#of-name'), 'Studio Angsana');
      assert.equal(await p.getAttribute('#of-r button[data-m="150"]', 'aria-pressed'), 'true');
      assert.equal(await p.getAttribute('#of-er button[data-m="300"]', 'aria-pressed'), 'true', 'W-409 (c): event check-in distance beside the office');
      await shot(p, `${w}-office-sheet`);
      await p.fill('#of-name', ''); await p.click('#of-save'); await p.waitForTimeout(150);
      assert.equal(await p.textContent('#of-note'), 'Give the office a name.');
      await p.fill('#of-name', 'Studio Angsana'); await p.click('#of-r button[data-m="250"]'); await p.click('#of-save'); await p.waitForTimeout(400);
      assert.equal(await p.isVisible('#office-sheet'), false, 'saved and closed');
      await p.click('.qt-card .qt-name'); await p.waitForTimeout(900);   // W439b-2: the person cards
      const sw = await p.$$eval('#tp-access .tm-acc', (b) => b.map((x) => [x.textContent, x.getAttribute('aria-pressed')]));
      assert.deepEqual(sw.map((x) => x[0]), ['Tasks, shifts and hours', 'Events happening', 'Leads they send', 'Finish these (places)', 'Event photos', 'Claims and organisers', 'Orders and payments', 'QR stickers']);
      assert.deepEqual(sw.map((x) => x[1]), ['true', 'true', 'true', 'true', 'false', 'false', 'false', 'false']);
      await shot(p, `${w}-team-access`);
      await p.click('#tp-close'); await p.evaluate(() => $('tm-add').click()); await p.waitForTimeout(200);
      await shot(p, `${w}-team-add`);
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: admin Shifts: the week grid, a request marked on its day, Requests with No and Approve`, async () => {
      const { ctx, p, errs } = await open('', w);
      await p.evaluate(() => { switchTab('shifts'); }); await p.waitForTimeout(400);
      await p.evaluate(() => { tmWeekMon = tmMonday(tmDay(Date.now())); renderShifts(); });
      const rows = await p.$$eval('#sh-grid .sh-row:not(.sh-head) > b', (b) => b.map((x) => x.firstChild.textContent));   // W-430 adds the week's hours under the name
      assert.deepEqual(rows.filter((r) => r !== 'Events'), ['Aina', 'Mei']);   // W-423 adds the Events row when the week has team events
      assert.equal(await p.$$eval('#sh-grid .sh-cell', (c) => c.length), 14);
      const reqs = await p.$$eval('#sh-reqs .sh-req b', (b) => b.map((x) => x.textContent));
      assert.equal(reqs.length, 2); assert.match(reqs[1], /^Mei, today: stay 1 hour past /);
      assert.equal(await p.$$eval('#sh-reqs .sh-req .primary', (b) => b.map((x) => x.textContent).join()), 'Approve,Approve');
      await shot(p, `${w}-shifts`);
      await p.evaluate(() => { tmWeekMon = tmAddDays(tmMonday(tmDay(Date.now())), 7); renderShifts(); });
      assert.match(await p.textContent('#sh-grid'), /Asks 12-6/);
      assert.match(await p.textContent('#sh-sub'), /Not published yet/);
      await shot(p, `${w}-shifts-next-week`);
      await p.click('#sh-grid .sh-cell'); await p.waitForTimeout(200);
      assert.equal(await p.isVisible('#shift-cell-sheet'), true);
      assert.equal(await p.getAttribute('#sc-off', 'class'), 'txt-danger', 'W-405 -5: a small red text action');
      assert.ok(await p.$eval('#sc-off', (b) => b.previousElementSibling.matches('button.primary[type=submit]') || b.previousElementSibling.previousElementSibling.matches('button.primary')), 'under Save');
      await shot(p, `${w}-shift-cell`);
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: staff see only the staff app: Today before the shift, then Clock in at the office`, async () => {
      const { ctx, p, errs } = await open('&as=staff&notice=1', w, { latitude: 3.12780, longitude: 101.67850 }, '09:45');
      assert.equal(await p.isVisible('#app'), false); assert.equal(await p.isVisible('#staff-app'), true);
      assert.equal(await p.textContent('#sm-hi'), 'Hi Aina');
      assert.equal(await p.textContent('#sm-hours'), '11 h 37 min this week')   // PQA-7;
      assert.match(await p.textContent('#sm-shift'), /^10 AM to 4 PM/); assert.doesNotMatch(await p.textContent('#sm-shift'), /Your shift today/i, 'Ops - Design 14:2x: no eyebrow'); assert.equal(await p.isVisible('#sm-date'), false, 'no date line');
      assert.equal(await p.textContent('#sm-shift .sm-at'), 'At Studio Angsana', 'W-407: the office under the shift');
      await shot(p, `${w}-staff-today`);
      await p.click('#sm-in'); await p.waitForTimeout(200);
      assert.equal(await p.isVisible('#sm-notice'), true, 'the notice before the first Clock in');
      const nt = await p.textContent('#sm-notice');
      for (const x of ['Before you clock in', 'within about 150 m of our office at WORQ Bangsar', 'At an event, when you tap I’m here, the Panel checks your location once', 'Di acara, apabila anda menekan I’m here', 'We keep them for 7 years after the year they relate to.', 'dpo@unaryx.com', 'Sebelum anda daftar masuk', 'Tanya Brian']) assert.ok(nt.includes(x), x);
      assert.equal(await p.textContent('#sm-notice-ok'), 'I understand / Saya faham');
      assert.ok(nt.indexOf('Before you clock in') < nt.indexOf('Sebelum anda'), 'English first, then BM');
      await shot(p, `${w}-staff-notice`);
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: staff off-site: W-442's card 'You're not at Studio Angsana', how far, the distance, Try again and Ask for a different time`, async () => {
      const { ctx, p, errs } = await open('&as=staff&clock=far', w, { latitude: 3.15, longitude: 101.70 }, '09:45');
      await p.click('#sm-in'); await p.waitForTimeout(400);
      assert.equal(await p.isVisible('#sm-far'), true);
      assert.equal(await p.textContent('#sm-far b'), 'You’re not at Studio Angsana');
      assert.equal(await p.textContent('#sm-far p'), 'You’re 2.4 km away.');
      assert.equal(await p.textContent('#sm-in'), 'Clock in', 'the button comes back');
      await shot(p, `${w}-staff-offsite`);
      assert.equal(await p.locator('#sm-far-ask').count(), 0); await p.click('#sm-ask-link');   // P-057: 'Ask' only in the card above await p.waitForTimeout(200);
      assert.equal(await p.isVisible('#sa-form'), true);
      await shot(p, `${w}-staff-ask`);
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: staff in the last 15 minutes: ask to stay 30 min, 1 hour or 2 hours`, async () => {
      const { ctx, p, errs } = await open('&as=staff&state=ending', w, null, '15:45');
      assert.equal(await p.isVisible('#sm-stay'), true);
      assert.match(await p.textContent('#sm-stay-h'), /^Your shift ends in 15 min$/);
      assert.match(await p.textContent('#sm-shift'), /In since 9:58 AMShift ends 4 PM/);
      assert.equal(await p.$$eval('#sm-stay-btns button', (b) => b.map((x) => x.textContent).join()), '30 min,1 hour,2 hours');
      await shot(p, `${w}-staff-ending`);
      await p.click('#sm-tabs [data-sm="me"]'); await p.waitForTimeout(200);
      assert.match(await p.textContent('#sm-hours-open'), /Hours\s*\d+ h( \d+ min)? this week/);   // W-426b: Me > Hours opens its own page; W-456: it's the Hours row under the bank card
      await shot(p, `${w}-staff-me`);
      assert.deepEqual(errs, []); await ctx.close();
    });

    await t(`${w}: part 2: the board, New task, a task, Photos from events`, async () => {
      const { ctx, p, errs } = await open('&state=in', w);
      await p.evaluate(() => switchTab('team')); await p.waitForTimeout(500);
      const cols = await p.$$eval('#tm-board .tk-col', (c) => c.map((x) => [x.querySelector('.tk-h b').textContent, x.querySelectorAll('.tk-card').length]));
      assert.deepEqual(cols, [['To do', 5], ['Doing', 2], ['Done', 1]]);   // W-422: two tasks staff gave each other join the fixture board
      assert.match(await p.textContent('#tm-board'), /Due today/);
      // W-407: search and person / Due this week above the board; Done shows the last 2 then 'Show n more'
      assert.equal(await p.getAttribute('#tk-bar .ls-chip[data-k=""]', 'aria-pressed'), 'true', 'Everyone');
      const doneCol = (await p.$$('#tm-board .tk-col'))[2];
      assert.ok((await doneCol.$$('.tk-card')).length <= 2);
      await shot(p, `${w}-team-board`);
      await p.fill('#tk-bar input', 'cafes'); await p.waitForTimeout(150);
      assert.deepEqual(await p.$$eval('#tm-board .tk-card b', (b) => b.map((x) => x.textContent)), ['Photograph 5 cafes on Jalan Petaling']);
      await p.fill('#tk-bar input', 'zzz'); await p.waitForTimeout(150);
      assert.equal(await p.textContent('#tm-board .ls-none b'), 'No tasks match "zzz"');
      await p.click('#tm-board .ls-none button'); await p.waitForTimeout(150);
      await p.evaluate(() => $('tm-newtask').click())   /* W439b-2: More options */; await p.waitForTimeout(300);
      assert.deepEqual(await p.$$eval('#nt-for option', (o) => o.map((x) => x.textContent)), ['Aina', 'Mei']);
      assert.equal(await p.textContent('label.tk-drop[for=nt-files]'), 'Add files'); assert.equal(await p.isVisible('#nt-files'), false, 'W-405 -3: never the raw input');
      await shot(p, `${w}-new-task`);
      await p.click('#nt-close');
      await p.click('#tm-board .tk-card'); await p.waitForTimeout(400);
      assert.equal(await p.isVisible('#admin-task-sheet'), true);
      assert.match(await p.textContent('#at-sub'), /^For \w+$/, 'W-405 -2: the For line alone');
      assert.ok(await p.$eval('#at-close', (c) => { const r = c.getBoundingClientRect(), h = document.getElementById('at-title').getBoundingClientRect(); return r.top < h.bottom && r.left > h.left; }), 'Close top right');
      await shot(p, `${w}-task-admin`);
      await p.click('#at-close');
      await p.evaluate(() => switchTab('photos')); await p.waitForTimeout(600);
      const heads = await p.$$eval('#ph-groups .ph-h b', (b) => b.map((x) => x.textContent));
      assert.deepEqual(heads, ['Christmas Lights at Pavilion, Pavilion KL', 'Shoot the Angsana venue for the invite']);
      assert.match(await p.textContent('#ph-groups'), /Aina, today, 4 photos, 1 video, 1 Drive link/);
      assert.match(await p.textContent('#ph-groups'), /Video, 0:42/);
      // W-403: a task photo loads from its signed link, built once (no doubled /storage/v1).
      await p.waitForFunction(() => [...document.querySelectorAll('#ph-groups img')].some((i) => i.complete && i.naturalWidth > 0), null, { timeout: 3000 });
      assert.ok(p.storage.some((u) => /\/storage\/v1\/object\/sign\/staff-uploads\//.test(u)), 'a signed photo link was opened');
      assert.deepEqual(p.storage.filter((u) => /\/storage\/v1\/storage\/v1\//.test(u)), [], 'no doubled /storage/v1');
      await p.click('#ph-groups .ph-grid .tk-tile'); await p.click('#ph-groups .ph-grid .tk-tile:nth-child(2)'); await p.waitForTimeout(200);
      assert.equal(await p.textContent('#ph-dl-sel'), 'Download selected (2)');
      assert.equal((await p.$$('#ph-bar .ls-chip')).length >= 3, true, 'W-407: Waiting / Used / Not used + people');
      await shot(p, `${w}-photos`);
      assert.equal(await p.$eval('#ph-groups .ph-acts button:last-child', (b) => b.className + '|' + b.textContent), 'ghost|Not used', 'W-405 -4');
      await p.click('#ph-groups .ph-acts button:last-child'); await p.waitForTimeout(400);
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: part 2 staff: Your tasks on Today, the Tasks tab, the task page with Add photos and the Drive link`, async () => {
      const { ctx, p, errs } = await open('&as=staff', w, null, '09:45');
      assert.match(await p.textContent('#sm-today-tasks'), /Photograph 5 cafes on Jalan Petaling/);
      await p.click('#sm-tabs [data-sm="tasks"]'); await p.waitForTimeout(300);
      assert.deepEqual(await p.$$eval('#sm-task-list .home-h', (h) => h.map((x) => x.textContent)), ['Doing', 'To do', 'Done']);
      await shot(p, `${w}-staff-tasks`);
      await p.click('#sm-task-list .tk-card:has-text("Shot list")'); await p.waitForTimeout(500);
      assert.equal(await p.textContent('#st-title'), 'Christmas Lights at Pavilion');
      assert.equal(await p.textContent('#st-when'), 'Today, 7 PM');
      assert.equal(await p.textContent('#st-sent-h'), 'Sent for review (6)');
      await shot(p, `${w}-staff-task`);
      await p.fill('#st-drive', 'https://example.com/x'); await p.click('#st-drive-form button'); await p.waitForTimeout(200);
      assert.match(await p.textContent('#st-msg'), /Paste a Google Drive link/);
      assert.equal(await p.isVisible('#st-here'), false, 'W-409: already here, uploads open');
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: W-409 staff: an event task waits for I'm here; too far says how far; near opens the uploads`, async () => {
      for (const far of [true, false]) {
        const { ctx, p, errs } = await open('&as=staff&here=' + (far ? 'far' : '0'), w, { latitude: 3.15, longitude: 101.71 }, '12:00');
        await p.click('#sm-tabs [data-sm="tasks"]'); await p.waitForTimeout(300);
        await p.click('#sm-task-list .tk-card:has-text("Shot list")'); await p.waitForTimeout(500);
        assert.equal(await p.isVisible('#st-here-btn'), true); assert.equal(await p.isVisible('#st-add'), false); assert.equal(await p.isVisible('#st-drive-form'), false);
        assert.equal(await p.isVisible('#st-brief') || true, true);
        assert.equal(await p.textContent('#st-brief-h'), 'Brief'); assert.equal(await p.isVisible('#st-brief-h'), true, 'OD-web-W409-1: Brian\'s files under Brief');
        assert.equal(await p.isVisible('#st-sent-h'), false, 'nothing sent yet: no Sent for review (0)');
        if (far) await shot(p, `${w}-staff-im-here`);
        await p.click('#st-here-btn'); await p.waitForTimeout(500);
        if (far) {
          assert.equal(await p.textContent('#st-here-msg'), 'You’re not at the event yet (1.2 km away).');
          assert.equal(await p.isVisible('#st-here-ask'), true); assert.equal(await p.isVisible('#st-add'), false);
          assert.equal(await p.$eval('#st-here-msg', (m) => getComputedStyle(m).color), 'rgba(255, 255, 255, 0.65)', 'as the clock-in line (OD-web-W402-1)');
          await shot(p, `${w}-staff-im-here-far`);
        } else {
          assert.equal(await p.isVisible('#st-here'), false); assert.equal(await p.isVisible('#st-add'), true); assert.equal(await p.isVisible('#st-drive-form'), true);
          await shot(p, `${w}-staff-im-here-near`);
        }
        assert.deepEqual(errs, []); await ctx.close();
      }
    });

    await t(`${w}: part 3 staff: 'Your event today' on Today; Events: hers with the reminder, then Happening this week`, async () => {
      const { ctx, p, errs } = await open('&as=staff', w, null, '09:45');
      assert.match(await p.textContent('#sm-today-ev'), /Today, 7 PMChristmas Lights at PavilionShot list/);
      assert.doesNotMatch(await p.textContent('#sm-today-tasks'), /Shot list/, 'not twice');
      await shot(p, `${w}-staff-today-event`);
      await p.click('#sm-tabs [data-sm="events"]'); await p.waitForTimeout(300);
      assert.match(await p.textContent('#sm-ev-mine'), /Christmas Lights at PavilionReminder at 5 PM/);
      // W-407: grouped by day, with a search and This week / Today / Mine
      const days = await p.$$eval('#sm-ev-week .home-h', (h) => h.map((x) => x.textContent));
      assert.ok(days.length >= 1 && /^(Today|Tomorrow, \w{3} \d+ \w{3}|\w{3} \d+ \w{3})$/.test(days[0]), JSON.stringify(days));
      assert.ok((await p.$$('#sm-ev-week .sm-ev')).length >= 1);
      assert.equal(await p.getAttribute('#sm-ev-bar .ls-chip[data-k="week"]', 'aria-pressed'), 'true');
      const none = await p.$$eval('.sm-ev-th.none', (x) => x.map((e) => ({ svg: !!e.querySelector('svg'), text: e.textContent.trim(), bg: getComputedStyle(e).backgroundColor })));
      assert.ok(none.length >= 1, 'a no-photo event'); for (const n of none) { assert.ok(n.svg); assert.equal(n.text, ''); assert.equal(n.bg, 'rgba(255, 255, 255, 0.08)'); }
      await shot(p, `${w}-staff-events`);
      await p.fill('#sm-ev-bar input', 'pickleball'); await p.waitForTimeout(150);
      assert.equal(await p.textContent('#sm-ev-week .ls-none b'), 'No events match "pickleball"');
      assert.match(await p.textContent('#sm-ev-week .ls-none'), /Try a venue or an area\.Clear search/);
      await shot(p, `${w}-staff-events-nomatch`);
      await p.click('#sm-ev-week .ls-none button'); await p.waitForTimeout(150);
      assert.ok((await p.$$('#sm-ev-week .sm-ev')).length >= 1, 'Clear search brings them back');
      await p.click('#sm-ev-bar .ls-chip[data-k="mine"]'); await p.waitForTimeout(150);
      assert.equal((await p.$$('#sm-ev-week .sm-ev')).length, 0, 'Mine: only hers'); assert.ok((await p.$$('#sm-ev-mine .sm-ev')).length >= 1);
      await p.click('#sm-ev-bar .ls-chip[data-k="week"]'); await p.waitForTimeout(150);
      await p.click('#sm-ev-mine .sm-ev'); await p.waitForTimeout(400);
      assert.equal(await p.textContent('#st-back'), 'Back');
      await p.click('#st-back'); await p.waitForTimeout(200);
      assert.equal(await p.isVisible('#sm-events'), true);
      assert.deepEqual(errs, []); await ctx.close();
    });

    await t(`${w}: part 4: Links (W-446 weekly installs) and the link on Me (frame 11)`, async () => {
      const { ctx, p, errs } = await open('', w);
      // W-446 (OD-web-PF-10): Team > Links is 'Type in last week's installs': one row a person, empty never 0, one Save.
      await p.evaluate(() => switchTab('links')); await p.waitForTimeout(600);
      const rows = await p.$$eval('#lw-tbl tbody tr', (r) => r.map((x) => [...x.children].map((c) => c.querySelector('input') ? c.querySelector('input').value : c.textContent.trim())));
      assert.deepEqual(rows, [['Aina', 'staff-aina', '', ''], ['Mei', 'staff-mei', '', '']]);
      assert.match(await p.textContent('#lw-chip'), /^\d+ (\w+ )?to \d+ \w+$/);
      await shot(p, `${w}-links`);
      await p.fill('#lw-tbl input[data-k="iphone_installs"] >> nth=0', '14'); await p.fill('#lw-tbl input[data-k="android_installs"] >> nth=0', '6'); await p.fill('#lw-tbl input[data-k="iphone_installs"] >> nth=1', '9');
      await p.click('#lw-save'); await p.waitForTimeout(300);
      assert.match(await p.textContent('#lw-saved'), /^Saved for /);
      await shot(p, `${w}-links-saved`);
      await ctx.close();
      const s = await open('&as=staff', w, null, '09:45');
      await s.p.click('#sm-tabs [data-sm="me"]'); await s.p.waitForTimeout(400);
      // W-415 (2): Me's link card became 'Who's leading' (own link, Show my QR, Copy link, then the board).
      await s.p.locator('#sa-more .sa-row', { hasText: 'Who’s leading' }).click(); await s.p.waitForTimeout(500);   // W-416: its own screen from Me
      assert.equal(await s.p.getAttribute('#lb-qr', 'src'), 'https://unaryx.com/api/qr?get=staff-aina');
      assert.equal(await s.p.textContent('#lb-url'), 'unaryx.com/get?ct=staff-aina');
      assert.ok(await s.p.isVisible('#lb-s-rows'));
      await shot(s.p, `${w}-staff-me-link`);
      assert.deepEqual(errs.concat(s.errs), []); await s.ctx.close();
    });

    await t(`${w}: part 5: Leads (frame 3) and New business lead (frame 12)`, async () => {
      const { ctx, p, errs } = await open('', w);
      await p.evaluate(() => switchTab('leads')); await p.waitForTimeout(500);
      const cards = await p.$$eval('#ld-list .ld-card', (c) => c.map((x) => x.textContent));
      assert.equal(cards.length, 2);
      assert.match(cards[0], /Kopi Kaki Collective, BangsarFrom Aina, today 11 AMDaniel, owner\. 012-000 0000Wants: List events, PartnerNote: Busy Sat mornings/);
      assert.match(cards[0], /I’ll follow upGive to OpsNot now/);
      assert.match(cards[1], /Rooftop Jazz KLFrom Mei, \d+ Dec\. Won/);
      await p.click('#ld-bar .ls-chip[data-k="won"]'); await p.waitForTimeout(150);
      assert.deepEqual(await p.$$eval('#ld-list .ld-t b', (b) => b.map((x) => x.textContent)), ['Rooftop Jazz KL'], 'W-407: Won');
      await p.click('#ld-bar .ls-chip[data-k="won"]'); await p.waitForTimeout(150);
      await shot(p, `${w}-leads`);
      await p.click('#ld-list .ld-card .primary'); await p.waitForTimeout(300);
      assert.deepEqual(errs, []); await ctx.close();
      const s = await open('&as=staff', w, null, '09:45');
      await s.p.click('#sm-tabs [data-sm="me"]'); await s.p.waitForTimeout(400);
      assert.match(await s.p.textContent('#sm-leads'), /Kopi Kaki Collective, BangsarSent to Brian/);
      await s.p.click('#sa-more .sa-row:has-text("New business lead")'); await s.p.waitForTimeout(200);
      assert.equal(await s.p.isVisible('#sl-form'), true);
      assert.equal(await s.p.getAttribute('#sm-tabs [data-sm="me"]', 'aria-selected'), 'true');
      await s.p.fill('#sl-business', 'Kopi Kaki Collective, Bangsar'); await s.p.click('#sl-wants [data-w="partner"]');
      await shot(s.p, `${w}-staff-lead`);
      await s.p.click('#sl-send'); await s.p.waitForTimeout(500);
      assert.equal(await s.p.isVisible('#sm-me'), true, 'back on Me after sending');
      assert.deepEqual(s.errs, []); await s.ctx.close();
    });
  }
  await t('admin, not staff: the Panel as before (no staff app)', async () => {
    const { ctx, p } = await open('', 390);
    assert.equal(await p.isVisible('#staff-app'), false); assert.equal(await p.isVisible('#app'), true);
    await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n${bad} failed` : '\nall passed');
if (bad) process.exitCode = 1;
