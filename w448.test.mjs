// W-448 (Dex 16 Dec 19:4x): the organiser side panel's Listed / Not listed switch. `node w448.test.mjs` (Playwright: PLAYWRIGHT_PATH).
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const html = readFileSync(new URL('./public/field.html', import.meta.url), 'utf8');
let bad = 0;
const t = async (n, fn) => { try { await fn(); console.log('  ok   ' + n); } catch (e) { bad++; console.log('  FAIL ' + n + '\n       ' + String(e.message).split('\n').slice(0, 6).join('\n       ')); } };
console.log('w448');
await t('the switch writes organisers.is_listed (admins may, RLS organisers_update_admin)', () => {
  assert.match(html, /role="switch" aria-checked="' \+ \(o\.is_listed !== false\) \+ '" aria-labelledby="og-listed-l"/);
  assert.match(html, /db\.from\('organisers'\)\.update\(\{ is_listed: on \}\)\.eq\('id', o\.id\)/);
});
let chromium = null;
try { ({ chromium } = await import('playwright')); } catch { try { if (process.env.PLAYWRIGHT_PATH) ({ chromium } = createRequire(process.env.PLAYWRIGHT_PATH + '/')('playwright')); } catch { /* none */ } }
if (!chromium) console.log('  skip the browser check: no Playwright');
else {
  const srv = createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/field') p = '/field.html'; const f = new URL('./public' + p, import.meta.url);
    if (!existsSync(f) || p.endsWith('/')) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); res.end(readFileSync(f)); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch();
  await t('browser: open an organiser, turn Listed off: the PATCH sends is_listed false, the label says Not listed', async () => {
    const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:' + srv.address().port + '/field?fixture=1'); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__patch = []; const f = window.fetch; window.fetch = function (i, init) { const u = String((i && i.url) || i); if (/\/rest\/v1\/organisers\?/.test(u) && init && init.method === 'PATCH') window.__patch.push([u, init.body]); return f.apply(this, arguments); }; });
    await p.evaluate(async () => { switchTab('orgs'); await new Promise((r) => setTimeout(r, 600)); ogSel = ogRows[0].id; ogDetail(); });
    await p.waitForTimeout(300);
    assert.equal(await p.getAttribute('#og-listed', 'aria-checked'), 'true'); assert.equal(await p.textContent('#og-listed-l'), 'Listed');
    await p.click('#og-listed'); await p.waitForTimeout(300);
    assert.equal(await p.getAttribute('#og-listed', 'aria-checked'), 'false'); assert.equal(await p.textContent('#og-listed-l'), 'Not listed');
    const sent = await p.evaluate(() => window.__patch);
    assert.equal(sent.length, 1); assert.deepEqual(JSON.parse(sent[0][1]), { is_listed: false }); assert.match(decodeURIComponent(sent[0][0]), /id=eq\./);
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/1440-organiser-listed.png' });
    assert.deepEqual(errs, []);
  });
  await b.close(); srv.close();
}
console.log(bad ? `\n✗ ${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
