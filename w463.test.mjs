// W-463 (Ops - Design 19 Dec 10:3x, Brian approved 10:33; claude/design/event-objectives-1912/event-objectives-v2.png; contract
// claude/w463/W463-CONTRACT.md): objectives on event shifts and approvals, proof on staff Today, Accept / Ask again in Team > Pay.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0; const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w463');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = {}; new Function('L', cut('/* OB-LOGIC-START */', '/* OB-LOGIC-END */') + '\nObject.assign(L, { obCheck, obItems, obApproveLabel, OB_PICKS });')(L);
await t('logic: an objective needs what they do, a whole number, a proof kind; ids kept or dropped; the Approve label', () => {
  assert.equal(L.obCheck({ label: 'G', proof_kind: 'photo' }), 'Say what they do.'); assert.equal(L.obCheck({ label: 'Get follows', target: '2.5', proof_kind: 'photo' }), 'How many is a whole number.');
  assert.equal(L.obCheck({ label: 'Get follows', target: 30, proof_kind: 'gif' }), 'Pick the proof.'); assert.equal(L.obCheck({ label: 'Get follows', target: null, proof_kind: 'screenshot', show_text: '' }), '');
  assert.deepEqual(L.obItems([{ id: 'a', label: ' Get follows ', target: '30', proof_kind: 'screenshot', show_text: 'x' }]), [{ id: 'a', label: 'Get follows', target: 30, proof_kind: 'screenshot', show_text: 'x' }]);
  assert.deepEqual(L.obItems([{ id: 'a', label: 'Talk', target: '', proof_kind: 'photo' }], false), [{ label: 'Talk', target: null, proof_kind: 'photo', show_text: '' }]);
  assert.equal(L.obApproveLabel(0), 'Add an objective to approve'); assert.equal(L.obApproveLabel(1), 'Approve with 1 objective'); assert.equal(L.obApproveLabel(2), 'Approve with 2 objectives');
  assert.deepEqual(L.OB_PICKS.map((x) => x[0]), ['Downloads', 'Follows', 'Coffees given', 'Photos for our socials', 'Your own']);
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
  const PROOF_PIC = process.env.SHOT_PHOTO ? readFileSync(process.env.SHOT_PHOTO) : Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const low = (sel) => { const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage && s.backgroundImage !== 'none') return 'rgb(30, 58, 42)'; const c = s.backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m[3] == null || Number(m[3]) > 0.5)) return c; } return getComputedStyle(document.body).backgroundColor; };
    const out = []; for (const e of document.querySelectorAll(sel + ' *')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity);
      const a = L(getComputedStyle(e).color), b = L(bgOf(e)); let cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (op < 1) cr = 1 + (cr - 1) * op; if (cr < 4.5) out.push(e.textContent.trim().slice(0, 30) + ' ' + cr.toFixed(2)); } return out; };
  const panel = async (theme, w, q = '') => { const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
    await p.clock.install({ time: new Date('2026-12-17T14:00:00+08:00') }); await ctx.route('**/object/sign/**', (r) => r.request().method() === 'GET' ? r.fulfill({ status: 200, contentType: 'image/jpeg', body: PROOF_PIC }) : r.continue()); await p.goto(base + q); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__rpc = []; const f = window.fetch; window.fetch = function (i, init) { const m = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(String((i && i.url) || i)); if (m) { let b = null; try { b = JSON.parse(init && init.body); } catch (e) {} window.__rpc.push([m[1], b]); } return f.apply(this, arguments); }; });
    return { ctx, p, errs }; };
  const rpcs = (p, n) => p.evaluate((n) => (window.__rpc || []).filter((x) => x[0] === n).map((x) => x[1]), n);
  const override = (p, name, body) => p.evaluate(([n, b]) => { const f = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i); if (new RegExp('rpc/' + n + '$').test(u)) { try { window.__rpc.push([n, JSON.parse(init && init.body)]); } catch (e) {} return Promise.resolve(new Response(JSON.stringify(b), { headers: { 'Content-Type': 'application/json' } })); } return f.apply(this, arguments); }; }, [name, body]);
  for (const theme of ['dark', 'light']) for (const w of [1440, 390]) await t(`shift sheet ${theme} ${w}: an event shift needs an objective; quick pick, edit, Add it, then Save sends the objectives; 4.5:1`, async () => {
    const { ctx, p, errs } = await panel(theme, w); await p.evaluate(() => switchTab('shifts')); await p.waitForTimeout(500);
    await override(p, 'panel_objectives', { objectives: [], last: null });
    await p.click('.sh-cell.k-event >> nth=0'); await p.waitForTimeout(600);
    assert.match(await p.innerText('#sc-obj'), /^Downloads\s*Follows\s*Coffees given\s*Photos for our socials\s*Your own\s*Proof from one person there completes it for everyone on this event\.$/);
    assert.equal(await p.textContent('#sc-form button[type="submit"]'), 'Add an objective to save');
    assert.doesNotMatch(await p.innerText('#sc-form'), /What they count/);
    await p.click('#sc-obj [data-ob-pick="0"]'); assert.equal(await p.inputValue('#ob-l'), 'Get downloads'); assert.equal(await p.inputValue('#ob-n'), '20');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-${theme}-${w}-shift-new.png`, fullPage: w < 600 });
    await p.click('#sc-obj [data-ob-ok]'); await p.click('#sc-obj [data-ob-pick="1"]'); await p.click('#sc-obj [data-ob-k="screenshot"]'); await p.fill('#ob-n', '30'); await p.click('#sc-obj [data-ob-ok]');
    await p.click('#sc-obj [data-ob-pick="4"]'); await p.click('#sc-obj [data-ob-ok]'); assert.equal(await p.innerText('#ob-err'), 'Say what they do.'); await p.click('#sc-obj [data-ob-cancel]');
    assert.match(await p.innerText('#sc-obj'), /^Get downloads\s*20\s*Photo\s*Show: the sign-up count on the Suna screen\s*Edit\s*Remove\s*Get follows\s*30\s*Screenshot\s*Show: the follower count on @travelsunaofficial\s*Edit\s*Remove/);
    assert.equal(await p.textContent('#sc-form button[type="submit"]'), 'Save');
    assert.deepEqual(await p.evaluate(low, '#sc-obj'), []);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-${theme}-${w}-shift-set.png`, fullPage: w < 600 });
    await p.click('#sc-form button[type="submit"]'); await p.waitForTimeout(700);
    const set = await rpcs(p, 'panel_objectives_set'); assert.equal(set.length, 1);
    assert.deepEqual(set[0].p_items, [{ label: 'Get downloads', target: 20, proof_kind: 'photo', show_text: 'The sign-up count on the Suna screen' }, { label: 'Get follows', target: 30, proof_kind: 'screenshot', show_text: 'The follower count on @travelsunaofficial' }]);
    assert.match(set[0].p_day, /^\d{4}-\d\d-\d\d$/); assert.ok(set[0].p_event);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('shift sheet: objectives already set load with their ids, Remove all turns Save off, Edit keeps the id', async () => {
    const { ctx, p, errs } = await panel('dark', 1440); await p.evaluate(() => switchTab('shifts')); await p.waitForTimeout(500);
    await p.click('.sh-cell.k-event >> nth=0'); await p.waitForTimeout(600);
    assert.match(await p.innerText('#sc-obj'), /^Get downloads\s*20\s*Photo/); assert.equal(await p.textContent('#sc-form button[type="submit"]'), 'Save');
    assert.equal(await p.textContent('#sc-clock-add'), 'Add a missing clock-in');   // O-2
    await p.click('[data-ob-edit="0"]');
    assert.deepEqual(await p.$eval('#ob-n', (e) => { const c = getComputedStyle(e); return [c.borderTopWidth, c.borderBottomWidth, parseFloat(c.borderRadius) > 0]; }), ['1px', '1px', true]);   // O-5 boxed
    await p.fill('#ob-n', '25'); await p.click('[data-ob-ok]');
    await p.click('#sc-form button[type="submit"]'); await p.waitForTimeout(700);
    assert.deepEqual((await rpcs(p, 'panel_objectives_set'))[0].p_items.map((x) => [x.id, x.target]), [['f1f1f1f1-0000-4000-8000-000000004639', 25]]);
    assert.deepEqual(errs, []); await ctx.close();
  });
  for (const theme of ['dark', 'light']) await t(`Pay ${theme}: Events shows the event with its people, pills, proof with Accept and Ask again (reason needed), RM70 line; 4.5:1`, async () => {
    const { ctx, p, errs } = await panel(theme, 1440, '&obj=1'); await p.evaluate(() => switchTab('pay')); await p.waitForTimeout(900);
    const txt = await p.innerText('#py-evs'); if (!txt) throw new Error('empty: ' + errs.join(' | ') + ' ' + await p.evaluate(() => JSON.stringify([typeof pyOb, (pyOb || []).length, !!pyData])));
    assert.match(txt, /^Events\s*1 to check[\s\S]*RM70 each when every objective has accepted proof, never hours\./);
    assert.match(txt, /Coffee for follows, Aina and Mei\s*\S+ \d+ \w+, 3 objectives\s*1 accepted\s*1 to check\s*1 waiting\s*Get downloads\s*20, photo\s*Mei says 23\s*Mei, 2:14 PM\s*Accepted\s*Get follows\s*30, screenshot\s*Aina says 31\s*Aina, 3:40 PM\s*Ask again\s*Accept\s*Photos for our socials\s*5, photo\s*Nothing sent yet\.\s*Waiting for proof\s*RM70 each for Aina and Mei once all 3 are accepted\./);
    await p.waitForTimeout(400); assert.equal(await p.$$eval('#py-evs .py-shot img', (a) => a.length), 3, 'proof thumbnails signed');
    assert.deepEqual(await p.evaluate(low, '#py-evs'), []);
    if (SHOTS) { await p.evaluate(() => document.getElementById('py-evs').scrollIntoView({ block: 'start' })); await p.screenshot({ path: `${SHOTS}/panel-${theme}-1440-pay-proof.png` }); }
    await p.click('[data-py-ask]'); await p.click('[data-py-send]'); assert.equal(await p.innerText('#py-why-err'), 'Say what to fix, 2 to 200 characters.');
    await p.fill('#py-why', 'The end screenshot is cut off.'); await p.click('[data-py-send]'); await p.waitForTimeout(500);
    await p.click('[data-py-ok]'); await p.waitForTimeout(500);
    const d = await rpcs(p, 'panel_proof_decide'); assert.deepEqual(d.map((x) => [x.p_accept, x.p_reason]), [[false, 'The end screenshot is cut off.'], [true, null]]);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Waiting on you: approving an attend on Suna offers the last objectives; Use them; Approve with 3 objectives sends them after the approval', async () => {
    const { ctx, p, errs } = await panel('dark', 1440, '&asks=1');
    await override(p, 'panel_objectives', { objectives: [], last: { event_id: 'e', event_name: 'Coffee for follows', day: '2026-12-12', objectives: [{ id: 'x1', label: 'Get downloads', target: 40, proof_kind: 'photo', show_text: 'The sign-up count', files_needed: 1 }, { id: 'x2', label: 'Talk to the organiser', target: null, proof_kind: 'photo', show_text: '', files_needed: 1 }, { id: 'x3', label: 'Get follows', target: 30, proof_kind: 'screenshot', show_text: '', files_needed: 2 }] } });
    await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(700);
    const has = await p.evaluate(() => wtItems.some((x) => x.kind === 'evask' && x.r.kind === 'attend' && x.r.on_suna));
    if (!has) throw new Error('the fixture has no attend-on-Suna ask');
    await p.evaluate(() => { const it = wtItems.find((x) => x.kind === 'evask' && x.r.kind === 'attend' && x.r.on_suna); wtSel = it.key; wtDetail(); }); await p.waitForTimeout(600);
    assert.equal(await p.textContent('#wt-detail [data-ea="yes"]'), 'Add an objective to approve');
    assert.match(await p.innerText('#ea-obj'), /^Use the 3 from Coffee for follows\?\s*Use them/);
    await p.click('[data-ob-use]'); assert.equal(await p.textContent('#wt-detail [data-ea="yes"]'), 'Approve with 3 objectives');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/panel-dark-1440-approve.png` });
    await p.click('#wt-detail [data-ea="yes"]'); await p.waitForTimeout(500);
    const calls = (await p.evaluate(() => window.__rpc)).map((x) => x[0]).filter((n) => /panel_event_request_decide|panel_objectives_set/.test(n));
    assert.deepEqual(calls, ['panel_event_request_decide', 'panel_objectives_set']);
    assert.deepEqual((await rpcs(p, 'panel_objectives_set'))[0].p_items.map((x) => [x.id, x.label]), [[undefined, 'Get downloads'], [undefined, 'Talk to the organiser'], [undefined, 'Get follows']]);
    assert.deepEqual(errs, []); await ctx.close();
  });
  const staff = async (w, time) => { const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.clock.install({ time: new Date(time) }); await p.goto(base + '&as=staff&state=in&obj=1'); await p.waitForTimeout(1400);
    await p.evaluate(() => { window.__rpc = []; const f = window.fetch; window.fetch = function (i, init) { const m = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(String((i && i.url) || i)); if (m) { let b = null; try { b = JSON.parse(init && init.body); } catch (e) {} window.__rpc.push([m[1], b]); } return f.apply(this, arguments); }; });
    return { ctx, p, errs }; };
  await t('staff Today 390: objectives with n of 3 done, Done by Mei, the ask-again reason with Send again, Add proof; the proof sheet needs 5 photos', async () => {
    const { ctx, p, errs } = await staff(390, '2026-12-17T14:10:00+08:00');
    await p.evaluate(() => { smObj.forEach((g) => { const d = tmDay(Date.now()); g.starts_at = d + 'T10:00:00+08:00'; g.ends_at = d + 'T16:00:00+08:00'; }); smObjDraw(); });
    const txt = await p.innerText('#sm-obj');
    assert.match(txt, /^Coffee for follows\s*10 AM to 4 PM, with Mei\s*Objectives\s*1 of 3 done\s*Get 20 downloads\s*Mei sent it\. Counts for you too\.\s*Done\s*Get 30 follows\s*Brian: “The end screenshot is cut off\. Send the whole count\.”\s*Send again\s*Photos for our socials\s*5 photos of our stand with people at it\s*Add proof\s*One of you sends it and it counts for both\. RM70 each when all 3 are done\.$/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/staff-390-today.png`, fullPage: true });
    await p.click('#sm-obj [data-ob-send]:has-text("Add proof")'); await p.waitForTimeout(200);
    assert.match(await p.innerText('.sm-obs'), /^Photos for our socials\s*5 photos of our stand with people at it\s*Take the 5\s*Take a photo\s*Send 0 of 5$/);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    await p.setInputFiles('#sm-ob-file', Array.from({ length: 1 }, (_, i) => ({ name: 'p' + i + '.png', mimeType: 'image/png', buffer: png }))); await p.waitForTimeout(150);
    assert.equal(await p.textContent('.sm-obs [data-obs-go]'), 'Send 1 of 5'); assert.equal(await p.$eval('.sm-obs [data-obs-go]', (b) => b.disabled), true);
    for (let i = 1; i < 5; i++) { await p.setInputFiles('#sm-ob-file', [{ name: 'p' + i + '.png', mimeType: 'image/png', buffer: png }]); await p.waitForTimeout(80); }
    assert.equal(await p.textContent('.sm-obs [data-obs-go]'), 'Send');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/staff-390-proof.png` });
    await p.click('.sm-obs [data-obs-go]'); await p.waitForTimeout(700);
    const sent = await rpcs(p, 'staff_proof_send'); assert.equal(sent.length, 1); assert.equal(sent[0].p_paths.length, 5); assert.ok(sent[0].p_paths.every((x) => /^[0-9a-f-]+\/[0-9a-f-]+\/[0-9a-f-]+\.png$/.test(x)), sent[0].p_paths.join());
    assert.equal(sent[0].p_number, null);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('staff Today: an event shift has no Clock out and ends by itself; 15 min before the end the sheet names the objective with no proof', async () => {
    const { ctx, p, errs } = await staff(390, '2026-12-17T15:47:00+08:00');
    await p.evaluate(() => { const d = tmDay(Date.now()); smObj.forEach((g) => { g.starts_at = d + 'T10:00:00+08:00'; g.ends_at = d + 'T16:00:00+08:00'; }); sessionStorage.clear(); smObjDraw(); });
    assert.match(await p.innerText('.sm-obs'), /^13 min left\s*Get 30 follows[\s\S]*Photos for our socials[\s\S]*Send it by midnight\.\s*Add the screenshot\s*Later$/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/staff-390-15min.png` });
    await p.click('.sm-obs [data-obs-x]'); assert.equal(await p.isVisible('.sm-obs'), false);
    await p.evaluate(() => smObjDraw()); assert.equal(await p.isVisible('.sm-obs'), false, 'once per shift');
    assert.equal(await p.evaluate(() => smShifts.find((s) => s.day === tmDay(Date.now())).place_kind), 'event');
    assert.equal(await p.$('#sm-out'), null, 'no Clock out on an event');
    assert.match(await p.innerText('#sm-shift'), /^In since \d+:\d\d [AP]M\s*Ends by itself at \d+ PM$/);   // O-4 no caps
    assert.match(await p.innerText('#sm-evday'), /^Coffee for follows\s*Clocked in [\s\S]*Bangsar Village/);   // O-1 the event is the day's place (W-442 card)
    assert.doesNotMatch(await p.innerText('#sm-shift'), /WORQ/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed'); process.exit(bad ? 1 : 0);
