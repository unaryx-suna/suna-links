// Dex 15 Dec 15:5x (Brian: Kevena shows '1 to check' but nothing is pending): a choice-only document item (LINDUNG opted out,
// no files) gets its own row with Mark checked on the person's Documents; the count only includes rows the card shows.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w431');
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

  await t('Dex 15:5x: a choice-only item (LINDUNG opted out, no files) shows on Documents with Mark checked, and checking it clears the count', async () => {
    await go('team'); await p.waitForTimeout(500);
    assert.match(await p.locator('#tm-people .tm-person', { hasText: 'Mei' }).innerText(), /\n1 to check/);
    await p.locator('#tm-people .tm-person', { hasText: 'Mei' }).click(); await p.waitForTimeout(800);
    await p.evaluate(() => { tpAutoRead = async () => {}; }); await p.locator('[data-tp-tab="docs"]').click(); await p.waitForTimeout(400);
    const d = await p.locator('#tp-docs').innerText();
    assert.match(d, /LINDUNG 24 Jam\s*Sent \d{1,2} \w{3}\s*Opt out\s*Mark checked/);
    if (SHOTS) await p.locator('#tp-docs').screenshot({ path: `${SHOTS}/docs-choice-row-1440.png` });
    await p.locator('[data-tp-check="lindung"]').click(); await p.waitForTimeout(700);
    assert.deepEqual((await calls('staff_doc_check'))[0], { p_staff: await p.evaluate(() => tmStaff.find((x) => x.name === 'Mei').id), p_item: 'lindung', p_checked: true });
    assert.match(await p.locator('#tp-docs').innerText(), /LINDUNG 24 Jam\s*Sent \d{1,2} \w{3}\s*Opt out\s*Checked/);
    assert.doesNotMatch(await p.locator('#tm-people .tm-person', { hasText: 'Mei' }).innerText(), /to check/);
  });
  await t('the count leaves out what the card can\'t show (a signed agreement row for someone without one)', async () => {
    const n = await p.evaluate(async () => { const keep = tmStaff.find((x) => x.name === 'Aina').docs_agreement; tmStaff.find((x) => x.name === 'Aina').docs_agreement = false; await tmLoadDocWait(); const a = tmDocWait[tmStaff.find((x) => x.name === 'Aina').id]; tmStaff.find((x) => x.name === 'Aina').docs_agreement = keep; return a; });
    assert.equal(n, 1, 'Aina: only her IC, front');
  });
  await t('no page errors', async () => { assert.deepEqual(errs, []); });
  await ctx.close(); await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w431 checks pass\n');
process.exit(bad ? 1 : 0);
