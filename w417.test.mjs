// W-417 place checks in Waiting on you (Brian: 'Fix it myself ... redirects me to a list instead'): (1) 'Fix it myself' opens the
// place's fields in the same pane and saves to that landmark; (2) no map or '0 m' when the two points are the same; (3) never the raw
// suspected_problem; (4) a gone place never shows. Each fails on field-v108. SHOTS=<dir> saves 390 + 1440. `node w417.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w417');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH, '/Users/brianwong/.npm/_npx/e41f203b7505f1fb/node_modules']) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const open = async (w) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1&w413=1'); await p.waitForTimeout(900);
    await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__w = []; const from = db.from.bind(db); db.from = (tb) => { const q = from(tb); const up = q.update.bind(q); q.update = (v) => { window.__w.push([tb, v]); return up(v); }; return q; }; });
    return { ctx, p, errs };
  };
  for (const w of [390, 1440]) {
    await t(`${w}: (4) a gone place never shows; (3) no raw suspected_problem anywhere in the queue`, async () => {
      const { ctx, p, errs } = await open(w); const txt = await p.locator('#pane-wait').innerText();
      assert.doesNotMatch(txt, /Musée de la Photographie/, 'gone place'); assert.doesNotMatch(txt, /Merged fixture place/, 'merged place'); assert.doesNotMatch(txt, /verify name|Couldn't resolve/, 'raw suspected_problem');
      assert.match(txt, /Fixture place 3[\s\S]*Check where Fixture place 3 is/);
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: (2) same point: no map, no '0 m', the reason in words`, async () => {
      const { ctx, p, errs } = await open(w);
      await p.locator('.wt-row[data-wt]', { hasText: 'Check where Fixture place 3 is' }).click(); await p.waitForTimeout(500);
      const d = await p.locator('#wt-detail').innerText();
      assert.equal(await p.locator('#wt-detail .wt-rep-map').count(), 0); assert.doesNotMatch(d, /\b0 m\b/); assert.match(d, /Couldn't find this place on the map/);
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: (1) 'Fix it myself' opens the place's fields in the same pane and saves to that landmark; Fixed still closes it`, async () => {
      const { ctx, p, errs } = await open(w);
      await p.locator('.wt-row[data-wt]', { hasText: 'Pin 1.' }).click(); await p.waitForTimeout(600);
      const tabBefore = await p.evaluate(() => document.querySelector('#pane-wait').hidden);
      await p.locator('#wt-detail [data-wt-fixme]').click(); await p.waitForTimeout(300);
      assert.equal(await p.evaluate(() => document.querySelector('#pane-wait').hidden), tabBefore, 'stays on Waiting on you');
      assert.equal(await p.locator('#wt-fixme').evaluate((d) => d.open), true);
      assert.equal(await p.locator('#wt-pl-name').inputValue(), 'Fixture place 2'); assert.match(await p.locator('#wt-pl-addr').inputValue(), /Jalan Fixture/);
      assert.equal(await p.locator('#wt-detail [data-wt-movepin]').count(), 1, 'Move the pin');
      await p.locator('#wt-pl-addr').fill('2 Jalan Fixture Baru, 50450 Kuala Lumpur'); await p.locator('#wt-pl-addr').blur(); await p.waitForTimeout(900);
      await p.locator('#wt-pl-pin').fill('https://maps.google.com/?q=3.1490,101.7010'); await p.locator('#wt-pl-pin').press('Tab'); await p.waitForTimeout(900);
      const w8 = (await p.evaluate(() => window.__w)).filter((x) => x[0] === 'landmarks').map((x) => x[1]);
      assert.deepEqual(w8, [{ address: '2 Jalan Fixture Baru, 50450 Kuala Lumpur' }, { latitude: 3.149, longitude: 101.701 }]);
      assert.match(await p.locator('#wt-pl-addr').locator('xpath=..').locator('.wt-ok').textContent(), /Saved/, "'Saved' beside the field");
      assert.equal(await p.locator('.wt-row.on .wt-tx small').evaluate((e) => getComputedStyle(e).color === getComputedStyle(document.body).color ? 'same' : e.className), 'grey', 'grey label');
      if (SHOTS) { await p.locator('#wt-fixme').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${SHOTS}/check-fix-${w}.png` }); }
      assert.equal(await p.locator('#wt-detail [data-wt-do="fixed"]').count(), 1);
      assert.deepEqual(errs, []); await ctx.close();
    });
    await t(`${w}: (1) a reported place's 'Fix it myself' (hours report) opens name, address, pin and hours inline`, async () => {
      const { ctx, p, errs } = await open(w);
      await p.evaluate(() => localStorage.setItem('suna-panel-show-test', '1')); await p.reload(); await p.waitForTimeout(900); await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900);   // P-001 (10)
      await p.evaluate(() => hmGo({ g: 'test' })); await p.waitForTimeout(300);
      await p.locator('.wt-row[data-wt]', { hasText: 'QA reported place' }).click(); await p.waitForTimeout(600);
      await p.locator('#wt-detail [data-wt-fixme]').click(); await p.waitForTimeout(300);
      assert.equal(await p.locator('#wt-fixme').evaluate((d) => d.open), true);
      assert.equal(await p.locator('#wt-pl-hours').count(), 1, 'hours for an hours report');
      assert.equal(await p.locator('#wt-detail [data-wt-go="review"]').count(), 0, 'no jump to the Review list');
      assert.deepEqual(errs, []); await ctx.close();
    });
  }
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w417 checks pass\n');
process.exit(bad ? 1 : 0);
