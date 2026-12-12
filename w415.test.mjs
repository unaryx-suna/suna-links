// W-415 (1) (Dex 13 Dec 01:1x): moving a task. Tapping the state it's already in sends nothing; a move says where it
// went; a refused move says so instead of snapping back. Panel fixture mode as an admin. `node w415.test.mjs`
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w415');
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
  await t('admin task sheet: current state is a no-op; Done moves and says so; a refused move says so', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1'); await p.waitForTimeout(900);
    await p.evaluate(() => switchTab('team')); await p.waitForTimeout(900);
    const id = await p.evaluate(() => { const x = tkTasks.find((t) => t.status === 'todo'); return x && x.id; });
    assert.ok(id, 'a to-do task in the fixture');
    await p.evaluate((i) => { const r = db.rpc.bind(db); window.__rpc = []; db.rpc = (n, a) => { window.__rpc.push([n, a]); return r(n, a); }; return tkOpenAdmin(i); }, id); await p.waitForTimeout(400);
    await p.locator('#at-move [data-st="todo"]').click(); await p.waitForTimeout(300);
    assert.equal((await p.evaluate(() => window.__rpc)).filter((c) => c[0] === 'staff_task_move').length, 0, 'tapping the current state sends nothing');
    await p.locator('#at-move [data-st="done"]').click(); await p.waitForTimeout(600);
    const calls = (await p.evaluate(() => window.__rpc)).filter((c) => c[0] === 'staff_task_move');
    assert.deepEqual(calls.map((c) => c[1].p_status), ['done']);
    assert.equal(await p.locator('#at-msg').textContent(), 'Moved to Done.');
    await p.evaluate(() => { db.rpc = async () => ({ data: { ok: false }, error: null }); });
    await p.locator('#at-move [data-st="doing"]').click(); await p.waitForTimeout(400);
    assert.equal(await p.locator('#at-msg').textContent(), 'Didn’t move. Try again.');
    assert.deepEqual(errs, []); await ctx.close();
  });
  await browser.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed\n` : '\n✓ w415 checks pass\n');
process.exit(bad ? 1 : 0);
