// W-443 staff event asks (Ops - Design 16:0x, Brian approved 16:07; claude/design/staff-event-ask-1612/; server live: staff_event_requests_v1).
// Was W-442 (Ops - Design 15:1x, Brian approved 15:17; claude/design/shift-place-1612/; server LIVE, migration
// w442_shift_place_event_counts) + Dex 16 Dec 17:3x (the office search can't find 'Emspaced KL City Eco').
// The pure helpers between the TEAM markers run with no browser; then the Panel in fixture mode on localhost, as an admin and
// as staff (Playwright, when it's there: PLAYWRIGHT_PATH). SHOTS=<dir> saves 390 + 1440, dark and light. `node w442.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w443');
await t('the page calls the live RPCs: staff_event_search, staff_event_request_create (p jsonb), _mine, _withdraw; panel_event_requests, panel_event_request_decide (note, counts)', () => {
  for (const c of ["db.rpc('staff_event_search', { p_q: q || null, p_limit: 20 })", "db.rpc('staff_event_request_create', { p: body })", "db.rpc('staff_event_requests_mine')",
    "db.rpc('staff_event_request_withdraw', { p_id: b.dataset.withdraw })", "db.rpc('panel_event_requests', { p_status: 'waiting' })", "db.rpc('panel_event_request_decide', { p_id: it.r.id, p_approve: yes, p_note:"]) assert.ok(html.includes(c), c);
  assert.match(html, /const BUILD = 'field-v\d+';/);
  assert.match(html, /What they count/, 'no pronoun guessed (the frame says she)'); assert.doesNotMatch(html, /What she counts|Her shift moves/);
});

