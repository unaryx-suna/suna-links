// W-422 staff add and assign tasks (Brian 14 Dec). Staff Tasks: '+ New task' (What, For: Me first then each teammate, Due,
// Remind me, Note, files) through staff_task_create; Mine / Given by me; 'From <name>' / 'For <name>'; the creator edits or
// deletes. The database rules are tested on live (rolled back; see STATUS). SHOTS=<dir> saves 390 light + dark.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w422');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b));
const L = new Function(cut('/* ST-LOGIC-START */', '/* ST-LOGIC-END */') + '\nreturn { stLabel, stForList };')();
const ME = 'a', K = 'k', ADMIN = 'z', mates = [{ id: 'a', name: 'Aina Lee' }, { id: 'k', name: 'Kevena' }];
await t('logic: From / For labels, nothing on my own or an admin task; For list starts with Me', () => {
  assert.equal(L.stLabel({ assignee: ME, created_by: K }, ME, mates), 'From Kevena');
  assert.equal(L.stLabel({ assignee: K, created_by: ME }, ME, mates), 'For Kevena');
  assert.equal(L.stLabel({ assignee: ME, created_by: ME }, ME, mates), '');
  assert.equal(L.stLabel({ assignee: ME, created_by: ADMIN }, ME, mates), '', 'an admin is not a teammate');
  assert.deepEqual(L.stForList(ME, mates).map((x) => x.name), ['Me', 'Kevena']);
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1&as=staff';
  for (const scheme of ['light', 'dark']) await t(`390 ${scheme}: Tasks has + New task, Mine / Given by me, From / For; the sheet adds a task for a teammate`, async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base); await p.waitForTimeout(1200);
    await p.evaluate(() => { window.__rpc = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; });
    await p.locator('#sm-tabs button[data-sm="tasks"]').click(); await p.waitForTimeout(500);
    assert.equal(await p.locator('#st-new').textContent(), 'New task');
    assert.deepEqual(await p.locator('#st-chips .chip').allTextContents(), ['Mine', 'Given by me']);
    assert.match(await p.locator('#sm-task-list').innerText(), /Send Mei the venue photos[\s\S]*From Mei/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/tasks-mine-${scheme}-390.png` });
    await p.locator('#st-chips .chip[data-g="given"]').click(); await p.waitForTimeout(200);
    assert.match(await p.locator('#sm-task-list').innerText(), /Book the Angsana meeting room[\s\S]*For Mei/);
    assert.doesNotMatch(await p.locator('#sm-task-list').innerText(), /Send Mei the venue photos/);
    await p.locator('#st-new').click(); await p.waitForTimeout(200);
    assert.deepEqual(await p.locator('#sn-for option').allTextContents(), ['Me', 'Mei']);
    await p.fill('#sn-title', 'Call the Sentul cafes'); await p.selectOption('#sn-for', { label: 'Mei' }); await p.$eval('#sn-due', (e) => { e.value = '2026-12-20'; }); await p.$eval('#sn-remind', (e) => { e.value = '2026-12-20T09:00'; }); await p.fill('#sn-note', 'Ask about Saturday');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/new-task-${scheme}-390.png` });
    await p.locator('#sn-send').click(); await p.waitForTimeout(600);
    const c = (await p.evaluate(() => window.__rpc)).find((x) => x[0] === 'staff_task_create');
    assert.ok(c, 'created'); assert.equal(c[1].p_title, 'Call the Sentul cafes'); assert.equal(c[1].p_due_on, '2026-12-20'); assert.equal(c[1].p_remind_at, '2026-12-20T01:00:00.000Z', 'Malaysia time'); assert.equal(c[1].p_note, 'Ask about Saturday');
    assert.equal(await p.locator('#st-new-sheet').isVisible(), false);
    // editing one she gave: Save and Delete
    await p.locator('#st-chips .chip[data-g="given"]').click(); await p.waitForTimeout(200);
    await p.locator('#sm-task-list .tk-card', { hasText: 'Book the Angsana meeting room' }).click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#st-new-h').textContent(), 'Edit task'); assert.equal(await p.locator('#sn-delete').isVisible(), true);
    await p.locator('#sn-delete').click(); await p.waitForTimeout(400);
    assert.ok((await p.evaluate(() => window.__rpc)).some((x) => x[0] === 'staff_task_delete'));
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w422 checks pass\n');
process.exit(bad ? 1 : 0);
