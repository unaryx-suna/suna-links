// W-437 (Dex 16 Dec 01:0x): the Panel QA fixes to Ops - Design's calls PQA-1..12 (board row web-opsdesign-panel-qa-1512).
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w437');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH]) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (!chromium) console.log('  skip the browser checks: no Playwright');
else {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch(); const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const base = 'http://localhost:' + srv.address().port + '/field?fixture=1';
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(base); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__c = []; const r = db.rpc.bind(db); db.rpc = (n, a) => { window.__c.push([n, a]); return r(n, a); }; });
  const calls = (n) => p.evaluate((x) => window.__c.filter((c) => c[0] === x).map((c) => c[1]), n);
  const go = async (k) => { await p.evaluate((x) => switchTab(x), k); await p.waitForTimeout(800); };
  const goAll = async () => { await go('wait'); await p.evaluate(() => hmGo({ g: 'all' })); await p.waitForTimeout(200); };   // P-010

  await t('PQA-1 / PQA-2: under 600 px the Earn RM1 tables are stacked rows, no sideways scroll; Cash outs actions full width, Mark paid on the right', async () => {
    for (const w of [390, 360]) {
      await p.setViewportSize({ width: w, height: 844 });
      for (const k of ['earn', 'ecamp', 'evenues', 'emembers', 'ecash']) { await go(k); assert.ok(await p.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1), w + ' ' + k); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${k}-${w}.png`, fullPage: true }); }
      const [f, pd] = await Promise.all(['[data-ec-mark="fail"]', '[data-ec-mark="paid"]'].map((s) => p.locator(s).first().boundingBox()));
      assert.ok(f.x < pd.x && pd.x + pd.width <= w && f.width > 100 && pd.height >= 44, 'actions row ' + w);
    }
    await p.setViewportSize({ width: 1440, height: 900 }); await go('ecash');
    assert.equal(await p.locator('.er-tbl th').first().isVisible(), true, 'the table head stays at 1440');
  });
  await t('PQA-3: 44 x 44 tap targets on phones; no empty category chip', async () => {
    await p.setViewportSize({ width: 390, height: 844 }); const small = [];
    for (const k of ['wait', 'xrounds', 'xpayouts', 'earn', 'links', 'capture']) { await go(k);
      small.push(...await p.evaluate((k) => [...document.querySelectorAll('button, a[href]')].filter((e) => e.offsetParent && (e.innerText || e.getAttribute('aria-label') || '').trim()).map((e) => { const r = e.getBoundingClientRect(); return r.width < 44 || r.height < 44 ? k + ' ' + (e.innerText || e.getAttribute('aria-label')).trim().slice(0, 20) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) : null; }).filter(Boolean), k)); }
    assert.deepEqual(small, []);
    assert.equal(await p.evaluate(() => [...document.querySelectorAll('#f-categories .chip')].filter((c) => !c.textContent.trim()).length), 0);
    await p.setViewportSize({ width: 1440, height: 900 });
  });
  await t('PQA-4 / PQA-5 / PQA-6 / PQA-8: the note label, Ready by only, no placeholder, one short label in sentence case, no reserved gap', async () => {
    assert.equal((html.match(/<label for="or-n-' \+ id \+ '">Note \(never shown to the buyer\)<\/label>/g) || []).length, 2);
    assert.doesNotMatch(html, /show here soon\.<\/p>';\n/); assert.doesNotMatch(html, /Reported posts and organiser edits show here soon/);
    await goAll(); const w = await p.locator('#pane-wait').innerText();
    assert.doesNotMatch(w, /details in/i); assert.doesNotMatch(w, /show here soon/);
    const labels = await p.evaluate(() => [...document.querySelectorAll('#pane-wait .wt-tx small:not(.red)')].map((x) => [x.textContent, getComputedStyle(x).textTransform]));
    assert.ok(labels.length > 3); for (const [l, tt] of labels) { assert.doesNotMatch(l, /,/, l); assert.equal(tt, 'none', l); }
    assert.ok(labels.some(([l]) => l === 'Order') && labels.some(([l]) => l === 'Scan and Earn place'), JSON.stringify(labels));
    if (SHOTS) await p.locator('#pane-wait').screenshot({ path: `${SHOTS}/wait-labels-1440.png` });
    assert.match(html, /<div id="captcha"><\/div>/);
  });
  await t('OD W437-1 / 3 / 4: No venues yet; the order row names what was ordered; extra time and Both agreed', async () => {
    await go('ecamp'); assert.match(await p.locator('#er-main').innerText(), /No venues yet/);
    await p.setViewportSize({ width: 390, height: 844 }); await go('ecamp'); assert.doesNotMatch(await p.locator('#er-main').innerText(), /Venues No venues yet/); await p.setViewportSize({ width: 1440, height: 900 });
    await goAll(); const w = await p.locator('#pane-wait').innerText();
    assert.doesNotMatch(w, /Order\s*Order\n/); assert.match(w, /Mei worked 5 PM to 5:10 PM on \d{1,2} Dec/); assert.doesNotMatch(w, /min over/);
  });
  await t('PQA-7 / PQA-9 / PQA-10 / PQA-11 / PQA-12: the staff app', async () => {
    assert.match(html, /<h1 id="sm-hi"><span class="pn-skel sm-sk-h" aria-label="Loading"><\/span><\/h1>/); assert.match(html, /<div class="card sm-card" id="sm-shift"><div class="pn-skel sm-sk-c"><\/div><\/div>/);
    const s = await ctx.newPage(); await s.goto(base + '&as=staff'); await s.waitForTimeout(1500);
    assert.match(await s.locator('#sm-hours').innerText(), / this week$/); assert.equal(await s.locator('#sm-shift .pn-skel').count(), 0, 'the shape goes once it loads');
    await s.evaluate(() => { smTab = 'tasks'; smRender(); }); await s.waitForTimeout(500);
    await s.locator('#st-new').click(); await s.waitForTimeout(300);
    const fw = (await s.locator('#st-new-form').boundingBox()).width; assert.ok(fw <= 481, 'centred 480 on desktop: ' + fw);
    assert.equal(await s.locator('#st-new-form .er-date').count(), 2); assert.match(await s.locator('#st-new-form').innerText(), /Due\s*No due date[\s\S]*Remind me\s*No reminder/);
    if (SHOTS) await s.screenshot({ path: `${SHOTS}/staff-newtask-1440.png` });
    await s.locator('#sn-close').click();
    await s.evaluate(() => smOpenTask(tkTasks.find((x) => x.created_by === tmMe.id).id)); await s.waitForTimeout(600);
    assert.equal(await s.locator('#st-more').isVisible(), true); await s.locator('#st-more').click();
    assert.match(await s.locator('#st-more-row').innerText(), /Edit\s*Delete/);
    await s.locator('#st-start').click(); await s.waitForTimeout(500);
    assert.equal(await s.locator('#st-msg').innerText(), 'Moved to Doing.'); assert.ok(await s.locator('#st-msg').evaluate((e) => e.classList.contains('quiet')));
    await s.evaluate(() => { tkTasks.find((x) => x.id === tkOpenId).status = 'doing'; smRenderTask(); }); await s.waitForTimeout(300);   // the fixture's move doesn't change status
    const box = await s.locator('.st-move').boundingBox(), done = await s.locator('#st-done').boundingBox(); assert.ok(Math.abs(done.width - box.width) < 2, 'Mark done full width');
    await s.evaluate(() => { tkTasks.find((x) => x.id === tkOpenId).status = 'done'; smRenderTask(); }); await s.waitForTimeout(300);
    assert.equal(await s.locator('#st-reopen').isVisible(), true); assert.equal(await s.locator('#st-done').isVisible(), false);
    assert.equal(await s.locator('#st-donepill').isVisible(), true); assert.equal(await s.locator('#st-when').isVisible(), false, 'OD W437-2: no caps date line');
    await s.evaluate(() => smOpenTask(tkOpenId)); await s.waitForTimeout(300); assert.equal(await s.locator('#st-msg').isVisible(), false, 'OD W437-2: an old move line is gone on a new visit');
    if (SHOTS) await s.screenshot({ path: `${SHOTS}/staff-task-done-1440.png` });
    await s.setViewportSize({ width: 390, height: 844 }); await s.locator('#st-more').click(); await s.waitForTimeout(150); if (SHOTS) await s.screenshot({ path: `${SHOTS}/staff-task-more-390.png` });
    await s.close();
  });
  await t('no page errors', async () => { assert.deepEqual(errs, []); });
  await ctx.close(); await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w437 checks pass\n');
process.exit(bad ? 1 : 0);
