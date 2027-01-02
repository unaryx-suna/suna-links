// W-418 (Brian 14 Dec: 'items waiting on me on Suna Panel requires photo credits. It's not required'): a blank credit never blocks
// Approve; the fields say '(optional)'; a typed credit still saves. `node w418.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w418');
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
await t('no Panel check asks for a photo credit; the credit fields read (optional)', async () => {
  assert.doesNotMatch(html, /'No photo credit'/);
  for (const [id, l] of [['ed-credit', 'Image by'], ['wt-cr', 'Photo credit']]) assert.match(html, new RegExp('<span>' + l + ' \\(optional\\)</span><input id=\\\\?"' + id), id);
  assert.match(html, /<label for="cr-author">Photo credit \(optional\)<\/label>/);
  assert.match(html, /for="ev-credit"><span>Image by<\/span><small>Optional<\/small><\/label>/);
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch {
  for (const p of [process.env.PLAYWRIGHT_PATH, '/Users/brianwong/.npm/_npx/e41f203b7505f1fb/node_modules']) { try { if (p) { ({ chromium } = createRequire(p + '/')('playwright')); break; } } catch { /* next */ } }
}
if (chromium) {
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url); if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const browser = await chromium.launch();
  await t('a listing with no credit can be approved; typing a credit still saves it', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1&w413=1'); await p.waitForTimeout(900);
    await p.evaluate(() => { switchTab('wait'); hmGo({ g: 'all' }); }); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__w = []; const from = db.from.bind(db); db.from = (tb) => { const q = from(tb); const up = q.update.bind(q); q.update = (v) => { window.__w.push([tb, v]); return up(v); }; return q; }; });
    const row = p.locator('.wt-row[data-wt]', { hasText: 'Uncredited fixture show' }); await row.click(); await p.waitForTimeout(400);
    assert.doesNotMatch(await p.locator('#wt-detail').innerText(), /No photo credit/);
    const fx = p.locator('#wt-detail [data-wt-fixme]'); if (await fx.count()) { await fx.first().click(); await p.waitForTimeout(300); }
    const cr = p.locator('#wt-cr'); if (await cr.count()) { await cr.fill('klpac'); await cr.blur(); await p.waitForTimeout(900);
      assert.deepEqual((await p.evaluate(() => window.__w)).filter((x) => x[0] === 'world_events').map((x) => x[1]), [{ image_credit: 'klpac' }]); }
    assert.deepEqual(await p.evaluate(() => wtMissing({ image_url: 'https://x/y.jpg', image_credit: null, price_type: 'paid', latitude: 3.1, longitude: 101.7 }, null)), [], 'a listing with no credit is complete: Approve shows');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w418 checks pass\n');
process.exit(bad ? 1 : 0);
