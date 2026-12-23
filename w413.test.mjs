// W-413 (Dex 12 Dec 13:1x): Waiting on you cleanup, in the Panel's fixture mode (?w413=1). `node w413.test.mjs`
// (1) testers' reports and posts only under TEST, never in Needs you or the badge; (3) no 'No photo credit' on a
// Ticketmaster listing; (4) parked place checks never show; (5) a report on a person reads 'Reported user', 'A user'.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w413');
await t('source: parked checks are never asked for; no listing is held for a credit (W-418)', () => {
  assert.match(html, /db\.from\('flagged_places'\)[^\n]*\n\s*\.in\('status', \['pending', 'needs_review'\]\)/);
  assert.doesNotMatch(html, /'No photo credit'/, 'W-418: no credit check at all (Ticketmaster included)');
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH, '/Users/brianwong/.npm/_npx/e41f203b7505f1fb/node_modules']) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = createServer((req, res) => {
    let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html';
    const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f));
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch();
  await t('1440: Waiting on you', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1&w413=1'); await p.waitForTimeout(900);
    await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900);
    const need = await p.locator('#wt-need').textContent(), ai = need;   // P-001 (3): one list
    assert.ok(need.includes('Real reported post') && !need.includes('QA reported post'), 'a tester\'s post is not in Needs you');
    assert.ok(ai.includes('Real reported place') && !ai.includes('QA reported place'), 'a tester\'s report is not in the main list');
    assert.equal(await p.evaluate(() => hmRest().filter((x) => x[0] !== 'tab:newp').reduce((a, x) => a + x[2], 0) + hmEvents().length + hmReports().length + wtItems.filter((x) => !x.test && x.kind === 'order').length - HM_ALERTS.reduce((a, x) => a + hmAlerts(x[0]).length, 0)), await p.locator('#wt-need .wt-row[data-wt]').count(), 'Home counts every shown row once');   // P-010; P-007's new places open their own page
    assert.ok(!(need + ai).includes('Parked fixture check'), 'parked checks never show');
    assert.ok(!(need + ai).includes('No photo credit'), 'W-418: a blank credit never holds a listing back');
    const tm = await p.locator('.wt-row', { hasText: 'Ticketmaster fixture show' }).textContent();
    assert.ok(!tm.includes('No photo credit'), 'Ticketmaster: no credit asked');
    assert.match(ai, /Reported user\s*@someone/);   // P-001 (7)
    assert.equal(await p.evaluate(() => hmRest().some((x) => x[0] === 'g:test')), false, 'P-001 (10): no Test data on Home while the switch is off');
    await p.evaluate(() => localStorage.setItem('suna-panel-show-test', '1')); await p.reload(); await p.waitForTimeout(900); await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900);
    await p.evaluate(() => hmGo(null)); await p.click('#hm-rest [data-hm="g:test"]'); await p.waitForTimeout(300);
    const testList = await p.locator('#wt-need').textContent();
    assert.ok(testList.includes('QA reported post') && testList.includes('QA reported place') && !testList.includes('Real reported post'));
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('1440: (2) Not a problem / Fixed: the frame\'s panes, one tap, the toast with Undo, then the write', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1&w413=1'); await p.waitForTimeout(900);
    await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); const r = db.rpc.bind(db); window.__rpc = []; db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; }); await p.waitForTimeout(900);
    await p.locator('.wt-row[data-wt]', { hasText: 'Real reported post' }).click(); await p.waitForTimeout(500);
    const d = await p.locator('#wt-detail').textContent();
    for (const s of ['Reported post', '@lina.eats', 'Best satay', 'Reason', 'Spam', 'Reported by', '@harith.k', 'Not a problem', 'Fixed']) assert.ok(d.includes(s), s);
    assert.ok(!d.includes('Send to AI') && !d.includes('tell Dex'), 'the old lines are gone');
    const left = () => p.evaluate(() => wtItems.filter((x) => !x.test).length), before = await left();
    await p.locator('#wt-detail [data-wt-do="fixed"]').click(); await p.waitForTimeout(200);
    assert.equal((await p.locator('.wt-toast').textContent()).replace('Undo', '').trim(), 'Marked fixed');
    assert.ok(!(await p.locator('#wt-need').textContent()).includes('Real reported post'));
    assert.equal(await left(), before - 1, 'one fewer waiting, on the tap');
    await p.waitForTimeout(6600);
    const calls = (await p.evaluate(() => window.__rpc)).filter((c) => c[0] === 'panel_decide_report');
    assert.deepEqual(calls.map((c) => [c[1].p_kind, c[1].p_decision]), [['post', 'actioned']]);
    // A place check: titled by its place, the reason in words, the small map; Not a problem, then Undo: nothing written.
    await p.locator('.wt-row[data-wt]', { hasText: 'Fixture place 2' }).first().click(); await p.waitForTimeout(400);
    const fd = await p.locator('#wt-detail').textContent();
    assert.match(fd, /Place check[\s\S]*Fixture place 2/); assert.match(fd, /Pin 1\.\d km from the address/); assert.equal(await p.locator('#wt-detail .wt-rep-map').count(), 1);
    await p.locator('#wt-detail [data-wt-do="notok"]').click(); await p.waitForTimeout(200);
    assert.equal((await p.locator('.wt-toast').textContent()).replace('Undo', '').trim(), 'Marked not a problem');
    await p.locator('.wt-toast button').click(); await p.waitForTimeout(6600);
    assert.equal((await p.evaluate(() => window.__rpc)).filter((c) => c[0] === 'panel_decide_report').length, 1, 'Undo writes nothing');
    assert.ok((await p.locator('#wt-need').textContent()).includes('Fixture place 2'), 'back in the list');
    if (process.env.SHOTS) { await p.locator('.wt-row[data-wt]', { hasText: 'Real reported place' }).click(); await p.waitForTimeout(500); await p.screenshot({ path: process.env.SHOTS + '/dismiss-place-1440.png' }); }
    assert.deepEqual(errs, []); await ctx.close();
  });
  await t('390: the item opens full screen with the two buttons pinned at the bottom', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
    await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1&w413=1'); await p.waitForTimeout(900);
    await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900);
    await p.locator('.wt-row[data-wt]', { hasText: 'Real reported post' }).click(); await p.waitForTimeout(600);
    const b = await p.locator('#wt-detail [data-wt-do="fixed"]').boundingBox(); assert.ok(b && b.y + b.height <= 844 && b.y > 700, 'pinned near the bottom: ' + JSON.stringify(b));
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/dismiss-post-390.png' });
    await ctx.close();
  });
  await t('no tester items: no TEST chip', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
    await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1'); await p.waitForTimeout(900);
    await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(700);
    assert.equal(await p.evaluate(() => hmRest().some((x) => x[0] === 'g:test')), false); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w413 checks pass\n');
process.exit(bad ? 1 : 0);
