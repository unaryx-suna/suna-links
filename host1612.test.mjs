// HOST-1612 Events > Suna events (Brian approved 16 Dec 13:43; claude/design/suna-events-1612/suna-events-panel.png): list, New / Edit sheet,
// publish without a place, the event page, empty state, phone cards. `node host1612.test.mjs` (Playwright: PLAYWRIGHT_PATH). SHOTS=<dir>.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('host1612');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const srv = createServer((req, res) => { let q = new URL(req.url, 'http://x').pathname; if (q === '/field' || q.startsWith('/panel')) q = '/field.html'; const f = new URL('./public' + q, import.meta.url);
    if (!existsSync(f) || q.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': q.endsWith('.js') ? 'text/javascript' : 'text/html' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const open = async (w, theme = 'dark', path = '') => {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme });
    await ctx.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-17T10:00:00+08:00') });
    await p.goto('http://localhost:' + srv.address().port + (path || '/panel') + '?fixture=1'); await p.waitForTimeout(1200);
    await p.evaluate(() => { const r = db.rpc.bind(db); window.__rpc = []; db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; });   // record the RPCs
    return { ctx, p, errs };
  };
  const rpc = (p, name) => p.evaluate((n) => (window.__rpc || []).filter((r) => r[0] === n).map((r) => r[1]), name);
  for (const w of [1440, 390]) for (const theme of ['dark', 'light']) {
    await t(`${w} ${theme}: /panel/events/suna: first tab; Upcoming rows with Live / Test labels, sold of capacity (sold out), revenue; Drafts`, async () => {
      const { ctx, p, errs } = await open(w, theme, '/panel/events/suna'); await p.waitForTimeout(700);
      assert.equal(await p.locator('#pane-suna').isVisible(), true);
      if (w > 900) assert.equal(await p.locator('#pn-tabs .pn-tab').first().innerText(), 'Suna events');
      assert.equal(await p.textContent('#pn-act'), w > 900 ? 'New Suna event' : 'New event'); assert.equal(await p.isVisible('#pn-act'), true);
      const rows = await p.$$eval('#sn-main tr[data-sn-row]', (e) => e.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
      assert.equal(rows.length, 2, 'P-001 (10): the [QA test] event only with Show test data on');
      assert.match(rows[0], /^Suna Sunset Walk: Bangsar Lake Sat 9 Jan 2027, 6:00 PM to 8:00 PM Live 38 of 50/);
      assert.match(rows[1], /^Hawker Night with Suna Fri 22 Jan 2027, 7:00 PM to 10:00 PM, 2 sessions Live 80 of 80 sold out/);
      assert.ok(!rows.some((r) => /\[QA test\]/.test(r)));
      if (w > 900) assert.match(rows[0], /RM1,140 Open page$/);
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${w}-${theme}-suna-list.png`, fullPage: w < 600 });
      await p.click('[data-sn-chip="drafts"]'); await p.waitForTimeout(100);
      assert.match(await p.innerText('#sn-main tr[data-sn-row]'), /Little India Photo Walk[\s\S]*Draft[\s\S]*Not on sale/);
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  for (const theme of ['dark', 'light']) await t(`1440 ${theme}: an event: Open the door, Edit, Copy link, Open page; tiles; tickets; its own address`, async () => {
    const { ctx, p, errs } = await open(1440, theme, '/panel/events/suna'); await p.waitForTimeout(700);
    await p.click('#sn-main tr[data-sn-row] >> nth=0'); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => location.pathname), '/panel/events/suna/5e000001-0000-4000-8000-000000000001');
    assert.deepEqual(await p.$$eval('#sn-main .sn-acts > *', (e) => e.map((x) => x.textContent)), ['Open the door', 'Edit', 'Copy link', 'Open page']);
    assert.deepEqual(await p.$$eval('#sn-main .sn-tile', (e) => e.map((x) => x.innerText.replace(/\s+/g, ' ').trim())), ['38 Sold of 50', '4 Held, paying now', '21 Checked in', 'RM1,140 Revenue']);
    assert.match(await p.innerText('#sn-main'), /Tickets/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/1440-${theme}-suna-event.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const theme of ['dark', 'light']) await t(`1440 ${theme}: Edit a draft; Publish without a place saves the draft and says so (red note and field line)`, async () => {
    const { ctx, p, errs } = await open(1440, theme, '/panel/events/suna/5e000003-0000-4000-8000-000000000003/edit'); await p.waitForTimeout(900);
    assert.equal(await p.locator('#sn-side').isVisible(), true); assert.equal(await p.inputValue('#sn-name'), 'Little India Photo Walk');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/1440-${theme}-suna-edit.png` });
    await p.click('#sn-pub'); await p.waitForTimeout(400);
    assert.equal(await p.textContent('#sn-side .sn-top'), 'Add a place to publish. Your draft is saved.');
    assert.equal(await p.textContent('#sn-side [data-k="place"] .sn-err'), 'Publishing needs a place. Search one or drop a pin.');
    const saves = await rpc(p, 'panel_hosted_event_save'); assert.equal(saves.length, 1); assert.equal(saves[0].p.publish, false); assert.equal(saves[0].p.id, '5e000003-0000-4000-8000-000000000003');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/1440-${theme}-suna-no-place.png` });
    await p.fill('#sn-place', '3.1579, 101.7116'); await p.click('#sn-pub'); await p.waitForTimeout(500);
    const s2 = (await rpc(p, 'panel_hosted_event_save')).pop(); assert.equal(s2.p.publish, true); assert.equal(s2.p.latitude, 3.1579); assert.equal(s2.p.longitude, 101.7116);
    assert.equal(await p.locator('#sn-side').isVisible(), false, 'published: the event page');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('New Suna event: a name is needed to save; Save draft sends the fields; the empty state with Pipi', async () => {
    const { ctx, p, errs } = await open(1440, 'dark', '/panel/events/suna'); await p.waitForTimeout(700);
    await p.evaluate(() => snEditOpen(null)); await p.waitForTimeout(200);
    await p.click('#sn-draft'); await p.waitForTimeout(200);
    assert.equal(await p.textContent('#sn-side .sn-top'), 'Add a name to save.'); assert.equal((await rpc(p, 'panel_hosted_event_save')).length, 0);
    await p.fill('#sn-name', 'Night Swim'); await p.fill('#sn-price', '25'); await p.fill('#sn-cap', '40'); await p.click('#sn-sadd'); await p.waitForTimeout(100);
    await p.fill('#sn-side .sn-sess [data-s="label"]', 'Early'); await p.click('#sn-draft'); await p.waitForTimeout(400);
    const s = (await rpc(p, 'panel_hosted_event_save')).pop().p;
    assert.equal(s.name, 'Night Swim'); assert.equal(s.ticket_price, 25); assert.equal(s.capacity, 40); assert.equal(s.publish, false); assert.equal(s.is_test, false); assert.equal(s.sessions[0].label, 'Early'); assert.equal(s.id, undefined);
    await p.evaluate(() => { snRows = []; erSide(null, 'sn'); snRender(); });
    assert.match(await p.innerText('#sn-main'), /^No Suna events yet\s*Make one and it goes on the map, with tickets and door check-in\.\s*New Suna event$/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/1440-dark-suna-empty.png` });
    assert.deepEqual(errs, []); await ctx.close();
  });
  await b.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
