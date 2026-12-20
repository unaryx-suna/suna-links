// W-446 Panel tidy-up (Brian approved 16:35; claude/design/panel-tidy-1612/panel-tidy-dark.png, BUILD-VS-FRAMES.md). Leads (PF-6) are
// in w440.test.mjs; this file: Home > Inbox (PF-5), Money (PF-7). `node w446.test.mjs` (Playwright: PLAYWRIGHT_PATH). SHOTS=<dir>.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 8).join('\n       ')); } };
console.log('w446');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const srv = createServer((req, res) => { let q = new URL(req.url, 'http://x').pathname; if (q === '/field' || q.startsWith('/panel')) q = '/field.html'; const f = new URL('./public' + q, import.meta.url);
    if (!existsSync(f) || q.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': q.endsWith('.js') ? 'text/javascript' : 'text/html' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const open = async (w, theme = 'dark') => {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme });
    await ctx.addInitScript((th) => { try { localStorage.setItem('suna-panel-theme', th); } catch (e) {} }, theme);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:' + srv.address().port + '/panel?fixture=1'); await p.waitForTimeout(1200);
    return { ctx, p, errs };
  };
  for (const w of [1440, 390]) for (const theme of ['dark', 'light']) {
    await t(`${w} ${theme}: Inbox: Needs you (Open, counted) and For your information (Done); each item says what happened and what to do; Mark all read clears the information`, async () => {
      const { ctx, p, errs } = await open(w, theme);
      await p.evaluate(() => switchTab('inbox')); await p.waitForTimeout(800);
      assert.equal(await p.textContent('#ib-need-h'), 'Needs you');
      assert.deepEqual(await p.$$eval('#ib-need .ib-item', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim())), ['New listing Waiting fixture event Approve or turn it down in Waiting on you. 40m Open']);
      assert.deepEqual(await p.$$eval('#ib-fyi .ib-item b', (els) => els.map((e) => e.textContent)), ['Lantern Studio’s Paper lanterns workshop is live', 'Priya Nair now runs Bangsar Makers Market’s page']);
      assert.match(await p.textContent('#ib-fyi'), /We emailed them\./); assert.doesNotMatch(await p.textContent('#ib-fyi'), /Nothing to do/);   // P-001 (8)
      assert.equal(await p.textContent('#inbox-count'), '1', 'only Needs you counts');
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${w}-${theme}-inbox.png`, fullPage: w < 600 });
      assert.equal(await p.locator('#ib-fyi [data-ib-done]').count(), 0, 'P-001 (8): no Done per row; one Mark all read');
      assert.equal(await p.textContent('#pn-act'), 'Mark all read', 'top right, on the heading line'); assert.equal(await p.isVisible('#ib-all-read'), false);
      await p.click('#pn-act'); await p.waitForTimeout(200);
      assert.equal(await p.isVisible('#ib-fyi'), false); assert.equal(await p.isVisible('#pn-act'), false);
      assert.equal(await p.textContent('#inbox-count'), '1', 'Mark all read leaves Needs you alone');
      await p.click('#ib-need [data-ib-open]'); await p.waitForTimeout(500);
      assert.equal(await p.evaluate(() => pnTab), 'wait', 'Open goes where the item is done');
      assert.equal(await p.textContent('#inbox-count'), '0');
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  for (const w of [1440]) for (const theme of ['dark', 'light']) {
    await t(`${w} ${theme}: Money: tabs Package orders / Ticket payments / Door scanning; tiles only when there is something; no 0 counters; the empty state`, async () => {
      const { ctx, p, errs } = await open(w, theme);
      await p.evaluate(() => switchTab('orders')); await p.waitForTimeout(900);
      assert.deepEqual(await p.$$eval('#pn-tabs .pn-tab', (els) => els.map((e) => e.firstChild.textContent.trim())), ['Package orders', 'Ticket payments', 'Door scanning']);
      const tiles = await p.$$eval('#dk-or .or-tile', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
      assert.ok(tiles.length >= 1 && /^1 Order to deliver$/.test(tiles[0]), tiles.join(' | '));
      assert.doesNotMatch(await p.locator('#dk-or').innerText(), /Delivered\s*0|Refunded\s*0|The buyer gets an email/);
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${w}-${theme}-money.png` });
      await p.evaluate(() => { orRows = []; dkOrders(); }); await p.waitForTimeout(100);
      assert.match(await p.locator('#dk-or .or-empty').innerText(), /^Nothing to deliver\s*When an organiser buys a package, it shows here with its next step\.$/);
      assert.equal(await p.locator('#dk-or .or-tile').count(), 0, 'no tiles at 0');
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${w}-${theme}-money-empty.png` });
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await t('PF-3 / PF-13: Waiting on you chips count what the tab counts; the due label is the red label in dark', async () => {
    const { ctx, p, errs } = await open(1440, 'dark');
    await p.evaluate(() => switchTab('wait')); await p.waitForTimeout(900);
    const tab = Number(await p.locator('#wait-count').textContent());
    const all = Number((await p.locator('#wt-chips [data-wtf="all"]').innerText()).replace(/\D/g, '') || 0);
    assert.equal(all, tab, 'All chip = the tab count');
    assert.doesNotMatch(await p.locator('#wt-chips').innerText(), /\b0\b/);
    await p.evaluate(() => switchTab('team')); await p.waitForTimeout(800);
    const due = await p.evaluate(() => { const e = document.querySelector('.tag.bad'); if (!e) return null; const c = getComputedStyle(e); return [c.color, c.backgroundColor]; });
    if (due) assert.deepEqual(due, ['rgb(255, 138, 142)', 'rgba(229, 72, 77, 0.2)']);
    assert.deepEqual(errs, []); await ctx.close();
  });
  await b.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
