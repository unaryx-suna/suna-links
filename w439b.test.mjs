// W-439b (Brian approved 16 Dec 10:47; team-quick-task.png): Team > People's one line to give someone a task, the person cards, Undo,
// 'Add a task' on every Team tab, and the phone sheet.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w439b');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field' || p === '/panel' || p.startsWith('/panel/')) p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const root = 'http://localhost:' + srv.address().port, base = root + '/panel?fixture=1';
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(base); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__c = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__c.push([n, a]); return r(n, a); }; });
  const calls = (n) => p.evaluate((x) => window.__c.filter((c) => c[0] === x).map((c) => c[1]), n);
  const go = async (k) => { await p.evaluate((x) => switchTab(x), k); await p.waitForTimeout(800); };


  await t('Team opens on People with the one line: field, due Today 6:00 PM (or tomorrow after 6), Add; person chips; one card per person', async () => {
    await p.goto(root + '/panel/team?fixture=1'); await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__w = []; const f = db.from.bind(db); db.from = (tb) => { const q = f(tb); if (tb !== 'staff_tasks') return q; const ins = q.insert.bind(q), del = q.delete.bind(q); q.insert = (r) => { window.__w.push(['insert', r]); return ins(r); }; q.delete = () => { window.__w.push(['delete']); return del(); }; return q; }; });
    assert.equal(await p.locator('#pn-tabs .on').innerText(), 'People');
    assert.equal(await p.locator('#qt-title').getAttribute('placeholder'), 'What needs doing?');
    assert.match(await p.locator('#qt-due-t').innerText(), /^(Today|Tomorrow|\w{3} \d{1,2} \w{3}) 6:00 PM$|^\w{3} \d{1,2} \w{3} 6:00 PM$/);
    assert.match(await p.locator('#qt-who').innerText(), /^Everyone\s*Aina\s*Mei$/);
    assert.equal(await p.locator('#qt-who [aria-pressed="true"]').innerText(), 'Aina', 'someone is picked');
    const cards = await p.locator('#qt-cards').innerText(); assert.match(cards, /Aina\s*(In since [\s\S]*?|Shift [\s\S]*?|On shift [\s\S]*?|Off today)[^\n]*\n[\s\S]*?Add a task[\s\S]*Mei\s*(In since [\s\S]*?|Shift [\s\S]*?|On shift [\s\S]*?|Off today)[^\n]*\n[\s\S]*?Add a task/);
    assert.equal(await p.locator('#pn-act').innerText(), 'Add a task');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/team-people-1440.png` });
  });
  await t('type, pick Mei, Enter: one task for Mei with the due moment; at the top of her card with New; toast + Undo; the field clears, Mei stays picked', async () => {
    await p.locator('[data-qt-who]', { hasText: 'Mei' }).click();
    await p.fill('#qt-title', 'Call Kopi Kaki about Saturday'); await p.press('#qt-title', 'Enter'); await p.waitForTimeout(600);
    const w = await p.evaluate(() => window.__w); assert.equal(w[0][0], 'insert'); assert.equal(w[0][1].length, 1);
    const row = w[0][1][0]; assert.equal(row.title, 'Call Kopi Kaki about Saturday'); assert.equal(row.assignee, await p.evaluate(() => tmStaff.find((x) => x.name === 'Mei').id)); assert.ok(row.remind_at && row.due_on);
    assert.equal(await p.locator('#qt-title').inputValue(), ''); assert.equal(await p.locator('#qt-who [aria-pressed="true"]').innerText(), 'Mei');
    const mei = await p.locator('.qt-card:has(.qt-name:text-is("Mei"))').innerText(); assert.match(mei, /Add a task\s*Call Kopi Kaki about Saturday\s*New\s*(Today|Tomorrow) 6:00 PM/);
    assert.match(await p.locator('#qt-toast').innerText(), /Task sent to Mei\s*Undo/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/team-after-add-1440.png` });
    await p.locator('#qt-undo').click(); await p.waitForTimeout(400);
    assert.equal((await p.evaluate(() => window.__w)).pop()[0], 'delete'); assert.doesNotMatch(await p.locator('.qt-card:has(.qt-name:text-is("Mei"))').innerText(), /Call Kopi Kaki/);
  });
  await t('Everyone sends one task to each person; the toast goes by itself after 5 s', async () => {
    await p.locator('[data-qt-who="all"]').click(); await p.fill('#qt-title', 'Team photo at 5'); await p.locator('#qt-add').click(); await p.waitForTimeout(600);
    const w = (await p.evaluate(() => window.__w)).filter((x) => x[0] === 'insert').pop(); assert.equal(w[1].length, 2);
    assert.match(await p.locator('#qt-toast').innerText(), /Task sent to everyone/); await p.waitForTimeout(5300); assert.equal(await p.locator('#qt-toast').isVisible(), false);
  });
  await t('+ Task on a card picks that person; Add a task shows on every Team tab', async () => {
    await p.locator('.qt-card:has(.qt-name:text-is("Mei"))').locator('[data-qt-pick]').click(); await p.waitForTimeout(200);
    assert.equal(await p.locator('#qt-who [aria-pressed="true"]').innerText(), 'Mei');
    await p.locator('[data-pn="shifts"]').click(); await p.waitForTimeout(500); assert.equal(await p.locator('#pn-act').isVisible(), true);
    await p.locator('#pn-act').click(); await p.waitForTimeout(500); assert.equal(await p.locator('#pn-tabs .on').innerText(), 'People');
    await p.evaluate(() => switchTab('earn')); await p.waitForTimeout(700); assert.equal(await p.locator('#pn-act').isVisible(), false, 'P-015: Scan and Earn is a campaign page'); assert.equal(await p.locator('#pane-camp').isVisible(), true);
    await p.locator('[data-pn-page="places"]').click(); await p.waitForTimeout(500); assert.doesNotMatch(await p.locator('#pn-act').innerText(), /task/i); assert.match(await p.locator('#pn-act').innerText(), /Add a place/);   // P-016
  });
  await t('phone: + Task opens a sheet with For and Due chips and Send to <name>; sending adds the task', async () => {
    await p.setViewportSize({ width: 390, height: 844 }); await p.goto(root + '/panel/team?fixture=1'); await p.waitForTimeout(1500);
    assert.equal(await p.locator('#pn-act').innerText(), 'Add a task'); await p.locator('#pn-act').click(); await p.waitForTimeout(300);
    const sh = await p.locator('#qt-sheet').innerText(); assert.match(sh, /New task\s*For\s*Everyone\s*Aina\s*Mei\s*Due\s*Today 6:00 PM\s*Tomorrow\s*Pick a date\s*Send to Aina/);
    await p.locator('[data-qs-who]', { hasText: 'Mei' }).click(); await p.fill('#qt-sh-title', 'Shoot Village Park stalls');
    assert.match(await p.locator('#qt-sheet').innerText(), /Send to Mei/);
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/team-sheet-390.png` });
    await p.locator('#qt-sh-form button[type=submit]').click(); await p.waitForTimeout(600);
    assert.equal(await p.locator('#qt-sheet').isVisible(), false); assert.match(await p.locator('.qt-card:has(.qt-name:text-is("Mei"))').innerText(), /Shoot Village Park stalls\s*New/);
    assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
    await p.setViewportSize({ width: 1440, height: 900 });
  });
  await t('no page errors', async () => { assert.deepEqual(errs, []); });
  await ctx.close(); await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w439b checks pass\n');
process.exit(bad ? 1 : 0);