let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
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
  // Thursday 10 Dec in KL, as w402: the fixture's Thursday is at MSpace for everyone, its Saturday at 'Coffee for follows'.
  const open = async (q, w, { geo = null, hhmm = '12:00', scheme = 'dark' } = {}) => {
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: w, height: w < 600 ? 844 : 900 }, ...(geo ? { geolocation: geo, permissions: ['geolocation'] } : {}) });
    await ctx.route('**/api/map*', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="220"><rect width="640" height="220" fill="#E9F2E4"/><circle cx="320" cy="110" r="14" fill="#5A44C8"/></svg>' }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-10T' + hhmm + ':00+08:00') });
    await p.goto(base + q); await p.waitForTimeout(900);
    // Record every RPC the page sends (the fixture answers them in the page).
    await p.evaluate(() => { window.__rpc = []; const f = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i); const m = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (m) { let b = null; try { b = JSON.parse(init && init.body); } catch (e) {} window.__rpc.push([m[1], b]); } if (/\/rest\/v1\/landmarks\?/.test(u)) window.__lm = (window.__lm || []).concat(u); return f.apply(this, arguments); }; });
    return { ctx, p, errs };
  };
  const shot = async (p, name, full = false) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }); };
  const goShifts = async (p) => { await p.evaluate(() => switchTab('shifts')); await p.waitForTimeout(500); };


  for (const w of [390, 1440]) {
    for (const scheme of ['light', 'dark']) {
      await t(`${w} ${scheme}: staff Events: 'Ask to go or host' and 'Your asks' (Waiting for an answer + Withdraw; Approved; Not now + Brian's note)`, async () => {
        const { ctx, p, errs } = await open('&as=staff', w, { scheme });
        await p.evaluate(() => { smTab = 'events'; smRender(); }); await p.waitForTimeout(300);
        assert.equal(await p.textContent('#sm-ask-ev'), 'Ask to go or host');
        const cards = await p.$$eval('#sm-asks .ea-ask', (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
        assert.equal(cards.length, 3);
        assert.match(cards[0], /^Christmas Lights at PavilionWaiting for an answer ?Attend: .+, 7 PM to 9 PM ?Withdraw$/);
        assert.match(cards[1], /^Coffee for followsApproved ?Host: .+, 9 AM to 1 PM$/, 'a host ask: no Added to your shifts (made in Suna events first)');
        assert.match(cards[2], /^Night market at Taman ConnaughtNot now ?Attend: .+Brian: Too far for one hour\. Try the Bangsar one\.$/);
        await shot(p, `${w}-${scheme}-staff-asks`);
        await p.click('#sm-asks [data-withdraw]'); await p.waitForTimeout(300);
        assert.ok((await p.evaluate(() => window.__rpc)).some((r) => r[0] === 'staff_event_request_withdraw'));
        assert.deepEqual(errs, []); await ctx.close();
      });
    }
    await t(`${w}: Attend: search, pick, Next; From / To inside the event; outside is refused before sending; Send sends the event and the times`, async () => {
      const { ctx, p, errs } = await open('&as=staff', w);
      await p.evaluate(() => { smTab = 'events'; smRender(); }); await p.click('#sm-ask-ev'); await p.waitForTimeout(400);
      assert.equal(await p.getAttribute('#ea-kind [data-k="attend"]', 'aria-pressed'), 'true');
      assert.ok((await p.$$('#ea-list .ea-opt')).length >= 2); assert.equal(await p.isDisabled('#ea-next'), true);
      await shot(p, `${w}-attend-pick`);
      await p.click('#ea-list .ea-opt >> text=Christmas Lights at Pavilion'); await p.click('#ea-next'); await p.waitForTimeout(300);
      assert.match(await p.textContent('#ea-inside'), /^Inside 7 PM to 10 PM\./);
      await p.$eval('#ea-from', (e) => { e.value = '18:00'; }); await p.click('#ea-send'); await p.waitForTimeout(200);
      assert.equal(await p.textContent('#ea-err-s'), 'Pick a time inside 7 PM to 10 PM.');
      assert.equal((await p.evaluate(() => window.__rpc)).filter((r) => r[0] === 'staff_event_request_create').length, 0);
      await p.$eval('#ea-from', (e) => { e.value = '20:00'; }); await p.$eval('#ea-to', (e) => { e.value = '21:00'; }); await p.fill('#ea-why', 'Big crowd for the QR.');
      await shot(p, `${w}-attend-time`);
      await p.click('#ea-send'); await p.waitForTimeout(300);
      const c = (await p.evaluate(() => window.__rpc)).filter((r) => r[0] === 'staff_event_request_create');
      assert.equal(c.length, 1); assert.equal(c[0][1].p.kind, 'attend'); assert.ok(c[0][1].p.event_id); assert.match(c[0][1].p.starts_at, /T20:00:00\+08:00$/); assert.equal(c[0][1].p.why, 'Big crowd for the QR.');
      assert.equal(await p.textContent('#ea-send'), '✓ Sent');
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: Not on Suna? Add it, and Host: name, place, day, times; the server's reasons in plain words`, async () => {
      const { ctx, p, errs } = await open('&as=staff&ask=dup', w);
      await p.evaluate(() => { smTab = 'events'; smRender(); }); await p.click('#sm-ask-ev'); await p.waitForTimeout(300);
      await p.click('#ea-notsuna'); await p.waitForTimeout(200);
      assert.equal(await p.textContent('#ea-h'), 'Add an event'); assert.equal(await p.isVisible('#ea-link'), true);
      await p.fill('#ea-name', 'Night market at Taman Connaught'); await p.fill('#ea-place', 'Jalan Cerdas, Cheras'); await p.$eval('#ea-from', (e) => { e.value = '18:00'; }); await p.$eval('#ea-to', (e) => { e.value = '20:00'; });
      await shot(p, `${w}-not-on-suna`);
      await p.click('#ea-send'); await p.waitForTimeout(300);
      assert.equal(await p.textContent('#ea-err-s'), 'You’ve already asked for this one.');
      await p.click('#ea-kind [data-k="host"]'); await p.waitForTimeout(200);
      assert.equal(await p.isVisible('#ea-link'), false, 'no link for a host ask'); assert.equal(await p.isVisible('#ea-name'), true);
      await shot(p, `${w}-host`);
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: Panel Waiting on you: the Event asks chip, 'Mei wants to attend …'; side panel labels, reason, Objectives, the red 'Moves …' line; Approve sends the counts and the note`, async () => {
      const { ctx, p, errs } = await open('&asks=1', w);
      await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900);
      await p.evaluate(() => hmGo(null)); assert.match((await p.innerText('#hm-rest')).replace(/\s+/g, ' '), /2 Staff event asks Open/);
      await p.click('#hm-rest [data-hm="g:evasks"]'); await p.waitForTimeout(200);
      const rows = await p.$$eval('#wt-need .wt-row[data-wt^="ea:"] b', (els) => els.map((e) => e.textContent));
      assert.deepEqual(rows, ['Mei wants to attend Christmas Lights at Pavilion', 'Aina wants to host Coffee for follows'], 'newest first');
      await p.click('#wt-need .wt-row[data-wt^="ea:"] >> text=Mei wants to attend'); await p.waitForTimeout(700);
      assert.equal(await p.textContent('#wt-detail .ea-labs'), 'AttendOn Suna');
      assert.equal(await p.textContent('#wt-detail .ea-why'), 'Big crowd for the QR. Good for reels.');
      assert.match(await p.innerText('#ea-obj'), /^Get downloads\s*20\s*Photo/); assert.equal(await p.textContent('#wt-detail [data-ea="yes"]'), 'Approve with 1 objective');   // W-463: objectives replace What they count
      assert.match(await p.textContent('#ea-moves'), /^Moves Mei’s office shift on /);
      await shot(p, `${w}-panel-attend-ask`);
      await p.fill('#ea-note', 'Bring the QR stand.');
      await p.click('#wt-detail [data-ea="yes"]'); await p.waitForTimeout(300);
      const d = (await p.evaluate(() => window.__rpc)).filter((r) => r[0] === 'panel_event_request_decide');
      assert.equal(d.length, 1); assert.equal(d[0][1].p_approve, true); assert.deepEqual(d[0][1].p_count_kinds, []); assert.equal(d[0][1].p_note, 'Bring the QR stand.');
      assert.equal(await p.textContent('#wt-detail [data-ea="yes"]'), 'Approved');
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: Panel host ask: Host / Not on Suna yet, 'After you approve, make it in Events > Suna events', no counts`, async () => {
      const { ctx, p, errs } = await open('&asks=1', w);
      await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900);
      await p.evaluate(() => hmGo({ g: 'evasks' })); await p.click('#wt-need .wt-row[data-wt^="ea:"] >> text=Aina wants to host'); await p.waitForTimeout(500);
      assert.equal(await p.textContent('#wt-detail .ea-labs'), 'HostNot on Suna yet');
      assert.match(await p.textContent('#wt-detail'), /After you approve, make it in Events > Suna events\. Their shift moves to it then\./);
      assert.equal(await p.$('#ea-count'), null);
      await shot(p, `${w}-panel-host-ask`);
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
