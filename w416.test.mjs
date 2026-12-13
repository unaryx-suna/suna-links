// W-416 staff areas (staff-areas.png, Brian 13 Dec 11:54). Logic between the SA markers with no browser; then the Panel in
// fixture mode as staff, areas on and off. `node w416.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* SA-LOGIC-START */', '/* SA-LOGIC-END */') + '\nreturn { saPiece, saLine, saReview, saClaim, saOrder, saItems, saMoney };')();
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w416');
await t('words as the frame writes them; a count only when there is something', () => {
  assert.equal(L.saLine('finish', 12), '12 places need a photo, hours or a description'); assert.equal(L.saLine('finish', 1), '1 place needs a photo, hours or a description');
  assert.ok(!/\b0\b/.test(L.saLine('finish', 0)) && !/\b0\b/.test(L.saLine('event_photos', 0)));
  assert.equal(L.saLine('event_photos', 3), '3 waiting for review');
  assert.deepEqual(L.saReview(null), ['Waiting', 'ink']); assert.deepEqual(L.saReview('used'), ['Used', 'ok']); assert.deepEqual(L.saReview('not_used'), ['Not used', 'grey']);
  assert.deepEqual(L.saClaim('approved')[0], 'Claimed'); assert.equal(L.saClaim('waiting')[0], 'Waiting for proof'); assert.equal(L.saClaim(null)[0], 'Not claimed');
  assert.equal(L.saOrder('awaiting_payment')[0], 'Waiting for payment'); assert.equal(L.saOrder('refunded')[0], 'Refunded'); assert.equal(L.saOrder('delivered')[0], 'Paid');
  assert.equal(L.saItems([{ key: 'content_kit', qty: 1 }]), 'Content kit'); assert.equal(L.saMoney(27000, 'myr'), 'RM 270'); assert.equal(L.saMoney(1550, 'sgd'), 'S$ 15.50');
  assert.equal(L.saPiece({ missing: ['hours', 'description'] }), 'hours');
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH, '/Users/brianwong/.npm/_npx/e41f203b7505f1fb/node_modules']) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch();
  const open = async (q) => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light' }); await ctx.route('**/storage/v1/**', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' })); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1&as=staff' + (q === '&areas=off' ? '' : '&areas=on')); await p.waitForTimeout(1000);
    await p.evaluate(() => { const r = db.rpc.bind(db); window.__rpc = []; db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); return { ctx, p, errs }; };
  const me = async (p) => { await p.evaluate(() => { smTab = 'me'; smRender(); }); await p.waitForTimeout(900); };
  await t('Me: each area switched on is a row under Your work with a plain line; More has Who\'s leading and New business lead', async () => {
    const { ctx, p, errs } = await open(''); await me(p);
    const work = await p.locator('#sa-work').textContent();
    for (const s of ['Finish these', '3 places need a photo, hours or a description', 'Event photos', '3 waiting for review', 'Claims and organisers', 'Orders and payments']) assert.ok(work.includes(s), s);
    const more = await p.locator('#sa-more').textContent(); assert.ok(more.includes('Who’s leading') && more.includes('New business lead'));
    assert.ok(!(await p.locator('#sm-lead-new').isVisible()));
    await p.locator('#sa-more .sa-row', { hasText: 'Who’s leading' }).click(); await p.waitForTimeout(500); assert.ok(await p.locator('#sm-leading').isVisible());
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('switched off: the row is simply not there (and nothing asks the database for it)', async () => {
    const { ctx, p } = await open('&areas=off'); await me(p);
    const work = await p.locator('#sa-work').textContent();
    assert.ok(work.includes('Finish these') && !work.includes('Event photos') && !work.includes('Claims') && !work.includes('Orders'));
    const calls = (await p.evaluate(() => window.__rpc)).map((c) => c[0]);
    assert.ok(!calls.includes('staff_my_event_photos') && !calls.includes('staff_orders'));
    await ctx.close();
  });
  await t('Finish these: chips by where; the missing-piece label; Sent for review grey and not tappable; the sheet sends just that piece', async () => {
    const { ctx, p, errs } = await open(''); await p.evaluate(() => { smTab = 'finish'; smRender(); }); await p.waitForTimeout(700);
    const near = await p.locator('#sa-finish-rows').textContent();
    assert.match(near, /Kopi Lane Cafe\s*Bangsar\s*No photo/); assert.match(near, /Rumah Teh Ampang\s*Ampang\s*No hours/); assert.ok(!near.includes('Titiwangsa'));
    await p.locator('#sa-finish-chips [data-c="events"]').click(); assert.match(await p.locator('#sa-finish-rows').textContent(), /Taman Tasik Titiwangsa[\s\S]*Sent for review/);
    assert.equal(await p.locator('#sa-finish-rows button.sa-row').count(), 0, 'a sent place has nothing to tap');
    await p.locator('#sa-finish-chips [data-c="office"]').click();
    await p.locator('#sa-finish-rows .sa-row', { hasText: 'Rumah Teh Ampang' }).click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#sa-fix-label').textContent(), 'Opening hours');
    await p.locator('#sa-fix-send').click(); assert.equal(await p.locator('#sa-fix-msg').textContent(), 'Add the hours first.');
    await p.locator('#sa-fix-text').fill('Mon to Fri 8 AM to 6 PM'); await p.locator('#sa-fix-send').click(); await p.waitForTimeout(400);
    const sub = (await p.evaluate(() => window.__rpc)).filter((c) => c[0] === 'staff_place_fix_submit');
    assert.equal(sub.length, 1); assert.equal(sub[0][1].p_hours, 'Mon to Fri 8 AM to 6 PM'); assert.equal(sub[0][1].p_photo_path, null);
    assert.ok(await p.locator('#sa-fix-sheet').isHidden()); assert.match(await p.locator('#sa-finish-rows').textContent(), /Rumah Teh Ampang\s*Ampang\s*Sent for review/);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('Event photos by event with Waiting / Used / Not used; Claims and Orders view only with labels and amounts, no contact or card details', async () => {
    const { ctx, p, errs } = await open('');
    await p.evaluate(() => { smTab = 'photos'; smRender(); }); await p.waitForTimeout(800);
    const ph = await p.locator('#sa-photos-rows').textContent();
    assert.match(ph, /Christmas Carols at Pavilion[\s\S]*Used[\s\S]*Waiting[\s\S]*Not used[\s\S]*ZERO Immersive Percussion/);
    await p.locator('#sa-photos-chips [data-c="waiting"]').click(); await p.waitForTimeout(500); assert.equal(await p.locator('#sa-photos-rows .sa-ph').count(), 3);
    await p.evaluate(() => { smTab = 'claims'; smRender(); }); await p.waitForTimeout(600);
    const cl = await p.locator('#sa-claims-rows').textContent(); assert.match(cl, /Emspaced[\s\S]*Claimed[\s\S]*Waiting for proof[\s\S]*Not claimed/); assert.ok(!cl.includes('@'));
    await p.evaluate(() => { smTab = 'orders'; smRender(); }); await p.waitForTimeout(600);
    const or = await p.locator('#sa-orders-rows').textContent(); assert.match(or, /Emspaced[\s\S]*Paid[\s\S]*RM 270[\s\S]*Waiting for payment[\s\S]*RM 180[\s\S]*Refunded/);
    await p.locator('#sa-orders-chips [data-c="waiting"]').click(); assert.equal(await p.locator('#sa-orders-rows .sa-row').count(), 1);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w416 checks pass\n');
process.exit(bad ? 1 : 0);
