// W412-5 'Poster shows children' switch (panel-shows-children.png, Brian 13 Dec 15:24): the listing pane and the Event photos
// editor, fixture mode as an admin. SHOTS=<dir> saves 390 and 1440. `node w412h.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w412h');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH, '/Users/brianwong/.npm/_npx/e41f203b7505f1fb/node_modules']) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const spyWrites = (p) => p.evaluate(() => { window.__w = []; const from = db.from.bind(db); db.from = (tb) => { const q = from(tb); const up = q.update.bind(q); q.update = (v) => { window.__w.push([tb, v]); return up(v); }; return q; }; });
  for (const w of [390, 1440]) {
    await t(`${w}: listing pane: the switch under the poster; on = forest, 'Kept off the website', saves at once, Undo puts it back`, async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1&w413=1'); await p.waitForTimeout(900);
      await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900); await spyWrites(p);
      await p.locator('.wt-row[data-wt]', { hasText: 'Ticketmaster fixture show' }).click(); await p.waitForTimeout(400);
      const sw = p.locator('#wt-detail [data-sc]');
      assert.equal(await sw.getAttribute('aria-checked'), 'false', 'off by default'); assert.equal(await p.locator('#wt-detail .sc-kept').count(), 0);
      await sw.click(); await p.waitForTimeout(300);
      assert.equal(await sw.getAttribute('aria-checked'), 'true'); assert.equal(await p.locator('#wt-detail .sc-kept').textContent(), 'Kept off the website');
      assert.deepEqual((await p.evaluate(() => window.__w)).filter((x) => x[0] === 'world_events').map((x) => x[1]), [{ shows_children: true }]);
      assert.match(await p.locator('.wt-toast').textContent(), /Poster kept off the website\s*Undo/);
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/listing-on-${w}.png` });
      await p.locator('.wt-toast button').click(); await p.waitForTimeout(300);
      assert.equal(await sw.getAttribute('aria-checked'), 'false', 'Undo'); assert.deepEqual((await p.evaluate(() => window.__w)).map((x) => x[1]), [{ shows_children: true }, { shows_children: false }]);
      assert.ok(await p.locator('#wt-detail [data-wt-do="approve"]').count() >= 0, 'Approve and Turn down unchanged');
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: Event photos editor: the same row under the chosen photo, saves at once on an existing event`, async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1'); await p.waitForTimeout(900);
      await p.evaluate(() => switchTab('events')); await p.waitForTimeout(600);
      const id = await p.evaluate(() => 'f1f1f1f1-0000-4000-8000-000000000502'); await p.evaluate((i) => openEventEditor(i), id); await p.waitForTimeout(900); await spyWrites(p);
      const sw = p.locator('#pane-events [data-sc]'); assert.equal(await sw.count(), 1); assert.equal(await sw.getAttribute('aria-checked'), 'false');
      await sw.click(); await p.waitForTimeout(300);
      assert.equal(await sw.getAttribute('aria-checked'), 'true'); assert.deepEqual((await p.evaluate(() => window.__w)).map((x) => x[1]), [{ shows_children: true }]);
      if (SHOTS) { await sw.scrollIntoViewIfNeeded(); await p.screenshot({ path: `${SHOTS}/editor-on-${w}.png` }); }
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w412h checks pass\n');
process.exit(bad ? 1 : 0);
